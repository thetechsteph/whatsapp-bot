import type { WAMessage } from '@whiskeysockets/baileys';
import { extractMessageText } from '../utils/extractMessage.js';

export function handleMessages(messages: WAMessage[]): void {
    for (const message of messages) {
        if (message.key.fromMe) continue;

        const text = extractMessageText(message);

        if (!text) continue;

        console.log('Incoming message:', text);
    }
}