import { calculate } from '../../utils/calculator.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';

export const calcCommand: Command = {
    name: 'calc',
    description: 'Basic calculations: + - * / % ^ and brackets.',
    category: 'utility',
    aliases: ['calculate'],
    usage: '<expression>',
    examples: ['{p}calc 12 * (3 + 4)', '{p}calc 2 ^ 10'],
    minArgs: 1,
    async run(ctx) {
        try {
            await ctx.reply(`🧮 ${ctx.text} = *${calculate(ctx.text)}*`);
        } catch (error) {
            throw new CommandError(`🧮 ${error instanceof Error ? error.message : 'Invalid expression.'}`);
        }
    },
};
