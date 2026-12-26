import { formatDate } from '../../utils/format.js';
import type { Command } from '../types.js';

export const gcinfoCommand: Command = {
    name: 'gcinfo',
    description: 'Display detailed group information.',
    category: 'group',
    aliases: ['groupinfo'],
    groupOnly: true,
    cooldownSeconds: 5,
    async run(ctx) {
        const { metadata, admins } = await ctx.group();
        const yesNo = (value: boolean | undefined): string => (value ? 'Yes' : 'No');

        const lines = [
            `👥 *${metadata.subject}*`,
            '',
            `📝 Description: ${metadata.desc?.trim() || 'None'}`,
            `👤 Participants: ${metadata.participants.length}`,
            `🛡️ Admins: ${admins.length}`,
            `📅 Created: ${formatDate(metadata.creation)}`,
            '',
            `🔒 Only admins can send messages: ${yesNo(metadata.announce)}`,
            `🔒 Only admins can edit group info: ${yesNo(metadata.restrict)}`,
            `➕ Members can add participants: ${yesNo(metadata.memberAddMode)}`,
            `📨 Join approval required: ${yesNo(metadata.joinApprovalMode)}`,
        ];

        if (metadata.ephemeralDuration) lines.push(`⏳ Disappearing messages: ${metadata.ephemeralDuration / 86400} day(s)`);
        if (metadata.linkedParent) lines.push('🏰 Part of a community: Yes');
        if (metadata.isCommunityAnnounce) lines.push('📣 This is a community announcement group');

        await ctx.reply(lines.join('\n'));
    },
};
