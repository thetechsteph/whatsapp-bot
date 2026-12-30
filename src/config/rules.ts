/**
 * Group rules, stored separately for each group in data/rules.json.
 * Same pattern as the welcome settings: loaded when the bot starts and
 * saved after every change, so rules survive restarts.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { logger } from '../utils/logger.js';
import { config } from './config.js';

export interface GroupRules {
    text: string;
    /** Unix time in milliseconds. */
    updatedAt: number;
}

export type RulesData = Record<string, GroupRules>;

/** Longest rules text an admin may save. */
export const MAX_RULES_LENGTH = 2000;

const file = join(config.dataDir, 'rules.json');

/** Reads the file and keeps only well-formed entries (a hand-edited file cannot break the bot). */
function load(): RulesData {
    try {
        if (!existsSync(file)) return {};

        const saved = JSON.parse(readFileSync(file, 'utf8')) as unknown;
        if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};

        const data: RulesData = {};
        for (const [groupId, entry] of Object.entries(saved)) {
            const { text, updatedAt } = (entry ?? {}) as Partial<GroupRules>;
            if (typeof text === 'string' && text.trim()) {
                data[groupId] = { text, updatedAt: typeof updatedAt === 'number' ? updatedAt : 0 };
            }
        }
        return data;
    } catch (error) {
        logger.warn(`Could not read ${file}, starting with no rules: ${String(error)}`);
        return {};
    }
}

let rulesData = load();

function save(): void {
    mkdirSync(config.dataDir, { recursive: true });
    writeFileSync(file, JSON.stringify(rulesData, null, 2));
}

/** The rules of one group, or undefined when none were set. */
export function getRules(groupId: string): GroupRules | undefined {
    return Object.hasOwn(rulesData, groupId) ? rulesData[groupId] : undefined;
}

/** Creates or replaces the rules of one group. */
export function setRules(groupId: string, text: string): void {
    rulesData[groupId] = { text, updatedAt: Date.now() };
    save();
}

/** Re-reads data/rules.json (used by the tests to prove rules survive a restart). */
export function reloadRules(): void {
    rulesData = load();
}
