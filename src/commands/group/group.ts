import { getVisibleCommands } from '../index.js';
import type { Command } from '../types.js';

/** Lists the group commands straight from the registry, so it never goes stale. */
export const groupHelpCommand: Command = {
    name: 'group',
    description: 'Display available group management commands.',
    category: 'group',
    async run(ctx) {
        const commands = getVisibleCommands(ctx.isOwner).filter((c) => c.category === 'group');

        const lines = commands.map((c) => {
            const note = c.adminOnly ? ' (admins)' : '';
            return `• ${ctx.prefix}${c.name}${note} - ${c.description}`;
        });
        await ctx.reply(`*Group commands*\n\n${lines.join('\n')}`);
    },
};
