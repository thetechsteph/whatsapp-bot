import { audienceOf } from '../../personality/audience.js';
import { say } from '../../personality/lines.js';
import type { Command } from '../types.js';

export const knightCommand: Command = {
    name: 'knight',
    description: 'Summon the Empress’s knight.',
    category: 'general',
    cooldownSeconds: 5,
    async run(ctx) {
        await ctx.reply(say('knight', await audienceOf(ctx), { name: ctx.sender.name }));
    },
};
