import { addLog } from '../../config/modlogs.js';
import { clearWarnings } from '../../config/moderation.js';
import { canonicalId, getIdentityKeys } from '../../core/identity.js';
import { mentionOf } from '../../core/mentions.js';
import { resolveTarget } from '../../core/target.js';
import type { Command } from '../types.js';

export const resetwarningsCommand: Command = {
    name: 'resetwarnings',
    description: "Reset a member's warnings. Admins only.",
    category: 'group',
    tone: 'neutral',
    aliases: ['resetwarns', 'clearwarnings'],
    usage: '(reply to or @mention a member)',
    examples: ['Reply to a member with {p}resetwarnings'],
    adminOnly: true,
    cooldownSeconds: 3,
    async run(ctx) {
        const target = await resolveTarget(ctx, {
            allowMention: true,
            usage: `Reply to a member's message (or @mention them) with ${ctx.prefix}resetwarnings.`,
        });

        const tagged = await mentionOf(ctx.socket, target.participant ?? target.identity.pn ?? target.identity.lid ?? target.identity.jid);
        const who = tagged.tag;
        const mention = [tagged.jid];

        const cleared = clearWarnings(ctx.chatId, getIdentityKeys(target.identity));
        if (cleared === 0) {
            await ctx.reply(`✅ ${who} has no warnings to reset.`, mention);
            return;
        }

        addLog(ctx.chatId, {
            action: 'reset',
            by: canonicalId(ctx.sender),
            byName: ctx.sender.name,
            target: canonicalId(target.identity),
            targetName: target.identity.name === 'Unknown' ? '' : target.identity.name,
            detail: `${cleared} warning(s) cleared`,
        });
        await ctx.reply(`✅ Warnings reset for ${who} (${cleared} cleared).\nReset by: ${ctx.sender.name}`, mention);
    },
};
