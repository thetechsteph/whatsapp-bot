import { setPrefix } from '../../config/settings.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';

export const setprefixCommand: Command = {
    name: 'setprefix',
    description: 'Change the command prefix (saved across restarts).',
    category: 'owner',
    usage: '<new prefix>',
    examples: ['{p}setprefix !'],
    ownerOnly: true,
    minArgs: 1,
    async run(ctx) {
        const next = ctx.args[0] as string;
        try {
            setPrefix(next);
        } catch (error) {
            throw new CommandError(`🔣 ${error instanceof Error ? error.message : 'Invalid prefix.'}`);
        }
        await ctx.reply(`✅ The prefix is now "${next}". Use ${next}menu from now on.`);
    },
};
