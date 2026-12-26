import { userPart } from '../../core/identity.js';
import type { Command } from '../types.js';

/**
 * Shows how the bot identifies YOU. Useful when owner verification is not
 * working. In groups it hides the numbers so nobody's phone number is
 * revealed to the whole group.
 */
export const whoamiCommand: Command = {
    name: 'whoami',
    description: 'Show how the bot identifies you (full details in private chat).',
    category: 'general',
    async run(ctx) {
        const lines = [`🪪 *${ctx.sender.name}*`, `Owner: ${ctx.isOwner ? 'yes 👑' : 'no'}`];

        if (ctx.isGroup) {
            const group = await ctx.group();
            lines.push(`Group admin: ${group.senderIsAdmin ? 'yes' : 'no'}`, '', '(Send this in a private chat to see your IDs.)');
        } else {
            lines.push(
                `Phone ID: ${userPart(ctx.sender.pn) ?? 'unknown'}`,
                `LID: ${userPart(ctx.sender.lid) ?? 'unknown'}`,
                '',
                'Set OWNER_NUMBER (and OWNER_LID if needed) in .env to these values.',
            );
        }
        await ctx.reply(lines.join('\n'));
    },
};
