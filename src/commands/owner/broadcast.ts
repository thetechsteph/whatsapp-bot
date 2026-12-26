/**
 * .broadcast - send an announcement to the chats listed in BROADCAST_JIDS.
 *
 * Safety design (mass messaging can get a WhatsApp number banned):
 *   1. Destinations come ONLY from .env, never from the command text.
 *   2. The message is previewed first and nothing is sent until the owner
 *      confirms with ".broadcast confirm" (within 60 seconds).
 *   3. At most 20 destinations, sent one by one with a pause between them.
 */
import { config } from '../../config/config.js';
import { formatDuration, sleep } from '../../utils/format.js';
import { logger } from '../../utils/logger.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';

const MAX_TARGETS = 20;
const CONFIRM_WINDOW_MS = 60_000;
const DELAY_MS = 2000;
const MAX_LENGTH = 1000;

interface Pending {
    text: string;
    expiresAt: number;
}
/** The one announcement waiting for confirmation (there is only one owner). */
let pending: Pending | undefined;

/** "1234567890" -> "1234567890@s.whatsapp.net"; full JIDs are kept as they are. */
function targets(): string[] {
    return config.broadcastTargets
        .map((item) => (item.includes('@') ? item : `${item.replace(/\D/g, '')}@s.whatsapp.net`))
        .filter((jid) => jid.length > '@s.whatsapp.net'.length)
        .slice(0, MAX_TARGETS);
}

export const broadcastCommand: Command = {
    name: 'broadcast',
    description: 'Send an announcement to the configured chats (with confirmation).',
    category: 'owner',
    usage: '<message> | confirm | cancel',
    examples: ['{p}broadcast Server maintenance tonight', '{p}broadcast confirm'],
    ownerOnly: true,
    minArgs: 1,
    cooldownSeconds: 5,
    needsConfig: 'Set BROADCAST_JIDS in .env',
    isAvailable: () => targets().length > 0,

    async run(ctx) {
        const action = ctx.args[0]?.toLowerCase();

        if (action === 'cancel') {
            pending = undefined;
            await ctx.reply('🚫 Broadcast cancelled.');
            return;
        }

        if (action === 'confirm' && ctx.args.length === 1) {
            if (!pending || Date.now() > pending.expiresAt) {
                pending = undefined;
                throw new CommandError('Nothing to confirm (or it expired). Start again with the message.');
            }

            const { text } = pending;
            pending = undefined; // clear first so a double "confirm" can never send twice
            const list = targets();
            await ctx.reply(`📤 Sending to ${list.length} chat(s)...`);

            let sent = 0;
            const failed: string[] = [];
            for (const jid of list) {
                try {
                    await ctx.socket.sendMessage(jid, { text: `📣 *${config.shortName}*\n\n${text}` });
                    sent++;
                } catch (error) {
                    failed.push(jid);
                    logger.warn(`Broadcast to ${jid} failed: ${String(error)}`);
                }
                await sleep(DELAY_MS);
            }
            await ctx.reply(`✅ Broadcast finished: ${sent} sent, ${failed.length} failed.`);
            return;
        }

        // Anything else is the announcement text: store it and ask for confirmation.
        if (ctx.text.length > MAX_LENGTH) throw new CommandError(`That message is too long (max ${MAX_LENGTH} characters).`);
        pending = { text: ctx.text, expiresAt: Date.now() + CONFIRM_WINDOW_MS };

        const count = targets().length;
        await ctx.reply(
            [
                '📋 *Broadcast preview*',
                '',
                ctx.text,
                '',
                `Destinations: ${count} chat(s)`,
                `Send "${ctx.prefix}broadcast confirm" within ${formatDuration(CONFIRM_WINDOW_MS)} to send,`,
                `or "${ctx.prefix}broadcast cancel".`,
            ].join('\n'),
        );
    },
};
