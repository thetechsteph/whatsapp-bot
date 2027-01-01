import { config } from '../../config/config.js';
import { italic, mono, panel } from '../../personality/format.js';
import { getPrefix } from '../../config/settings.js';
import { findCommand } from '../index.js';
import type { Command } from '../types.js';

export const helpCommand: Command = {
    name: 'help',
    description: 'Explain how to use commands.',
    category: 'general',
    usage: '[command]',
    examples: ['{p}help', '{p}help sticker'],
    async run(ctx) {
        const prefix = getPrefix();
        const wanted = ctx.args[0]?.replace(prefix, '').toLowerCase();

        // ".help" on its own: general instructions.
        if (!wanted) {
            await ctx.reply(
                panel('Royal guidance', [
                    `Every command begins with ${mono(prefix)}`,
                    `${mono(`${prefix}menu`)} lists what I can do`,
                    `${mono(`${prefix}help <command>`)} explains one command`,
                    'Some commands work by replying to a message or an image',
                    'Group commands work only inside groups',
                    '',
                    italic(config.tagline),
                ]),
            );
            return;
        }

        // ".help sticker": details for one command.
        const command = findCommand(wanted);
        if (!command || (command.ownerOnly && !ctx.isOwner)) {
            await ctx.reply(`I do not know a command called "${wanted}". Try ${prefix}menu.`);
            return;
        }
        await ctx.reply(describe(command, prefix));
    },
};

/** Builds the detailed help text for one command. */
function describe(command: Command, prefix: string): string {
    const lines = [`*${prefix}${command.name}*`, command.description, ''];

    lines.push(`Usage: ${prefix}${command.name}${command.usage ? ` ${command.usage}` : ''}`);
    if (command.aliases?.length) lines.push(`Aliases: ${command.aliases.map((a) => prefix + a).join(', ')}`);
    if (command.examples?.length) lines.push('', 'Examples:', ...command.examples.map((e) => `  ${e.replaceAll('{p}', prefix)}`));

    const rules: string[] = [];
    if (command.ownerOnly) rules.push('owner only');
    if (command.adminOnly) rules.push('group admins only');
    if (command.groupOnly) rules.push('groups only');
    if (command.botAdminRequired) rules.push('bot must be admin');
    if (rules.length) lines.push('', `${rules.join(', ')}`);

    return lines.join('\n');
}
