import './setup.js';

import assert from 'node:assert/strict';
import { unframe } from '../src/personality/frame.js';
import { describe, it } from 'node:test';

import type { WASocket } from '@whiskeysockets/baileys';

import { mentionOf, mentionsOf } from '../src/core/mentions.js';
import { invalidateGroup } from '../src/core/groups.js';
import { handleMessages, resetCooldowns } from '../src/core/handler.js';
import { ADMIN_LID, ADMIN_PN, GROUP, MEMBER_LID, MEMBER_PN, OWNER_LID, OWNER_PN, groupMetadata, makeSocket, msg } from './helpers.js';

const asAdmin = { inGroup: true, participant: ADMIN_LID, participantAlt: ADMIN_PN } as const;

describe('tagging people by phone number', () => {
    it('uses the phone number the group lists for a member', async () => {
        const { socket } = makeSocket();
        const m = await mentionOf(socket, { id: MEMBER_LID, lid: MEMBER_LID, phoneNumber: MEMBER_PN });
        assert.deepEqual(m, { jid: MEMBER_PN, tag: '@2348000000002' });
    });

    it('looks the phone number up when only a LID is known', async () => {
        const { socket } = makeSocket();
        assert.deepEqual(await mentionOf(socket, OWNER_LID), { jid: OWNER_PN, tag: '@2348000000001' });
        assert.deepEqual((await mentionsOf(socket, [ADMIN_LID, MEMBER_LID])).map((m) => m.jid), [ADMIN_PN, MEMBER_PN]);
    });

    it('keeps phone numbers as they are (and drops device suffixes)', async () => {
        const { socket } = makeSocket();
        assert.deepEqual(await mentionOf(socket, '2348000000009:7@s.whatsapp.net'), { jid: '2348000000009@s.whatsapp.net', tag: '@2348000000009' });
    });

    it('falls back to the LID only when no phone number can be found', async () => {
        const { socket } = makeSocket();
        assert.deepEqual(await mentionOf(socket, '5550000@lid'), { jid: '5550000@lid', tag: '@5550000' });
        const broken = { signalRepository: { lidMapping: { getPNForLID: async () => { throw new Error('lookup failed'); } } } } as unknown as WASocket;
        assert.equal((await mentionOf(broken, '5550000@lid')).jid, '5550000@lid');
    });

    it('.tagall and .hidetag mention everyone by phone number in a group that uses LIDs', async () => {
        resetCooldowns();
        invalidateGroup(GROUP);
        const all = makeSocket(groupMetadata());
        await handleMessages(all.socket, [msg({ text: '.tagall Meeting', ...asAdmin })]);
        const tagall = all.sent[0];
        assert.deepEqual(tagall?.content['mentions'], [ADMIN_PN, MEMBER_PN, OWNER_PN]);
        for (const number of ['2348000000003', '2348000000002', '2348000000001']) assert.match(String(tagall?.content['text']), new RegExp(`@${number}`));
        assert.doesNotMatch(String(tagall?.content['text']), /@777000/, 'no LID digits in the visible text');

        resetCooldowns();
        const hidden = makeSocket(groupMetadata());
        await handleMessages(hidden.socket, [msg({ text: '.hidetag Read this', ...asAdmin })]);
        assert.deepEqual(hidden.sent[0]?.content['mentions'], [ADMIN_PN, MEMBER_PN, OWNER_PN]);
    });

    it('the visible @text always matches the id in the mentions list', async () => {
        resetCooldowns();
        const { sent, socket } = makeSocket();
        await handleMessages(socket, [msg({ text: '.admins', ...asAdmin })]);
        const text = unframe(String(sent[0]?.content['text']));
        for (const jid of sent[0]?.content['mentions'] as string[]) assert.ok(text.includes(`@${jid.split('@')[0]}`), jid);
    });
});
