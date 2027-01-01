import { audienceOf } from '../../personality/audience.js';
import { say } from '../../personality/lines.js';
import type { Command } from '../types.js';

export const pingCommand: Command = {
    name: 'ping',
    description: 'Check whether the bot is responsive.',
    category: 'general',
    async run(ctx) {
        // How long the message took to reach the bot (never negative if clocks differ slightly).
        const sentAt = Number(ctx.message.messageTimestamp ?? 0) * 1000;
        const latency = sentAt ? Math.max(0, Date.now() - sentAt) : undefined;
        const line = say('ping', await audienceOf(ctx), { name: ctx.sender.name });
        await ctx.reply(latency === undefined ? line : `${line} (${latency} ms)`);
    },
};
