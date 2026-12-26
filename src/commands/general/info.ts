import { config } from '../../config/config.js';
import { getPrefix } from '../../config/settings.js';
import { getVisibleCommands } from '../index.js';
import type { Command } from '../types.js';

export const infoCommand: Command = {
    name: 'info',
    description: 'Display bot information.',
    category: 'general',
    async run(ctx) {
        await ctx.reply(
            [
                `👑 *${config.botName}*`,
                config.tagline,
                '',
                `📦 Version: ${config.version}`,
                `🔣 Prefix: ${getPrefix()}`,
                `📜 Commands: ${getVisibleCommands(ctx.isOwner).length}`,
                `👤 Owner: ${config.ownerName}`,
                `🛠️ Built with TypeScript + Baileys`,
                `🏷️ ${config.project}`,
            ].join('\n'),
        );
    },
};
