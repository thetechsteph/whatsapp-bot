/**
 * Start time + graceful shutdown.
 * Other modules register "hooks" (e.g. close the WhatsApp socket) and
 * shutdown() runs them all before the process exits.
 */
import { logger } from '../utils/logger.js';

export const startedAt = Date.now();

type Hook = () => Promise<void> | void;
const hooks: Hook[] = [];
let shuttingDown = false;

export const onShutdown = (hook: Hook): void => {
    hooks.push(hook);
};

export const isShuttingDown = (): boolean => shuttingDown;

/** Runs every hook (max 5s each), then exits with the given code. */
export async function shutdown(code = 0, reason = 'requested'): Promise<void> {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`Shutting down (${reason})...`);

    for (const hook of hooks) {
        try {
            await Promise.race([Promise.resolve(hook()), new Promise((resolve) => setTimeout(resolve, 5000))]);
        } catch (error) {
            logger.warn(`Shutdown hook failed: ${String(error)}`);
        }
    }
    process.exit(code);
}
