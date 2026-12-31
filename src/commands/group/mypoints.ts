import { getActiveEvent, standings } from '../../config/events.js';
import { getIdentityKeys } from '../../core/identity.js';
import { mentionOf } from '../../core/mentions.js';
import { resolveTarget } from '../../core/target.js';
import { getMentionedJids, getQuotedAuthor } from '../../utils/extractMessage.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';
import { medal, plural } from './activityShared.js';

export const mypointsCommand: Command = {
    name: 'mypoints',
    description: 'Check your score in the active event (admins can check others).',
    category: 'group',
    aliases: ['points'],
    usage: '[reply to or @mention a member]',
    examples: ['{p}mypoints'],
    groupOnly: true,
    cooldownSeconds: 3,
    async run(ctx) {
        const event = getActiveEvent(ctx.chatId);
        if (!event) {
            await ctx.reply(`🎯 There is no active event right now. See past results with ${ctx.prefix}eventhistory.`);
            return;
        }

        const { senderIsAdmin } = await ctx.group();
        let identity = ctx.sender;
        let isSelf = true;

        if (getQuotedAuthor(ctx.message) || getMentionedJids(ctx.message).length > 0) {
            const target = await resolveTarget(ctx, { allowMention: true, usage: '' });
            if (!target.isSelf && !senderIsAdmin && !ctx.isOwner) throw new CommandError('🔒 You can only check your own points. Admins can check other members.');
            identity = target.identity;
            isSelf = target.isSelf;
        }

        const keys = getIdentityKeys(identity);
        const board = standings(event);
        const mine = board.find((s) => s.ids.some((id) => keys.includes(id)));

        const tagged = !isSelf && !mine?.name ? await mentionOf(ctx.socket, identity.pn ?? identity.lid ?? identity.jid) : undefined;
        const who = isSelf ? 'You have' : `${mine?.name || tagged?.tag} has`;
        const mentions = tagged ? [tagged.jid] : undefined;

        if (!mine) {
            await ctx.reply(`🎯 *${event.name}*\n\n${who} no points yet.`, mentions);
            return;
        }
        await ctx.reply(
            `🎯 *${event.name}*\n\n${who} *${mine.points}* point${Math.abs(mine.points) === 1 ? '' : 's'}\n${medal(mine.rank)} Rank #${mine.rank} of ${plural(board.length, 'participant')}\n✅ ${mine.correct} correct · ❌ ${mine.wrong} wrong`,
            mentions,
        );
    },
};
