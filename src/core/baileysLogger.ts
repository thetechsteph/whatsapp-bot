/**
 * Baileys expects a "pino-style" logger. Its default is extremely chatty, so we
 * give it an adapter that forwards only warnings and errors to our own logger.
 */
import type { SocketConfig } from '@whiskeysockets/baileys';

import { logger } from '../utils/logger.js';

const text = (obj: unknown, msg?: string): string => msg ?? (typeof obj === 'string' ? obj : JSON.stringify(obj));

/** The logger type Baileys wants, taken straight from its own config type. */
type ILogger = SocketConfig['logger'];

export const baileysLogger: ILogger = {
    level: 'warn',
    child: () => baileysLogger,
    trace: () => undefined,
    debug: () => undefined,
    info: () => undefined,
    warn: (obj, msg) => logger.warn(`[baileys] ${text(obj, msg)}`),
    error: (obj, msg) => logger.error(`[baileys] ${text(obj, msg)}`),
};
