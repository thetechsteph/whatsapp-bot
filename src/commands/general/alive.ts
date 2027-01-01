import { startedAt } from '../../core/lifecycle.js';
import { audienceOf } from '../../personality/audience.js';
import { say } from '../../personality/lines.js';
import { formatDuration } from '../../utils/format.js';
import type { Command } from '../types.js';

export const aliveCommand: Command = {
    name: 'alive',
    description: 'Show that the bot is online.',
    category: 'general',
    async run(ctx) {
        const line = say('alive', await audienceOf(ctx), { name: ctx.sender.name });
        await ctx.reply(`${line}\nOnline for ${formatDuration(Date.now() - startedAt)}.`);
    },
};
