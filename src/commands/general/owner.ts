import { config } from '../../config/config.js';
import type { Command } from '../types.js';

export const ownerInfoCommand: Command = {
    name: 'owner',
    description: 'Display owner information.',
    category: 'general',
    async run(ctx) {
        if (!config.ownerNumber) {
            await ctx.reply('👤 No owner has been configured for this bot yet.');
            return;
        }
        await ctx.reply(`👑 Owner: ${config.ownerName}\n📞 Contact: https://wa.me/${config.ownerNumber}`);
    },
};
