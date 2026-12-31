/**
 * The logic behind ".correct" and ".wrong" (they differ only in the sign of the points).
 */
import { addAward, standings } from '../../config/events.js';
import { getMemberName } from '../../config/activity.js';
import { canonicalId, getIdentityKeys } from '../../core/identity.js';
import { mentionOf } from '../../core/mentions.js';
import { resolveTarget } from '../../core/target.js';
import { getQuotedMessageId } from '../../utils/extractMessage.js';
import type { CommandContext } from '../types.js';
import { CommandError } from '../types.js';
import { requireActiveEvent, signed } from './eventsShared.js';

export async function scoreAnswer(ctx: CommandContext, direction: 1 | -1): Promise<void> {
    const event = requireActiveEvent(ctx);
    const word = direction === 1 ? 'correct' : 'wrong';

    const target = await resolveTarget(ctx, {
        allowMention: false,
        usage: `Reply to the participant's answer with ${ctx.prefix}${word}.`,
    });
    if (!target.participant) throw new CommandError('That person is no longer in this group.');
    if (target.isBot) throw new CommandError('I am not a participant.');
    if (target.isSelf) throw new CommandError('You cannot score your own answer.');

    // Each answer message can only be scored once, so we must know which message it was.
    const messageId = getQuotedMessageId(ctx.message);
    if (!messageId) throw new CommandError("I couldn't tell which message you replied to. Please reply to the answer again.");

    const ids = getIdentityKeys(target.identity);
    const name = getMemberName(ctx.chatId, ids);
    const delta = direction * event.points;

    const result = addAward(ctx.chatId, {
        messageId,
        ids,
        name,
        delta,
        at: Date.now(),
        by: canonicalId(ctx.sender),
        byName: ctx.sender.name,
    });
    if (result === 'already-scored') throw new CommandError('That answer has already been scored.');
    if (result === 'full') throw new CommandError('This event has reached its limit of scored answers. Please end it with .endevent.');
    if (result === 'no-event') throw new CommandError('There is no active event.');

    // Read the total back from the stored awards, so the message always matches the scoreboard.
    const total = standings(event).find((s) => s.ids.some((id) => ids.includes(id)))?.points ?? delta;
    const member = await mentionOf(ctx.socket, target.participant);

    await ctx.reply(
        `${direction === 1 ? '✅' : '❌'} ${member.tag}: ${signed(delta)} point${Math.abs(delta) === 1 ? '' : 's'}\n🎯 ${event.name} — total: *${total}*`,
        [member.jid],
    );
}
