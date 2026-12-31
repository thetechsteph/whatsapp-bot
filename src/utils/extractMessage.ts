/**
 * Helpers that read useful things out of a raw WhatsApp message.
 * Raw messages are deeply nested (disappearing-message wrappers, view-once
 * wrappers, ...), so we always "normalize" first to peel those off.
 */
import { normalizeMessageContent } from '@whiskeysockets/baileys';
import type { WAMessage, proto } from '@whiskeysockets/baileys';

/** The text of a message: plain text, or the caption of an image/video/document. */
export function extractMessageText(message: WAMessage): string {
    const content = normalizeMessageContent(message.message);
    if (!content) return '';

    return (
        content.conversation ??
        content.extendedTextMessage?.text ??
        content.imageMessage?.caption ??
        content.videoMessage?.caption ??
        content.documentMessage?.caption ??
        ''
    );
}

/** The "context info" holds replies (quoted messages) and mentions. */
function getContextInfo(message: WAMessage): proto.IContextInfo | undefined {
    const content = normalizeMessageContent(message.message);
    if (!content) return undefined;

    for (const value of Object.values(content)) {
        if (value && typeof value === 'object' && 'contextInfo' in value && value.contextInfo) {
            return value.contextInfo as proto.IContextInfo;
        }
    }
    return undefined;
}

/**
 * If the user replied to another message, rebuild that message so it can be
 * read or downloaded like a normal one. Returns undefined when it is not a reply.
 */
export function getQuotedMessage(message: WAMessage): WAMessage | undefined {
    const context = getContextInfo(message);
    if (!context?.quotedMessage) return undefined;

    return {
        key: {
            remoteJid: message.key.remoteJid ?? null,
            id: context.stanzaId ?? null,
            participant: context.participant ?? null,
            fromMe: false,
        },
        message: context.quotedMessage,
    };
}

/** Text of the replied-to message, or '' when not replying. */
export function getQuotedText(message: WAMessage): string {
    const quoted = getQuotedMessage(message);
    return quoted ? extractMessageText(quoted) : '';
}

/**
 * Who wrote the message that was replied to? (undefined when not a reply.)
 * This still works when the quoted message itself was deleted, because WhatsApp
 * keeps the author in the reply's context info.
 */
export function getQuotedAuthor(message: WAMessage): string | undefined {
    return getContextInfo(message)?.participant ?? undefined;
}

/** The id of the message that was replied to (undefined when not a reply). */
export function getQuotedMessageId(message: WAMessage): string | undefined {
    return getContextInfo(message)?.stanzaId ?? undefined;
}

/** JIDs of everyone @mentioned in the message. */
export function getMentionedJids(message: WAMessage): string[] {
    return getContextInfo(message)?.mentionedJid ?? [];
}

/** True if the message is a reply to another message. */
export function isReply(message: WAMessage): boolean {
    return Boolean(getContextInfo(message)?.stanzaId);
}
