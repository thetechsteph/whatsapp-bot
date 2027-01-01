import { findMember, getSettings } from '../../config/moderation.js';
import { getIdentityKeys } from '../../core/identity.js';
import { mentionOf } from '../../core/mentions.js';
import { resolveTarget } from '../../core/target.js';
import { formatDateTime } from '../../utils/format.js';
import { getMentionedJids, getQuotedAuthor } from '../../utils/extractMessage.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';

/** How many history lines are shown. */
const HISTORY_LINES = 10;

export const warningsCommand: Command = {
    name: 'warnings',
    description: 'Check warnings. Members see their own; admins can check anyone.',
    category: 'group',
    tone: 'neutral',
    aliases: ['warns'],
    usage: '[reply to or @mention a member]',
    examples: ['{p}warnings', 'Reply to a member with {p}warnings (admins)'],
    groupOnly: true,
    cooldownSeconds: 5,
    async run(ctx) {
        const { senderIsAdmin } = await ctx.group();
        const privileged = senderIsAdmin || ctx.isOwner;

        // No reply/mention = the person is checking themselves.
        const asksAboutSomeone = Boolean(getQuotedAuthor(ctx.message)) || getMentionedJids(ctx.message).length > 0;
        let identity = ctx.sender;
        let isSelf = true;

        if (asksAboutSomeone) {
            const target = await resolveTarget(ctx, { allowMention: true, usage: '' });
            if (!target.isSelf && !privileged) throw new CommandError('You can only check your own warnings. Admins can check other members.');
            identity = target.identity;
            isSelf = target.isSelf;
        }

        const { limit } = getSettings(ctx.chatId);
        const record = findMember(ctx.chatId, getIdentityKeys(identity));
        const count = record?.warnings.length ?? 0;
        // A saved name is used; a tag (which notifies) is only a fallback when no name was saved.
        const tagged = !isSelf && !record?.name ? await mentionOf(ctx.socket, identity.pn ?? identity.lid ?? identity.jid) : undefined;
        const who = isSelf ? 'You have' : `${record?.name || tagged?.tag} has`;
        const mentions = tagged ? [tagged.jid] : undefined;

        if (!record || count === 0) {
            await ctx.reply(`✅ ${who} no warnings. (0/${limit})`, mentions);
            return;
        }

        const history = record.warnings.slice(-HISTORY_LINES).map((w, i, shown) => {
            const number = count - shown.length + i + 1;
            const by = privileged ? ` (by ${w.byName || 'an admin'})` : '';
            return `${number}. ${formatDateTime(w.at)} — ${w.reason ?? 'No reason given'}${by}`;
        });
        const more = count > HISTORY_LINES ? `\n…and ${count - HISTORY_LINES} earlier` : '';

        await ctx.reply(`⚠️ ${who} *${count}/${limit}* warnings.\n\n${history.join('\n')}${more}`, mentions);
    },
};
