import { getActiveEvent, getEventById, getHistory, standings } from '../../config/events.js';
import { formatDateTime } from '../../utils/format.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';
import { plural } from './activityShared.js';
import { renderScoreboard, standingNames } from './eventsShared.js';

/** How many past events the list shows. */
const LISTED = 10;

export const eventhistoryCommand: Command = {
    name: 'eventhistory',
    description: 'View past events and their results.',
    category: 'group',
    aliases: ['events'],
    usage: '[event number]',
    examples: ['{p}eventhistory', '{p}eventhistory 2'],
    groupOnly: true,
    cooldownSeconds: 5,
    async run(ctx) {
        // ".eventhistory 2": the full results of one past event.
        if (ctx.args[0]) {
            const id = Number(ctx.args[0].replace('#', ''));
            if (!Number.isInteger(id) || id < 1) throw new CommandError(`Use ${ctx.prefix}eventhistory to list events, or ${ctx.prefix}eventhistory <number>.`);

            const event = getEventById(ctx.chatId, id);
            if (!event) throw new CommandError(`There is no event #${id} in this group's history.`);
            if (event.status === 'active') throw new CommandError(`Event #${id} is still running. Use ${ctx.prefix}mypoints to see your score.`);

            const { text, mentions } = await renderScoreboard(ctx, event, `📜 *Event #${event.id} — final results*`);
            await ctx.reply(`${text}\n\n🕒 ${formatDateTime(event.endedAt ?? event.createdAt)}`, mentions.length ? mentions : undefined);
            return;
        }

        const history = getHistory(ctx.chatId);
        const running = getActiveEvent(ctx.chatId);
        const runningNote = running ? `\n\n▶️ Currently running: *${running.name}*` : '';

        if (history.length === 0) {
            await ctx.reply(`📜 No events have finished in this group yet.${runningNote}`);
            return;
        }

        const shown = history.slice(0, LISTED);
        const winners = shown.map((event) => standings(event).filter((s) => s.rank === 1 && s.points > 0));
        const named = await Promise.all(winners.map((w) => standingNames(ctx, w)));

        const lines = shown.map((event, i) => {
            const board = standings(event);
            const winner = winners[i]?.length ? `🥇 ${named[i]?.names.join(', ')} (${winners[i]?.[0]?.points} pts)` : 'no winner';
            return `*#${event.id}* ${event.name} · ${formatDateTime(event.endedAt ?? event.createdAt)}\n   ${plural(board.length, 'participant')} · ${winner}`;
        });

        await ctx.reply(
            `📜 *Past events (${history.length})*\n\n${lines.join('\n\n')}${history.length > LISTED ? `\n\n…and ${history.length - LISTED} older` : ''}${runningNote}\n\nDetails: ${ctx.prefix}eventhistory <number>`,
            named.flatMap((n) => n.mentions).length ? named.flatMap((n) => n.mentions) : undefined,
        );
    },
};
