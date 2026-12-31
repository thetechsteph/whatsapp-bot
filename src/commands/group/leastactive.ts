import type { Command } from '../types.js';
import { loadRanking, namesFor, periodFromArg, periodLabel, plural, trackingNote } from './activityShared.js';

const SHOWN = 5;

export const leastactiveCommand: Command = {
    name: 'leastactive',
    description: 'The least active members who still spoke in the period (bottom 5).',
    category: 'group',
    usage: '[day|week|month]',
    examples: ['{p}leastactive', '{p}leastactive month'],
    groupOnly: true,
    cooldownSeconds: 5,
    async run(ctx) {
        const ranking = await loadRanking(ctx, periodFromArg(ctx, ctx.args[0]));
        const title = `😴 *Least active · ${periodLabel(ranking.period)}*`;

        if (ranking.entries.length === 0) {
            await ctx.reply(`${title}\n\nNo messages have been recorded in this period yet.${trackingNote(ranking)}`);
            return;
        }

        // Quietest first. Members with no messages at all are counted in the .activity command.
        const bottom = [...ranking.entries].reverse().slice(0, SHOWN);
        const { names, mentions } = await namesFor(ctx, bottom);
        const lines = bottom.map((e, i) => `• ${names[i]} — ${plural(e.count, 'message')}`);
        const silent = ranking.groupSize - ranking.entries.length;

        await ctx.reply(
            `${title}\n_Only members who sent at least one message._\n\n${lines.join('\n')}\n\n🤫 ${plural(Math.max(0, silent), 'member')} sent nothing (see ${ctx.prefix}activity)${trackingNote(ranking)}`,
            mentions.length ? mentions : undefined,
        );
    },
};
