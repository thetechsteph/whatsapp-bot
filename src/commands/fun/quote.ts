import { pick } from '../../utils/format.js';
import type { Command } from '../types.js';

/** Original sayings written for this bot (so nothing is mis-attributed). */
const QUOTES = [
    'A steady step beats a hurried leap.',
    'Loyalty is a promise you keep when nobody is watching.',
    'Courage is not the absence of fear, but the habit of moving anyway.',
    'Small projects finished are worth more than grand ones imagined.',
    'Every expert once wrote code that did not compile.',
    'The strongest castle is built one stone at a time.',
    'Be kind: the battles around you are bigger than you know.',
    'Today’s practice is tomorrow’s skill.',
];

export const quoteCommand: Command = {
    name: 'quote',
    description: 'Share an inspiring saying.',
    category: 'fun',
    async run(ctx) {
        await ctx.reply(`💬 “${pick(QUOTES)}”`);
    },
};
