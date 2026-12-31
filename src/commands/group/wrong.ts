import type { Command } from '../types.js';
import { scoreAnswer } from './scoring.js';

export const wrongCommand: Command = {
    name: 'wrong',
    description: 'Deduct points for a wrong answer (reply to it). Admins only.',
    category: 'group',
    usage: '(reply to the answer)',
    examples: ['Reply to an answer with {p}wrong'],
    adminOnly: true,
    cooldownSeconds: 1,
    async run(ctx) {
        await scoreAnswer(ctx, -1);
    },
};
