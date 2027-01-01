import { frame } from '../../personality/frame.js';
import type { Command } from '../types.js';
import { renderScoreboard, requireActiveEvent } from './eventsShared.js';

export const updateleaderboardCommand: Command = {
    name: 'updateleaderboard',
    description: 'Publish the current event scoreboard to the group. Admins only.',
    category: 'group',
    aliases: ['publishscores'],
    adminOnly: true,
    cooldownSeconds: 10,
    async run(ctx) {
        const event = requireActiveEvent(ctx);
        const { text, mentions } = await renderScoreboard(ctx, event, '*Event leaderboard*');
        // Sent as a normal group message (not a reply), because it is an announcement.
        await ctx.socket.sendMessage(ctx.chatId, { text: frame(text, { tagged: mentions.length > 0 }), ...(mentions.length ? { mentions } : {}) });
    },
};
