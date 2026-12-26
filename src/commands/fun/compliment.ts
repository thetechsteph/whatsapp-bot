import { pick } from '../../utils/format.js';
import type { Command } from '../types.js';

const COMPLIMENTS = [
    'you light up every conversation you join.',
    'your curiosity is genuinely inspiring.',
    'you make hard things look achievable.',
    'the world is a little brighter with you in it.',
    'your kindness does not go unnoticed.',
    'you have a great sense of humour.',
    'you are a more capable person than you give yourself credit for.',
];

export const complimentCommand: Command = {
    name: 'compliment',
    description: 'Give someone a kind compliment.',
    category: 'fun',
    usage: '[name]',
    examples: ['{p}compliment', '{p}compliment Ada'],
    async run(ctx) {
        const name = ctx.text.slice(0, 40) || ctx.sender.name;
        await ctx.reply(`🌸 ${name}, ${pick(COMPLIMENTS)}`);
    },
};
