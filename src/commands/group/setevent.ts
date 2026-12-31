import { MAX_DESCRIPTION_LENGTH, MAX_NAME_LENGTH, createEvent, getActiveEvent } from '../../config/events.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';

export const seteventCommand: Command = {
    name: 'setevent',
    description: 'Start a competition event for this group. Admins only.',
    category: 'group',
    usage: '<name> | <description>',
    examples: ['{p}setevent Friday Quiz | Weekly general knowledge trivia'],
    adminOnly: true,
    cooldownSeconds: 3,
    async run(ctx) {
        // "Name | description": everything before the first "|" is the name.
        const bar = ctx.text.indexOf('|');
        const name = (bar === -1 ? ctx.text : ctx.text.slice(0, bar)).trim();
        const description = bar === -1 ? '' : ctx.text.slice(bar + 1).trim();

        if (!name) throw new CommandError(`Usage: ${ctx.prefix}setevent <name> | <description>`);
        if (name.length > MAX_NAME_LENGTH) throw new CommandError(`The event name is too long (max ${MAX_NAME_LENGTH} characters).`);
        if (description.length > MAX_DESCRIPTION_LENGTH) throw new CommandError(`The description is too long (max ${MAX_DESCRIPTION_LENGTH} characters).`);

        const running = getActiveEvent(ctx.chatId);
        if (running) throw new CommandError(`"${running.name}" is still active. End it with ${ctx.prefix}endevent before starting a new one.`);

        const event = createEvent(ctx.chatId, { name, description, createdByName: ctx.sender.name });
        if (!event) throw new CommandError('An event is already active in this group.');

        await ctx.reply(
            [
                `🎉 *Event started: ${event.name}*`,
                ...(event.description ? [event.description] : []),
                '',
                `🎯 Points per answer: ${event.points} (change with ${ctx.prefix}setpoints <number>)`,
                `Admins score answers by replying with ${ctx.prefix}correct or ${ctx.prefix}wrong.`,
            ].join('\n'),
        );
    },
};
