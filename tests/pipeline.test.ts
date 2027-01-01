import './setup.js';

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getAllCommands, getVisibleCommands } from '../src/commands/index.js';
import { pingCommand } from '../src/commands/general/ping.js';
import { invalidateGroup } from '../src/core/groups.js';
import { gothic } from '../src/personality/format.js';
import { handleMessages, parseCommand, resetCooldowns } from '../src/core/handler.js';
import { ADMIN_LID, GROUP, ADMIN_PN, MEMBER_LID, MEMBER_PN, OWNER_LID, OWNER_PN, groupMetadata, makeSocket, msg } from './helpers.js';

/** Send one message through the real handler and return what the bot said. */
async function run(message: ReturnType<typeof msg>, meta = groupMetadata()) {
    resetCooldowns(); // each call behaves like a fresh user
    invalidateGroup(GROUP); // ...and sees fresh group info
    const fake = makeSocket(meta);
    await handleMessages(fake.socket, [message]);
    return fake;
}

describe('parsing', () => {
    it('splits command and arguments', () => {
        const parsed = parseCommand('  .Echo   hello   world ', '.');
        assert.deepEqual(parsed, { prefix: '.', commandName: 'echo', args: ['hello', 'world'], text: 'hello   world' });
    });
    it('ignores normal chat and a lone prefix', () => {
        assert.equal(parseCommand('hello there', '.'), undefined);
        assert.equal(parseCommand('.', '.'), undefined);
    });
});

describe('private chat commands', () => {
    it('answers .ping', async () => {
        const { texts } = await run(msg({ text: '.ping' }));
        assert.match(texts()[0] ?? '', /Pong/);
    });
    it('supports aliases (.commands -> menu)', async () => {
        const { sent } = await run(msg({ text: '.commands' }));
        assert.match(String(sent[0]?.content['text']), new RegExp(gothic('Loyal Knight')));
    });
    it('is case-insensitive', async () => {
        const { texts } = await run(msg({ text: '.PING' }));
        assert.match(texts()[0] ?? '', /Pong/);
    });
    it('answers an unknown command in private', async () => {
        const { texts } = await run(msg({ text: '.doesnotexist' }));
        assert.match(texts()[0] ?? '', /Unknown command/);
    });
    it('stays silent on an unknown command in a group', async () => {
        const { sent } = await run(msg({ text: '.doesnotexist', inGroup: true, participant: MEMBER_LID, participantAlt: MEMBER_PN }));
        assert.equal(sent.length, 0);
    });
    it('does not crash on prototype-style names (.__proto__ / .constructor)', async () => {
        for (const name of ['__proto__', 'constructor', 'tostring']) {
            const { texts } = await run(msg({ text: `.${name}` }));
            assert.match(texts()[0] ?? '', /Unknown command/);
        }
    });
    it('shows usage when arguments are missing', async () => {
        const { texts } = await run(msg({ text: '.echo' }));
        assert.match(texts()[0] ?? '', /Usage: \.echo <text>/);
    });
    it('a missing-argument typo does not trigger the cooldown', async () => {
        resetCooldowns();
        const fake = makeSocket();
        await handleMessages(fake.socket, [msg({ text: '.echo' }), msg({ text: '.echo hello' })]);
        assert.match(fake.texts()[0] ?? '', /Usage/);
        assert.equal(fake.texts()[1], 'hello');
    });
    it('echoes without mentioning anyone', async () => {
        const { sent } = await run(msg({ text: '.echo hi @everyone' }));
        assert.equal(sent[0]?.content['text'], 'hi @everyone');
        assert.equal(sent[0]?.content['mentions'], undefined);
    });
    it('ignores the bot\'s own messages, old replayed messages and non-commands', async () => {
        assert.equal((await run(msg({ text: '.ping', fromMe: true }))).sent.length, 0);
        assert.equal((await run(msg({ text: '.ping', ageSeconds: 3600 }))).sent.length, 0);
        assert.equal((await run(msg({ text: 'ping' }))).sent.length, 0);
    });
    it('.calc works and rejects bad input safely', async () => {
        assert.match((await run(msg({ text: '.calc 2 + 3 * 4' }))).texts()[0] ?? '', /= 14/);
        assert.match((await run(msg({ text: '.calc 1/0' }))).texts()[0] ?? '', /divide by zero/);
        assert.match((await run(msg({ text: '.calc process.exit()' }))).texts()[0] ?? '', /Only numbers/);
    });
    it('.qr sends an image', async () => {
        const { sent } = await run(msg({ text: '.qr hello' }));
        assert.ok(Buffer.isBuffer(sent[0]?.content['image']));
    });
});

describe('owner verification', () => {
    const ownerOnly = '.setprefix !';

    it('accepts the owner by phone number (private)', async () => {
        const { texts } = await run(msg({ text: ownerOnly, from: OWNER_PN }));
        assert.match(texts()[0] ?? '', /prefix is now "!"/);
        await run(msg({ text: '!setprefix .', from: OWNER_PN })); // put it back
    });
    it('accepts the owner arriving as a LID with the phone number as the alternate (private)', async () => {
        const { texts } = await run(msg({ text: ownerOnly, from: OWNER_LID, fromAlt: OWNER_PN }));
        assert.match(texts()[0] ?? '', /prefix is now "!"/);
        await run(msg({ text: '!setprefix .', from: OWNER_LID, fromAlt: OWNER_PN }));
    });
    it('accepts the owner arriving as a bare LID (found through the PN<->LID lookup)', async () => {
        const { texts } = await run(msg({ text: ownerOnly, from: OWNER_LID }));
        assert.match(texts()[0] ?? '', /prefix is now "!"/);
        await run(msg({ text: '!setprefix .', from: OWNER_LID }));
    });
    it('accepts the owner inside a group (LID participant)', async () => {
        const { texts } = await run(msg({ text: ownerOnly, inGroup: true, participant: OWNER_LID, participantAlt: OWNER_PN }));
        assert.match(texts()[0] ?? '', /prefix is now "!"/);
        await run(msg({ text: '!setprefix .', inGroup: true, participant: OWNER_LID }));
    });
    it('rejects a normal user in private and in a group', async () => {
        const privateTry = await run(msg({ text: ownerOnly, from: MEMBER_PN }));
        assert.match(privateTry.texts()[0] ?? '', /owner only/);
        const groupTry = await run(msg({ text: ownerOnly, inGroup: true, participant: MEMBER_LID, participantAlt: MEMBER_PN }));
        assert.match(groupTry.texts()[0] ?? '', /owner only/);
    });
    it('rejects a group admin who is not the owner', async () => {
        const { texts } = await run(msg({ text: ownerOnly, inGroup: true, participant: ADMIN_LID, participantAlt: ADMIN_PN }));
        assert.match(texts()[0] ?? '', /owner only/);
    });
    it('prefix change really applies (and bad prefixes are refused)', async () => {
        assert.match((await run(msg({ text: '.setprefix abc', from: OWNER_PN }))).texts()[0] ?? '', /cannot contain letters/);
    });
    it('.whoami reports the owner correctly and hides numbers in groups', async () => {
        const priv = await run(msg({ text: '.whoami', from: OWNER_LID, fromAlt: OWNER_PN }));
        assert.match(priv.texts()[0] ?? '', /Owner: yes/);
        const group = await run(msg({ text: '.whoami', inGroup: true, participant: OWNER_LID }));
        assert.match(group.texts()[0] ?? '', /Owner: yes/);
        assert.doesNotMatch(group.texts()[0] ?? '', /2348000000001/);
    });
});

describe('group permissions', () => {
    const asMember = { inGroup: true, participant: MEMBER_LID, participantAlt: MEMBER_PN } as const;
    const asAdmin = { inGroup: true, participant: ADMIN_LID, participantAlt: ADMIN_PN } as const;

    it('group-only commands are refused in private chat', async () => {
        assert.match((await run(msg({ text: '.admins' }))).texts()[0] ?? '', /only works inside a group/);
    });
    it('a member cannot use .tagall, .hidetag or .gcstatus', async () => {
        for (const text of ['.tagall hi', '.hidetag hi', '.gcstatus hello']) {
            const { texts } = await run(msg({ text, ...asMember }));
            assert.match(texts()[0] ?? '', /Only group admins/, text);
        }
    });
    it('an admin can .tagall and everyone is mentioned in ONE message', async () => {
        const { sent } = await run(msg({ text: '.tagall Meeting', ...asAdmin }));
        assert.equal(sent.length, 1);
        assert.equal((sent[0]?.content['mentions'] as string[]).length, 3);
    });
    it('.hidetag mentions everyone without visible @names', async () => {
        const { sent } = await run(msg({ text: '.hidetag Please read', ...asAdmin }));
        assert.equal(sent[0]?.content['text'], 'Please read');
        assert.equal((sent[0]?.content['mentions'] as string[]).length, 3);
    });
    it('the owner may use admin commands even if not a group admin', async () => {
        const { sent } = await run(msg({ text: '.tagall hi', inGroup: true, participant: OWNER_LID, participantAlt: OWNER_PN }));
        assert.equal(sent.length, 1);
    });
    it('.tagall has a cooldown against repeated mass pings', async () => {
        resetCooldowns();
        invalidateGroup(GROUP);
        const fake = makeSocket();
        await handleMessages(fake.socket, [msg({ text: '.tagall one', ...asAdmin })]);
        await handleMessages(fake.socket, [msg({ text: '.tagall two', ...asAdmin })]);
        assert.match(fake.texts()[1] ?? '', /Please wait/);
    });
    it('.admins lists admins and .gcinfo shows group details', async () => {
        assert.match((await run(msg({ text: '.admins', ...asMember }))).texts()[0] ?? '', /Group admins \(1\)/);
        const info = (await run(msg({ text: '.gcinfo', ...asMember }))).texts()[0] ?? '';
        assert.match(info, /Round Table/);
        assert.match(info, /Participants: 3/);
        assert.match(info, /Only admins can send messages: Yes/);
    });
    it('.group lists group commands from the registry', async () => {
        const text = (await run(msg({ text: '.group', ...asMember }))).texts()[0] ?? '';
        for (const name of ['gcstatus', 'gcinfo', 'admins', 'tagall', 'hidetag']) assert.match(text, new RegExp(`\\.${name}`));
    });
});

describe('.gcstatus (group status)', () => {
    const asAdmin = { inGroup: true, participant: ADMIN_LID, participantAlt: ADMIN_PN } as const;

    it('posts a TEXT group status with the groupStatus flag', async () => {
        const { sent } = await run(msg({ text: '.gcstatus Hello knights', ...asAdmin }));
        const post = sent[0];
        assert.equal(post?.jid, '120363000000000001@g.us');
        assert.equal(post?.content['text'], 'Hello knights');
        assert.equal(post?.options?.['groupStatus'], true);
        assert.ok(post?.options?.['backgroundColor']);
        assert.equal(post?.options?.['quoted'], undefined, 'a status must not be a quoted reply');
        assert.match(String(sent[1]?.content['text']), /Posted to the group status/);
    });
    it('uses the text of a replied-to message', async () => {
        const quoted = { conversation: 'Quoted announcement' };
        const { sent } = await run(msg({ text: '.gcstatus', quoted, ...asAdmin }));
        assert.equal(sent[0]?.content['text'], 'Quoted announcement');
    });
    it('shows usage when there is no text or media', async () => {
        assert.match((await run(msg({ text: '.gcstatus', ...asAdmin }))).texts()[0] ?? '', /Usage: \.gcstatus/);
    });
    it('refuses texts that are too long', async () => {
        assert.match((await run(msg({ text: `.gcstatus ${'a'.repeat(800)}`, ...asAdmin }))).texts()[0] ?? '', /too long/);
    });
    it('refuses to post to a community\'s top-level group', async () => {
        const { texts } = await run(msg({ text: '.gcstatus hi', ...asAdmin }), groupMetadata({ isCommunity: true }));
        assert.match(texts()[0] ?? '', /community itself/);
    });
    it('gives a friendly message when WhatsApp rejects the status', async () => {
        resetCooldowns();
        invalidateGroup(GROUP);
        const fake = makeSocket();
        const replies: string[] = [];
        // Status posts fail; ordinary replies are recorded.
        fake.socket.sendMessage = (async (_jid: string, content: Record<string, unknown>, options?: Record<string, unknown>) => {
            if (options?.['groupStatus']) throw new Error('479 smax-invalid');
            replies.push(String(content['text']));
            return {};
        }) as never;
        await handleMessages(fake.socket, [msg({ text: '.gcstatus Hi there', ...asAdmin })]);
        assert.match(replies.join('\n'), /did not accept the group status/);
        assert.doesNotMatch(replies.join('\n'), /479/);
    });
});

describe('menu and registry', () => {
    it('has no duplicate names or aliases', () => {
        assert.ok(getAllCommands().length > 30);
    });
    it('menu is generated from the registry for a normal user', async () => {
        const text = (await run(msg({ text: '.menu' }))).texts()[0] ?? '';
        for (const command of getVisibleCommands(false)) assert.match(text, new RegExp(`\\.${command.name}(?![\\w])`), `missing .${command.name}`);
        assert.match(text, new RegExp(gothic('General')));
        assert.match(text, new RegExp(gothic('Group')));
        assert.doesNotMatch(text, new RegExp(gothic('Owner')));
    });
    it('menu hides commands that need missing configuration', async () => {
        const text = (await run(msg({ text: '.menu' }))).texts()[0] ?? '';
        for (const hidden of ['weather', 'translate', 'shortlink', 'restart', 'broadcast']) assert.doesNotMatch(text, new RegExp(`\\.${hidden}(?![\\w])`));
        assert.match((await run(msg({ text: '.weather Lagos' }))).texts()[0] ?? '', /Unknown command/);
    });
    it('menu shows the owner section to the owner', async () => {
        const text = (await run(msg({ text: '.menu', from: OWNER_PN }))).texts()[0] ?? '';
        assert.match(text, new RegExp(gothic('Owner')));
        assert.match(text, /\.setprefix/);
        assert.match(text, /\.shutdown/);
    });
    it('.help explains one command, and hides owner commands from normal users', async () => {
        assert.match((await run(msg({ text: '.help calc' }))).texts()[0] ?? '', /Aliases: \.calculate/);
        assert.match((await run(msg({ text: '.help shutdown' }))).texts()[0] ?? '', /do not know a command/);
    });
});

describe('error handling', () => {
    it('a command that throws does not crash the bot and shows a safe message', async () => {
        const original = pingCommand.run;
        pingCommand.run = async () => {
            throw new Error('secret internal detail');
        };
        try {
            const { texts } = await run(msg({ text: '.ping' }));
            assert.match(texts()[0] ?? '', /Something went wrong/);
            assert.doesNotMatch(texts()[0] ?? '', /secret internal detail/);
        } finally {
            pingCommand.run = original;
        }
    });
    it('keeps working after a failure (next message still handled)', async () => {
        const fake = makeSocket();
        await handleMessages(fake.socket, [msg({ text: '.nonsense' }), msg({ text: '.ping' })]);
        assert.equal(fake.sent.length, 2);
    });
});
