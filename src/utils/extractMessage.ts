import type { WAMessage } from '@whiskeysockets/baileys';

export function extractMessageText(message: WAMessage): string {
    const content = message.message;

    if (!content) return '';

    return (
        content.conversation ??
        content.extendedTextMessage?.text ??
        content.imageMessage?.caption ??
        content.videoMessage?.caption ??
        ''
    );
}