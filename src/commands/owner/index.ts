/** Owner-only commands. All of them use the same owner check (core/owner.ts). */
import type { Command } from '../types.js';
import { broadcastCommand } from './broadcast.js';
import { restartCommand } from './restart.js';
import { setprefixCommand } from './setprefix.js';
import { shutdownCommand } from './shutdown.js';
import { approveCommand } from './approve.js';
import { revokeCommand } from './revoke.js';
import { usersCommand } from './users.js';

export const ownerCommands: Command[] = [
    approveCommand,
    usersCommand,
    revokeCommand,
    broadcastCommand,
    restartCommand,
    shutdownCommand,
    setprefixCommand,
];