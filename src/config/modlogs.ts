/**
 * The moderation log: who did what to whom, and when. Stored separately for each
 * group in data/modlogs.json and trimmed to the most recent entries.
 */
import { join } from 'node:path';

import { isRecord, readJsonFile, writeJsonFile } from '../utils/jsonFile.js';
import { config } from './config.js';

export type ModAction = 'warn' | 'reset' | 'config' | 'threshold' | 'kick' | 'kick_failed' | 'flag_dismiss';

export interface ModLogEntry {
    /** Unix milliseconds. */
    at: number;
    action: ModAction;
    /** Id and display name of the admin responsible. */
    by: string;
    byName: string;
    /** The affected member, when there is one. */
    target?: string;
    targetName?: string;
    reason?: string;
    /** Extra facts, e.g. "limit 5 -> 8". */
    detail?: string;
}

/** Only the newest entries per group are kept. */
export const MAX_LOG_ENTRIES = 200;

const ACTIONS: readonly string[] = ['warn', 'reset', 'config', 'threshold', 'kick', 'kick_failed', 'flag_dismiss'];
const file = join(config.dataDir, 'modlogs.json');

function load(): Record<string, ModLogEntry[]> {
    const saved = readJsonFile(file);
    if (!isRecord(saved)) return {};

    const data: Record<string, ModLogEntry[]> = {};
    for (const [groupId, list] of Object.entries(saved)) {
        if (!Array.isArray(list)) continue;
        data[groupId] = list.flatMap((raw): ModLogEntry[] => {
            if (!isRecord(raw) || typeof raw['at'] !== 'number' || typeof raw['by'] !== 'string') return [];
            if (typeof raw['action'] !== 'string' || !ACTIONS.includes(raw['action'])) return [];

            const text = (key: string): string | undefined => (typeof raw[key] === 'string' && raw[key] ? (raw[key] as string) : undefined);
            return [
                {
                    at: raw['at'],
                    action: raw['action'] as ModAction,
                    by: raw['by'],
                    byName: text('byName') ?? '',
                    ...(text('target') ? { target: text('target') as string } : {}),
                    ...(text('targetName') ? { targetName: text('targetName') as string } : {}),
                    ...(text('reason') ? { reason: text('reason') as string } : {}),
                    ...(text('detail') ? { detail: text('detail') as string } : {}),
                },
            ];
        });
    }
    return data;
}

let logs = load();

export function addLog(groupId: string, entry: Omit<ModLogEntry, 'at'> & { at?: number }): void {
    const list = Object.hasOwn(logs, groupId) ? (logs[groupId] as ModLogEntry[]) : [];
    list.push({ ...entry, at: entry.at ?? Date.now() });
    logs[groupId] = list.slice(-MAX_LOG_ENTRIES);
    writeJsonFile(file, logs);
}

/** The most recent entries, newest first. */
export function getLogs(groupId: string, limit: number): ModLogEntry[] {
    const list = Object.hasOwn(logs, groupId) ? (logs[groupId] as ModLogEntry[]) : [];
    return list.slice(-limit).reverse();
}

/** Re-reads data/modlogs.json (used by the tests to prove logs survive a restart). */
export function reloadModLogs(): void {
    logs = load();
}
