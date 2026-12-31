import { getIdentityKeys } from '../../core/identity.js';
import { resolveTarget } from '../../core/target.js';
import { getMentionedJids, getQuotedAuthor } from '../../utils/extractMessage.js';
import type { Command } from '../types.js';
import { loadRanking, medal, periodFromArg, periodLabel, plural, share, trackingNote } from './activityShared.js';
import { mentionOf } from '../../core/mentions.js';

export const rankCommand: Command = {
    name: 'rank',
    description: "Your activity rank, or another member's (reply or @mention).",
    category: 'group',
    aliases: ['myrank'],
    usage: '[day|week|month] [reply to or @mention a member]',
    examples: ['{p}rank', '{p}rank month', 'Reply to a member with {p}rank'],
    groupOnly: true,
    cooldownSeconds: 5,
    async run(ctx) {
        const ranking = await loadRanking(ctx, periodFromArg(ctx, ctx.args[0]));

        // No reply/mention = the person is asking about themselves.
        const asksAboutSomeone = Boolean(getQuotedAuthor(ctx.message)) || getMentionedJids(ctx.message).length > 0;
        let identity = ctx.sender;
        let isSelf = true;
        if (asksAboutSomeone) {
            const target = await resolveTarget(ctx, { allowMention: true, usage: '' });
            identity = target.identity;
            isSelf = target.isSelf;
        }

        const keys = getIdentityKeys(identity);
        const entry = ranking.entries.find((e) => e.ids.some((id) => keys.includes(id)));

        // The saved name is used; a tag only when none was saved and it is someone else.
        const tagged = !isSelf && !entry?.name ? await mentionOf(ctx.socket, identity.pn ?? identity.lid ?? identity.jid) : undefined;
        const who = isSelf ? 'You' : entry?.name || tagged?.tag || 'That member';
        const mentions = tagged ? [tagged.jid] : undefined;
        const title = `🏅 *Rank · ${periodLabel(ranking.period)}*`;

        if (!entry) {
            await ctx.reply(`${title}\n\n${who} ${isSelf ? 'have' : 'has'} not sent any messages in this period.${trackingNote(ranking)}`, mentions);
            return;
        }

        await ctx.reply(
            `${title}\n\n${medal(entry.rank)} ${who} ${isSelf ? 'are' : 'is'} *#${entry.rank}* of ${plural(ranking.entries.length, 'active member')}\n💬 ${plural(entry.count, 'message')} (${share(entry.count, ranking.total)} of the group's ${ranking.total})${trackingNote(ranking)}`,
            mentions,
        );
    },
};
