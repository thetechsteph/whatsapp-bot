import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { config } from './config.js';
import { logger } from '../utils/logger.js';

export interface WelcomeSettings {
    enabled: boolean;
    message: string;
}

export type WelcomeData = Record<string, WelcomeSettings>;

export const DEFAULT_WELCOME_MESSAGE =
    '👋 Welcome {user} to *{group}*! We are glad to have you here.';

/** Longest custom welcome message an admin may save. */
export const MAX_WELCOME_LENGTH = 1000;

const file = join(config.dataDir, 'welcome.json');

/** Reads the file and repairs bad entries, so a hand-edited file cannot break the bot. */
function load(): WelcomeData {
    try {
        if (!existsSync(file)) return {};

        const saved = JSON.parse(readFileSync(file, 'utf8')) as unknown;
        if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};

        const data: WelcomeData = {};
        for (const [groupId, entry] of Object.entries(saved)) {
            const { enabled, message } = (entry ?? {}) as Partial<WelcomeSettings>;
            data[groupId] = {
                enabled: enabled === true,
                message: typeof message === 'string' && message.trim() ? message : DEFAULT_WELCOME_MESSAGE,
            };
        }
        return data;
    } catch (error) {
        logger.warn(`Could not read ${file}, using defaults: ${String(error)}`);
        return {};
    }
}

let welcomeData = load();

export function getWelcomeSettings(groupId: string): WelcomeSettings {
    return (Object.hasOwn(welcomeData, groupId) ? welcomeData[groupId] : undefined) ?? {
        enabled: false,
        message: DEFAULT_WELCOME_MESSAGE,
    };
}

export function setWelcomeEnabled(groupId: string, enabled: boolean): void {
    const current = getWelcomeSettings(groupId);

    welcomeData[groupId] = {
        ...current,
        enabled,
    };

    save();
}

export function setWelcomeMessage(groupId: string, message: string): void {
    const current = getWelcomeSettings(groupId);

    welcomeData[groupId] = {
        ...current,
        message,
    };

    save();
}

export function resetWelcomeSettings(groupId: string): void {
    delete welcomeData[groupId];
    save();
}

/** Re-reads data/welcome.json (used by the tests to prove settings survive a restart). */
export function reloadWelcomeSettings(): void {
    welcomeData = load();
}

function save(): void {
    mkdirSync(config.dataDir, { recursive: true });
    writeFileSync(file, JSON.stringify(welcomeData, null, 2));
}
