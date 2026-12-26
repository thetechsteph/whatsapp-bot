import type { Command } from '../types.js';

export const pingCommand: Command = {
    name: 'ping',
    description: 'Check whether the bot is responsive.',
    category: 'general',
    async run(ctx) {
        // How long the message took to reach the bot (never negative if clocks differ slightly).
        const sentAt = Number(ctx.message.messageTimestamp ?? 0) * 1000;
        const latency = sentAt ? Math.max(0, Date.now() - sentAt) : undefined;
        await ctx.reply(`🏓 Pong!${latency === undefined ? '' : ` (${latency} ms)`}`);
    },
};
