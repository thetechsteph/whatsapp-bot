import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { config } from './config.js';
import { logger } from '../utils/logger.js';


const file = join(config.dataDir, 'welcome.json');

function load(): WelcomeData {
    try {
        if (!existsSync(file)) return {};

        const saved = JSON.parse(readFileSync(file, 'utf8')) as WelcomeData;

        return saved && typeof saved === 'object' && !Array.isArray(saved)
            ? saved
            : {};
    } catch (error) {
        logger.warn(`Could not read ${file}, using defaults: ${String(error)}`);
        return {};
    }
}

const welcomeData = load();

export function getWelcomeSettings(groupId: string): WelcomeSettings {
    return welcomeData[groupId] ?? {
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

function save(): void {
    mkdirSync(config.dataDir, { recursive: true });
    writeFileSync(file, JSON.stringify(welcomeData, null, 2));
}


export interface WelcomeSettings {
    enabled: boolean;
    message: string;
}

export type WelcomeData = Record<string, WelcomeSettings>;

export const DEFAULT_WELCOME_MESSAGE =
    '👋 Welcome {user} to *{group}*! We are glad to have you here.';