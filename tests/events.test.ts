import './setup.js';

import assert from 'node:assert/strict';
import { unframe } from '../src/personality/frame.js';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, it } from 'node:test';

import { getStats, recordMessage, reloadActivity } from '../src/config/activity.js';
import { config } from '../src/config/config.js';
import {
    MAX_HISTORY, createEvent, endActiveEvent, getActiveEvent, getEventById, getHistory, reloadEvents, standings,
} from '../src/config/events.js';
import { invalidateGroup } from '../src/core/groups.js';
import { handleMessages, resetCooldowns } from '../src/core/handler.js';
import {
    ADMIN_LID, ADMIN_PN, BOT_LID, GROUP, MEMBER_LID, MEMBER_PN, OWNER_LID, OWNER_PN, groupMetadata, makeSocket, msg, withBot,
} from './helpers.js';

const OTHER_GROUP = '120363000000000002@g.us';
const asMember = { inGroup: true, participant: MEMBER_LID, participantAlt: MEMBER_PN, name: 'Tom' } as const;
const asAdmin = { inGroup: true, participant: ADMIN_LID, participantAlt: ADMIN_PN, name: 'Ada' } as const;
const asOwner = { inGroup: true, participant: OWNER_LID, participantAlt: OWNER_PN, name: 'Boss' } as const;
const eventsFile = join(config.dataDir, 'events.json');

beforeEach(() => {
    for (const name of ['events.json', 'activity.json']) rmSync(join(config.dataDir, name), { force: true });
    reloadEvents();
    reloadActivity();
});

/** Sends messages one by one through the real handler. */
async function run(messages: ReturnType<typeof msg> | ReturnType<typeof msg>[], meta = groupMetadata()) {
    invalidateGroup(GROUP);
    const fake = makeSocket(meta);
    for (const message of [messages].flat()) {
        resetCooldowns();
        await handleMessages(fake.socket, [message]);
    }
    return fake;
}

/** An admin scores Tom's answer (a reply to Tom's message with the given id). */
const score = (word: 'correct' | 'wrong', answerId: string, extra: Partial<Parameters<typeof msg>[0]> = {}) =>
    msg({ text: `.${word}`, quoted: { conversation: 'my answer' }, quotedId: answerId, ...asAdmin, ...extra });

const start = (name = 'Friday Quiz | Trivia night') => msg({ text: `.setevent ${name}`, ...asAdmin });
const pointsOf = (groupId = GROUP, id = MEMBER_LID) => standings(getActiveEvent(groupId) ?? ({ awards: [] } as never)).find((s) => s.ids.includes(id))?.points;

describe('.setevent', () => {
    it('is admin only', async () => {
        const { texts } = await run(msg({ text: '.setevent Quiz | desc', ...asMember }));
        assert.match(texts()[0] ?? '', /Only group admins/);
        assert.equal(getActiveEvent(GROUP), undefined);
    });

    it('creates an event with a name and description (default 1 point per answer)', async () => {
        const { texts } = await run(start());
        const event = getActiveEvent(GROUP);
        assert.equal(event?.name, 'Friday Quiz');
        assert.equal(event?.description, 'Trivia night');
        assert.equal(event?.points, 1);
        assert.match(texts()[0] ?? '', /Event started: Friday Quiz/);
    });

    it('allows only one active event per group', async () => {
        const { texts } = await run([start(), msg({ text: '.setevent Second | other', ...asAdmin })]);
        assert.match(texts()[1] ?? '', /"Friday Quiz" is still active/);
        assert.equal(getActiveEvent(GROUP)?.name, 'Friday Quiz');
    });

    it('validates its input', async () => {
        assert.match((await run(msg({ text: '.setevent', ...asAdmin }))).texts()[0] ?? '', /Usage: \.setevent/);
        assert.match((await run(msg({ text: `.setevent ${'a'.repeat(61)}`, ...asAdmin }))).texts()[0] ?? '', /name is too long/);
        assert.match((await run(msg({ text: `.setevent Quiz | ${'a'.repeat(301)}`, ...asAdmin }))).texts()[0] ?? '', /description is too long/);
        assert.equal(getActiveEvent(GROUP), undefined);
    });

    it('works without a description', async () => {
        await run(msg({ text: '.setevent Just a name', ...asAdmin }));
        assert.equal(getActiveEvent(GROUP)?.name, 'Just a name');
        assert.equal(getActiveEvent(GROUP)?.description, '');
    });
});

describe('.setpoints', () => {
    it('needs an active event and an admin', async () => {
        assert.match((await run(msg({ text: '.setpoints 5', ...asAdmin }))).texts()[0] ?? '', /no active event/);
        await run(start());
        assert.match((await run(msg({ text: '.setpoints 5', ...asMember }))).texts()[0] ?? '', /Only group admins/);
        assert.equal(getActiveEvent(GROUP)?.points, 1);
    });

    it('sets the points, and rejects bad numbers', async () => {
        await run(start());
        await run(msg({ text: '.setpoints 5', ...asAdmin }));
        assert.equal(getActiveEvent(GROUP)?.points, 5);
        for (const bad of ['0', '-3', '1001', '2.5', 'abc', '']) {
            assert.match((await run(msg({ text: `.setpoints ${bad}`, ...asAdmin }))).texts()[0] ?? '', /whole number from 1 to 1000/, bad);
        }
        assert.equal(getActiveEvent(GROUP)?.points, 5);
    });

    it('only affects answers scored afterwards', async () => {
        await run([start(), msg({ text: '.setpoints 5', ...asAdmin }), score('correct', 'A1'), msg({ text: '.setpoints 10', ...asAdmin }), score('correct', 'A2')]);
        assert.equal(pointsOf(), 15);
    });
});

describe('.correct and .wrong', () => {
    it('only admins can score, and an event must be running', async () => {
        assert.match((await run(score('correct', 'A1'))).texts()[0] ?? '', /no active event/);
        await run(start());
        assert.match((await run(score('correct', 'A1', asMember))).texts()[0] ?? '', /Only group admins/);
        assert.equal(pointsOf(), undefined);
    });

    it('awards points, tags the participant by phone number, and shows their total', async () => {
        await run([start(), msg({ text: '.setpoints 5', ...asAdmin })]);
        const { sent } = await run(score('correct', 'A1'));
        assert.match(unframe(String(sent[0]?.content['text'])), /✅ @2348000000002: \+5 points\nFriday Quiz — total: 5/);
        assert.deepEqual(sent[0]?.content['mentions'], [MEMBER_PN]);
        assert.equal(pointsOf(), 5);
    });

    it('deducts points for wrong answers, and scores can go below zero', async () => {
        await run([start(), score('wrong', 'A1'), score('wrong', 'A2')]);
        assert.equal(pointsOf(), -2);
        assert.match((await run(score('wrong', 'A3'))).texts()[0] ?? '', /−?-?1 point\n.*total: -3/);
    });

    it('will not score the same answer twice, in either direction', async () => {
        await run(start());
        const dup = await run([score('correct', 'SAME'), score('correct', 'SAME'), score('wrong', 'SAME')]);
        assert.match(dup.texts()[1] ?? '', /already been scored/);
        assert.match(dup.texts()[2] ?? '', /already been scored/);
        assert.equal(pointsOf(), 1);
        assert.equal(getActiveEvent(GROUP)?.awards.length, 1);
    });

    it('counts different answers separately, and one person once across phone number and LID', async () => {
        await run([start(), score('correct', 'P1', { quotedParticipant: MEMBER_PN }), score('correct', 'P2', { quotedParticipant: MEMBER_LID })]);
        assert.equal(standings(getActiveEvent(GROUP)!).length, 1);
        assert.equal(pointsOf(), 2);
    });

    it('needs a reply, and still works if the replied-to message was deleted', async () => {
        await run(start());
        assert.match((await run(msg({ text: '.correct', ...asAdmin }))).texts()[0] ?? '', /Reply to the participant's answer/);
        await run(msg({ text: '.correct', quotedGone: true, quotedId: 'GONE', ...asAdmin }));
        assert.equal(pointsOf(), 1);
        assert.match((await run(msg({ text: '.correct', quotedGone: true, quotedId: '', ...asAdmin }))).texts()[0] ?? '', /couldn't tell which message/);
    });

    it('refuses invalid targets: yourself, the bot, and people who left', async () => {
        await run(start());
        assert.match((await run(score('correct', 'S1', { quotedParticipant: ADMIN_LID }))).texts()[0] ?? '', /cannot score your own answer/);
        assert.match((await run(score('correct', 'B1', { quotedParticipant: BOT_LID }), withBot(groupMetadata()))).texts()[0] ?? '', /not a participant/);
        assert.match((await run(score('correct', 'X1', { quotedParticipant: '5550000@lid' }))).texts()[0] ?? '', /no longer in this group/);
        assert.equal(getActiveEvent(GROUP)?.awards.length, 0);
    });

    it('the bot owner can score too, and other admins can be scored', async () => {
        await run(start());
        await run(msg({ text: '.correct', quoted: { conversation: 'x' }, quotedId: 'O1', ...asOwner }));
        assert.equal(pointsOf(), 1);
        await run(msg({ text: '.correct', quoted: { conversation: 'x' }, quotedId: 'O2', quotedParticipant: ADMIN_LID, ...asOwner }));
        assert.equal(pointsOf(GROUP, ADMIN_LID), 1);
    });

    it('uses a name saved by the activity tracker so the scoreboard does not tag people', async () => {
        recordMessage(GROUP, [MEMBER_LID], 'Tom', Date.now());
        await run([start(), score('correct', 'N1')]);
        assert.equal(standings(getActiveEvent(GROUP)!)[0]?.name, 'Tom');
    });
});

describe('.mypoints', () => {
    it('shows your score and rank, and a friendly message when there is nothing', async () => {
        assert.match((await run(msg({ text: '.mypoints', ...asMember }))).texts()[0] ?? '', /no active event/);
        await run([start(), msg({ text: '.setpoints 3', ...asAdmin })]);
        assert.match((await run(msg({ text: '.mypoints', ...asMember }))).texts()[0] ?? '', /You have no points yet/);

        await run([score('correct', 'A1'), score('wrong', 'A2'), score('correct', 'A3', { quotedParticipant: OWNER_LID })]);
        const text = (await run(msg({ text: '.mypoints', ...asMember }))).texts()[0] ?? '';
        assert.match(text, /You have 0 points/);
        assert.match(text, /Rank #2 of 2 participants/);
        assert.match(text, /1 correct · ❌ 1 wrong/);
    });

    it('members cannot look at others, admins can', async () => {
        await run([start(), score('correct', 'A1')]);
        const denied = await run(msg({ text: '.mypoints', quoted: { conversation: 'x' }, quotedParticipant: OWNER_LID, ...asMember }));
        assert.match(denied.texts()[0] ?? '', /only check your own points/);
        const allowed = await run(msg({ text: '.mypoints', quoted: { conversation: 'x' }, ...asAdmin }));
        assert.match(allowed.texts()[0] ?? '', /has \*?1\*? point/);
    });
});

describe('.updateleaderboard', () => {
    it('is admin only and needs an active event', async () => {
        assert.match((await run(msg({ text: '.updateleaderboard', ...asAdmin }))).texts()[0] ?? '', /no active event/);
        await run(start());
        assert.match((await run(msg({ text: '.updateleaderboard', ...asMember }))).texts()[0] ?? '', /Only group admins/);
    });

    it('publishes the ranking as a normal group message', async () => {
        recordMessage(GROUP, [MEMBER_LID], 'Tom', Date.now());
        recordMessage(GROUP, [OWNER_LID], 'Boss', Date.now());
        await run([start(), msg({ text: '.setpoints 2', ...asAdmin }), score('correct', 'A1'), score('correct', 'A2'), score('correct', 'B1', { quotedParticipant: OWNER_LID })]);
        const { sent } = await run(msg({ text: '.updateleaderboard', ...asAdmin }));
        const text = unframe(String(sent[0]?.content['text']));
        assert.match(text, /Event leaderboard/);
        assert.match(text, /🥇 Tom — 4 pts \(2 ✅ 0 ❌\)/);
        assert.match(text, /🥈 Boss — 2 pts/);
        assert.equal(sent[0]?.options, undefined, 'posted as an announcement, not as a quoted reply');
        assert.equal(sent[0]?.content['mentions'], undefined, 'known names are not tagged');
    });
});

describe('.endevent and frozen results', () => {
    it('is admin only', async () => {
        await run(start());
        assert.match((await run(msg({ text: '.endevent', ...asMember }))).texts()[0] ?? '', /Only group admins/);
        assert.equal(getActiveEvent(GROUP)?.status, 'active');
    });

    it('ends the event, posts the final results and keeps them', async () => {
        recordMessage(GROUP, [MEMBER_LID], 'Tom', Date.now());
        await run([start(), score('correct', 'A1')]);
        const { texts } = await run(msg({ text: '.endevent', ...asAdmin }));
        assert.match(texts()[0] ?? '', /Event ended — final results[\s\S]*🥇 Tom — 1 pts/);
        assert.equal(getActiveEvent(GROUP), undefined);
        assert.equal(getHistory(GROUP)[0]?.status, 'ended');
        assert.equal(standings(getHistory(GROUP)[0]!)[0]?.points, 1);
    });

    it('does not allow any score change after the event ended', async () => {
        await run([start(), score('correct', 'A1'), msg({ text: '.endevent', ...asAdmin })]);
        const after = await run([score('correct', 'A2'), score('wrong', 'A3'), msg({ text: '.setpoints 50', ...asAdmin }), msg({ text: '.updateleaderboard', ...asAdmin }), msg({ text: '.endevent', ...asAdmin })]);
        for (const reply of after.texts()) assert.match(reply, /no active event/);

        const ended = getEventById(GROUP, 1)!;
        assert.equal(ended.awards.length, 1);
        assert.equal(ended.points, 1);
        assert.equal(standings(ended)[0]?.points, 1);
    });

    it('a new event can start afterwards, with fresh scores', async () => {
        await run([start(), score('correct', 'A1'), msg({ text: '.endevent', ...asAdmin }), msg({ text: '.setevent Second | next', ...asAdmin })]);
        assert.equal(getActiveEvent(GROUP)?.id, 2);
        assert.equal(pointsOf(), undefined);
        // The old answer id can be scored again, because it belongs to a different event.
        await run(score('correct', 'A1'));
        assert.equal(pointsOf(), 1);
        assert.equal(standings(getEventById(GROUP, 1)!)[0]?.points, 1);
    });
});

describe('.eventhistory', () => {
    it('says so when there is nothing yet, and mentions a running event', async () => {
        assert.match((await run(msg({ text: '.eventhistory', ...asMember }))).texts()[0] ?? '', /No events have finished/);
        await run(start());
        assert.match((await run(msg({ text: '.eventhistory', ...asMember }))).texts()[0] ?? '', /Currently running: Friday Quiz/);
    });

    it('lists past events newest first with participants and winner, and shows the details of one', async () => {
        recordMessage(GROUP, [MEMBER_LID], 'Tom', Date.now());
        await run([start('Quiz One | a'), score('correct', 'A1'), msg({ text: '.endevent', ...asAdmin }), msg({ text: '.setevent Quiz Two | b', ...asAdmin }), msg({ text: '.endevent', ...asAdmin })]);
        const list = (await run(msg({ text: '.eventhistory', ...asMember }))).texts()[0] ?? '';
        assert.ok(list.indexOf('Quiz Two') < list.indexOf('Quiz One'), 'newest first');
        assert.match(list, /#1 Quiz One[\s\S]*1 participant · 🥇 Tom \(1 pts\)/);
        assert.match(list, /#2 Quiz Two[\s\S]*0 participants · no winner/);

        const detail = (await run(msg({ text: '.eventhistory 1', ...asMember }))).texts()[0] ?? '';
        assert.match(detail, /Event #1 — final results[\s\S]*Quiz One[\s\S]*🥇 Tom — 1 pts/);
    });

    it('rejects unknown or running events and bad input', async () => {
        await run([start(), score('correct', 'A1')]);
        assert.match((await run(msg({ text: '.eventhistory 1', ...asMember }))).texts()[0] ?? '', /still running/);
        assert.match((await run(msg({ text: '.eventhistory 9', ...asMember }))).texts()[0] ?? '', /no event #9/);
        assert.match((await run(msg({ text: '.eventhistory abc', ...asMember }))).texts()[0] ?? '', /Use \.eventhistory/);
    });

    it(`keeps only the last ${MAX_HISTORY} ended events`, () => {
        for (let i = 0; i < MAX_HISTORY + 5; i++) {
            createEvent(GROUP, { name: `E${i}`, description: '', createdByName: 'Ada' });
            endActiveEvent(GROUP);
        }
        const history = getHistory(GROUP);
        assert.equal(history.length, MAX_HISTORY);
        assert.equal(history[0]?.name, `E${MAX_HISTORY + 4}`);
        assert.equal(history.at(-1)?.name, 'E5');
    });
});

describe('storage', () => {
    it('is separate for each group', async () => {
        createEvent(OTHER_GROUP, { name: 'Other', description: '', createdByName: 'X' });
        await run([start(), score('correct', 'A1')]);
        assert.equal(getActiveEvent(GROUP)?.name, 'Friday Quiz');
        assert.equal(getActiveEvent(OTHER_GROUP)?.name, 'Other');
        assert.equal(getActiveEvent(OTHER_GROUP)?.awards.length, 0);
        assert.equal(getEventById(OTHER_GROUP, 1)?.name, 'Other');
    });

    it('survives a restart: active event, scores, and ended results', async () => {
        await run([start(), score('correct', 'A1'), msg({ text: '.endevent', ...asAdmin }), msg({ text: '.setevent Live | now', ...asAdmin }), score('correct', 'B1')]);
        reloadEvents(); // simulates the bot starting again
        assert.equal(getActiveEvent(GROUP)?.name, 'Live');
        assert.equal(pointsOf(), 1);
        assert.equal(standings(getHistory(GROUP)[0]!)[0]?.points, 1);
        // The scored-answer memory is stored with the event, so duplicates are still refused after a restart.
        assert.match((await run(score('correct', 'B1'))).texts()[0] ?? '', /already been scored/);
    });

    it('repairs a hand-edited file: never two active events, bad entries dropped', () => {
        const base = { name: 'X', description: '', points: 1, status: 'active', createdAt: 1, createdByName: 'a', awards: [] };
        writeFileSync(eventsFile, JSON.stringify({
            [GROUP]: { next: 1, events: [{ ...base, id: 1 }, { ...base, id: 2 }, { id: 'bad' }, 42] },
            [OTHER_GROUP]: 'garbage',
        }));
        reloadEvents();
        assert.equal(getActiveEvent(GROUP)?.id, 1);
        assert.equal(getEventById(GROUP, 2)?.status, 'ended');
        assert.equal(getEventById(GROUP, 3), undefined);
        assert.equal(createEvent(GROUP, { name: 'N', description: '', createdByName: 'a' }), undefined, 'still only one active event');
        assert.equal(getActiveEvent(OTHER_GROUP), undefined);
    });

    it('is completely separate from the activity statistics', async () => {
        await run([start(), score('correct', 'A1')]);
        assert.deepEqual(getStats(GROUP, 'month'), [], 'scoring does not count as activity');
        assert.match((await run(msg({ text: '.leaderboard day', ...asMember }))).texts()[0] ?? '', /No messages have been recorded/);

        recordMessage(GROUP, [OWNER_LID], 'Boss', Date.now());
        assert.equal(standings(getActiveEvent(GROUP)!).length, 1, 'chatting does not change competition scores');
        assert.equal(pointsOf(), 1);
    });
});
