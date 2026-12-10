
import { logger } from './utils/logger.js';
import { startConnection } from './core/connection.js';

async function main(): Promise<void> {
    logger.info('Starting WhatsApp Bot...');

    await startConnection();
}

main().catch((error: unknown) => {
    logger.error(`Application startup failed: ${String(error)}`);
    process.exitCode = 1;
});
