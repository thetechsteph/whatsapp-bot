import './setup.js';

import assert from 'node:assert/strict';
import { unframe } from '../src/personality/frame.js';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, it } from 'node:test';

import { config } from '../src/config/config.js';
import { addLog, getLogs, reloadModLogs } from '../src/config/modlogs.js';
import { findMember, getSettings, reloadModeration, updateSettings } from '../src/config/moderation.js';
import { invalidateGroup } from '../src/core/groups.js';
import { handleMessages, resetCooldowns } from '../src/core/handler.js';
import {
    ADMIN_LID, ADMIN_PN, BOT_LID, GROUP, MEMBER_LID, MEMBER_PN, OWNER_LID, OWNER_PN,
    groupMetadata, makeSocket, msg, withBot,
} from './helpers.js';

const OTHER_GROUP = '120363000000000002@g.us';
const asMember = { inGroup: true, participant: MEMBER_LID, participantAlt: MEMBER_PN } as const;
const asAdmin = { inGroup: true, participant: ADMIN_LID, participantAlt: ADMIN_PN, name: 'Ada' } as const;
const asOwner = { inGroup: true, participant: OWNER_LID, participantAlt: OWNER_PN, name: 'Boss' } as const;

/** Deletes the saved moderation files and reloads, so every test starts clean. */
function wipe(): void {
    for (const name of ['moderation.json', 'modlogs.json']) rmSync(join(config.dataDir, name), { force: true });
    reloadModeration();
    reloadModLogs();
}
beforeEach(wipe);

/** Sends messages through the real handler and returns what the bot did. */
async function run(messages: ReturnType<typeof msg> | ReturnType<typeof msg>[], meta = groupMetadata(), options: { kickStatus?: string } = {}) {
    resetCooldowns();
    invalidateGroup(GROUP);
    const fake = makeSocket(meta, options);
    for (const message of [messages].flat()) {
        resetCooldowns();
        await handleMessages(fake.socket, [message]);
    }
    return fake;
}

/** An admin warns MEMBER by replying to one of their messages. */
const warn = (text = '.warn', extra: Partial<Parameters<typeof msg>[0]> = {}) =>
    msg({ text, quoted: { conversation: 'bad message' }, ...asAdmin, ...extra });

describe('.warn', () => {
    it('only admins can warn', async () => {
        const { texts } = await run(msg({ text: '.warn', quoted: { conversation: 'x' }, ...asMember }));
        assert.match(texts()[0] ?? '', /Only group admins/);
        assert.equal(findMember(GROUP, [MEMBER_LID]), undefined);
    });

    it('warns the replied-to member, shows "Warnings: 1/5", and notifies them with a mention', async () => {
        const { sent } = await run(warn('.warn Spamming links', { quotedId: 'A1' }));
        const text = unframe(String(sent[0]?.content['text']));
        assert.match(text, /@2348000000002 has been warned/);
        assert.match(text, /Reason: Spamming links/);
        assert.match(text, /Warnings: 1\/5/);
        assert.match(text, /By: Ada/);
        assert.deepEqual(sent[0]?.content['mentions'], [MEMBER_PN]);
        assert.equal(findMember(GROUP, [MEMBER_LID])?.warnings.length, 1);
    });

    it('the reason is optional and the count goes up', async () => {
        const { texts } = await run([warn('.warn', { quotedId: 'A1' }), warn('.warn', { quotedId: 'A2' })]);
        assert.match(texts()[0] ?? '', /Reason: No reason given/);
        assert.match(texts()[1] ?? '', /Warnings: 2\/5/);
    });

    it('needs a reply, and says how to use it otherwise', async () => {
        const { texts } = await run(msg({ text: '.warn spam', ...asAdmin }));
        assert.match(texts()[0] ?? '', /Reply to the member's message with \.warn/);
    });

    it('does not accept an @mention instead of a reply', async () => {
        const { texts } = await run(msg({ text: '.warn', mentions: [MEMBER_LID], ...asAdmin }));
        assert.match(texts()[0] ?? '', /Reply to the member's message/);
    });

    it('still works when the replied-to message was deleted (author is known)', async () => {
        const { texts } = await run(msg({ text: '.warn', quotedGone: true, quotedId: 'GONE1', ...asAdmin }));
        assert.match(texts()[0] ?? '', /Warnings: 1\/5/);
    });

    it('refuses invalid targets: bot, yourself, owner, admins and non-members', async () => {
        const cases: [Partial<Parameters<typeof msg>[0]>, RegExp][] = [
            [{ quotedParticipant: BOT_LID }, /cannot warn myself/],
            [{ quotedParticipant: ADMIN_LID }, /cannot warn yourself/],
            [{ quotedParticipant: OWNER_LID }, /owner cannot be warned/],
            [{ quotedParticipant: '5550000@lid' }, /no longer in this group/],
        ];
        for (const [extra, expected] of cases) {
            const { texts } = await run(warn('.warn', extra), withBot(groupMetadata()));
            assert.match(texts()[0] ?? '', expected);
        }
        // An admin cannot be warned by the owner either.
        const adminTarget = await run(msg({ text: '.warn', quoted: { conversation: 'x' }, quotedParticipant: ADMIN_LID, ...asOwner }));
        assert.match(adminTarget.texts()[0] ?? '', /admins cannot be warned/);
        assert.equal(findMember(GROUP, [ADMIN_LID, OWNER_LID, BOT_LID]), undefined);
    });

    it('will not warn the same message twice', async () => {
        const { texts } = await run([warn('.warn', { quotedId: 'SAME' }), warn('.warn', { quotedId: 'SAME' })]);
        assert.match(texts()[1] ?? '', /already been warned/);
        assert.equal(findMember(GROUP, [MEMBER_LID])?.warnings.length, 1);
    });

    it('counts one person once even if they appear as a phone number or a LID', async () => {
        await run([warn('.warn', { quotedId: 'P1', quotedParticipant: MEMBER_PN }), warn('.warn', { quotedId: 'P2', quotedParticipant: MEMBER_LID })]);
        assert.equal(findMember(GROUP, [MEMBER_LID])?.warnings.length, 2);
    });

    it('rejects a very long reason', async () => {
        const { texts } = await run(warn(`.warn ${'a'.repeat(201)}`));
        assert.match(texts()[0] ?? '', /reason is too long/);
    });

    it('the owner (not a group admin) can warn too', async () => {
        const { texts } = await run(msg({ text: '.warn', quoted: { conversation: 'x' }, ...asOwner }));
        assert.match(texts()[0] ?? '', /Warnings: 1\/5/);
    });
});

describe('.warnings', () => {
    it('a member sees their own status', async () => {
        const none = await run(msg({ text: '.warnings', ...asMember }));
        assert.match(none.texts()[0] ?? '', /You have no warnings\. \(0\/5\)/);

        await run(warn('.warn Rude', { quotedId: 'W1' }));
        const some = await run(msg({ text: '.warnings', ...asMember }));
        const text = some.texts()[0] ?? '';
        assert.match(text, /You have 1\/5 warnings/);
        assert.match(text, /Rude/);
        assert.doesNotMatch(text, /Ada/, 'members do not see which admin warned them');
    });

    it('a member cannot look at someone else', async () => {
        const { texts } = await run(msg({ text: '.warnings', quoted: { conversation: 'x' }, quotedParticipant: OWNER_LID, ...asMember }));
        assert.match(texts()[0] ?? '', /only check your own warnings/);
    });

    it('an admin sees another member\'s count and full history (reply or @mention)', async () => {
        await run(warn('.warn Spam', { quotedId: 'H1' }));
        const byReply = await run(msg({ text: '.warnings', quoted: { conversation: 'x' }, ...asAdmin }));
        assert.match(byReply.texts()[0] ?? '', /\*?1\/5\*? warnings/);
        assert.match(byReply.texts()[0] ?? '', /Spam \(by Ada\)/);

        const byMention = await run(msg({ text: '.warnings', mentions: [MEMBER_LID], ...asAdmin }));
        assert.match(byMention.texts()[0] ?? '', /\*?1\/5\*? warnings/);
    });

    it('works only in groups', async () => {
        const { texts } = await run(msg({ text: '.warnings', from: MEMBER_PN }));
        assert.match(texts()[0] ?? '', /only works inside a group/);
    });
});

describe('.resetwarnings', () => {
    it('only admins can reset', async () => {
        await run(warn('.warn', { quotedId: 'R1' }));
        const { texts } = await run(msg({ text: '.resetwarnings', quoted: { conversation: 'x' }, ...asMember }));
        assert.match(texts()[0] ?? '', /Only group admins/);
        assert.equal(findMember(GROUP, [MEMBER_LID])?.warnings.length, 1);
    });

    it('resets the count and records who did it', async () => {
        await run([warn('.warn', { quotedId: 'R1' }), warn('.warn', { quotedId: 'R2' })]);
        const { texts } = await run(msg({ text: '.resetwarnings', quoted: { conversation: 'x' }, ...asAdmin }));
        assert.match(texts()[0] ?? '', /Warnings reset .* \(2 cleared\)/);
        assert.match(texts()[0] ?? '', /Reset by: Ada/);
        assert.equal(findMember(GROUP, [MEMBER_LID]), undefined);

        const entry = getLogs(GROUP, 1)[0];
        assert.equal(entry?.action, 'reset');
        assert.equal(entry?.byName, 'Ada');
        assert.equal(entry?.by, ADMIN_LID);
        assert.equal(entry?.target, MEMBER_LID);
    });

    it('works with an @mention and says so when there is nothing to reset', async () => {
        const { texts } = await run(msg({ text: '.resetwarnings', mentions: [MEMBER_LID], ...asAdmin }));
        assert.match(texts()[0] ?? '', /has no warnings to reset/);
    });

    it('needs a target', async () => {
        const { texts } = await run(msg({ text: '.resetwarnings', ...asAdmin }));
        assert.match(texts()[0] ?? '', /Reply to a member's message/);
    });
});

describe('.warnconfig', () => {
    it('shows the defaults (limit 5, no automatic action)', async () => {
        const { texts } = await run(msg({ text: '.warnconfig', ...asAdmin }));
        const text = texts()[0] ?? '';
        assert.match(text, /Limit: 5 warnings/);
        assert.match(text, /At the limit: none/);
        assert.match(text, /Detection .*off/);
    });

    it('is admin only', async () => {
        for (const text of ['.warnconfig', '.warnconfig limit 3', '.warnconfig action kick']) {
            const { texts } = await run(msg({ text, ...asMember }));
            assert.match(texts()[0] ?? '', /Only group admins/, text);
        }
        assert.deepEqual(getSettings(GROUP), { limit: 5, action: 'none', detection: false, alerts: false });
    });

    it('changes the limit within 1 to 20 only', async () => {
        assert.match((await run(msg({ text: '.warnconfig limit 3', ...asAdmin }))).texts()[0] ?? '', /5 → 3/);
        assert.equal(getSettings(GROUP).limit, 3);
        for (const bad of ['0', '21', 'abc', '2.5', '']) {
            const { texts } = await run(msg({ text: `.warnconfig limit ${bad}`, ...asAdmin }));
            assert.match(texts()[0] ?? '', /whole number from 1 to 20/, bad);
        }
        assert.equal(getSettings(GROUP).limit, 3);
    });

    it('accepts only none, notify or kick as the action', async () => {
        assert.match((await run(msg({ text: '.warnconfig action mute', ...asAdmin }))).texts()[0] ?? '', /cannot|does not allow/i);
        await run(msg({ text: '.warnconfig action notify', ...asAdmin }));
        assert.equal(getSettings(GROUP).action, 'notify');
    });

    it('will not enable removal unless the bot is a group admin', async () => {
        const notAdmin = await run(msg({ text: '.warnconfig action kick', ...asAdmin }), withBot(groupMetadata(), false));
        assert.match(notAdmin.texts()[0] ?? '', /need to be a group admin/);
        assert.equal(getSettings(GROUP).action, 'none');

        await run(msg({ text: '.warnconfig action kick', ...asAdmin }), withBot(groupMetadata(), true));
        assert.equal(getSettings(GROUP).action, 'kick');
    });

    it('turns detection and alerts on and off', async () => {
        await run(msg({ text: '.warnconfig detection on', ...asAdmin }));
        await run(msg({ text: '.warnconfig alerts on', ...asAdmin }));
        assert.equal(getSettings(GROUP).detection, true);
        assert.equal(getSettings(GROUP).alerts, true);
        await run(msg({ text: '.warnconfig detection off', ...asAdmin }));
        assert.equal(getSettings(GROUP).detection, false);
        assert.match((await run(msg({ text: '.warnconfig detection maybe', ...asAdmin }))).texts()[0] ?? '', /on\|off/);
    });

    it('is saved per group and survives a restart', async () => {
        await run(msg({ text: '.warnconfig limit 8', ...asAdmin }));
        updateSettings(OTHER_GROUP, { limit: 2 });
        reloadModeration();
        assert.equal(getSettings(GROUP).limit, 8);
        assert.equal(getSettings(OTHER_GROUP).limit, 2);
        assert.equal(getSettings('120363000000000099@g.us').limit, 5, 'an unconfigured group uses the default');
    });

    it('records configuration changes in the moderation log', async () => {
        await run(msg({ text: '.warnconfig limit 7', ...asAdmin }));
        const entry = getLogs(GROUP, 1)[0];
        assert.equal(entry?.action, 'config');
        assert.equal(entry?.byName, 'Ada');
        assert.match(entry?.detail ?? '', /5 → 7/);
    });
});

describe('reaching the warning limit', () => {
    /** Warns MEMBER `times` times (each on a different message). */
    const warnTimes = (times: number) => Array.from({ length: times }, (_, i) => warn('.warn', { quotedId: `T${i}` }));

    it('never removes anyone by default, however many warnings there are', async () => {
        const { texts, kicks } = await run(warnTimes(7), withBot(groupMetadata()));
        assert.equal(kicks.length, 0);
        assert.ok(texts().some((t) => /reached the warning limit \(5\/5\)/.test(t) && /No automatic action is configured/.test(t)));
    });

    it('does nothing special before the limit', async () => {
        updateSettings(GROUP, { limit: 3 });
        const { texts } = await run(warnTimes(2));
        assert.equal(texts().filter((t) => /reached the warning limit/.test(t)).length, 0);
    });

    it('"notify" tags the admins', async () => {
        updateSettings(GROUP, { limit: 2, action: 'notify' });
        const { sent, kicks } = await run(warnTimes(2));
        const alert = sent.find((s) => /reached the warning limit/.test(String(s.content['text'])));
        assert.match(String(alert?.content['text']), /Admins: @2348000000003/);
        assert.ok((alert?.content['mentions'] as string[]).includes(ADMIN_PN));
        assert.equal(kicks.length, 0);
    });

    it('"kick" removes the member only when explicitly configured, then clears their warnings', async () => {
        updateSettings(GROUP, { limit: 2, action: 'kick' });
        const { kicks, texts } = await run(warnTimes(2), withBot(groupMetadata()));
        assert.deepEqual(kicks, [{ groupId: GROUP, participants: [MEMBER_LID], action: 'remove' }]);
        assert.ok(texts().some((t) => /removed from the group as configured/.test(t)));
        assert.equal(findMember(GROUP, [MEMBER_LID]), undefined);
        assert.ok(getLogs(GROUP, 10).some((e) => e.action === 'kick'));
    });

    it('"kick" does nothing if the bot is not an admin', async () => {
        updateSettings(GROUP, { limit: 1, action: 'kick' });
        const { kicks, texts } = await run(warnTimes(1), withBot(groupMetadata(), false));
        assert.equal(kicks.length, 0);
        assert.ok(texts().some((t) => /I am not a group admin/.test(t)));
        assert.ok(getLogs(GROUP, 10).some((e) => e.action === 'kick_failed'));
        assert.equal(findMember(GROUP, [MEMBER_LID])?.warnings.length, 1, 'warnings are kept when removal fails');
    });

    it('handles WhatsApp refusing the removal', async () => {
        updateSettings(GROUP, { limit: 1, action: 'kick' });
        const { texts } = await run(warnTimes(1), withBot(groupMetadata()), { kickStatus: '403' });
        assert.ok(texts().some((t) => /WhatsApp refused/.test(t)));
        assert.ok(getLogs(GROUP, 10).some((e) => e.action === 'kick_failed'));
        assert.equal(findMember(GROUP, [MEMBER_LID])?.warnings.length, 1);
    });
});

describe('.modlogs', () => {
    it('is admin only', async () => {
        const { texts } = await run(msg({ text: '.modlogs', ...asMember }));
        assert.match(texts()[0] ?? '', /Only group admins/);
    });

    it('says so when there is nothing yet', async () => {
        const { texts } = await run(msg({ text: '.modlogs', ...asAdmin }));
        assert.match(texts()[0] ?? '', /No moderation activity/);
    });

    it('shows admin, member, action, reason and date/time, newest first', async () => {
        await run([warn('.warn Spamming', { quotedId: 'L1', name: 'Ada' }), msg({ text: '.resetwarnings', quoted: { conversation: 'x' }, ...asAdmin })]);
        const { texts } = await run(msg({ text: '.modlogs', ...asAdmin }));
        const text = texts()[0] ?? '';
        assert.ok(text.indexOf('Reset warnings') < text.indexOf('Warn ·'), 'newest entry first');
        assert.match(text, /\d{1,2} \w{3} \d{4}, \d{2}:\d{2} UTC/);
        assert.match(text, /Ada → @2348000000002/);
        assert.match(text, /Reason: Spamming/);
    });

    it('respects the requested count and validates it', async () => {
        for (let i = 0; i < 5; i++) addLog(GROUP, { action: 'config', by: ADMIN_LID, byName: 'Ada', detail: `change ${i}` });
        const two = (await run(msg({ text: '.modlogs 2', ...asAdmin }))).texts()[0] ?? '';
        assert.match(two, /latest 2/);
        assert.match(two, /change 4/);
        assert.doesNotMatch(two, /change 2/);
        for (const bad of ['0', '26', 'x']) {
            assert.match((await run(msg({ text: `.modlogs ${bad}`, ...asAdmin }))).texts()[0] ?? '', /from 1 to 25/, bad);
        }
    });

    it('is stored separately for each group, persists, and keeps only the latest 200', async () => {
        addLog(GROUP, { action: 'config', by: ADMIN_LID, byName: 'Ada', detail: 'in group 1' });
        addLog(OTHER_GROUP, { action: 'config', by: ADMIN_LID, byName: 'Ada', detail: 'in group 2' });
        reloadModLogs(); // simulates a restart
        assert.equal(getLogs(GROUP, 10).length, 1);
        assert.equal(getLogs(GROUP, 10)[0]?.detail, 'in group 1');
        assert.equal(getLogs(OTHER_GROUP, 10)[0]?.detail, 'in group 2');

        for (let i = 0; i < 230; i++) addLog(GROUP, { action: 'config', by: ADMIN_LID, byName: 'Ada', detail: `n${i}` });
        assert.equal(getLogs(GROUP, 1000).length, 200);
        assert.equal(getLogs(GROUP, 1)[0]?.detail, 'n229');
    });
});

describe('storage safety', () => {
    it('warnings survive a restart and are stored per group', async () => {
        await run(warn('.warn One', { quotedId: 'S1' }));
        reloadModeration(); // simulates a restart
        assert.equal(findMember(GROUP, [MEMBER_LID])?.warnings[0]?.reason, 'One');
        assert.equal(findMember(OTHER_GROUP, [MEMBER_LID]), undefined);
        const onDisk = JSON.parse(readFileSync(join(config.dataDir, 'moderation.json'), 'utf8')) as Record<string, unknown>;
        assert.deepEqual(Object.keys(onDisk), [GROUP]);
    });
});
