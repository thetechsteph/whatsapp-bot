/**
 * Central configuration.
 * Everything configurable comes from environment variables (the ".env" file),
 * so no secret is ever written in the source code.
 */
import { readFileSync } from 'node:fs';
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

/** Read an env var, trimmed. Returns '' when missing. */
const env = (name: string): string => (process.env[name] ?? '').trim();
const flag = (name: string): boolean => env(name).toLowerCase() === 'true';
const digits = (value: string): string => value.replace(/\D/g, '');

/** The version lives in package.json so it is only written in one place. */
function readVersion(): string {
    try {
        const raw = readFileSync(new URL('../../package.json', import.meta.url), 'utf8');
        return (JSON.parse(raw) as { version?: string }).version ?? '0.0.0';
    } catch {
        return '0.0.0';
    }
}

export const config = {
    // --- Identity (used in menus, help, startup messages) ---
    botName: "The Empress's Loyal Knight",
    shortName: 'Loyal Knight',
    tagline: 'Royal service. Absolute loyalty.',
    allegiance: 'The Empress of Thek',
    oath: 'A loyal knight sworn to serve the Empress of Thek and attend to the affairs of her kingdom.',
    project: 'Project 002 · 100 Projects',
    version: readVersion(),

    // --- Owner ---
    ownerName: env('OWNER_NAME') || 'Owner',
    ownerNumber: digits(env('OWNER_NUMBER')),
    ownerLid: digits(env('OWNER_LID')),

    // --- Behaviour ---
    defaultPrefix: env('PREFIX') || '.',
    logLevel: env('LOG_LEVEL') || 'info',
    notifyOwnerOnStart: flag('NOTIFY_OWNER_ON_START'),
    restartEnabled: flag('RESTART_ENABLED'),
    authDir: './auth',
    // Login: "qr" (default) or "pairing" (needs PAIRING_NUMBER, the bot's own number).
    authMethod: env('AUTH_METHOD'),
    // Reply look: "royal" (gothic title + monospace body, default) or "plain".
    replyStyle: env('REPLY_STYLE').toLowerCase() === 'plain' ? 'plain' : 'royal',
    pairingNumber: env('PAIRING_NUMBER'),
    dataDir: env('DATA_DIR') || './data',

    // --- Optional integrations (commands hide themselves when unset) ---
    openWeatherKey: env('OPENWEATHER_API_KEY'),
    translateUrl: env('TRANSLATE_API_URL').replace(/\/+$/, ''),
    translateKey: env('TRANSLATE_API_KEY'),
    shortlinkEnabled: flag('ENABLE_SHORTLINK'),
    broadcastTargets: env('BROADCAST_JIDS')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
} as const;

/** Exit code used by ".restart" so supervisors can tell it apart from a crash. */
export const RESTART_EXIT_CODE = 75;
