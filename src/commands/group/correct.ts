import type { Command } from '../types.js';
import { scoreAnswer } from './scoring.js';

export const correctCommand: Command = {
    name: 'correct',
    description: 'Award points for a correct answer (reply to it). Admins only.',
    category: 'group',
    usage: '(reply to the answer)',
    examples: ['Reply to an answer with {p}correct'],
    adminOnly: true,
    cooldownSeconds: 1,
    async run(ctx) {
        await scoreAnswer(ctx, 1);
    },
};
