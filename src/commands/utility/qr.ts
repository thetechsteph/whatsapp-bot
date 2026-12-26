import QRCode from 'qrcode';

import type { Command } from '../types.js';
import { CommandError } from '../types.js';

const MAX_LENGTH = 500;

export const qrCommand: Command = {
    name: 'qr',
    description: 'Generate a QR code from text or a link.',
    category: 'utility',
    usage: '<text>',
    examples: ['{p}qr https://example.com'],
    minArgs: 1,
    cooldownSeconds: 5,
    async run(ctx) {
        if (ctx.text.length > MAX_LENGTH) throw new CommandError(`That text is too long (max ${MAX_LENGTH} characters).`);

        const image = await QRCode.toBuffer(ctx.text, { width: 512, margin: 2, errorCorrectionLevel: 'M' });
        await ctx.send({ image, caption: '🔳 Your QR code' });
    },
};
