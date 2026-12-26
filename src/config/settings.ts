/**
 * Settings the owner can change while the bot runs (currently: the prefix).
 * They are saved to data/settings.json so they survive restarts.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { config } from './config.js';
import { logger } from '../utils/logger.js';

interface Settings {
    prefix: string;
}

const file = join(config.dataDir, 'settings.json');

function load(): Settings {
    const fallback: Settings = { prefix: config.defaultPrefix };
    try {
        if (!existsSync(file)) return fallback;
        const saved = JSON.parse(readFileSync(file, 'utf8')) as Partial<Settings>;
        return { prefix: saved.prefix || fallback.prefix };
    } catch (error) {
        logger.warn(`Could not read ${file}, using defaults: ${String(error)}`);
        return fallback;
    }
}

const settings = load();

export const getPrefix = (): string => settings.prefix;

/** Validates, applies and saves a new prefix. Throws a readable Error if invalid. */
export function setPrefix(next: string): void {
    if (next.length < 1 || next.length > 3) throw new Error('The prefix must be 1 to 3 characters.');
    if (/[\sA-Za-z0-9]/.test(next)) throw new Error('The prefix cannot contain letters, numbers or spaces.');

    settings.prefix = next;
    mkdirSync(config.dataDir, { recursive: true });
    writeFileSync(file, JSON.stringify(settings, null, 2));
}
