/**
 * Program entry point: starts the connection and installs safety nets
 * so the bot shuts down cleanly and never dies silently.
 */
import { config } from './config/config.js';
import { startConnection } from './core/connection.js';
import { shutdown } from './core/lifecycle.js';
import { logger } from './utils/logger.js';

async function main(): Promise<void> {
    logger.info(`👑 ${config.botName} v${config.version} starting...`);
    await startConnection();
}

// Ctrl+C or a stop signal from a process manager: close WhatsApp cleanly.
process.on('SIGINT', () => void shutdown(0, 'SIGINT'));
process.on('SIGTERM', () => void shutdown(0, 'SIGTERM'));

// A forgotten promise error is logged, not fatal.
process.on('unhandledRejection', (reason) => logger.error(`Unhandled rejection: ${String(reason)}`));
// A truly unexpected crash: log it and exit so a supervisor can restart us.
process.on('uncaughtException', (error) => {
    logger.error(`Uncaught exception: ${error.stack ?? error.message}`);
    void shutdown(1, 'uncaught exception');
});

main().catch((error: unknown) => {
    logger.error(`Startup failed: ${String(error)}`);
    process.exitCode = 1;
});
