import { audienceOf } from '../../personality/audience.js';
import { say } from '../../personality/lines.js';
import type { Command } from '../types.js';

export const byeCommand: Command = {
    name: 'bye',
    description: 'Say farewell to the knight.',
    category: 'general',
    aliases: ['farewell'],
    cooldownSeconds: 5,
    async run(ctx) {
        await ctx.reply(say('farewell', await audienceOf(ctx), { name: ctx.sender.name }));
    },
};
