/**
 * Small helpers for the JSON files in data/.
 * Writes go to a temporary file first and are then renamed, so a crash in the
 * middle of saving can never leave a half-written (corrupt) file behind.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { logger } from './logger.js';

/** Reads and parses a JSON file. Returns undefined if it is missing or unreadable. */
export function readJsonFile(file: string): unknown {
    try {
        if (!existsSync(file)) return undefined;
        return JSON.parse(readFileSync(file, 'utf8')) as unknown;
    } catch (error) {
        logger.warn(`Could not read ${file}, starting empty: ${String(error)}`);
        return undefined;
    }
}

/** Saves data as JSON (atomic: temp file + rename). */
export function writeJsonFile(file: string, data: unknown): void {
    mkdirSync(dirname(file), { recursive: true });
    const temp = `${file}.tmp`;
    writeFileSync(temp, JSON.stringify(data, null, 2));
    renameSync(temp, file);
}

/** True for a plain object (not null, not an array). */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
