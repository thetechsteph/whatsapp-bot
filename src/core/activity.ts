/**
 * Counts group messages for the activity commands.
 *
 * Only a COUNT is kept (see config/activity.ts); the message itself is never read
 * beyond deciding whether it is a real message. Counted: messages from members in
 * groups. Not counted: the bot's own messages, reactions, deletions, edits and group
 * notices (joins, leaves, setting changes), duplicates, and anything outside groups.
 */
import { isJidGroup, normalizeMessageContent } from '@whiskeysockets/baileys';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';

import { flushActivity, recordMessage } from '../config/activity.js';
import { logger } from '../utils/logger.js';
import { getIdentityKeys, resolveSender } from './identity.js';
import { onShutdown } from './lifecycle.js';

/** Save any unsaved counts when the bot shuts down. */
onShutdown(flushActivity);

/** Message types that are not messages a member wrote. */
const NOT_A_MESSAGE = new Set(['messageContextInfo', 'senderKeyDistributionMessage', 'reactionMessage', 'protocolMessage']);

/** Ids of recently counted messages, so a message delivered twice is only counted once. */
const seen = new Set<string>();
const SEEN_LIMIT = 2000;

/** Forgets the duplicate-protection memory (used by the tests). */
export const resetActivityTracker = (): void => seen.clear();

const MAX_AGE_MS = 35 * 24 * 60 * 60 * 1000;

async function countOne(socket: WASocket, message: WAMessage): Promise<void> {
    const groupId = message.key.remoteJid;
    if (!groupId || isJidGroup(groupId) !== true) return;
    if (message.key.fromMe) return; // the bot itself

    // Group notices (someone joined...) and reactions/edits/deletions carry no real message.
    const content = normalizeMessageContent(message.message);
    if (!content || !Object.keys(content).some((key) => !NOT_A_MESSAGE.has(key))) return;

    const at = Number(message.messageTimestamp ?? 0) * 1000 || Date.now();
    if (Date.now() - at > MAX_AGE_MS || at - Date.now() > 24 * 60 * 60 * 1000) return;

    const id = message.key.id;
    if (id) {
        const unique = `${groupId}|${id}`;
        if (seen.has(unique)) return;
        seen.add(unique);
        if (seen.size > SEEN_LIMIT) seen.delete(seen.values().next().value as string);
    }

    const sender = await resolveSender(socket, message);
    recordMessage(groupId, getIdentityKeys(sender), sender.name === 'Unknown' ? '' : sender.name, at);
}

export async function trackMessages(socket: WASocket, messages: WAMessage[]): Promise<void> {
    for (const message of messages) {
        try {
            await countOne(socket, message);
        } catch (error) {
            logger.error(`Activity tracking failed: ${String(error)}`);
        }
    }
}
