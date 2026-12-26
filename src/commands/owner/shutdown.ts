import { shutdown } from '../../core/lifecycle.js';
import type { Command } from '../types.js';

export const shutdownCommand: Command = {
    name: 'shutdown',
    description: 'Shut the bot down gracefully.',
    category: 'owner',
    ownerOnly: true,
    async run(ctx) {
        await ctx.reply('🌙 The Knight is retiring for now. Goodbye!');
        await shutdown(0, 'owner command');
    },
};
