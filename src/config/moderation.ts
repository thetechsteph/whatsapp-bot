/**
 * Moderation settings and member warnings, stored separately for each group in
 * data/moderation.json. Loaded when the bot starts and saved after every change.
 *
 * A person can appear under two ids (phone-number and LID), so each member record
 * keeps ALL ids we have seen for them; a lookup matches any of them.
 */
import { join } from 'node:path';

import { isRecord, readJsonFile, writeJsonFile } from '../utils/jsonFile.js';
import { config } from './config.js';

export type WarnAction = 'none' | 'notify' | 'kick';
export const WARN_ACTIONS: readonly WarnAction[] = ['none', 'notify', 'kick'];

export interface ModSettings {
    /** Warnings needed to trigger the configured action. */
    limit: number;
    /** What happens at the limit. "none" = only announce it. */
    action: WarnAction;
    /** Flag suspicious messages for admin review (never punishes by itself). */
    detection: boolean;
    /** Post a short notice in the group when a message is flagged. */
    alerts: boolean;
}

export const DEFAULT_SETTINGS: Readonly<ModSettings> = { limit: 5, action: 'none', detection: false, alerts: false };
export const MIN_LIMIT = 1;
export const MAX_LIMIT = 20;
export const MAX_REASON_LENGTH = 200;
/** Oldest warnings are dropped beyond this many per member. */
const MAX_WARNINGS_PER_MEMBER = 100;

export interface WarningEntry {
    /** Unix milliseconds. */
    at: number;
    /** Id of the admin who warned. */
    by: string;
    byName: string;
    reason?: string;
    /** Id of the offending message, so the same message cannot be warned twice. */
    messageId?: string;
}

export interface MemberRecord {
    ids: string[];
    /** Display name when it was saved (may be empty). */
    name: string;
    warnings: WarningEntry[];
}

interface GroupData {
    settings: ModSettings;
    members: MemberRecord[];
}

type ModerationData = Record<string, GroupData>;

const file = join(config.dataDir, 'moderation.json');

function sanitizeSettings(raw: unknown): ModSettings {
    const r = isRecord(raw) ? raw : {};
    const limit = typeof r['limit'] === 'number' && Number.isInteger(r['limit']) ? r['limit'] : DEFAULT_SETTINGS.limit;
    return {
        limit: Math.min(MAX_LIMIT, Math.max(MIN_LIMIT, limit)),
        action: WARN_ACTIONS.includes(r['action'] as WarnAction) ? (r['action'] as WarnAction) : DEFAULT_SETTINGS.action,
        detection: r['detection'] === true,
        alerts: r['alerts'] === true,
    };
}

function sanitizeMember(raw: unknown): MemberRecord | undefined {
    if (!isRecord(raw) || !Array.isArray(raw['ids']) || !Array.isArray(raw['warnings'])) return undefined;

    const warnings: WarningEntry[] = [];
    for (const w of raw['warnings']) {
        if (!isRecord(w) || typeof w['at'] !== 'number' || typeof w['by'] !== 'string') continue;
        warnings.push({
            at: w['at'],
            by: w['by'],
            byName: typeof w['byName'] === 'string' ? w['byName'] : '',
            ...(typeof w['reason'] === 'string' && w['reason'] ? { reason: w['reason'] } : {}),
            ...(typeof w['messageId'] === 'string' ? { messageId: w['messageId'] } : {}),
        });
    }
    const ids = raw['ids'].filter((id): id is string => typeof id === 'string');
    return ids.length && warnings.length ? { ids, name: typeof raw['name'] === 'string' ? raw['name'] : '', warnings } : undefined;
}

/** Reads the file and repairs bad entries, so a hand-edited file cannot break the bot. */
function load(): ModerationData {
    const saved = readJsonFile(file);
    if (!isRecord(saved)) return {};

    const data: ModerationData = {};
    for (const [groupId, entry] of Object.entries(saved)) {
        const group = isRecord(entry) ? entry : {};
        const members = Array.isArray(group['members']) ? group['members'] : [];
        data[groupId] = {
            settings: sanitizeSettings(group['settings']),
            members: members.map(sanitizeMember).filter((m): m is MemberRecord => m !== undefined),
        };
    }
    return data;
}

let data = load();

const save = (): void => writeJsonFile(file, data);

function group(groupId: string): GroupData {
    if (!Object.hasOwn(data, groupId)) data[groupId] = { settings: { ...DEFAULT_SETTINGS }, members: [] };
    return data[groupId] as GroupData;
}

export function getSettings(groupId: string): ModSettings {
    return Object.hasOwn(data, groupId) ? { ...(data[groupId] as GroupData).settings } : { ...DEFAULT_SETTINGS };
}

/** True when detection is switched on for the group (cheap: called for every message). */
export const isDetectionEnabled = (groupId: string): boolean => Object.hasOwn(data, groupId) && (data[groupId] as GroupData).settings.detection;

export function updateSettings(groupId: string, patch: Partial<ModSettings>): ModSettings {
    const g = group(groupId);
    g.settings = sanitizeSettings({ ...g.settings, ...patch });
    save();
    return { ...g.settings };
}

/** Finds a member's record by any of their ids. */
export function findMember(groupId: string, ids: string[]): MemberRecord | undefined {
    if (!Object.hasOwn(data, groupId)) return undefined;
    return (data[groupId] as GroupData).members.find((m) => m.ids.some((id) => ids.includes(id)));
}

/** Adds a warning (creating the member's record if needed) and returns the updated record. */
export function addWarning(groupId: string, ids: string[], name: string, entry: WarningEntry): MemberRecord {
    const g = group(groupId);
    let record = g.members.find((m) => m.ids.some((id) => ids.includes(id)));

    if (!record) {
        record = { ids: [], name, warnings: [] };
        g.members.push(record);
    }
    record.ids = [...new Set([...record.ids, ...ids])]; // remember every id we know for them
    if (name) record.name = name;
    record.warnings.push(entry);
    if (record.warnings.length > MAX_WARNINGS_PER_MEMBER) record.warnings.shift();

    save();
    return record;
}

/** Removes a member's warnings. Returns how many were cleared. */
export function clearWarnings(groupId: string, ids: string[]): number {
    const record = findMember(groupId, ids);
    if (!record) return 0;

    const cleared = record.warnings.length;
    const g = group(groupId);
    g.members = g.members.filter((m) => m !== record);
    save();
    return cleared;
}

/** Re-reads data/moderation.json (used by the tests to prove data survives a restart). */
export function reloadModeration(): void {
    data = load();
}
