import { downloadMedia, findMedia } from '../../utils/media.js';
import { stickerToPng } from '../../utils/sticker.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';

export const toimgCommand: Command = {
    name: 'toimg',
    description: 'Convert a sticker into an image (animated stickers give their first frame).',
    category: 'utility',
    aliases: ['toimage'],
    usage: '(reply to a sticker)',
    cooldownSeconds: 5,
    async run(ctx) {
        const media = findMedia(ctx.message, ['sticker']);
        if (!media) throw new CommandError(`🖼️ Reply to a sticker with ${ctx.prefix}toimg.`);

        const sticker = await downloadMedia(ctx.socket, media, 5 * 1024 * 1024).catch((error: unknown) => {
            throw new CommandError(error instanceof Error ? error.message : 'Could not download that sticker.');
        });
        await ctx.send({ image: await stickerToPng(sticker), caption: '🖼️ Here is your image.' });
    },
};
