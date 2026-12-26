/**
 * .gcstatus - POST to the group's WhatsApp STATUS (WhatsApp "Group Status").
 *
 * Group Status is WhatsApp's feature where members of a group share 24-hour
 * updates that only that group can see. Bots do it by sending a normal
 * message to the group with a special "group status" flag. Baileys 7.2.0
 * already knows how to build that message: we simply pass `groupStatus: true`
 * and it wraps the content and adds the `is_group_status` marker for us.
 * (That is what the community forks of Baileys do too; no fork is needed.)
 *
 * Ways to use it:
 *   .gcstatus Hello everyone          -> text status
 *   (send an image/video with caption ".gcstatus My caption")
 *   (reply to an image/video with ".gcstatus")    -> posts that media
 *
 * Only group admins (and the owner) may use it, so members cannot spam the
 * group's status through the bot.
 */
import { logger } from '../../utils/logger.js';
import { getQuotedText } from '../../utils/extractMessage.js';
import { downloadMedia, findMedia } from '../../utils/media.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';

/** Largest image/video we will download and re-upload (16 MB). */
const MAX_MEDIA_BYTES = 16 * 1024 * 1024;
/** WhatsApp text statuses are limited to roughly 700 characters. */
const MAX_TEXT_LENGTH = 700;
/** Background colours for text statuses (one is picked at random). */
const BACKGROUNDS = ['#7B1FA2', '#00695C', '#C2185B', '#1565C0', '#E65100', '#37474F'];

export const gcstatusCommand: Command = {
    name: 'gcstatus',
    description: "Post to this group's WhatsApp status (text, image or video).",
    category: 'group',
    aliases: ['groupstatus', 'gcstory'],
    usage: '<text>  (or send/reply to an image or video)',
    examples: ['{p}gcstatus Meeting at 6pm!', 'Send a photo with the caption {p}gcstatus Our trip', 'Reply to a video with {p}gcstatus'],
    adminOnly: true,
    cooldownSeconds: 20,

    async run(ctx) {
        const { metadata } = await ctx.group();

        // A community's top-level group cannot receive posts; its groups can.
        if (metadata.isCommunity) {
            throw new CommandError(
                '🏰 This is the community itself. Use this command inside one of its groups or the announcement group.',
            );
        }

        const media = findMedia(ctx.message, ['image', 'video']);

        try {
            if (media) {
                // --- Image / video status ---
                const buffer = await downloadMedia(ctx.socket, media, MAX_MEDIA_BYTES);
                const caption = ctx.text || undefined;
                const content =
                    media.kind === 'video'
                        ? { video: buffer, ...(caption ? { caption } : {}) }
                        : { image: buffer, ...(caption ? { caption } : {}) };

                await ctx.socket.sendMessage(ctx.chatId, content, { groupStatus: true });
            } else {
                // --- Text status --- (text can come from the command or the replied-to message)
                const text = (ctx.text || getQuotedText(ctx.message)).trim();
                if (!text) throw new CommandError(`Usage: ${ctx.prefix}gcstatus <text>\nOr send/reply to an image or video.`);
                if (text.length > MAX_TEXT_LENGTH) throw new CommandError(`That text is too long (max ${MAX_TEXT_LENGTH} characters).`);

                await ctx.socket.sendMessage(ctx.chatId, { text }, {
                    groupStatus: true,
                    backgroundColor: BACKGROUNDS[Math.floor(Math.random() * BACKGROUNDS.length)] as string,
                    font: 1,
                });
            }
        } catch (error) {
            if (error instanceof CommandError) throw error;
            if (error instanceof Error && error.message.startsWith('That file is too large')) throw new CommandError(error.message);

            logger.error(`gcstatus failed in ${ctx.chatId}: ${String(error)}`);
            throw new CommandError(
                '⚠️ WhatsApp did not accept the group status. Group Status may not be available for this group or account yet, or the media is not supported.',
            );
        }

        await ctx.reply('✅ Posted to the group status.');
    },
};
