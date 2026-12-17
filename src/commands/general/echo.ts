import type { BotCommand } from '../types.js';

export const echoCommand: BotCommand = {
    name: 'echo',
    description: 'Repeat the supplied text.',
    category: 'General',

    async execute(socket, message, args) {
        const chatId = message.key.remoteJid;

        if (!chatId) return;

        if (args.length === 0) {
            await socket.sendMessage(chatId, {
                text: 'Please provide some text.'
            });
            return;
        }

        await socket.sendMessage(chatId, {
            text: args.join(' ')
        });
    }
};