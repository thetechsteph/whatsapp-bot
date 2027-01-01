import { jidNormalizedUser } from '@whiskeysockets/baileys';

import { getEmblemPng } from '../../personality/emblem.js';
import { logger } from '../../utils/logger.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';

export const setemblemCommand: Command = {
    name: 'setemblem',
    description: "Set the bot's profile picture to the knight's emblem.",
    category: 'owner',
    ownerOnly: true,
    cooldownSeconds: 30,
    async run(ctx) {
        const me = ctx.socket.user?.id;
        if (!me) throw new CommandError('I am not fully connected yet. Please try again in a moment.');

        try {
            await ctx.socket.updateProfilePicture(jidNormalizedUser(me), await getEmblemPng(640));
        } catch (error) {
            logger.error(`Could not set the profile picture: ${String(error)}`);
            throw new CommandError('WhatsApp did not accept the profile picture. Please try again later.');
        }
        await ctx.reply('The emblem now watches over my profile.');
    },
};
