import { downloadMedia, findMedia } from '../../utils/media.js';
import { imageToSticker } from '../../utils/sticker.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';

export const stickerCommand: Command = {
    name: 'sticker',
    description: 'Convert an image into a sticker.',
    category: 'utility',
    aliases: ['s'],
    usage: '(send an image with this caption, or reply to an image)',
    examples: ['Send a photo with the caption {p}sticker', 'Reply to an image with {p}sticker'],
    cooldownSeconds: 5,
    async run(ctx) {
        const media = findMedia(ctx.message, ['image']);
        if (!media) {
            const hasVideo = findMedia(ctx.message, ['video']);
            throw new CommandError(
                hasVideo
                    ? '🎞️ Animated stickers are not supported yet. Please use an image.'
                    : `🖼️ Send an image with the caption ${ctx.prefix}sticker, or reply to an image with it.`,
            );
        }

        const image = await downloadMedia(ctx.socket, media, 10 * 1024 * 1024).catch((error: unknown) => {
            throw new CommandError(error instanceof Error ? error.message : 'Could not download that image.');
        });
        await ctx.send({ sticker: await imageToSticker(image) });
    },
};
