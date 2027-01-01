import { config } from '../../config/config.js';
import { getPrefix } from '../../config/settings.js';
import { audienceOf } from '../../personality/audience.js';
import { RULE, gothic, heading, italic, mono, shortDescription } from '../../personality/format.js';
import { say } from '../../personality/lines.js';
import { CATEGORIES } from '../../types/index.js';
import type { CommandCategory } from '../../types/index.js';
import { getVisibleCommands } from '../index.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';

/** Commands per row in the overview. */
const ROW_SIZE = 6;

const title = (name: string): string => heading(name.charAt(0).toUpperCase() + name.slice(1));

/**
 * The menu is built from the command registry every time it is requested, so it can never be
 * out of date and never lists a command that is unavailable.
 *   .menu            - the overview: every category with its commands
 *   .menu <category> - that category, one line per command with a short description
 */
export const menuCommand: Command = {
    name: 'menu',
    description: 'Display all available commands.',
    category: 'general',
    aliases: ['commands'],
    usage: '[category]',
    examples: ['{p}menu', '{p}menu group'],
    async run(ctx) {
        const prefix = getPrefix();
        const commands = getVisibleCommands(ctx.isOwner);
        const available = CATEGORIES.filter((category) => commands.some((c) => c.category === category));
        const closing = italic(say('closing', await audienceOf(ctx), { name: ctx.sender.name }));

        // ".menu group": the details of one category.
        const wanted = ctx.args[0]?.toLowerCase().replace(prefix, '');
        if (wanted) {
            const category = available.find((c) => c.startsWith(wanted)) as CommandCategory | undefined;
            if (!category) {
                throw new CommandError(`There is no category called "${wanted}". Categories: ${available.join(', ')}.`);
            }
            const lines = commands
                .filter((c) => c.category === category)
                .map((c) => `${mono(prefix + c.name)}  ${shortDescription(c.description)}`);
            await ctx.reply([title(category), '', ...lines, '', `Details: ${mono(`${prefix}help <command>`)}`, '', closing].join('\n'));
            return;
        }

        // ".menu": the overview.
        // Commands are shown in tidy rows of six so long categories stay readable.
        const rows = (names: string[]): string[] =>
            Array.from({ length: Math.ceil(names.length / ROW_SIZE) }, (_, i) => names.slice(i * ROW_SIZE, (i + 1) * ROW_SIZE).join(' · '));
        const sections = available.flatMap((category) => [
            title(category),
            ...rows(commands.filter((c) => c.category === category).map((c) => prefix + c.name)),
            '',
        ]);

        await ctx.reply(
            [
                gothic(config.botName),
                italic(config.tagline),
                '',
                config.oath,
                '',
                RULE,
                '',
                ...sections,
                RULE,
                `${mono(`${prefix}menu <category>`)} for descriptions, ${mono(`${prefix}help <command>`)} for details.`,
                '',
                closing,
            ].join('\n'),
        );
    },
};
