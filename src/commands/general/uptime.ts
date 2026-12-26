import { startedAt } from '../../core/lifecycle.js';
import { formatDuration } from '../../utils/format.js';
import type { Command } from '../types.js';

export const uptimeCommand: Command = {
    name: 'uptime',
    description: 'Show how long the bot has been running.',
    category: 'general',
    async run(ctx) {
        await ctx.reply(`⏱️ Uptime: ${formatDuration(Date.now() - startedAt)}`);
    },
};
