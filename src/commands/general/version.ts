import { config } from '../../config/config.js';
import type { Command } from '../types.js';

export const versionCommand: Command = {
    name: 'version',
    description: 'Show the current version.',
    category: 'general',
    async run(ctx) {
        await ctx.reply(`📦 ${config.shortName} v${config.version}`);
    },
};
