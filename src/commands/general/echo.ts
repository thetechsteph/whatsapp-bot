import type { Command } from '../types.js';
import { CommandError } from '../types.js';

const MAX_LENGTH = 1000;

export const echoCommand: Command = {
    name: 'echo',
    description: 'Repeat the text you send.',
    category: 'general',
    usage: '<text>',
    examples: ['{p}echo Long live the Empress'],
    minArgs: 1,
    async run(ctx) {
        if (ctx.text.length > MAX_LENGTH) throw new CommandError(`That is too long (max ${MAX_LENGTH} characters).`);
        // No "mentions" are passed on purpose, so echo can never ping anyone.
        await ctx.replyPlain(ctx.text);
    },
};
