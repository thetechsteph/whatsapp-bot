import { config } from '../../config/config.js';
import { getPrefix } from '../../config/settings.js';
import { CATEGORIES } from '../../types/index.js';
import { getVisibleCommands } from '../index.js';
import type { Command } from '../types.js';

/**
 * The menu is built from the registry every time it is requested, so it can
 * never be out of date and never lists a command that is unavailable.
 */
export const menuCommand: Command = {
    name: 'menu',
    description: 'Display all available commands.',
    category: 'general',
    aliases: ['commands'],
    async run(ctx) {
        const prefix = getPrefix();
        const commands = getVisibleCommands(ctx.isOwner);

        const lines: string[] = [`👑 ${config.botName.toUpperCase()}`, '', config.tagline, ''];

        for (const category of CATEGORIES) {
            const inCategory = commands.filter((c) => c.category === category);
            if (inCategory.length === 0) continue; // never show an empty section

            lines.push(`╭── ${category.toUpperCase()}`);
            for (const command of inCategory) lines.push(`│ ${prefix}${command.name}`);
            lines.push('╰────────────', '');
        }

        lines.push(`Send ${prefix}help <command> for details.`);
        await ctx.reply(lines.join('\n'));
    },
};
