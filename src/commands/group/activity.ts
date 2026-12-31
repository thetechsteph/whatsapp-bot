import type { Command } from '../types.js';
import { loadRanking, namesFor, periodFromArg, periodLabel, plural, share, trackingNote } from './activityShared.js';

export const activityCommand: Command = {
    name: 'activity',
    description: 'Group activity statistics and the number of active members.',
    category: 'group',
    aliases: ['stats'],
    usage: '[day|week|month]',
    examples: ['{p}activity', '{p}activity day'],
    groupOnly: true,
    cooldownSeconds: 5,
    async run(ctx) {
        const ranking = await loadRanking(ctx, periodFromArg(ctx, ctx.args[0]));
        const title = `📊 *Group activity · ${periodLabel(ranking.period)}*`;

        if (ranking.entries.length === 0) {
            await ctx.reply(`${title}\n\nNo messages have been recorded in this period yet.${trackingNote(ranking)}`);
            return;
        }

        const active = ranking.entries.length;
        const { names, mentions } = await namesFor(ctx, ranking.entries.slice(0, 1));
        const busiest = ranking.entries[0];

        await ctx.reply(
            [
                title,
                '',
                `💬 Messages: ${ranking.total}`,
                `👥 Active members: ${active} of ${ranking.groupSize} (${share(active, ranking.groupSize)})`,
                `🤫 Silent members: ${Math.max(0, ranking.groupSize - active)}`,
                `📈 Average per active member: ${(ranking.total / active).toFixed(1)}`,
                `🔥 Busiest: ${names[0]} (${plural(busiest?.count ?? 0, 'message')})`,
            ].join('\n') + trackingNote(ranking),
            mentions.length ? mentions : undefined,
        );
    },
};
