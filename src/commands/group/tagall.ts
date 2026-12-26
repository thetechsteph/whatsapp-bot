import { userPart } from '../../core/identity.js';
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

        const lines = members.map((member) => `• @${userPart(member.id)}`);
        const header = ctx.text ? `📣 ${ctx.text}` : '📣 Attention, everyone!';

        // One single message mentioning everybody (never one message per member).
        await ctx.reply(`${header}\n\n${lines.join('\n')}`, members.map((m) => m.id));
    },
};
