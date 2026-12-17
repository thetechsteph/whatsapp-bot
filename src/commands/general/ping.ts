import type { BotCommand } from '../types.js';

export const pingCommand: BotCommand = {
    name: 'ping',
    aliases: ['p'],
    description: 'Check if the bot is online.',
    category: 'General',

    async execute(socket, message) {
        const chatId = message.key.remoteJid;

        if (!chatId) return;

        await socket.sendMessage(chatId, {
            text: 'Pong! 🏓'
        });
    }
};