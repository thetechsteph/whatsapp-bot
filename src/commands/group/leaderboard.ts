import type { Command } from '../types.js';
import { medal, loadRanking, namesFor, periodFromArg, periodLabel, plural, share, trackingNote } from './activityShared.js';

const SHOWN = 10;

export const leaderboardCommand: Command = {
    name: 'leaderboard',
    description: "Group activity rankings (top 10).",
    category: 'group',
    aliases: ['lb'],
    usage: '[day|week|month]',
    examples: ['{p}leaderboard', '{p}leaderboard month'],
    groupOnly: true,
    cooldownSeconds: 5,
    async run(ctx) {
        const ranking = await loadRanking(ctx, periodFromArg(ctx, ctx.args[0]));
        const title = `🏆 *Leaderboard · ${periodLabel(ranking.period)}*`;

        if (ranking.entries.length === 0) {
            await ctx.reply(`${title}\n\nNo messages have been recorded in this period yet.${trackingNote(ranking)}`);
            return;
        }

        const top = ranking.entries.slice(0, SHOWN);
        const { names, mentions } = await namesFor(ctx, top);
        const lines = top.map((e, i) => `${medal(e.rank)} ${names[i]} — ${plural(e.count, 'message')} (${share(e.count, ranking.total)})`);

        await ctx.reply(
            `${title}\n\n${lines.join('\n')}\n\n💬 Total: ${plural(ranking.total, 'message')} · 👥 ${ranking.entries.length} active${trackingNote(ranking)}`,
            mentions.length ? mentions : undefined,
        );
    },
};
