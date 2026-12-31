/**
 * The review queue: messages the detector found suspicious, waiting for an admin to look.
 * Stored separately for each group in data/flags.json.
 *
 * Privacy: only FLAGGED messages are ever stored, and only a short excerpt. Flags
 * expire after 7 days, are removed when an admin dismisses them, and the excerpt is
 * wiped if the sender deletes the message.
 */
import { join } from 'node:path';

import { isRecord, readJsonFile, writeJsonFile } from '../utils/jsonFile.js';
import { config } from './config.js';

export type FlagSeverity = 'medium' | 'high';

export interface Flag {
    /** Short number admins use to refer to it, e.g. ".flags dismiss 3". */
    id: number;
    /** Unix milliseconds. */
    at: number;
    sender: string;
    senderName: string;
    /** Id of the flagged message. */
    messageId: string;
    severity: FlagSeverity;
    /** Plain-language reasons, e.g. "flooding (9 messages in 10s)". */
    signals: string[];
    /** First characters of the message (removed if the sender deletes it). */
    excerpt?: string;
    deleted?: boolean;
}

export const FLAG_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_FLAGS_PER_GROUP = 100;
export const EXCERPT_LENGTH = 100;

interface GroupFlags {
    next: number;
    flags: Flag[];
}

const file = join(config.dataDir, 'flags.json');

function sanitizeFlag(raw: unknown): Flag | undefined {
    if (!isRecord(raw)) return undefined;
    const { id, at, sender, messageId, severity, signals } = raw;
    if (typeof id !== 'number' || typeof at !== 'number' || typeof sender !== 'string' || typeof messageId !== 'string') return undefined;
    if (severity !== 'medium' && severity !== 'high') return undefined;
    if (!Array.isArray(signals)) return undefined;

    return {
        id,
        at,
        sender,
        senderName: typeof raw['senderName'] === 'string' ? raw['senderName'] : '',
        messageId,
        severity,
        signals: signals.filter((s): s is string => typeof s === 'string'),
        ...(typeof raw['excerpt'] === 'string' ? { excerpt: raw['excerpt'] } : {}),
        ...(raw['deleted'] === true ? { deleted: true } : {}),
    };
}

function load(): Record<string, GroupFlags> {
    const saved = readJsonFile(file);
    if (!isRecord(saved)) return {};

    const data: Record<string, GroupFlags> = {};
    for (const [groupId, entry] of Object.entries(saved)) {
        if (!isRecord(entry) || !Array.isArray(entry['flags'])) continue;
        const flags = entry['flags'].map(sanitizeFlag).filter((f): f is Flag => f !== undefined);
        const highest = flags.reduce((max, f) => Math.max(max, f.id), 0);
        data[groupId] = { next: Math.max(typeof entry['next'] === 'number' ? entry['next'] : 1, highest + 1), flags };
    }
    return data;
}

let data = load();

const save = (): void => writeJsonFile(file, data);

/** Drops flags older than 7 days. Returns true if anything was removed. */
function purgeExpired(group: GroupFlags, now: number): boolean {
    const before = group.flags.length;
    group.flags = group.flags.filter((f) => now - f.at < FLAG_TTL_MS);
    return group.flags.length !== before;
}

/** Adds a flag and returns it (with its new id). */
export function addFlag(groupId: string, input: Omit<Flag, 'id'>, now = Date.now()): Flag {
    const group = Object.hasOwn(data, groupId) ? (data[groupId] as GroupFlags) : (data[groupId] = { next: 1, flags: [] });
    purgeExpired(group, now);

    const flag: Flag = { ...input, id: group.next++ };
    group.flags.push(flag);
    group.flags = group.flags.slice(-MAX_FLAGS_PER_GROUP);
    save();
    return flag;
}

/** Pending flags, newest first. Expired ones are removed first. */
export function listFlags(groupId: string, now = Date.now()): Flag[] {
    if (!Object.hasOwn(data, groupId)) return [];
    const group = data[groupId] as GroupFlags;
    if (purgeExpired(group, now)) save();
    return [...group.flags].reverse();
}

/** Removes one flag (and its excerpt). Returns false if there is no such flag. */
export function dismissFlag(groupId: string, id: number): boolean {
    if (!Object.hasOwn(data, groupId)) return false;
    const group = data[groupId] as GroupFlags;
    const before = group.flags.length;
    group.flags = group.flags.filter((f) => f.id !== id);
    if (group.flags.length === before) return false;
    save();
    return true;
}

/** Removes every flag of the group. Returns how many were removed. */
export function dismissAllFlags(groupId: string): number {
    if (!Object.hasOwn(data, groupId)) return 0;
    const group = data[groupId] as GroupFlags;
    const count = group.flags.length;
    group.flags = [];
    if (count) save();
    return count;
}

/** The sender deleted a flagged message: keep the flag but wipe the stored text. */
export function markMessageDeleted(groupId: string, messageId: string): boolean {
    if (!Object.hasOwn(data, groupId)) return false;
    let changed = false;
    for (const flag of (data[groupId] as GroupFlags).flags) {
        if (flag.messageId === messageId && !flag.deleted) {
            flag.deleted = true;
            delete flag.excerpt;
            changed = true;
        }
    }
    if (changed) save();
    return changed;
}

/** Re-reads data/flags.json (used by the tests to prove flags survive a restart). */
export function reloadFlags(): void {
    data = load();
}
