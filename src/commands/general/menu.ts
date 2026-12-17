import type { WASocket, WAMessage } from '@whiskeysockets/baileys';
import type { BotCommand } from '../types.js';

export function createMenuCommand(
    commands: BotCommand[]
): BotCommand {
    return {
        name: 'menu',
        description: 'Display available commands.',
        category: 'General',

        async execute(socket, message) {
            const chatId = message.key.remoteJid;

            if (!chatId) return;

            const menu = commands
                .map(
                    (command) =>
                        `.${command.name} - ${command.description}`
                )
                .join('\n');

            await socket.sendMessage(chatId, {
                text: `🤖 BOT MENU\n\n${menu}`
            });
        }
    };
}