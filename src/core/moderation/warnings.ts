/**
 * What happens when a member reaches the warning limit.
 *
 * Nothing is ever removed unless an admin explicitly configured the "kick" action
 * with ".warnconfig action kick". The default is to only announce that the limit was reached.
 */
import type { CommandContext } from '../../commands/types.js';
import { addLog } from '../../config/modlogs.js';
import { clearWarnings, getSettings } from '../../config/moderation.js';
import { invalidateGroup } from '../groups.js';
import { canonicalId, getIdentityKeys } from '../identity.js';
import { jidsOf, mentionOf, mentionsOf } from '../mentions.js';
import type { Target } from '../target.js';
import { logger } from '../../utils/logger.js';

export async function handleThreshold(ctx: CommandContext, target: Target, count: number): Promise<void> {
    const settings = getSettings(ctx.chatId);
    if (count < settings.limit) return;

    const group = await ctx.group();
    const tagged = await mentionOf(ctx.socket, target.participant ?? target.identity.pn ?? target.identity.lid ?? target.identity.jid);
    const targetId = tagged.jid;
    const who = tagged.tag;
    const logBase = {
        by: canonicalId(ctx.sender),
        byName: ctx.sender.name,
        target: canonicalId(target.identity),
        targetName: target.identity.name === 'Unknown' ? '' : target.identity.name,
    };
    addLog(ctx.chatId, { ...logBase, action: 'threshold', detail: `${count}/${settings.limit}, action: ${settings.action}` });

    const reached = `🚨 ${who} has reached the warning limit (${count}/${settings.limit}).`;

    if (settings.action === 'none') {
        await ctx.reply(`${reached}\nNo automatic action is configured, so admins can decide what to do.`, [targetId]);
        return;
    }

    if (settings.action === 'notify') {
        const admins = await mentionsOf(ctx.socket, group.admins);
        await ctx.reply(`${reached}\n📣 Admins: ${admins.map((m) => m.tag).join(' ')}`, [targetId, ...jidsOf(admins)]);
        return;
    }

    // action === 'kick' (explicitly configured). Several safeguards first.
    if (!group.botIsAdmin) {
        addLog(ctx.chatId, { ...logBase, action: 'kick_failed', detail: 'bot is not an admin' });
        await ctx.reply(`${reached}\n⚠️ Removal is configured, but I am not a group admin, so I could not remove them.`, [targetId]);
        return;
    }
    if (!target.participant || target.isAdmin || target.isOwner || target.isBot) {
        addLog(ctx.chatId, { ...logBase, action: 'kick_failed', detail: 'target cannot be removed' });
        await ctx.reply(`${reached}\n⚠️ This member cannot be removed automatically.`, [targetId]);
        return;
    }

    try {
        const results = await ctx.socket.groupParticipantsUpdate(ctx.chatId, [target.participant.id], 'remove');
        if (!results.every((result) => String(result.status) === '200')) throw new Error(`status ${results.map((r) => r.status).join(',')}`);

        clearWarnings(ctx.chatId, getIdentityKeys(target.identity));
        invalidateGroup(ctx.chatId);
        addLog(ctx.chatId, { ...logBase, action: 'kick', detail: `reached ${count}/${settings.limit} warnings` });
        await ctx.reply(`${reached}\n🚪 They have been removed from the group as configured. Their warnings were cleared.`, [targetId]);
    } catch (error) {
        logger.error(`Could not remove a member from ${ctx.chatId}: ${String(error)}`);
        addLog(ctx.chatId, { ...logBase, action: 'kick_failed', detail: 'WhatsApp refused the removal' });
        await ctx.reply(`${reached}\n⚠️ I tried to remove them, but WhatsApp refused. An admin may need to do it manually.`, [targetId]);
    }
}
