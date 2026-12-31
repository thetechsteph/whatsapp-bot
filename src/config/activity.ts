/**
 * Message COUNTS per member, per day, stored separately for each group in
 * data/activity.json. Message text is never stored; only "this person sent N
 * messages on this day". Days older than 35 days are dropped automatically.
 *
 * Counting happens on every group message, so changes are saved in the background
 * (at most every 5 seconds, and once more when the bot shuts down) instead of
 * rewriting the file for every message.
 */
import { join } from 'node:path';

import { isRecord, readJsonFile, writeJsonFile } from '../utils/jsonFile.js';
import { config } from './config.js';

export type Period = 'day' | 'week' | 'month';

/** How many days each period covers (day = today, week/month = rolling windows). */
export const PERIOD_DAYS: Record<Period, number> = { day: 1, week: 7, month: 30 };
const RETENTION_DAYS = 35;
const SAVE_DELAY_MS = 5000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** What people may type for each period. */
const PERIOD_WORDS: Record<string, Period> = {
    day: 'day', today: 'day', daily: 'day', d: 'day',
    week: 'week', weekly: 'week', w: 'week',
    month: 'month', monthly: 'month', m: 'month',
};

/** Turns "week" / "weekly" / "w" into a Period; undefined if it is not a period word. */
export const parsePeriod = (word: string | undefined): Period | undefined => (word ? PERIOD_WORDS[word.toLowerCase()] : undefined);

interface MemberActivity {
    /** Every id (phone number / LID) we have seen for this person. */
    ids: string[];
    /** Their display name the last time they spoke. */
    name: string;
    lastAt: number;
    /** Messages per UTC day, e.g. { "2026-12-30": 12 }. */
    days: Record<string, number>;
}

interface GroupActivity {
    /** The first day this group was tracked (so stats can say "tracking since"). */
    since: string;
    members: MemberActivity[];
}

export interface MemberStat {
    ids: string[];
    name: string;
    count: number;
    lastAt: number;
}

const file = join(config.dataDir, 'activity.json');
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** "2026-12-30" (UTC) for a Unix-millisecond time. */
export const dayKey = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

function sanitizeMember(raw: unknown): MemberActivity | undefined {
    if (!isRecord(raw) || !Array.isArray(raw['ids']) || !isRecord(raw['days'])) return undefined;
    const days: Record<string, number> = {};
    for (const [day, count] of Object.entries(raw['days'])) {
        if (DAY_KEY.test(day) && typeof count === 'number' && Number.isInteger(count) && count > 0) days[day] = count;
    }
    const ids = raw['ids'].filter((id): id is string => typeof id === 'string');
    if (!ids.length || !Object.keys(days).length) return undefined;
    return { ids, name: typeof raw['name'] === 'string' ? raw['name'] : '', lastAt: typeof raw['lastAt'] === 'number' ? raw['lastAt'] : 0, days };
}

function load(): Record<string, GroupActivity> {
    const saved = readJsonFile(file);
    if (!isRecord(saved)) return {};

    const data: Record<string, GroupActivity> = {};
    for (const [groupId, entry] of Object.entries(saved)) {
        if (!isRecord(entry) || !Array.isArray(entry['members'])) continue;
        const members = entry['members'].map(sanitizeMember).filter((m): m is MemberActivity => m !== undefined);
        data[groupId] = { since: typeof entry['since'] === 'string' && DAY_KEY.test(entry['since']) ? entry['since'] : dayKey(Date.now()), members };
    }
    return data;
}

let data = load();
let dirty = false;
let timer: NodeJS.Timeout | undefined;

/** Writes pending changes now (also called when the bot shuts down). */
export function flushActivity(): void {
    if (timer) clearTimeout(timer);
    timer = undefined;
    if (!dirty) return;
    dirty = false;
    writeJsonFile(file, data);
}

function scheduleSave(): void {
    dirty = true;
    if (timer) return;
    timer = setTimeout(flushActivity, SAVE_DELAY_MS);
    timer.unref(); // never keeps the program alive on its own
}

/** Counts one message for a member. */
export function recordMessage(groupId: string, ids: string[], name: string, at: number): void {
    if (ids.length === 0) return;
    const group = Object.hasOwn(data, groupId) ? (data[groupId] as GroupActivity) : (data[groupId] = { since: dayKey(at), members: [] });
    if (dayKey(at) < group.since) group.since = dayKey(at);

    let member = group.members.find((m) => m.ids.some((id) => ids.includes(id)));
    if (!member) {
        member = { ids: [], name, lastAt: 0, days: {} };
        group.members.push(member);
    }
    member.ids = [...new Set([...member.ids, ...ids])];
    if (name) member.name = name;
    member.lastAt = Math.max(member.lastAt, at);

    const day = dayKey(at);
    member.days[day] = (member.days[day] ?? 0) + 1;

    // Forget days outside the retention window.
    const oldest = dayKey(at - RETENTION_DAYS * DAY_MS);
    for (const key of Object.keys(member.days)) if (key < oldest) delete member.days[key];

    scheduleSave();
}

/** Members with at least one message in the period (unsorted). */
export function getStats(groupId: string, period: Period, now = Date.now()): MemberStat[] {
    if (!Object.hasOwn(data, groupId)) return [];
    const days = Array.from({ length: PERIOD_DAYS[period] }, (_, i) => dayKey(now - i * DAY_MS));

    return (data[groupId] as GroupActivity).members
        .map((m) => ({ ids: m.ids, name: m.name, lastAt: m.lastAt, count: days.reduce((sum, d) => sum + (m.days[d] ?? 0), 0) }))
        .filter((s) => s.count > 0);
}

/** The first day tracking started for this group, e.g. "2026-12-30". */
export const getTrackingSince = (groupId: string): string | undefined => (Object.hasOwn(data, groupId) ? (data[groupId] as GroupActivity).since : undefined);

/** Re-reads data/activity.json, discarding anything not yet saved (used by the tests). */
export function reloadActivity(): void {
    if (timer) clearTimeout(timer);
    timer = undefined;
    dirty = false;
    data = load();
}

/** The display name last saved for a person (read-only lookup; "" if unknown). */
export function getMemberName(groupId: string, ids: string[]): string {
    if (!Object.hasOwn(data, groupId)) return '';
    return (data[groupId] as GroupActivity).members.find((m) => m.ids.some((id) => ids.includes(id)))?.name ?? '';
}
