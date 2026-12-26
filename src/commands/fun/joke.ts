import { pick } from '../../utils/format.js';
import type { Command } from '../types.js';

const JOKES = [
    'Why did the knight bring a ladder? To reach the high table.',
    'Why don’t scientists trust atoms? Because they make up everything.',
    'What do you call a fake noodle? An impasta.',
    'Why did the scarecrow win an award? He was outstanding in his field.',
    'I told my computer I needed a break. Now it won’t stop sending me vacation ads.',
    'Why do programmers prefer dark mode? Because light attracts bugs.',
    'What did the ocean say to the beach? Nothing, it just waved.',
    'Why was the math book sad? It had too many problems.',
];

export const jokeCommand: Command = {
    name: 'joke',
    description: 'Tell a clean joke.',
    category: 'fun',
    async run(ctx) {
        await ctx.reply(`😄 ${pick(JOKES)}`);
    },
};
