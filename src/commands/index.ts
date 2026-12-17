import type { WASocket, WAMessage } from '@whiskeysockets/baileys';

import { pingCommand } from './general/ping.js';

type CommandHandler = (
    socket: WASocket,
    message: WAMessage
) => Promise<void>;

export const commands: Record<string, CommandHandler> = {
    ping: pingCommand
};