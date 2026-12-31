/**
 * Connects the detector to real group messages.
 *
 * What it does for each incoming group message (only in groups where an admin turned
 * detection on with ".warnconfig detection on"):
 *   1. skips the bot's own messages, old replayed messages, admins and the owner
 *   2. asks the detector for a verdict
 *   3. if the verdict is medium/high, adds a FLAG for admins to review
 * It never warns, removes or otherwise punishes anyone.
 */
import { isJidGroup, normalizeMessageContent, proto } from '@whiskeysockets/baileys';
import type { WAMessage, WAMessageKey, WASocket } from '@whiskeysockets/baileys';

import { addFlag, EXCERPT_LENGTH, markMessageDeleted } from '../../config/flags.js';
import { getSettings, isDetectionEnabled } from '../../config/moderation.js';
import { getPrefix } from '../../config/settings.js';
import { extractMessageText, getMentionedJids, getQuotedAuthor } from '../../utils/extractMessage.js';
import { logger } from '../../utils/logger.js';
import { loadGroupContext } from '../groups.js';
import { canonicalId, userPart } from '../identity.js';
import { startedAt } from '../lifecycle.js';
import { isOwner } from '../owner.js';
import { resolveSender } from '../identity.js';
import { analyze, resetDetector } from './detector.js';

/** Messages older than this (relative to startup) are replays, not new activity. */
const STALE_GRACE_MS = 30_000;
/** The same person is not flagged again for the same kind of behaviour within this time. */
const DEDUPE_MS = 5 * 60_000;
/** At most one "a message was flagged" notice per group in this time. */
const ALERT_INTERVAL_MS = 2 * 60_000;

const recentFlags = new Map<string, number>();
const lastAlert = new Map<string, number>();

/** Clears the detector's memory and the dedupe timers (used by the tests). */
export function resetInspectState(): void {
    resetDetector();
    recentFlags.clear();
    lastAlert.clear();
}

/** Message types that carry no content of their own (reactions, key exchanges, edits...). */
const NON_CONTENT = new Set(['messageContextInfo', 'senderKeyDistributionMessage', 'reactionMessage', 'protocolMessage']);

/** A sender deleted messages: wipe the stored excerpts of any flags about them. */
export function markDeletedMessages(keys: WAMessageKey[]): void {
    for (const key of keys) {
        if (key.remoteJid && key.id && isJidGroup(key.remoteJid)) markMessageDeleted(key.remoteJid, key.id);
    }
}

async function inspectOne(socket: WASocket, message: WAMessage): Promise<void> {
    const groupId = message.key.remoteJid;
    if (!groupId || isJidGroup(groupId) !== true) return;

    const content = normalizeMessageContent(message.message);

    // A deletion notice: wipe any stored excerpt (this applies even if detection is off).
    const protocol = content?.protocolMessage;
    if (protocol) {
        if (protocol.type === proto.Message.ProtocolMessage.Type.REVOKE && protocol.key?.id) markMessageDeleted(groupId, protocol.key.id);
        return;
    }

    if (message.key.fromMe) return; // the bot's own messages are never inspected
    if (!isDetectionEnabled(groupId)) return; // opt-in per group

    if (!content || !Object.keys(content).some((key) => !NON_CONTENT.has(key))) return;

    const at = Number(message.messageTimestamp ?? 0) * 1000 || Date.now();
    if (at < startedAt - STALE_GRACE_MS) return;

    // Admins and the bot owner are not inspected.
    const sender = await resolveSender(socket, message);
    if (await isOwner(socket, sender)) return;
    if ((await loadGroupContext(socket, groupId, sender)).senderIsAdmin) return;

    const text = extractMessageText(message);
    const mentions = getMentionedJids(message);
    const target = getQuotedAuthor(message) ?? mentions[0];
    const senderId = canonicalId(sender);

    const verdict = analyze({
        groupId,
        sender: senderId,
        at,
        text,
        isCommand: text.trim().startsWith(getPrefix()),
        mentionCount: mentions.length,
        ...(target ? { target: userPart(target) ?? target } : {}),
    });
    if (verdict.severity !== 'medium' && verdict.severity !== 'high') return;

    // Do not flood the review queue with the same behaviour from the same person.
    const key = `${groupId}|${senderId}|${[...verdict.kinds].sort().join(',')}`;
    if (at - (recentFlags.get(key) ?? 0) < DEDUPE_MS) return;
    recentFlags.set(key, at);
    if (recentFlags.size > 2000) recentFlags.delete(recentFlags.keys().next().value as string);

    const excerpt = text.replace(/\s+/g, ' ').trim().slice(0, EXCERPT_LENGTH);
    addFlag(groupId, {
        at,
        sender: senderId,
        senderName: sender.name === 'Unknown' ? '' : sender.name,
        messageId: message.key.id ?? '',
        severity: verdict.severity,
        signals: verdict.signals,
        ...(excerpt ? { excerpt } : {}),
    });
    logger.info(`Flagged a message in ${groupId} for review (${verdict.severity}: ${verdict.kinds.join(', ')})`);

    // Optional, off by default: a short notice so admins know to look.
    if (getSettings(groupId).alerts && at - (lastAlert.get(groupId) ?? 0) >= ALERT_INTERVAL_MS) {
        lastAlert.set(groupId, at);
        await socket.sendMessage(groupId, { text: `🔎 A message was flagged for admin review. Admins: send ${getPrefix()}flags to see it.` });
    }
}

export async function inspectMessages(socket: WASocket, messages: WAMessage[]): Promise<void> {
    for (const message of messages) {
        try {
            await inspectOne(socket, message);
        } catch (error) {
            logger.error(`Moderation check failed: ${String(error)}`);
        }
    }
}
