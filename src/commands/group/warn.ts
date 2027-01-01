import { addLog } from '../../config/modlogs.js';
import { MAX_REASON_LENGTH, addWarning, findMember, getSettings } from '../../config/moderation.js';
import { canonicalId, getIdentityKeys } from '../../core/identity.js';
import { mentionOf } from '../../core/mentions.js';
import { handleThreshold } from '../../core/moderation/warnings.js';
import { resolveTarget } from '../../core/target.js';
import { getQuotedMessageId } from '../../utils/extractMessage.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';

export const warnCommand: Command = {
    name: 'warn',
    description: 'Warn a member (reply to their message). Admins only.',
    category: 'group',
    tone: 'neutral',
    usage: '[reason]  (reply to the member\'s message)',
    examples: ['Reply to a message with {p}warn', 'Reply to a message with {p}warn Spamming links'],
    adminOnly: true,
    cooldownSeconds: 3,
    async run(ctx) {
        const target = await resolveTarget(ctx, {
            allowMention: false,
            usage: `Reply to the member's message with ${ctx.prefix}warn [reason].`,
        });

        // Only ordinary members can be warned.
        if (!target.participant) throw new CommandError('That person is no longer in this group.');
        if (target.isBot) throw new CommandError('I cannot warn myself.');
        if (target.isSelf) throw new CommandError('You cannot warn yourself.');
        if (target.isOwner) throw new CommandError('The bot owner cannot be warned.');
        if (target.isAdmin) throw new CommandError('Group admins cannot be warned.');

        const reason = ctx.text.trim();
        if (reason.length > MAX_REASON_LENGTH) throw new CommandError(`That reason is too long (max ${MAX_REASON_LENGTH} characters).`);

        // Stops an accidental double warning for the very same message.
        const keys = getIdentityKeys(target.identity);
        const messageId = getQuotedMessageId(ctx.message);
        if (messageId && findMember(ctx.chatId, keys)?.warnings.some((w) => w.messageId === messageId)) {
            throw new CommandError('That message has already been warned.');
        }

        const targetName = target.identity.name === 'Unknown' ? '' : target.identity.name;
        const adminId = canonicalId(ctx.sender);
        const record = addWarning(ctx.chatId, keys, targetName, {
            at: Date.now(),
            by: adminId,
            byName: ctx.sender.name,
            ...(reason ? { reason } : {}),
            ...(messageId ? { messageId } : {}),
        });
        addLog(ctx.chatId, {
            action: 'warn',
            by: adminId,
            byName: ctx.sender.name,
            target: canonicalId(target.identity),
            targetName,
            ...(reason ? { reason } : {}),
        });

        const count = record.warnings.length;
        const { limit } = getSettings(ctx.chatId);
        const member = await mentionOf(ctx.socket, target.participant);

        // The @mention is how the member is notified.
        await ctx.reply(
            [
                `⚠️ ${member.tag} has been warned.`,
                `Reason: ${reason || 'No reason given'}`,
                `Warnings: ${count}/${limit}`,
                `By: ${ctx.sender.name}`,
            ].join('\n'),
            [member.jid],
        );

        await handleThreshold(ctx, target, count);
    },
};
