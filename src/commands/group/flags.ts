import { addLog } from '../../config/modlogs.js';
import { dismissAllFlags, dismissFlag, listFlags } from '../../config/flags.js';
import { canonicalId } from '../../core/identity.js';
import { mentionsOf } from '../../core/mentions.js';
import { formatDateTime } from '../../utils/format.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';

/** How many flags are shown at once. */
const SHOWN = 10;

export const flagsCommand: Command = {
    name: 'flags',
    description: 'Review messages flagged as suspicious. Admins only.',
    category: 'group',
    tone: 'neutral',
    usage: '[dismiss <number|all>]',
    examples: ['{p}flags', '{p}flags dismiss 3', '{p}flags dismiss all'],
    adminOnly: true,
    cooldownSeconds: 3,
    async run(ctx) {
        const by = { by: canonicalId(ctx.sender), byName: ctx.sender.name };

        // ".flags dismiss <number|all>"
        if (ctx.args[0]?.toLowerCase() === 'dismiss') {
            const which = ctx.args[1]?.toLowerCase();

            if (which === 'all') {
                const removed = dismissAllFlags(ctx.chatId);
                if (removed === 0) throw new CommandError('There are no flags to dismiss.');
                addLog(ctx.chatId, { ...by, action: 'flag_dismiss', detail: `all (${removed})` });
                await ctx.reply(`✅ Dismissed ${removed} flag(s).`);
                return;
            }

            const id = Number(which);
            if (!which || !Number.isInteger(id) || id < 1) throw new CommandError(`Use: ${ctx.prefix}flags dismiss <number|all>`);
            if (!dismissFlag(ctx.chatId, id)) throw new CommandError(`There is no flag #${id}.`);
            addLog(ctx.chatId, { ...by, action: 'flag_dismiss', detail: `#${id}` });
            await ctx.reply(`✅ Flag #${id} dismissed.`);
            return;
        }

        if (ctx.args.length > 0) throw new CommandError(`Use ${ctx.prefix}flags to list, or ${ctx.prefix}flags dismiss <number|all>.`);

        // ".flags": list the newest ones.
        const flags = listFlags(ctx.chatId);
        if (flags.length === 0) {
            await ctx.reply('✅ Nothing is waiting for review.');
            return;
        }

        // A saved display name is used; an @mention (which notifies) is only a fallback.
        const shown = flags.slice(0, SHOWN);
        const unnamed = [...new Set(shown.filter((f) => !f.senderName).map((f) => f.sender))];
        const tags = new Map((await mentionsOf(ctx.socket, unnamed)).map((m, i) => [unnamed[i] as string, m] as const));
        const mentions: string[] = [];
        const lines = shown.map((flag) => {
            let who = flag.senderName;
            const tag = tags.get(flag.sender);
            if (!who && tag) {
                mentions.push(tag.jid);
                who = tag.tag;
            }
            const body = flag.deleted ? '_(deleted by the sender)_' : flag.excerpt ? `“${flag.excerpt}”` : '_(no text)_';
            return [
                `*#${flag.id}* · ${flag.severity === 'high' ? '🔴 high' : '🟠 medium'} · ${formatDateTime(flag.at)}`,
                `   From: ${who}`,
                `   Why: ${flag.signals.join('; ')}`,
                `   ${body}`,
            ].join('\n');
        });

        const more = flags.length > SHOWN ? `\n…and ${flags.length - SHOWN} older flag(s).` : '';
        await ctx.reply(
            [
                `*Flagged for review (${flags.length})*`,
                'These are automatic guesses and may be wrong. Nothing was done to anyone.',
                '',
                lines.join('\n\n'),
                more,
                '',
                `To warn someone, reply to their message with ${ctx.prefix}warn.`,
                `To clear a flag: ${ctx.prefix}flags dismiss <number|all>`,
            ].join('\n'),
            mentions.length ? mentions : undefined,
        );
    },
};
