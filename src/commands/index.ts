import type { BotCommand } from './types.js';

import { pingCommand } from './general/ping.js';
import { createMenuCommand } from './general/menu.js';

const availableCommands: BotCommand[] = [
    pingCommand
];

export const commands: BotCommand[] = [
    ...availableCommands,
    createMenuCommand(availableCommands)
];