import { config } from '../../config/config.js';
import { startedAt } from '../../core/lifecycle.js';
import { formatDuration } from '../../utils/format.js';
import type { Command } from '../types.js';

export const aliveCommand: Command = {
    name: 'alive',
    description: 'Show that the bot is online.',
    category: 'general',
    async run(ctx) {
        await ctx.reply(`👑 ${config.botName} stands ready.\n🟢 Online for ${formatDuration(Date.now() - startedAt)}`);
    },
};
