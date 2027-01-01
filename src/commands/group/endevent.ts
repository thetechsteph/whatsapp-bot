import { endActiveEvent } from '../../config/events.js';
import { formatDateTime } from '../../utils/format.js';
import { frame } from '../../personality/frame.js';
import type { Command } from '../types.js';
import { renderScoreboard, requireActiveEvent } from './eventsShared.js';

export const endeventCommand: Command = {
    name: 'endevent',
    description: 'End the active event and save its final results. Admins only.',
    category: 'group',
    adminOnly: true,
    cooldownSeconds: 5,
    async run(ctx) {
        requireActiveEvent(ctx);
        // Ending freezes the scores: from now on nothing can change them.
        const event = endActiveEvent(ctx.chatId);
        if (!event) return;

        const { text, mentions } = await renderScoreboard(ctx, event, '*Event ended — final results*');
        await ctx.socket.sendMessage(ctx.chatId, {
            text: frame(`${text}\n\n${formatDateTime(event.endedAt ?? Date.now())}\nResults are saved. See ${ctx.prefix}eventhistory.`, { tagged: mentions.length > 0 }),
            ...(mentions.length ? { mentions } : {}),
        });
    },
};
