import { jidsOf, mentionsOf } from '../../core/mentions.js';
import type { Command } from '../types.js';

export const tagallCommand: Command = {
    name: 'tagall',
    description: 'Mention every member of the group (admins only).',
    category: 'group',
    aliases: ['everyone'],
    usage: '[message]',
    examples: ['{p}tagall Meeting starts now'],
    adminOnly: true,
    cooldownSeconds: 60, // slow on purpose: prevents accidental repeated mass pings
    async run(ctx) {
        const { metadata } = await ctx.group();
        const members = metadata.participants;

        const tagged = await mentionsOf(ctx.socket, members);
        const lines = tagged.map((m) => `• ${m.tag}`);
        const header = ctx.text ? `📣 ${ctx.text}` : '📣 Attention, everyone!';

        // One single message mentioning everybody (never one message per member).
        await ctx.reply(`${header}\n\n${lines.join('\n')}`, jidsOf(tagged));
    },
};
