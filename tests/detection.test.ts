import './setup.js';

import assert from 'node:assert/strict';
import { unframe } from '../src/personality/frame.js';
import { EventEmitter } from 'node:events';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, it } from 'node:test';

import { config } from '../src/config/config.js';
import {
    EXCERPT_LENGTH, FLAG_TTL_MS, MAX_FLAGS_PER_GROUP, addFlag, dismissAllFlags, dismissFlag,
    listFlags, markMessageDeleted, reloadFlags,
} from '../src/config/flags.js';
import { getLogs, reloadModLogs } from '../src/config/modlogs.js';
import { findMember, reloadModeration, updateSettings } from '../src/config/moderation.js';
import { registerEvents } from '../src/core/events.js';
import { invalidateGroup } from '../src/core/groups.js';
import { handleMessages, resetCooldowns } from '../src/core/handler.js';
import { analyze } from '../src/core/moderation/detector.js';
import type { Observation } from '../src/core/moderation/detector.js';
import { inspectMessages, resetInspectState } from '../src/core/moderation/inspect.js';
import { builtInSevereTerms, reloadTerms, scanText } from '../src/core/moderation/terms.js';
import { ADMIN_LID, ADMIN_PN, GROUP, MEMBER_LID, MEMBER_PN, OWNER_LID, OWNER_PN, makeSocket, msg } from './helpers.js';

const OTHER_GROUP = '120363000000000002@g.us';
const asMember = { inGroup: true, participant: MEMBER_LID, participantAlt: MEMBER_PN, name: 'Tom' } as const;
const asAdmin = { inGroup: true, participant: ADMIN_LID, participantAlt: ADMIN_PN, name: 'Ada' } as const;
const asOwner = { inGroup: true, participant: OWNER_LID, participantAlt: OWNER_PN } as const;

const dataFile = (name: string) => join(config.dataDir, name);

function wipe(): void {
    for (const name of ['moderation.json', 'modlogs.json', 'flags.json', 'moderation-terms.json']) rmSync(dataFile(name), { force: true });
    reloadModeration();
    reloadModLogs();
    reloadFlags();
    reloadTerms();
    resetInspectState();
    invalidateGroup(GROUP);
}
beforeEach(wipe);

// ---------------------------------------------------------------- detector (pure logic)

const T0 = 1_800_000_000_000;
const obs = (o: Partial<Observation> = {}): Observation => ({
    groupId: GROUP, sender: 'tom', at: T0, text: 'hello there', isCommand: false, mentionCount: 0, ...o,
});
const flagged = (v: { severity: string }): boolean => v.severity === 'medium' || v.severity === 'high';

describe('detector: spam signals', () => {
    it('leaves normal conversation alone', () => {
        const texts = ['good morning all', 'who is coming tonight?', 'I will bring snacks', 'see you at 7'];
        const verdicts = texts.map((text, i) => analyze(obs({ text, at: T0 + i * 3000 })));
        assert.ok(verdicts.every((v) => !flagged(v)));
    });

    it('flags flooding, but only a lot of messages in a few seconds', () => {
        const run = (count: number) => {
            let last = analyze(obs({ sender: `s${count}`, text: 'msg 0', at: T0 }));
            for (let i = 1; i < count; i++) last = analyze(obs({ sender: `s${count}`, text: `msg ${i}`, at: T0 + i * 500 }));
            return last;
        };
        assert.equal(flagged(run(4)), false);
        assert.equal(flagged(run(5)), false, 'five fast messages is only "fast posting"');
        const eight = run(8);
        assert.equal(flagged(eight), true);
        assert.match(eight.signals.join(), /flooding \(8 messages in 10s\)/);
    });

    it('forgets old activity (a slow chatter is not a flooder)', () => {
        for (let i = 0; i < 20; i++) assert.equal(flagged(analyze(obs({ text: `slow ${i}`, at: T0 + i * 11_000 }))), false);
    });

    it('flags the same message repeated, even with different capitals and punctuation', () => {
        const a = analyze(obs({ text: 'Buy now!!!', at: T0 }));
        const b = analyze(obs({ text: 'buy   NOW', at: T0 + 5000 }));
        const c = analyze(obs({ text: 'BUY now.', at: T0 + 10_000 }));
        assert.equal(flagged(a) || flagged(b), false);
        assert.equal(flagged(c), true);
        assert.match(c.signals.join(), /repeated 3 times/);
    });

    it('does not flag the same text when it is spread over time', () => {
        const verdicts = [0, 70_000, 140_000].map((gap) => analyze(obs({ text: 'ok thanks', at: T0 + gap })));
        assert.ok(verdicts.every((v) => !flagged(v)));
    });

    it('flags one long message pasted by three different members, but not a short "ok"', () => {
        const long = 'Join my amazing group for free money today';
        const verdicts = ['a', 'b', 'c'].map((sender, i) => analyze(obs({ sender, text: long, at: T0 + i * 20_000 })));
        assert.equal(flagged(verdicts[2] as never), true);
        assert.match((verdicts[2] as { signals: string[] }).signals.join(), /3 different members/);

        const short = ['d', 'e', 'f'].map((sender, i) => analyze(obs({ sender, text: 'ok', at: T0 + i * 1000 })));
        assert.ok(short.every((v) => !flagged(v)));
    });

    it('flags mass mentions and many links, combining signals instead of trusting one clue', () => {
        assert.equal(flagged(analyze(obs({ mentionCount: 12 }))), true);
        assert.equal(flagged(analyze(obs({ sender: 'x', mentionCount: 5 }))), false);

        const links = 'see http://a.example http://b.example http://c.example';
        assert.equal(flagged(analyze(obs({ sender: 'y', text: links }))), false, 'three links alone is only a low score');
        analyze(obs({ sender: 'z', text: links, at: T0 }));
        analyze(obs({ sender: 'z', text: links, at: T0 + 1000 }));
        assert.equal(flagged(analyze(obs({ sender: 'z', text: links, at: T0 + 2000 }))), true);
    });
});

describe('detector: harassment and hate', () => {
    const idiot = 'you are an idiot';

    it('an insult alone is not enough, but an insult aimed at a member is', () => {
        assert.equal(flagged(analyze(obs({ sender: 'a', text: 'this game is stupid' }))), false);
        assert.equal(flagged(analyze(obs({ sender: 'b', text: idiot }))), false, 'addressed to "you" but no target: low');
        const aimed = analyze(obs({ sender: 'c', text: idiot, target: 'victim' }));
        assert.equal(flagged(aimed), true);
        assert.match(aimed.signals.join(), /insulting language aimed at a member/);
    });

    it('sees through disguises but not innocent words', () => {
        assert.equal(flagged(analyze(obs({ sender: 'a', text: 'you are a 1d10t', target: 'v' }))), true);
        assert.equal(flagged(analyze(obs({ sender: 'b', text: 'you are an i d i o t', target: 'v' }))), true);
        assert.equal(flagged(analyze(obs({ sender: 'c', text: 'you are not stupid, you did well', target: 'v' }))), false);
        assert.equal(scanText('the assistant passed the classic test').mild.length, 0);
    });

    it('flags a slur even with no target (for review), and treats threats seriously', () => {
        const slur = builtInSevereTerms()[0] as string;
        assert.ok(builtInSevereTerms().length >= 5);
        const hate = analyze(obs({ sender: 'a', text: `that is a ${slur}` }));
        assert.equal(flagged(hate), true);
        assert.match(hate.signals.join(), /possible hate speech term/);

        const threat = analyze(obs({ sender: 'b', text: 'I will find you', target: 'victim' }));
        assert.equal(threat.severity, 'high');
        assert.equal(flagged(analyze(obs({ sender: 'c', text: 'please kys' }))), true);
    });

    it('notices repeated targeting of the same member over several messages', () => {
        const messages = ['you idiot', 'you are such a clown', 'you fool, stop talking'];
        const verdicts = messages.map((text, i) => analyze(obs({ sender: 'bully', text, target: 'victim', at: T0 + i * 60_000 })));
        assert.match((verdicts[2] as { signals: string[] }).signals.join(), /repeated targeting/);
        // A different target does not count as repeated targeting.
        const other = analyze(obs({ sender: 'bully', text: 'you idiot', target: 'someone-else', at: T0 + 200_000 }));
        assert.doesNotMatch(other.signals.join(), /repeated targeting/);
    });

    it('does not read bot commands for insults', () => {
        const v = analyze(obs({ text: '.echo you idiot', isCommand: true, target: 'v' }));
        assert.equal(flagged(v), false);
    });

    it('the owner can add words in another language through data/moderation-terms.json', () => {
        assert.equal(scanText('you zzfoolword').mild.length, 0);
        writeFileSync(dataFile('moderation-terms.json'), JSON.stringify({ mild: ['zzfoolword'], severe: ['zzbadword'] }));
        reloadTerms();
        assert.deepEqual(scanText('you zzfoolword').mild, ['zzfoolword']);
        assert.deepEqual(scanText('a zzbadword here').severe, ['zzbadword']);
    });
});

// ---------------------------------------------------------------- the review queue (storage)

const flagInput = (o: Partial<Parameters<typeof addFlag>[1]> = {}) => ({
    at: Date.now(), sender: MEMBER_LID, senderName: 'Tom', messageId: 'M1', severity: 'medium' as const, signals: ['flooding'], excerpt: 'hello', ...o,
});

describe('flag storage', () => {
    it('numbers flags, lists the newest first, and keeps groups apart', () => {
        const a = addFlag(GROUP, flagInput({ messageId: 'A' }));
        const b = addFlag(GROUP, flagInput({ messageId: 'B' }));
        addFlag(OTHER_GROUP, flagInput({ messageId: 'C' }));
        assert.deepEqual([a.id, b.id], [1, 2]);
        assert.deepEqual(listFlags(GROUP).map((f) => f.messageId), ['B', 'A']);
        assert.equal(listFlags(OTHER_GROUP).length, 1);
    });

    it('dismisses one or all flags', () => {
        addFlag(GROUP, flagInput());
        const second = addFlag(GROUP, flagInput({ messageId: 'M2' }));
        assert.equal(dismissFlag(GROUP, 99), false);
        assert.equal(dismissFlag(GROUP, second.id), true);
        assert.equal(listFlags(GROUP).length, 1);
        assert.equal(dismissAllFlags(GROUP), 1);
        assert.equal(listFlags(GROUP).length, 0);
    });

    it('wipes the stored text when the sender deletes the message', () => {
        addFlag(GROUP, flagInput({ messageId: 'DEL' }));
        assert.equal(markMessageDeleted(GROUP, 'DEL'), true);
        const flag = listFlags(GROUP)[0];
        assert.equal(flag?.deleted, true);
        assert.equal(flag?.excerpt, undefined);
        assert.doesNotMatch(readFileSync(dataFile('flags.json'), 'utf8'), /hello/);
    });

    it('expires flags after 7 days', () => {
        const now = Date.now();
        addFlag(GROUP, flagInput({ at: now - FLAG_TTL_MS - 1000, messageId: 'OLD' }), now - FLAG_TTL_MS - 1000);
        addFlag(GROUP, flagInput({ at: now, messageId: 'NEW' }), now);
        assert.deepEqual(listFlags(GROUP, now).map((f) => f.messageId), ['NEW']);
    });

    it('keeps at most 100 flags per group, and survives a restart', () => {
        for (let i = 0; i < MAX_FLAGS_PER_GROUP + 10; i++) addFlag(GROUP, flagInput({ messageId: `m${i}` }));
        assert.equal(listFlags(GROUP).length, MAX_FLAGS_PER_GROUP);
        reloadFlags(); // simulates a restart
        assert.equal(listFlags(GROUP).length, MAX_FLAGS_PER_GROUP);
        assert.equal(addFlag(GROUP, flagInput()).id, MAX_FLAGS_PER_GROUP + 11, 'numbers are never reused');
    });

    it('repairs a damaged file instead of breaking', () => {
        writeFileSync(dataFile('flags.json'), '{"x": 42, "' + GROUP + '": {"flags": [1, "a", {"id": "no"}]}}');
        reloadFlags();
        assert.deepEqual(listFlags(GROUP), []);
        writeFileSync(dataFile('flags.json'), 'not json at all');
        reloadFlags();
        assert.deepEqual(listFlags(OTHER_GROUP), []);
    });
});

// ---------------------------------------------------------------- real messages through the bot

/** Sends `count` different quick messages from a member through the moderation check. */
async function flood(count: number, sender: Partial<Parameters<typeof msg>[0]> = asMember, socket = makeSocket()) {
    for (let i = 0; i < count; i++) await inspectMessages(socket.socket, [msg({ text: `quick message number ${i}`, ...sender })]);
    return socket;
}

describe('detection on real messages', () => {
    it('is OFF by default: nothing is flagged and nothing is saved', async () => {
        await flood(15);
        assert.equal(listFlags(GROUP).length, 0);
        assert.equal(existsSync(dataFile('flags.json')), false);
    });

    it('once enabled, flooding is flagged for review (once, not once per message)', async () => {
        updateSettings(GROUP, { detection: true });
        await flood(15);
        const flags = listFlags(GROUP);
        assert.equal(flags.length, 1);
        assert.equal(flags[0]?.senderName, 'Tom');
        assert.match(flags[0]?.signals.join() ?? '', /flooding/);
        assert.ok((flags[0]?.excerpt?.length ?? 0) <= EXCERPT_LENGTH);
    });

    it('flags an insult aimed at a replied-to member, with a short excerpt', async () => {
        updateSettings(GROUP, { detection: true });
        const { socket } = makeSocket();
        await inspectMessages(socket, [msg({ text: `you are an idiot ${'x'.repeat(300)}`, quoted: { conversation: 'hi' }, quotedParticipant: OWNER_LID, ...asMember })]);
        const flag = listFlags(GROUP)[0];
        assert.match(flag?.signals.join() ?? '', /insulting language aimed at a member/);
        assert.equal(flag?.excerpt?.length, EXCERPT_LENGTH);
    });

    it('never stores ordinary messages anywhere', async () => {
        updateSettings(GROUP, { detection: true });
        const { socket } = makeSocket();
        for (const text of ['my secret plan for tonight', 'private phone number 0801 234 5678', 'good morning']) {
            await inspectMessages(socket, [msg({ text, ...asMember })]);
        }
        assert.equal(listFlags(GROUP).length, 0);
        assert.equal(existsSync(dataFile('flags.json')), false);
        const saved = ['moderation.json', 'modlogs.json'].filter((f) => existsSync(dataFile(f))).map((f) => readFileSync(dataFile(f), 'utf8')).join();
        assert.doesNotMatch(saved, /secret plan|phone number|good morning/);
    });

    it('does not inspect admins, the owner, the bot itself, other groups, private chats or old replays', async () => {
        updateSettings(GROUP, { detection: true });
        await flood(15, asAdmin);
        await flood(15, asOwner);
        await flood(15, { ...asMember, fromMe: true });
        await flood(15, { from: MEMBER_PN });
        await flood(15, { ...asMember, ageSeconds: 3600 });
        assert.equal(listFlags(GROUP).length, 0);
        assert.equal(listFlags(OTHER_GROUP).length, 0);
    });

    it('still inspects people the bot would not let use commands (private-mode gate does not apply)', async () => {
        updateSettings(GROUP, { detection: true });
        await flood(15, { inGroup: true, participant: '8880077@lid', participantAlt: '2348000000077@s.whatsapp.net', name: 'Stranger' });
        assert.equal(listFlags(GROUP).length, 1);
    });

    it('ignores reactions and other messages that have no content', async () => {
        updateSettings(GROUP, { detection: true });
        const { socket } = makeSocket();
        for (let i = 0; i < 15; i++) {
            const reaction = msg({ text: 'x', ...asMember });
            reaction.message = { reactionMessage: { text: '👍' } };
            await inspectMessages(socket, [reaction]);
        }
        assert.equal(listFlags(GROUP).length, 0);
    });

    it('NEVER warns, removes or messages anyone by itself', async () => {
        updateSettings(GROUP, { detection: true });
        const fake = await flood(15);
        assert.equal(fake.kicks.length, 0);
        assert.equal(fake.sent.length, 0, 'alerts are off by default, so the group sees nothing');
        assert.equal(findMember(GROUP, [MEMBER_LID]), undefined);
    });

    it('posts one short notice per period only when alerts are switched on', async () => {
        updateSettings(GROUP, { detection: true, alerts: true });
        const fake = makeSocket();
        await flood(15, asMember, fake);
        await inspectMessages(fake.socket, [msg({ text: 'I will find you', quoted: { conversation: 'x' }, quotedParticipant: OWNER_LID, ...asMember })]);
        assert.equal(listFlags(GROUP).length, 2);
        assert.equal(fake.sent.length, 1, 'a second flag so soon does not cause a second notice');
        assert.match(String(fake.sent[0]?.content['text']), /flagged for admin review.*\.flags/);
        assert.equal(fake.sent[0]?.content['mentions'], undefined, 'the notice does not ping anyone');
    });

    it('wipes the excerpt when the sender deletes the message (deletion notice or delete event)', async () => {
        updateSettings(GROUP, { detection: true });
        const fake = makeSocket();
        const bad = msg({ text: 'you are an idiot', quoted: { conversation: 'x' }, quotedParticipant: OWNER_LID, ...asMember });
        await inspectMessages(fake.socket, [bad]);
        assert.ok(listFlags(GROUP)[0]?.excerpt);

        const revoke = msg({ text: '', ...asMember });
        revoke.message = { protocolMessage: { type: 0, key: { id: bad.key.id ?? null } } };
        await inspectMessages(fake.socket, [revoke]);
        assert.equal(listFlags(GROUP)[0]?.deleted, true);
        assert.equal(listFlags(GROUP)[0]?.excerpt, undefined);

        // Same thing through the "messages.delete" event.
        const second = msg({ text: 'I will find you', quoted: { conversation: 'x' }, quotedParticipant: OWNER_LID, ...asMember });
        await inspectMessages(fake.socket, [second]);
        const ev = new EventEmitter();
        (fake.socket as unknown as { ev: EventEmitter }).ev = ev;
        registerEvents(fake.socket);
        ev.emit('messages.delete', { keys: [{ remoteJid: GROUP, id: second.key.id, fromMe: false }] });
        assert.equal(listFlags(GROUP).find((f) => f.messageId === second.key.id)?.deleted, true);
    });

    it('is wired into the real message event', async () => {
        updateSettings(GROUP, { detection: true });
        const { socket } = makeSocket();
        const ev = new EventEmitter();
        (socket as unknown as { ev: EventEmitter }).ev = ev;
        registerEvents(socket);
        const messages = Array.from({ length: 12 }, (_, i) => msg({ text: `burst ${i}`, ...asMember }));
        ev.emit('messages.upsert', { messages, type: 'notify' });
        await new Promise((resolve) => setTimeout(resolve, 100));
        assert.equal(listFlags(GROUP).length, 1);

        // History sync is not live activity.
        wipe();
        updateSettings(GROUP, { detection: true });
        ev.emit('messages.upsert', { messages, type: 'append' });
        await new Promise((resolve) => setTimeout(resolve, 100));
        assert.equal(listFlags(GROUP).length, 0);
    });
});

// ---------------------------------------------------------------- the .flags command

async function runCmd(message: ReturnType<typeof msg>) {
    resetCooldowns();
    invalidateGroup(GROUP);
    const fake = makeSocket();
    await handleMessages(fake.socket, [message]);
    return fake;
}

describe('.flags', () => {
    it('is admin only', async () => {
        for (const text of ['.flags', '.flags dismiss all']) {
            assert.match((await runCmd(msg({ text, ...asMember }))).texts()[0] ?? '', /Only group admins/);
        }
    });

    it('says so when nothing is waiting', async () => {
        assert.match((await runCmd(msg({ text: '.flags', ...asAdmin }))).texts()[0] ?? '', /Nothing is waiting for review/);
    });

    it('lists flags with number, priority, time, sender, reasons and excerpt, and admits it may be wrong', async () => {
        addFlag(GROUP, flagInput({ severity: 'high', signals: ['threatening language'], excerpt: 'I will find you' }));
        const text = (await runCmd(msg({ text: '.flags', ...asAdmin }))).texts()[0] ?? '';
        assert.match(text, /#1 · 🔴 high · \d+ \w{3} \d{4}/);
        assert.match(text, /From: Tom/);
        assert.match(text, /Why: threatening language/);
        assert.match(text, /“I will find you”/);
        assert.match(text, /may be wrong\. Nothing was done to anyone/);
        assert.match(text, /reply to their message with \.warn/);
    });

    it('shows deleted messages without text, and falls back to a mention only when no name was saved', async () => {
        addFlag(GROUP, flagInput({ senderName: '', messageId: 'D1' }));
        markMessageDeleted(GROUP, 'D1');
        const { sent } = await runCmd(msg({ text: '.flags', ...asAdmin }));
        const text = unframe(String(sent[0]?.content['text']));
        assert.match(text, /\(deleted by the sender\)/);
        assert.match(text, /From: @2348000000002/);
        assert.deepEqual(sent[0]?.content['mentions'], [MEMBER_PN]);
    });

    it('dismisses a flag or all flags and records it in the moderation log', async () => {
        addFlag(GROUP, flagInput({ messageId: 'A' }));
        addFlag(GROUP, flagInput({ messageId: 'B' }));
        assert.match((await runCmd(msg({ text: '.flags dismiss 1', ...asAdmin }))).texts()[0] ?? '', /Flag #1 dismissed/);
        assert.equal(listFlags(GROUP).length, 1);
        assert.match((await runCmd(msg({ text: '.flags dismiss all', ...asAdmin }))).texts()[0] ?? '', /Dismissed 1 flag/);
        assert.equal(listFlags(GROUP).length, 0);

        const entries = getLogs(GROUP, 5);
        assert.deepEqual(entries.map((e) => e.action), ['flag_dismiss', 'flag_dismiss']);
        assert.equal(entries[0]?.byName, 'Ada');
    });

    it('rejects bad input', async () => {
        for (const [text, expected] of [
            ['.flags dismiss 99', /no flag #99/],
            ['.flags dismiss', /Use: \.flags dismiss/],
            ['.flags dismiss abc', /Use: \.flags dismiss/],
            ['.flags dismiss all', /no flags to dismiss/],
            ['.flags wibble', /Use \.flags to list/],
        ] as const) {
            assert.match((await runCmd(msg({ text, ...asAdmin }))).texts()[0] ?? '', expected, text);
        }
    });
});
