import { findGroupOwner } from '../../core/groups.js';
import { jidsOf, mentionOf, mentionsOf } from '../../core/mentions.js';
import type { Command } from '../types.js';

export const adminsCommand: Command = {
    name: 'admins',
    description: 'List the group administrators.',
    category: 'group',
    groupOnly: true,
    cooldownSeconds: 15,
    async run(ctx) {
        const { metadata, admins } = await ctx.group();
        if (admins.length === 0) {
            await ctx.reply('No admins found in this group.');
            return;
        }

        // The owner is listed first and labelled; everyone else follows.
        const owner = findGroupOwner(metadata);
        const others = owner ? admins.filter((admin) => admin.id !== owner.id) : admins;

        // "@user" text + the mentions list makes WhatsApp show real names instead of numbers.
        const ownerTag = owner ? await mentionOf(ctx.socket, owner) : undefined;
        const otherTags = await mentionsOf(ctx.socket, others);
        const lines = [...(ownerTag ? [`👑 Owner: ${ownerTag.tag}`] : []), ...otherTags.map((m) => `🛡️ ${m.tag}`)];

        await ctx.reply(`🛡️ *Group admins (${admins.length})*\n\n${lines.join('\n')}`, jidsOf([...(ownerTag ? [ownerTag] : []), ...otherTags]));
    },
};
