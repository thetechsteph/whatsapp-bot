import './setup.js';

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pingCommand } from '../src/commands/general/ping.js';
import { warningsCommand } from '../src/commands/group/warnings.js';
import { greet, isGreeting, resetGreetingCooldowns } from '../src/core/greetings.js';
import { invalidateGroup } from '../src/core/groups.js';
import { handleMessages, resetCooldowns } from '../src/core/handler.js';
import { linesFor } from '../src/personality/lines.js';
import type { Audience, Situation } from '../src/personality/lines.js';
import { ADMIN_LID, ADMIN_PN, GROUP, MEMBER_LID, MEMBER_PN, OWNER_LID, OWNER_PN, groupMetadata, makeSocket, msg } from './helpers.js';

const asMember = { inGroup: true, participant: MEMBER_LID, participantAlt: MEMBER_PN, name: 'Tom' } as const;
const asAdmin = { inGroup: true, participant: ADMIN_LID, participantAlt: ADMIN_PN, name: 'Ada' } as const;
const asOwner = { inGroup: true, participant: OWNER_LID, participantAlt: OWNER_PN, name: 'Boss' } as const;
const STRANGER = { inGroup: true, participant: '8880077@lid', participantAlt: '2348000000077@s.whatsapp.net', name: 'Stranger' } as const;

async function run(message: ReturnType<typeof msg> | ReturnType<typeof msg>[]) {
    resetCooldowns();
    invalidateGroup(GROUP);
    const fake = makeSocket(groupMetadata());
    for (const m of [message].flat()) {
        resetCooldowns();
        await handleMessages(fake.socket, [m]);
    }
    return fake;
}

/** True if the reply starts with one of the knight's lines for that situation/audience. */
function startsWithLine(text: string, situation: Situation, audience: Audience, name: string): boolean {
    return linesFor(situation, audience).some((line) => text.startsWith(line.replaceAll('{name}', name)));
}

describe('greeting detection', () => {
    it('recognises greetings at the start of a short message', () => {
        for (const text of ['hello', 'Hello everyone', 'hi', 'Hii', 'hey', 'Heyy', 'heyyy', 'hey!', '  hi  ', 'HELLO', 'hi there', 'hey knight, good morning']) {
            assert.equal(isGreeting(text), true, text);
        }
    });

    it('ignores words that merely contain or follow a greeting, and long messages', () => {
        for (const text of ['history', 'high five', 'this is hi', 'oh hello', 'hello1', 'hi-fi', 'hiya', 'hello_world', 'Hey, can someone please help me with the thing I mentioned yesterday', 'I said hello', '']) {
            assert.equal(isGreeting(text), false, text);
        }
    });
});

describe('greetings in the real pipeline', () => {
    it('answers in the right tone for the Empress, an admin and a member', async () => {
        resetGreetingCooldowns();
        const empress = (await run(msg({ text: 'hello', ...asOwner }))).texts()[0] ?? '';
        assert.ok(startsWithLine(empress, 'greeting', 'empress', 'Boss'), empress);
        assert.match(empress, /Majesty|Empress|Thek/);

        resetGreetingCooldowns();
        const admin = (await run(msg({ text: 'hey', ...asAdmin }))).texts()[0] ?? '';
        assert.ok(startsWithLine(admin, 'greeting', 'admin', 'Ada'), admin);

        resetGreetingCooldowns();
        const member = (await run(msg({ text: 'Hii', ...asMember }))).texts()[0] ?? '';
        assert.ok(startsWithLine(member, 'greeting', 'member', 'Tom'), member);
        assert.doesNotMatch(member, /Your Majesty/);
    });

    it('works in private chats too', async () => {
        resetGreetingCooldowns();
        const { texts } = await run(msg({ text: 'heyy', from: MEMBER_PN, name: 'Tom' }));
        assert.equal(texts().length, 1);
    });

    it('has cooldowns: once per person for 10 minutes, once per group for a minute', async () => {
        resetGreetingCooldowns();
        assert.equal((await run(msg({ text: 'hi', ...asMember }))).sent.length, 1);
        assert.equal((await run(msg({ text: 'hi', ...asMember }))).sent.length, 0, 'same person again');
        assert.equal((await run(msg({ text: 'hello', ...asAdmin }))).sent.length, 0, 'someone else in the same group, too soon');

        // Later in time, the cooldowns have passed (checked through the module directly).
        const fake = makeSocket();
        const { buildContext } = await import('../src/core/context.js');
        const ctx = await buildContext(fake.socket, msg({ text: 'hi', ...asMember }), GROUP, true, { prefix: '.', commandName: 'x', args: [], text: '' });
        assert.equal(await greet(ctx, 'hi', Date.now() + 11 * 60_000), true);
    });

    it('stays silent for people the bot would refuse commands from (private mode)', async () => {
        resetGreetingCooldowns();
        assert.equal((await run(msg({ text: 'hello', ...STRANGER }))).sent.length, 0);
    });

    it('does not interfere with commands that start with a greeting-like word', async () => {
        resetGreetingCooldowns();
        const { texts } = await run(msg({ text: '.help', ...asMember }));
        assert.match(texts()[0] ?? '', /help/i);
    });
});

describe('.knight and .bye', () => {
    it('are available to everyone, with a different tone for each audience', async () => {
        const empress = (await run(msg({ text: '.knight', ...asOwner }))).texts()[0] ?? '';
        assert.ok(startsWithLine(empress, 'knight', 'empress', 'Boss'));
        const admin = (await run(msg({ text: '.knight', ...asAdmin }))).texts()[0] ?? '';
        assert.ok(startsWithLine(admin, 'knight', 'admin', 'Ada'));
        const member = (await run(msg({ text: '.knight', ...asMember }))).texts()[0] ?? '';
        assert.ok(startsWithLine(member, 'knight', 'member', 'Tom'));
        assert.ok(startsWithLine((await run(msg({ text: '.bye', ...asMember }))).texts()[0] ?? '', 'farewell', 'member', 'Tom'));
        assert.ok(startsWithLine((await run(msg({ text: '.farewell', ...asOwner }))).texts()[0] ?? '', 'farewell', 'empress', 'Boss'));
    });

    it('work in private chat as well', async () => {
        assert.equal((await run(msg({ text: '.knight', from: MEMBER_PN }))).texts().length, 1);
    });
});

describe('personality in refusals and errors (facts are never hidden)', () => {
    it('owner-only commands: a member is a challenger, an admin is treated with respect', async () => {
        const member = (await run(msg({ text: '.setprefix !', ...asMember }))).texts()[0] ?? '';
        assert.ok(startsWithLine(member, 'denied_owner', 'challenger', 'Tom'), member);
        assert.match(member, /This command is for the bot owner only\./);

        const admin = (await run(msg({ text: '.setprefix !', ...asAdmin }))).texts()[0] ?? '';
        assert.ok(startsWithLine(admin, 'denied_owner', 'admin', 'Ada'), admin);
        assert.match(admin, /bot owner only/);
    });

    it('admin-only and group-only commands', async () => {
        const noAdmin = (await run(msg({ text: '.tagall hi', ...asMember }))).texts()[0] ?? '';
        assert.ok(startsWithLine(noAdmin, 'denied_admin', 'member', 'Tom'), noAdmin);
        assert.match(noAdmin, /Only group admins can use this command\./);

        const priv = (await run(msg({ text: '.admins', from: MEMBER_PN, name: 'Tom' }))).texts()[0] ?? '';
        assert.ok(startsWithLine(priv, 'denied_group', 'member', 'Tom'), priv);
        assert.match(priv, /only works inside a group/);
    });

    it('private mode: unapproved users get a courteous in-character refusal with the facts', async () => {
        const text = (await run(msg({ text: '.ping', ...STRANGER }))).texts()[0] ?? '';
        assert.ok(startsWithLine(text, 'private_mode', 'member', 'Stranger'), text);
        assert.match(text, /This bot is currently private\. You need approval to use it\./);
    });

    it('cooldown, unknown command, and missing arguments', async () => {
        resetCooldowns();
        const fake = makeSocket();
        await handleMessages(fake.socket, [msg({ text: '.ping', ...asMember })]);
        await handleMessages(fake.socket, [msg({ text: '.ping', ...asMember })]);
        const wait = fake.texts()[1] ?? '';
        assert.ok(startsWithLine(wait, 'cooldown', 'member', 'Tom'), wait);
        assert.match(wait, /Please wait \d+s before using \.ping again\./);

        const unknown = (await run(msg({ text: '.nonsense', from: MEMBER_PN, name: 'Tom' }))).texts()[0] ?? '';
        assert.ok(startsWithLine(unknown, 'unknown', 'member', 'Tom'), unknown);
        assert.match(unknown, /Unknown command\. Send \.menu to see what I can do\./);

        const usage = (await run(msg({ text: '.echo', ...asMember }))).texts()[0] ?? '';
        assert.ok(startsWithLine(usage, 'invalid', 'member', 'Tom'), usage);
        assert.match(usage, /Usage: \.echo <text>/);
    });

    it('invalid arguments inside a command get a preface and keep the exact message', async () => {
        const text = (await run(msg({ text: '.calc 1/0', ...asMember }))).texts()[0] ?? '';
        assert.ok(startsWithLine(text, 'invalid', 'member', 'Tom'), text);
        assert.match(text, /divide by zero/);
    });

    it('speaks to the Empress with deference when she makes a mistake', async () => {
        const text = (await run(msg({ text: '.echo', ...asOwner }))).texts()[0] ?? '';
        assert.ok(startsWithLine(text, 'invalid', 'empress', 'Boss'), text);
        assert.match(text, /Your Majesty/);
    });

    it('moderation commands stay plain and professional', async () => {
        const text = (await run(msg({ text: '.warn', ...asAdmin }))).texts()[0] ?? '';
        assert.match(text, /^Reply to the member's message with \.warn/, 'no joke in front of a moderation message');
    });

    it('an internal failure is apologised for in character, and moderation stays plain', async () => {
        const original = pingCommand.run;
        pingCommand.run = async () => { throw new Error('secret internal detail'); };
        try {
            const text = (await run(msg({ text: '.ping', ...asMember }))).texts()[0] ?? '';
            assert.ok(startsWithLine(text, 'error', 'member', 'Tom'), text);
            assert.match(text, /Something went wrong while running that command/);
            assert.doesNotMatch(text, /secret internal detail/);
        } finally {
            pingCommand.run = original;
        }
        const originalWarnings = warningsCommand.run;
        warningsCommand.run = async () => { throw new Error('boom'); };
        try {
            const text = (await run(msg({ text: '.warnings', ...asMember }))).texts()[0] ?? '';
            assert.equal(text, 'Something went wrong while running that command. Please try again later.');
        } finally {
            warningsCommand.run = originalWarnings;
        }
    });

    it('personality never changes what is allowed', async () => {
        // A refused command has no effect whatever the tone: nothing was changed or sent besides the refusal.
        const fake = await run(msg({ text: '.setprefix !', ...asMember }));
        assert.equal(fake.sent.length, 1);
        const after = (await run(msg({ text: '.ping', ...asMember }))).texts()[0] ?? '';
        assert.match(after, /Pong/, 'the prefix was not changed');
    });
});
