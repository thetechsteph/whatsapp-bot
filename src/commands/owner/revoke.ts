import { revokeUser } from '../../config/access.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';

export const revokeCommand: Command = {
    name: 'revoke',
    description: 'Revoke a user’s access to the bot.',
    category: 'owner',
    usage: '<phone number>',
    examples: ['{p}revoke 2348012345678'],
    ownerOnly: true,
    minArgs: 1,

    async run(ctx) {
        const rawNumber = ctx.args[0];

        if (!rawNumber) {
            throw new CommandError('Please provide a phone number.');
        }

        const number = rawNumber.replace(/\D/g, '');

        if (!/^\d{7,15}$/.test(number)) {
            throw new CommandError(
                'Please provide a valid international phone number, including country code.',
            );
        }

        const identity = `${number}@s.whatsapp.net`;

        revokeUser(identity);

        await ctx.reply(`✅ Access revoked for +${number}.`);
    },
};