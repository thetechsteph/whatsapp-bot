import { config } from '../../config/config.js';
import { audienceOf } from '../../personality/audience.js';
import { say } from '../../personality/lines.js';
import type { Command } from '../types.js';

export const ownerInfoCommand: Command = {
    name: 'owner',
    description: 'Display owner information.',
    category: 'general',
    async run(ctx) {
        if (!config.ownerNumber) {
            await ctx.reply('No owner has been configured for this bot yet.');
            return;
        }
        const line = say('owner', await audienceOf(ctx), { name: ctx.sender.name });
        await ctx.reply(`${line}\n${config.allegiance}: ${config.ownerName}\nContact: https://wa.me/${config.ownerNumber}`);
    },
};
