import { getRules } from '../../config/rules.js';
import { formatDate } from '../../utils/format.js';
import type { Command } from '../types.js';

export const rulesCommand: Command = {
    name: 'rules',
    description: "Show this group's rules.",
    category: 'group',
    groupOnly: true,
    cooldownSeconds: 5,
    async run(ctx) {
        const { metadata, senderIsAdmin } = await ctx.group();
        const rules = getRules(ctx.chatId);

        if (!rules) {
            // Only tell people who can fix it how to fix it.
            const hint = senderIsAdmin || ctx.isOwner ? ` Set them with ${ctx.prefix}setrules <text>.` : '';
            await ctx.reply(`📜 No rules have been set for this group yet.${hint}`);
            return;
        }

        const updated = rules.updatedAt ? `\n\n_Last updated: ${formatDate(Math.floor(rules.updatedAt / 1000))}_` : '';
        await ctx.reply(`📜 *Rules of ${metadata.subject}*\n\n${rules.text}${updated}`);
    },
};
