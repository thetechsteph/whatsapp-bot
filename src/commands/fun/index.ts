/** Fun commands. Add a new one here after creating its file. */
import type { Command } from '../types.js';
import { complimentCommand } from './compliment.js';
import { eightballCommand } from './eightball.js';
import { factCommand } from './fact.js';
import { jokeCommand } from './joke.js';
import { quoteCommand } from './quote.js';
import { shipCommand } from './ship.js';

export const funCommands: Command[] = [
    jokeCommand,
    quoteCommand,
    factCommand,
    complimentCommand,
    eightballCommand,
    shipCommand,
];
