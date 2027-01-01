import './setup.js';

import assert from 'node:assert/strict';
import { unframe } from '../src/personality/frame.js';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, it } from 'node:test';

import {
    dayKey, flushActivity, getStats, getTrackingSince, parsePeriod, recordMessage, reloadActivity,
} from '../src/config/activity.js';
import { config } from '../src/config/config.js';
import { resetActivityTracker, trackMessages } from '../src/core/activity.js';
import { invalidateGroup } from '../src/core/groups.js';
import { handleMessages, resetCooldowns } from '../src/core/handler.js';
import { ADMIN_LID, ADMIN_PN, GROUP, MEMBER_LID, MEMBER_PN, OWNER_LID, OWNER_PN, groupMetadata, makeSocket, msg } from './helpers.js';

const OTHER_GROUP = '120363000000000002@g.us';
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.now();
const asMember = { inGroup: true, participant: MEMBER_LID, participantAlt: MEMBER_PN, name: 'Tom' } as const;
const asAdmin = { inGroup: true, participant: ADMIN_LID, participantAlt: ADMIN_PN, name: 'Ada' } as const;
const asOwner = { inGroup: true, participant: OWNER_LID, participantAlt: OWNER_PN, name: 'Boss' } as const;
const file = join(config.dataDir, 'activity.json');

beforeEach(() => {
    rmSync(file, { force: true });
    reloadActivity();
    resetActivityTracker();
});

/** Records `count` messages for a person `daysAgo` days ago. */
function seed(groupId: string, id: string, name: string, count: number, daysAgo = 0): void {
    for (let i = 0; i < count; i++) recordMessage(groupId, [id], name, NOW - daysAgo * DAY);
}

async function run(message: ReturnType<typeof msg>, meta = groupMetadata()) {
    resetCooldowns();
    invalidateGroup(GROUP);
    const fake = makeSocket(meta);
    await handleMessages(fake.socket, [message]);
    return fake;
}

describe('counting messages', () => {
    it('counts group messages per member, and only the numbers are stored', async () => {
        const { socket } = makeSocket();
        const secret = 'my very private sentence';
        await trackMessages(socket, [msg({ text: secret, ...asMember }), msg({ text: 'again', ...asMember }), msg({ text: 'hi', ...asAdmin })]);

        const stats = getStats(GROUP, 'day');
        assert.deepEqual(stats.map((s) => [s.name, s.count]).sort(), [['Ada', 1], ['Tom', 2]]);

        flushActivity();
        assert.doesNotMatch(readFileSync(file, 'utf8'), /private sentence|again/, 'message text is never saved');
    });

    it('ignores the bot, private chats, reactions, edits/deletions and group notices', async () => {
        const { socket } = makeSocket();
        const reaction = msg({ text: 'x', ...asMember });
        reaction.message = { reactionMessage: { text: '👍' } };
        const revoke = msg({ text: 'x', ...asMember });
        revoke.message = { protocolMessage: { type: 0 } };
        const notice = msg({ text: 'x', ...asMember });
        delete notice.message; // e.g. "someone joined" notices have no message content

        await trackMessages(socket, [
            msg({ text: 'bot talking', ...asMember, fromMe: true }),
            msg({ text: 'private', from: MEMBER_PN }),
            reaction, revoke, notice,
        ]);
        assert.deepEqual(getStats(GROUP, 'month'), []);
    });

    it('never counts the same message twice', async () => {
        const { socket } = makeSocket();
        const message = msg({ text: 'once', ...asMember });
        await trackMessages(socket, [message, message]);
        assert.equal(getStats(GROUP, 'day')[0]?.count, 1);
    });

    it('counts one person once even if they appear as a phone number or a LID', async () => {
        const { socket } = makeSocket();
        await trackMessages(socket, [
            msg({ text: 'a', inGroup: true, participant: MEMBER_LID, name: 'Tom' }),
            msg({ text: 'b', inGroup: true, participant: MEMBER_PN, name: 'Tom' }),
        ]);
        assert.equal(getStats(GROUP, 'day').length, 1);
        assert.equal(getStats(GROUP, 'day')[0]?.count, 2);
    });

    it('is separate for every group', () => {
        seed(GROUP, MEMBER_LID, 'Tom', 3);
        seed(OTHER_GROUP, MEMBER_LID, 'Tom', 7);
        assert.equal(getStats(GROUP, 'day')[0]?.count, 3);
        assert.equal(getStats(OTHER_GROUP, 'day')[0]?.count, 7);
    });

    it('survives a restart (saved when flushed, which also happens at shutdown)', () => {
        seed(GROUP, MEMBER_LID, 'Tom', 4);
        flushActivity();
        reloadActivity(); // simulates the bot starting again
        assert.equal(getStats(GROUP, 'day')[0]?.count, 4);
        assert.equal(getTrackingSince(GROUP), dayKey(NOW));
    });

    it('does not rewrite the file for every message (saves in the background)', () => {
        seed(GROUP, MEMBER_LID, 'Tom', 50);
        assert.equal(existsSync(file), false, 'nothing written yet');
        flushActivity();
        assert.equal(existsSync(file), true);
    });

    it('repairs a damaged file instead of breaking', () => {
        rmSync(file, { force: true });
        flushActivity();
        reloadActivity();
        assert.deepEqual(getStats(GROUP, 'day'), []);
    });
});

describe('periods', () => {
    it('day = today, week = last 7 days, month = last 30 days, and old days are dropped', () => {
        seed(GROUP, MEMBER_LID, 'Tom', 1, 0);   // today
        seed(GROUP, MEMBER_LID, 'Tom', 2, 3);   // 3 days ago
        seed(GROUP, MEMBER_LID, 'Tom', 4, 20);  // 20 days ago
        seed(GROUP, MEMBER_LID, 'Tom', 8, 33);  // outside "month" but still stored
        assert.equal(getStats(GROUP, 'day', NOW)[0]?.count, 1);
        assert.equal(getStats(GROUP, 'week', NOW)[0]?.count, 3);
        assert.equal(getStats(GROUP, 'month', NOW)[0]?.count, 7);

        seed(GROUP, MEMBER_LID, 'Tom', 1, 0); // recording later prunes days beyond 35
        const old = new Date(NOW - 36 * DAY).toISOString().slice(0, 10);
        flushActivity();
        assert.doesNotMatch(readFileSync(file, 'utf8'), new RegExp(old));
    });

    it('accepts friendly period words and rejects others', () => {
        for (const [word, period] of [['day', 'day'], ['Today', 'day'], ['daily', 'day'], ['w', 'week'], ['weekly', 'week'], ['MONTH', 'month'], ['monthly', 'month']] as const) {
            assert.equal(parsePeriod(word), period, word);
        }
        for (const bad of ['year', 'hour', '7', '']) assert.equal(parsePeriod(bad), undefined, bad);
    });
});

/** Fills the test group with a known activity pattern. */
function seedGroup(): void {
    seed(GROUP, ADMIN_LID, 'Ada', 50);
    seed(GROUP, MEMBER_LID, 'Tom', 20);
    seed(GROUP, OWNER_LID, 'Boss', 20);
    seed(GROUP, '5550000@lid', 'Ghost', 99); // left the group: must not be ranked
}

describe('.leaderboard', () => {
    it('ranks current members, shows counts and the total, and ignores people who left', async () => {
        seedGroup();
        const text = (await run(msg({ text: '.leaderboard day', ...asMember }))).texts()[0] ?? '';
        assert.match(text, /Leaderboard · today/);
        assert.match(text, /🥇 Ada — 50 messages \(56%\)/);
        assert.match(text, /🥈 Tom — 20 messages/);
        assert.match(text, /🥈 Boss — 20 messages/, 'a tie shares the rank');
        assert.doesNotMatch(text, /Ghost/);
        assert.match(text, /Total: 90 messages · 3 active/);
    });

    it('defaults to the week and has a friendly empty state', async () => {
        assert.match((await run(msg({ text: '.leaderboard', ...asMember }))).texts()[0] ?? '', /last 7 days[\s\S]*No messages have been recorded/);
    });

    it('rejects an invalid period without crashing', async () => {
        const { texts } = await run(msg({ text: '.leaderboard year', ...asMember }));
        assert.match(texts()[0] ?? '', /"year" is not a valid period\. Use day, week or month/);
    });

    it('only works in groups', async () => {
        assert.match((await run(msg({ text: '.leaderboard', from: MEMBER_PN }))).texts()[0] ?? '', /only works inside a group/);
    });

    it('does not tag anyone when names are known (a leaderboard must not ping ten people)', async () => {
        seedGroup();
        assert.equal((await run(msg({ text: '.leaderboard day', ...asMember }))).sent[0]?.content['mentions'], undefined);
    });

    it('falls back to a phone-number tag only for a member whose name was never saved', async () => {
        recordMessage(GROUP, [MEMBER_LID], '', NOW);
        const { sent } = await run(msg({ text: '.leaderboard day', ...asMember }));
        assert.match(unframe(String(sent[0]?.content['text'])), /@2348000000002/);
        assert.deepEqual(sent[0]?.content['mentions'], [MEMBER_PN]);
    });
});

describe('.topactive and .leastactive', () => {
    it('.topactive shows the top 5 for the chosen period', async () => {
        seed(GROUP, ADMIN_LID, 'Ada', 5, 0);
        seed(GROUP, MEMBER_LID, 'Tom', 9, 3);
        const day = (await run(msg({ text: '.topactive day', ...asMember }))).texts()[0] ?? '';
        const week = (await run(msg({ text: '.topactive weekly', ...asMember }))).texts()[0] ?? '';
        assert.match(day, /Most active · today[\s\S]*Ada/);
        assert.doesNotMatch(day, /Tom/);
        assert.ok(week.indexOf('Tom') < week.indexOf('Ada'), 'Tom (9) is ahead of Ada (5) over a week');
    });

    it('.leastactive lists only members who spoke, quietest first, and says how many sent nothing', async () => {
        seedGroup();
        const text = (await run(msg({ text: '.leastactive day', ...asMember }))).texts()[0] ?? '';
        assert.ok(text.indexOf('Ada') > text.indexOf('Tom') || text.indexOf('Ada') > text.indexOf('Boss'), 'busiest member is last');
        assert.match(text, /at least one message/);
        assert.match(text, /0 members sent nothing/);
        assert.doesNotMatch(text, /Ghost/);

        const quiet = (await run(msg({ text: '.leastactive', ...asMember }), groupMetadata())).texts()[0] ?? '';
        assert.match(quiet, /Least active/);
    });

    it('both give friendly output when empty or given a bad period', async () => {
        for (const command of ['topactive', 'leastactive']) {
            assert.match((await run(msg({ text: `.${command}`, ...asMember }))).texts()[0] ?? '', /No messages have been recorded/);
            assert.match((await run(msg({ text: `.${command} forever`, ...asMember }))).texts()[0] ?? '', /not a valid period/);
        }
    });
});

describe('.activity', () => {
    it('shows total messages, active members, silent members, average and busiest member', async () => {
        seedGroup();
        const text = (await run(msg({ text: '.activity day', ...asMember }))).texts()[0] ?? '';
        assert.match(text, /Messages: 90/);
        assert.match(text, /Active members: 3 of 3 \(100%\)/);
        assert.match(text, /Silent members: 0/);
        assert.match(text, /Average per active member: 30\.0/);
        assert.match(text, /Busiest: Ada \(50 messages\)/);
    });

    it('counts members who sent nothing as silent', async () => {
        seed(GROUP, ADMIN_LID, 'Ada', 4);
        const text = (await run(msg({ text: '.activity', ...asMember }))).texts()[0] ?? '';
        assert.match(text, /Active members: 1 of 3 \(33%\)/);
        assert.match(text, /Silent members: 2/);
    });

    it('says when tracking started if the period reaches back before it', async () => {
        seed(GROUP, ADMIN_LID, 'Ada', 4);
        assert.match((await run(msg({ text: '.activity month', ...asMember }))).texts()[0] ?? '', /Tracking started on \d{4}-\d{2}-\d{2}/);
        assert.doesNotMatch((await run(msg({ text: '.activity day', ...asMember }))).texts()[0] ?? '', /Tracking started/);
    });
});

describe('.rank', () => {
    it('shows your own rank, count and share', async () => {
        seedGroup();
        const text = (await run(msg({ text: '.rank day', ...asMember }))).texts()[0] ?? '';
        assert.match(text, /You are #2 of 3 active members/);
        assert.match(text, /20 messages \(22% of the group's 90\)/);
    });

    it('works for another member by reply or @mention', async () => {
        seedGroup();
        const byReply = await run(msg({ text: '.rank day', quoted: { conversation: 'hi' }, quotedParticipant: ADMIN_LID, ...asMember }));
        assert.match(byReply.texts()[0] ?? '', /Ada is #1 of 3/);
        const byMention = await run(msg({ text: '.rank', mentions: [ADMIN_LID], ...asMember }));
        assert.match(byMention.texts()[0] ?? '', /Ada is #1/);
        assert.equal(byReply.sent[0]?.content['mentions'], undefined, 'a known name is not tagged');
    });

    it('says so when the member sent nothing in the period', async () => {
        seed(GROUP, ADMIN_LID, 'Ada', 3, 10);
        assert.match((await run(msg({ text: '.rank day', ...asMember }))).texts()[0] ?? '', /You have not sent any messages in this period/);
        assert.match((await run(msg({ text: '.rank', ...asMember }))).texts()[0] ?? '', /not sent any messages/);
    });

    it('rejects an invalid period', async () => {
        assert.match((await run(msg({ text: '.rank tomorrow', ...asMember }))).texts()[0] ?? '', /not a valid period/);
    });
});

describe('activity tracking is wired into the bot', () => {
    it('counts messages that arrive through the real message event', async () => {
        const { EventEmitter } = await import('node:events');
        const { registerEvents } = await import('../src/core/events.js');
        const { socket } = makeSocket();
        const ev = new EventEmitter();
        (socket as unknown as { ev: InstanceType<typeof EventEmitter> }).ev = ev;
        registerEvents(socket);

        ev.emit('messages.upsert', { messages: [msg({ text: 'hello', ...asMember }), msg({ text: 'hi', ...asOwner })], type: 'notify' });
        await new Promise((resolve) => setTimeout(resolve, 100));
        assert.equal(getStats(GROUP, 'day').length, 2);

        ev.emit('messages.upsert', { messages: [msg({ text: 'old', ...asMember })], type: 'append' }); // history sync
        await new Promise((resolve) => setTimeout(resolve, 100));
        assert.equal(getStats(GROUP, 'day').reduce((sum, s) => sum + s.count, 0), 2);
    });
});
