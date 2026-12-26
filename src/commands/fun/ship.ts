import type { Command } from '../types.js';
import { CommandError } from '../types.js';

/** Same two names always give the same percentage (it is just for fun!). */
function score(a: string, b: string): number {
    const key = [a, b].map((n) => n.toLowerCase()).sort().join('|');
    let hash = 5381;
    for (const char of key) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
    return hash % 101;
}

function verdict(percent: number): string {
    if (percent >= 90) return 'A match written in the stars! ✨';
    if (percent >= 70) return 'Looking very promising!';
    if (percent >= 50) return 'There is something there.';
    if (percent >= 30) return 'Maybe as good friends.';
    return 'Better luck next time.';
}

export const shipCommand: Command = {
    name: 'ship',
    description: 'Check the (totally scientific) compatibility of two names.',
    category: 'fun',
    usage: '<name> & <name>',
    examples: ['{p}ship Romeo & Juliet', '{p}ship Tom Jerry'],
    minArgs: 2,
    async run(ctx) {
        // Accept "A & B", "A and B", "A + B", "A, B", or just two words.
        const parts = ctx.text.split(/\s*(?:&|\+|,|\band\b)\s*/i).map((p) => p.trim()).filter(Boolean);
        const names = parts.length >= 2 ? parts : ctx.args;
        const [first, second] = names;
        if (!first || !second) throw new CommandError(`Usage: ${ctx.prefix}ship <name> & <name>`);
        if (first.length > 30 || second.length > 30) throw new CommandError('Those names are too long.');

        const percent = score(first, second);
        const filled = Math.round(percent / 10);
        const bar = '█'.repeat(filled) + '░'.repeat(10 - filled);
        await ctx.reply(`💞 *${first}* + *${second}*\n${bar} ${percent}%\n${verdict(percent)}`);
    },
};
