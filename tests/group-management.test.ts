import './setup.js';

import assert from 'node:assert/strict';
import { unframe } from '../src/personality/frame.js';
import { EventEmitter } from 'node:events';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { getRules, reloadRules, setRules } from '../src/config/rules.js';
import { config } from '../src/config/config.js';
import {
    DEFAULT_WELCOME_MESSAGE,
    getWelcomeSettings,
    reloadWelcomeSettings,
    resetWelcomeSettings,
    setWelcomeEnabled,
    setWelcomeMessage,
} from '../src/config/welcome.js';
import { registerEvents } from '../src/core/events.js';
import { renderWelcomeMessage, sendWelcome } from '../src/core/welcomeHandler.js';
import { invalidateGroup } from '../src/core/groups.js';
import { handleMessages, resetCooldowns } from '../src/core/handler.js';
import { ADMIN_LID, ADMIN_PN, GROUP, MEMBER_LID, MEMBER_PN, groupMetadata, makeSocket, msg } from './helpers.js';

const OTHER_GROUP = '120363000000000002@g.us';
const asMember = { inGroup: true, participant: MEMBER_LID, participantAlt: MEMBER_PN } as const;
const asAdmin = { inGroup: true, participant: ADMIN_LID, participantAlt: ADMIN_PN } as const;

/** Sends one message through the real handler and returns what the bot said. */
async function run(message: ReturnType<typeof msg>, meta = groupMetadata()) {
    resetCooldowns();
    invalidateGroup(GROUP);
    const fake = makeSocket(meta);
    await handleMessages(fake.socket, [message]);
    return fake;
}

describe('.setrules and .rules', () => {
    it('a member cannot set rules', async () => {
        const { texts } = await run(msg({ text: '.setrules Be nice', ...asMember }));
        assert.match(texts()[0] ?? '', /Only group admins/);
        assert.equal(getRules(GROUP), undefined);
    });

    it('.rules says so when no rules exist (and only hints admins how to set them)', async () => {
        const member = await run(msg({ text: '.rules', ...asMember }));
        assert.match(member.texts()[0] ?? '', /No rules have been set/);
        assert.doesNotMatch(member.texts()[0] ?? '', /setrules/);

        const admin = await run(msg({ text: '.rules', ...asAdmin }));
        assert.match(admin.texts()[0] ?? '', /\.setrules <text>/);
    });

    it('an admin can set rules and a member can read them, line breaks included', async () => {
        const set = await run(msg({ text: '.setrules 1. Be kind\n2. No spam', ...asAdmin }));
        assert.match(set.texts()[0] ?? '', /Group rules saved/);

        const shown = await run(msg({ text: '.rules', ...asMember }));
        const text = shown.texts()[0] ?? '';
        assert.match(text, /Rules of Round Table/);
        assert.match(text, /1\. Be kind\n2\. No spam/);
        assert.match(text, /Last updated/);
    });

    it('updating replaces the old rules', async () => {
        await run(msg({ text: '.setrules Old rule', ...asAdmin }));
        await run(msg({ text: '.setrules New rule', ...asAdmin }));
        assert.equal(getRules(GROUP)?.text, 'New rule');
    });

    it('takes the rules from a replied-to message', async () => {
        await run(msg({ text: '.setrules', quoted: { conversation: 'Rules from a reply' }, ...asAdmin }));
        assert.equal(getRules(GROUP)?.text, 'Rules from a reply');
    });

    it('shows usage with no text, and refuses oversized rules', async () => {
        assert.match((await run(msg({ text: '.setrules', ...asAdmin }))).texts()[0] ?? '', /Usage: \.setrules/);
        const tooLong = await run(msg({ text: `.setrules ${'a'.repeat(2001)}`, ...asAdmin }));
        assert.match(tooLong.texts()[0] ?? '', /too long/);
    });

    it('both commands only work in groups', async () => {
        for (const text of ['.setrules hi', '.rules']) {
            const { texts } = await run(msg({ text, from: ADMIN_PN }));
            assert.match(texts()[0] ?? '', /only works inside a group/, text);
        }
    });

    it('rules are stored separately for each group', () => {
        setRules(GROUP, 'Rules A');
        setRules(OTHER_GROUP, 'Rules B');
        assert.equal(getRules(GROUP)?.text, 'Rules A');
        assert.equal(getRules(OTHER_GROUP)?.text, 'Rules B');
    });

    it('rules survive a restart (saved to disk and re-read)', () => {
        setRules(GROUP, 'Persistent rules');
        const onDisk = JSON.parse(readFileSync(join(config.dataDir, 'rules.json'), 'utf8')) as Record<string, { text: string }>;
        assert.equal(onDisk[GROUP]?.text, 'Persistent rules');

        reloadRules(); // simulates the bot starting again
        assert.equal(getRules(GROUP)?.text, 'Persistent rules');
    });
});

describe('.welcome command', () => {
    const reset = () => resetWelcomeSettings(GROUP);

    it('only admins can view or change welcome settings', async () => {
        reset();
        for (const text of ['.welcome', '.welcome on', '.welcome set Hi {user}', '.welcome reset']) {
            const { texts } = await run(msg({ text, ...asMember }));
            assert.match(texts()[0] ?? '', /Only group admins/, text);
        }
        assert.equal(getWelcomeSettings(GROUP).enabled, false);
    });

    it('admins can enable and disable it', async () => {
        reset();
        await run(msg({ text: '.welcome on', ...asAdmin }));
        assert.equal(getWelcomeSettings(GROUP).enabled, true);
        await run(msg({ text: '.welcome off', ...asAdmin }));
        assert.equal(getWelcomeSettings(GROUP).enabled, false);
    });

    it('saves a custom message and keeps its line breaks', async () => {
        reset();
        const { texts } = await run(msg({ text: '.welcome set Hello {user}!\n\nRead {group} rules.', ...asAdmin }));
        assert.match(texts()[0] ?? '', /Custom welcome message saved/);
        assert.equal(getWelcomeSettings(GROUP).message, 'Hello {user}!\n\nRead {group} rules.');
    });

    it('rejects a message without {user}, an empty one and an oversized one', async () => {
        reset();
        assert.match((await run(msg({ text: '.welcome set Hello everyone', ...asAdmin }))).texts()[0] ?? '', /must include \{user\}/);
        assert.match((await run(msg({ text: '.welcome set', ...asAdmin }))).texts()[0] ?? '', /provide a welcome message/);
        assert.match((await run(msg({ text: `.welcome set {user} ${'a'.repeat(1001)}`, ...asAdmin }))).texts()[0] ?? '', /too long/);
        assert.equal(getWelcomeSettings(GROUP).message, DEFAULT_WELCOME_MESSAGE);
    });

    it('reset restores the default message and disables it', async () => {
        await run(msg({ text: '.welcome on', ...asAdmin }));
        await run(msg({ text: '.welcome set Custom {user}', ...asAdmin }));
        const { texts } = await run(msg({ text: '.welcome reset', ...asAdmin }));
        assert.match(texts()[0] ?? '', /Welcome settings reset/);
        assert.deepEqual(getWelcomeSettings(GROUP), { enabled: false, message: DEFAULT_WELCOME_MESSAGE });
    });

    it('shows the current settings using the real prefix', async () => {
        reset();
        const { texts } = await run(msg({ text: '.welcome', ...asAdmin }));
        assert.match(texts()[0] ?? '', /Disabled/);
        assert.match(texts()[0] ?? '', /\.welcome set <message>/);
    });

    it('settings are separate per group and survive a restart', () => {
        reset();
        setWelcomeEnabled(GROUP, true);
        setWelcomeMessage(GROUP, 'Hi {user}');
        assert.equal(getWelcomeSettings(OTHER_GROUP).enabled, false);

        reloadWelcomeSettings(); // simulates the bot starting again
        assert.deepEqual(getWelcomeSettings(GROUP), { enabled: true, message: 'Hi {user}' });
        reset();
    });

    it('repairs a damaged data file instead of breaking', () => {
        writeFileSync(join(config.dataDir, 'welcome.json'), JSON.stringify({ [OTHER_GROUP]: { enabled: 'yes', message: 42 } }));
        reloadWelcomeSettings();
        assert.deepEqual(getWelcomeSettings(OTHER_GROUP), { enabled: false, message: DEFAULT_WELCOME_MESSAGE });
        resetWelcomeSettings(OTHER_GROUP);
    });
});

describe('welcome messages when members join', () => {
    const joiner = { id: MEMBER_LID, lid: MEMBER_LID, phoneNumber: MEMBER_PN };

    it('sends a welcome that mentions the new member', async () => {
        resetWelcomeSettings(GROUP);
        invalidateGroup(GROUP);
        setWelcomeEnabled(GROUP, true);
        const { socket, sent } = makeSocket();

        await sendWelcome(socket, GROUP, [joiner]);

        assert.equal(sent.length, 1);
        assert.equal(sent[0]?.jid, GROUP);
        assert.match(unframe(String(sent[0]?.content['text'])), /Welcome @2348000000002 to \*Round Table\*/);
        assert.deepEqual(sent[0]?.content['mentions'], [MEMBER_PN]);
        resetWelcomeSettings(GROUP);
    });

    it('welcomes several people who join together in one message', async () => {
        resetWelcomeSettings(GROUP);
        invalidateGroup(GROUP);
        setWelcomeEnabled(GROUP, true);
        const { socket, sent } = makeSocket();
        await sendWelcome(socket, GROUP, [joiner, { id: ADMIN_LID }]);
        assert.equal(sent.length, 1);
        assert.match(unframe(String(sent[0]?.content['text'])), /@2348000000002, @2348000000003/);
        assert.equal((sent[0]?.content['mentions'] as string[]).length, 2);
        resetWelcomeSettings(GROUP);
    });

    it('sends nothing when welcome is disabled', async () => {
        resetWelcomeSettings(GROUP);
        const { socket, sent } = makeSocket();
        await sendWelcome(socket, GROUP, [joiner]);
        assert.equal(sent.length, 0);
    });

    it('does not welcome the bot itself when it is added to a group', async () => {
        resetWelcomeSettings(GROUP);
        invalidateGroup(GROUP);
        setWelcomeEnabled(GROUP, true);
        const { socket, sent } = makeSocket();
        await sendWelcome(socket, GROUP, [{ id: '9990001@lid' }]);
        assert.equal(sent.length, 0);
        resetWelcomeSettings(GROUP);
    });

    it('handles special characters in the group name and keeps line breaks', async () => {
        assert.equal(renderWelcomeMessage('Hi {user} to {group}', '@1', 'Cash $& Club'), 'Hi @1 to Cash $& Club');

        resetWelcomeSettings(GROUP);
        invalidateGroup(GROUP);
        setWelcomeEnabled(GROUP, true);
        setWelcomeMessage(GROUP, 'Hello {user}\nWelcome to {group}');
        const { socket, sent } = makeSocket(groupMetadata({ subject: 'Cash $& Club' }));
        await sendWelcome(socket, GROUP, [joiner]);
        assert.equal(sent[0]?.content['text'], 'Hello @2348000000002\nWelcome to Cash $& Club');
        resetWelcomeSettings(GROUP);
    });

    it('is triggered by the real group "add" event but not by "remove"', async () => {
        resetWelcomeSettings(GROUP);
        invalidateGroup(GROUP);
        setWelcomeEnabled(GROUP, true);
        const { socket, sent } = makeSocket();
        const ev = new EventEmitter();
        (socket as unknown as { ev: EventEmitter }).ev = ev;
        registerEvents(socket);

        ev.emit('group-participants.update', { id: GROUP, author: ADMIN_LID, participants: [joiner], action: 'remove' });
        await new Promise((resolve) => setTimeout(resolve, 20));
        assert.equal(sent.length, 0, 'leaving must not send anything (no goodbye feature)');

        ev.emit('group-participants.update', { id: GROUP, author: ADMIN_LID, participants: [joiner], action: 'add' });
        await new Promise((resolve) => setTimeout(resolve, 20));
        assert.equal(sent.length, 1);
        resetWelcomeSettings(GROUP);
    });
});

describe('.groupinfo and .admins', () => {
    it('.groupinfo is the same command as .gcinfo (alias, not a duplicate)', async () => {
        const viaAlias = await run(msg({ text: '.groupinfo', ...asMember }));
        const viaName = await run(msg({ text: '.gcinfo', ...asMember }));
        assert.equal(viaAlias.texts()[0], viaName.texts()[0]);
    });

    it('shows name, description, member count, admins, creation date and owner', async () => {
        const { sent } = await run(msg({ text: '.groupinfo', ...asMember }));
        const text = unframe(String(sent[0]?.content['text']));
        assert.match(text, /Round Table/);
        assert.match(text, /Description: Knights only/);
        assert.match(text, /Participants: 3/);
        assert.match(text, /Admins: 1 \(\.admins to list them\)/);
        assert.match(text, /Created: \d+ \w+ \d{4}/);
        assert.match(text, /Owner: @2348000000003/);
        assert.deepEqual(sent[0]?.content['mentions'], [ADMIN_PN]);
    });

    it('leaves out information WhatsApp did not provide', async () => {
        const meta = groupMetadata({ owner: undefined });
        delete meta.creation;
        meta.participants = meta.participants.map((p) => ({ ...p, admin: p.id === ADMIN_LID ? 'admin' : null }));
        const { sent } = await run(msg({ text: '.groupinfo', ...asMember }), meta);
        const text = unframe(String(sent[0]?.content['text']));
        assert.doesNotMatch(text, /Created/);
        assert.doesNotMatch(text, /Unknown/);
        assert.doesNotMatch(text, /Owner/);
        assert.equal(sent[0]?.content['mentions'], undefined);
    });

    it('finds the owner from the "superadmin" marker when the owner field is missing', async () => {
        const { texts } = await run(msg({ text: '.groupinfo', ...asMember }), groupMetadata({ owner: undefined }));
        assert.match(texts()[0] ?? '', /Owner: @2348000000003/);
    });

    it('.admins lists the owner first, labelled, then the other admins', async () => {
        const meta = groupMetadata();
        meta.participants = meta.participants.map((p) => (p.id === MEMBER_LID ? { ...p, admin: 'admin' as const } : p));
        const { sent } = await run(msg({ text: '.admins', ...asMember }), meta);
        const text = unframe(String(sent[0]?.content['text']));
        assert.match(text, /Group admins \(2\)/);
        assert.ok(text.indexOf('Owner: @2348000000003') < text.indexOf('@2348000000002'), 'owner must come first');
        assert.deepEqual(sent[0]?.content['mentions'], [ADMIN_PN, MEMBER_PN]);
    });

    it('.admins still works when the owner cannot be identified', async () => {
        const meta = groupMetadata({ owner: undefined });
        meta.participants = meta.participants.map((p) => ({ ...p, admin: p.id === ADMIN_LID ? 'admin' : null }));
        const { texts } = await run(msg({ text: '.admins', ...asMember }), meta);
        assert.match(texts()[0] ?? '', /Group admins \(1\)/);
        assert.doesNotMatch(texts()[0] ?? '', /Owner/);
    });
});
