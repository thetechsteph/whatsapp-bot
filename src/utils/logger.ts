/**
 * Tiny console logger with timestamps and levels.
 * LOG_LEVEL (.env) decides how chatty it is: debug < info < warn < error.
 */
const order = { debug: 0, info: 1, warn: 2, error: 3 } as const;
type Level = keyof typeof order;

const current = (): number => order[(process.env['LOG_LEVEL'] as Level | undefined) ?? 'info'] ?? order.info;

function write(level: Level, label: string, message: string): void {
    if (order[level] < current()) return;
    const line = `${new Date().toISOString()} [${label}] ${message}`;
    // Errors and warnings go to stderr, everything else to stdout.
    (order[level] >= order.warn ? console.error : console.log)(line);
}

export const logger = {
    debug: (message: string): void => write('debug', 'DEBUG', message),
    info: (message: string): void => write('info', 'INFO', message),
    success: (message: string): void => write('info', 'OK', message),
    warn: (message: string): void => write('warn', 'WARN', message),
    error: (message: string): void => write('error', 'ERROR', message),
};
