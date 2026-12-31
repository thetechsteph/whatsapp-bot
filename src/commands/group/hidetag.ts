import { jidsOf, mentionsOf } from '../../core/mentions.js';
import { getQuotedText } from '../../utils/extractMessage.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';

export const hidetagCommand: Command = {
    name: 'hidetag',
    description: 'Notify everyone without showing a list of names (admins only).',
    category: 'group',
    aliases: ['announce'],
    usage: '<message>',
    examples: ['{p}hidetag Please read the pinned message'],
    adminOnly: true,
    cooldownSeconds: 60,
    async run(ctx) {
        const text = (ctx.text || getQuotedText(ctx.message)).trim();
        if (!text) throw new CommandError(`Usage: ${ctx.prefix}hidetag <message>`);

        const { metadata } = await ctx.group();

        // The mentions list pings everyone, but the text contains no @names, so it looks clean.
        await ctx.socket.sendMessage(ctx.chatId, { text, mentions: jidsOf(await mentionsOf(ctx.socket, metadata.participants)) });
    },
};
