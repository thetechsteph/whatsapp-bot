import { userPart } from '../../core/identity.js';
import type { Command } from '../types.js';

export const adminsCommand: Command = {
    name: 'admins',
    description: 'List the group administrators.',
    category: 'group',
    groupOnly: true,
    cooldownSeconds: 15,
    async run(ctx) {
        const { admins } = await ctx.group();
        if (admins.length === 0) {
            await ctx.reply('No admins found in this group.');
            return;
        }

        // "@user" text + the mentions list makes WhatsApp show real names instead of numbers.
        const lines = admins.map((admin) => `${admin.admin === 'superadmin' ? '👑' : '🛡️'} @${userPart(admin.id)}`);
        await ctx.reply(`🛡️ *Group admins (${admins.length})*\n\n${lines.join('\n')}`, admins.map((a) => a.id));
    },
};
