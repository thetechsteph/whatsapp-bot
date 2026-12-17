import type { BotCommand } from './types.js';

import { pingCommand } from './general/ping.js';
import { echoCommand } from './general/echo.js';
import { createMenuCommand } from './general/menu.js';

const availableCommands: BotCommand[] = [
    pingCommand,
    echoCommand
];

export const commands: BotCommand[] = [
    ...availableCommands,
    createMenuCommand(availableCommands)
];