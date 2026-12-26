/**
 * Finding and downloading media (images, videos, stickers).
 * Commands can work on media sent WITH the command, or on a message the
 * user REPLIED to - findMedia checks both.
 */
import { downloadMediaMessage, normalizeMessageContent } from '@whiskeysockets/baileys';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';

import { baileysLogger } from '../core/baileysLogger.js';
import { getQuotedMessage } from './extractMessage.js';
import { formatBytes } from './format.js';

export type MediaKind = 'image' | 'video' | 'sticker';

export interface MediaSource {
    kind: MediaKind;
    /** The message that actually carries the media (may be the quoted one). */
    message: WAMessage;
    /** File size in bytes when WhatsApp tells us. */
    size: number;
}

/** Looks at the message itself first, then at the message it replies to. */
export function findMedia(message: WAMessage, kinds: readonly MediaKind[]): MediaSource | undefined {
    for (const candidate of [message, getQuotedMessage(message)]) {
        if (!candidate) continue;
        const content = normalizeMessageContent(candidate.message);
        if (!content) continue;

        if (kinds.includes('image') && content.imageMessage) {
            return { kind: 'image', message: candidate, size: Number(content.imageMessage.fileLength ?? 0) };
        }
        if (kinds.includes('video') && content.videoMessage) {
            return { kind: 'video', message: candidate, size: Number(content.videoMessage.fileLength ?? 0) };
        }
        if (kinds.includes('sticker') && content.stickerMessage) {
            return { kind: 'sticker', message: candidate, size: Number(content.stickerMessage.fileLength ?? 0) };
        }
    }
    return undefined;
}

/** Downloads media into memory, refusing files bigger than maxBytes. */
export async function downloadMedia(socket: WASocket, source: MediaSource, maxBytes: number): Promise<Buffer> {
    if (source.size > maxBytes) {
        throw new Error(`That file is too large (${formatBytes(source.size)}). The limit is ${formatBytes(maxBytes)}.`);
    }

    return downloadMediaMessage(
        source.message,
        'buffer',
        {},
        { logger: baileysLogger, reuploadRequest: socket.updateMediaMessage },
    );
}
