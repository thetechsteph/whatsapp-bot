import { RESTART_EXIT_CODE, config } from '../../config/config.js';
import { shutdown } from '../../core/lifecycle.js';
import type { Command } from '../types.js';

/**
 * A program cannot truly restart itself - it can only exit and rely on a
 * "supervisor" (pm2, systemd, Docker restart policy) to start it again.
 * So this command is hidden unless RESTART_ENABLED=true in .env.
 */
export const restartCommand: Command = {
    name: 'restart',
    description: 'Restart the bot (needs a process manager).',
    category: 'owner',
    ownerOnly: true,
    needsConfig: 'Set RESTART_ENABLED=true and run under pm2/systemd/Docker',
    isAvailable: () => config.restartEnabled,
    async run(ctx) {
        await ctx.reply('🔄 Restarting... I will be back shortly.');
        await shutdown(RESTART_EXIT_CODE, 'owner restart');
    },
};
