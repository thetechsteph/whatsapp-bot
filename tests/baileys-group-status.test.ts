/**
 * Proves, WITHOUT connecting to WhatsApp, that the Baileys version we depend
 * on really builds a "group status" message when we pass groupStatus: true.
 * This protects us if a Baileys upgrade ever changes that behaviour.
 */
import './setup.js';

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { generateWAMessage } from '@whiskeysockets/baileys';

import { baileysLogger } from '../src/core/baileysLogger.js';
import { GROUP } from './helpers.js';

const common = { logger: baileysLogger, userJid: '2348999999999@s.whatsapp.net', upload: async () => ({}) as never };

describe('Baileys group status support', () => {
    it('wraps a text status in groupStatusMessageV2 and marks it as a group status', async () => {
        const message = await generateWAMessage(GROUP, { text: 'Hello' }, { ...common, groupStatus: true, backgroundColor: '#7B1FA2', font: 1 } as never);
        assert.ok(message.message?.groupStatusMessageV2, 'missing groupStatusMessageV2 wrapper');
        const inner = message.message?.groupStatusMessageV2?.message?.extendedTextMessage;
        assert.equal(inner?.text, 'Hello');
        assert.equal(inner?.contextInfo?.isGroupStatus, true);
        assert.equal((message as { isGroupStatus?: boolean }).isGroupStatus, true);
    });
    it('refuses to send a group status to a private chat', async () => {
        await assert.rejects(generateWAMessage('2348000000002@s.whatsapp.net', { text: 'x' }, { ...common, groupStatus: true } as never), /only be sent to a group/);
    });
});
