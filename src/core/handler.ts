
import type { WASocket, WAMessage } from '@whiskeysockets/baileys';

import { extractMessageText } from '../utils/extractMessage.js';
import { commands } from '../commands/index.js';
import { config } from '../config/config.js';
import { logger } from '../utils/logger.js';

export async function handleMessages(
    socket: WASocket,
    messages: WAMessage[]
): Promise<void> {
    for (const message of messages) {
        if (message.key.fromMe) continue;

        const text = extractMessageText(message).trim();

        if (!text.startsWith(config.prefix)) continue;

        const parts = text
            .slice(config.prefix.length)
            .trim()
            .split(/\s+/);

        const commandName = parts.shift()?.toLowerCase();

        if (!commandName) continue;

        const args = parts;

        const command = commands.find(
            (item) =>
                item.name === commandName ||
                item.aliases?.includes(commandName)
        );

        if (!command) continue;

        try {
            await command.execute(socket, message, args);
        } catch (error: unknown) {
            const errorMessage =
                error instanceof Error ? error.message : String(error);

            logger.error(
                `Command "${command.name}" failed: ${errorMessage}`
            );
        }
    }
}
