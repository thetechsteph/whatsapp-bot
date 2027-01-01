import './setup.js';

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { audienceOf } from '../src/personality/audience.js';
import { bold, gothic, heading, italic, mono, panel } from '../src/personality/format.js';
import { linesFor, say } from '../src/personality/lines.js';
import type { Audience, Situation } from '../src/personality/lines.js';
import type { CommandContext } from '../src/commands/types.js';

const SITUATIONS: Situation[] = ['greeting', 'farewell', 'knight', 'denied_owner', 'denied_admin', 'denied_group', 'denied_botadmin', 'cooldown', 'unknown', 'error', 'invalid', 'private_mode', 'ping', 'alive', 'owner', 'closing'];
const AUDIENCES: Audience[] = ['empress', 'admin', 'member', 'challenger'];

describe('formatting helpers', () => {
    it('gothic lettering changes only letters', () => {
        assert.equal(gothic('Thek'), '𝕿𝖍𝖊𝖐');
        assert.equal(gothic("A-z, 1's!"), "𝕬-𝖟, 1'𝖘!");
        assert.equal(heading('General'), gothic('General'));
    });

    it('WhatsApp styles and panels', () => {
        assert.equal(bold('x'), '*x*');
        assert.equal(italic('x'), '_x_');
        assert.equal(mono('.menu'), '`.menu`');
        assert.equal(panel('Title', ['a', 'b']), '*Title*\n\na\nb');
    });
});

describe('personality lines', () => {
    it('every situation has lines for every audience (falling back to a sensible tone)', () => {
        for (const situation of SITUATIONS) {
            for (const audience of AUDIENCES) {
                const lines = linesFor(situation, audience);
                assert.ok(lines.length > 0, `${situation}/${audience}`);
                for (const line of lines) assert.ok(line.trim().length > 5, `${situation}/${audience}: "${line}"`);
            }
        }
    });

    it('fills in the placeholders (no raw {braces} ever reach the user)', () => {
        const seen = new Set<string>();
        for (const situation of SITUATIONS) {
            for (const audience of AUDIENCES) {
                for (let i = 0; i < 12; i++) {
                    const line = say(situation, audience, { name: 'Tom', n: 7, prefix: '!', command: 'ping' });
                    assert.doesNotMatch(line, /\{|\}/, `${situation}/${audience}: ${line}`);
                    seen.add(line);
                }
            }
        }
        assert.ok([...seen].some((line) => line.includes('Tom')), 'the sender name is used');
    });

    it('uses varied lines and never repeats the same line twice in a row', () => {
        for (const [situation, audience] of [['greeting', 'member'], ['knight', 'empress'], ['denied_owner', 'challenger'], ['farewell', 'member']] as const) {
            assert.ok(linesFor(situation, audience).length >= 3, `${situation} needs variety`);
            let previous = '';
            const seen = new Set<string>();
            for (let i = 0; i < 60; i++) {
                const line = say(situation, audience, { name: 'Tom' });
                assert.notEqual(line, previous, `${situation}/${audience} repeated`);
                previous = line;
                seen.add(line);
            }
            assert.ok(seen.size >= 3);
        }
    });

    it('speaks to the Empress with titles, and never uses them for others', () => {
        for (const situation of ['greeting', 'farewell', 'knight'] as const) {
            assert.ok(linesFor(situation, 'empress').every((l) => /Majesty|Empress|Thek/.test(l)), situation);
            assert.ok(linesFor(situation, 'member').every((l) => !/Your Majesty/.test(l)), situation);
        }
    });

    it('stays within bounds: no insults, no profanity, nothing cruel', () => {
        const banned = /\b(idiot|stupid|moron|dumb|loser|ugly|useless|pathetic|worthless|shut up|hate you|damn|hell|crap|suck)\b/i;
        for (const situation of SITUATIONS) {
            for (const audience of AUDIENCES) {
                for (const line of linesFor(situation, audience)) assert.doesNotMatch(line, banned, line);
            }
        }
    });

    it('keeps emoji out of the spoken lines (the writing carries the personality)', () => {
        for (const situation of SITUATIONS) {
            for (const audience of AUDIENCES) {
                for (const line of linesFor(situation, audience)) assert.doesNotMatch(line, /\p{Extended_Pictographic}/u, line);
            }
        }
    });
});

describe('audience', () => {
    const ctx = (over: Partial<CommandContext>): CommandContext => ({ isOwner: false, isGroup: false, ...over }) as CommandContext;

    it('the owner is the Empress everywhere', async () => {
        assert.equal(await audienceOf(ctx({ isOwner: true })), 'empress');
        assert.equal(await audienceOf(ctx({ isOwner: true, isGroup: true })), 'empress');
    });

    it('group admins are admins only inside their group; everyone else is a member', async () => {
        const admin = ctx({ isGroup: true, group: async () => ({ senderIsAdmin: true }) as never });
        const member = ctx({ isGroup: true, group: async () => ({ senderIsAdmin: false }) as never });
        assert.equal(await audienceOf(admin), 'admin');
        assert.equal(await audienceOf(member), 'member');
        assert.equal(await audienceOf(ctx({})), 'member', 'private chats have no group admins');
    });

    it('stays neutral if group information cannot be loaded', async () => {
        const broken = ctx({ isGroup: true, group: async () => { throw new Error('no metadata'); } });
        assert.equal(await audienceOf(broken), 'member');
    });
});
