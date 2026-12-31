import { MAX_POINTS, setEventPoints } from '../../config/events.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';
import { requireActiveEvent } from './eventsShared.js';

export const setpointsCommand: Command = {
    name: 'setpoints',
    description: 'Set the points for each correct answer in the active event. Admins only.',
    category: 'group',
    usage: '<points>',
    examples: ['{p}setpoints 5'],
    adminOnly: true,
    cooldownSeconds: 2,
    async run(ctx) {
        requireActiveEvent(ctx);

        const points = Number(ctx.args[0]);
        if (!ctx.args[0] || !Number.isInteger(points) || points < 1 || points > MAX_POINTS) {
            throw new CommandError(`Please give a whole number from 1 to ${MAX_POINTS}.\nExample: ${ctx.prefix}setpoints 5`);
        }

        const event = setEventPoints(ctx.chatId, points);
        await ctx.reply(`✅ Each answer is now worth ${points} point${points === 1 ? '' : 's'} in "${event?.name}".\nPoints already awarded do not change.`);
    },
};
