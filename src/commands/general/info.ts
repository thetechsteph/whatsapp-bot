import { config } from '../../config/config.js';
import { getPrefix } from '../../config/settings.js';
import { getEmblemPng } from '../../personality/emblem.js';
import { gothic, italic } from '../../personality/format.js';
import { logger } from '../../utils/logger.js';
import { getVisibleCommands } from '../index.js';
import type { Command } from '../types.js';

export const infoCommand: Command = {
    name: 'info',
    description: 'Display bot information.',
    category: 'general',
    aliases: ['about'],
    async run(ctx) {
        const caption = [
            gothic(config.botName),
            italic(config.tagline),
            '',
            config.oath,
            '',
            `Allegiance: ${config.allegiance}`,
            `Version: ${config.version}`,
            `Prefix: ${getPrefix()}`,
            `Commands: ${getVisibleCommands(ctx.isOwner).length}`,
            `${config.project}`,
        ].join('\n');

        // The emblem accompanies the description. If it cannot be drawn, the text alone is still sent.
        try {
            await ctx.send({ image: await getEmblemPng(), caption });
        } catch (error) {
            logger.warn(`Could not send the emblem: ${String(error)}`);
            await ctx.reply(caption);
        }
    },
};
