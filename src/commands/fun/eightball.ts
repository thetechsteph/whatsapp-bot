import { pick } from '../../utils/format.js';
import type { Command } from '../types.js';

const ANSWERS = [
    'It is certain.', 'Without a doubt.', 'Yes, definitely.', 'You may rely on it.', 'Most likely.',
    'Outlook good.', 'Signs point to yes.', 'Reply hazy, try again.', 'Ask again later.',
    'Better not tell you now.', 'Cannot predict now.', 'Concentrate and ask again.',
    'Don’t count on it.', 'My reply is no.', 'My sources say no.', 'Outlook not so good.', 'Very doubtful.',
];

export const eightballCommand: Command = {
    name: '8ball',
    description: 'Ask the magic 8-ball a yes/no question.',
    category: 'fun',
    aliases: ['eightball'],
    usage: '<question>',
    examples: ['{p}8ball Will it rain tomorrow?'],
    minArgs: 1,
    async run(ctx) {
        await ctx.reply(`🎱 ${pick(ANSWERS)}`);
    },
};
