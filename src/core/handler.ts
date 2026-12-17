import type { WASocket, WAMessage } from '@whiskeysockets/baileys';

import { extractMessageText } from '../utils/extractMessage.js';
import { commands } from '../commands/index.js';
import { config } from '../config/config.js';

export async function handleMessages(
    socket: WASocket,
    messages: WAMessage[]
): Promise<void> {
    for (const message of messages) {
        if (message.key.fromMe) continue;

        const text = extractMessageText(message).trim();

        if (!text.startsWith(config.prefix)) continue;

        const commandName = text
            .slice(config.prefix.length)
            .trim()
            .split(/\s+/)[0]
            ?.toLowerCase();

        if (!commandName) continue;

        const command = commands.find(
    (item) => item.name === commandName
);

if (!command) continue;

await command.execute(socket, message);
    }
}