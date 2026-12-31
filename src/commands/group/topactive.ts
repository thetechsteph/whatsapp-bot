import type { Command } from '../types.js';
import { loadRanking, medal, namesFor, periodFromArg, periodLabel, plural, share, trackingNote } from './activityShared.js';

const SHOWN = 5;

export const topactiveCommand: Command = {
    name: 'topactive',
    description: 'The most active members (top 5).',
    category: 'group',
    aliases: ['mostactive'],
    usage: '[day|week|month]',
    examples: ['{p}topactive', '{p}topactive day'],
    groupOnly: true,
    cooldownSeconds: 5,
    async run(ctx) {
        const ranking = await loadRanking(ctx, periodFromArg(ctx, ctx.args[0]));
        const title = `🔥 *Most active · ${periodLabel(ranking.period)}*`;

        if (ranking.entries.length === 0) {
            await ctx.reply(`${title}\n\nNo messages have been recorded in this period yet.${trackingNote(ranking)}`);
            return;
        }

        const top = ranking.entries.slice(0, SHOWN);
        const { names, mentions } = await namesFor(ctx, top);
        const lines = top.map((e, i) => `${medal(e.rank)} ${names[i]} — ${plural(e.count, 'message')} (${share(e.count, ranking.total)})`);
        await ctx.reply(`${title}\n\n${lines.join('\n')}${trackingNote(ranking)}`, mentions.length ? mentions : undefined);
    },
};
