/** General commands. Add a new one here after creating its file. */
import type { Command } from '../types.js';
import { aliveCommand } from './alive.js';
import { byeCommand } from './bye.js';
import { echoCommand } from './echo.js';
import { helpCommand } from './help.js';
import { infoCommand } from './info.js';
import { knightCommand } from './knight.js';
import { menuCommand } from './menu.js';
import { ownerInfoCommand } from './owner.js';
import { pingCommand } from './ping.js';
import { runtimeCommand } from './runtime.js';
import { uptimeCommand } from './uptime.js';
import { versionCommand } from './version.js';
import { whoamiCommand } from './whoami.js';

export const generalCommands: Command[] = [
    menuCommand,
    helpCommand,
    pingCommand,
    aliveCommand,
    uptimeCommand,
    ownerInfoCommand,
    infoCommand,
    runtimeCommand,
    echoCommand,
    versionCommand,
    whoamiCommand,
    knightCommand,
    byeCommand,
];
