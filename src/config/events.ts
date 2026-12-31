/**
 * Competition events and their scores, stored separately for each group in
 * data/events.json. Completely separate from the activity statistics.
 *
 * Scores are not stored as running totals: every point change is kept as an "award"
 * (who, how many points, which answer message, which admin). Totals are added up from
 * the awards, so every point can be traced, and a message can only ever be scored once.
 */
import { join } from 'node:path';

import { isRecord, readJsonFile, writeJsonFile } from '../utils/jsonFile.js';
import { config } from './config.js';

export interface Award {
    /** The answer message that was scored (each message can be scored once). */
    messageId: string;
    /** Every id (phone number / LID) known for the participant. */
    ids: string[];
    /** Display name when it was scored (may be empty). */
    name: string;
    /** Positive for ".correct", negative for ".wrong". */
    delta: number;
    at: number;
    by: string;
    byName: string;
}

export interface CompEvent {
    /** Number within the group, shown to users (".eventhistory 2"). */
    id: number;
    name: string;
    description: string;
    /** Points for one ".correct" / ".wrong". Changing it only affects later awards. */
    points: number;
    status: 'active' | 'ended';
    createdAt: number;
    createdByName: string;
    endedAt?: number;
    awards: Award[];
}

export interface Standing {
    ids: string[];
    name: string;
    points: number;
    correct: number;
    wrong: number;
    /** 1 = best. People with the same points share a rank. */
    rank: number;
}

export const DEFAULT_POINTS = 1;
export const MAX_POINTS = 1000;
export const MAX_NAME_LENGTH = 60;
export const MAX_DESCRIPTION_LENGTH = 300;
/** Ended events kept per group. */
export const MAX_HISTORY = 20;
/** Awards per event (keeps the file small). */
export const MAX_AWARDS = 2000;

interface GroupEvents {
    next: number;
    events: CompEvent[];
}

const file = join(config.dataDir, 'events.json');

function sanitizeAward(raw: unknown): Award | undefined {
    if (!isRecord(raw) || typeof raw['messageId'] !== 'string' || !Array.isArray(raw['ids'])) return undefined;
    if (typeof raw['delta'] !== 'number' || typeof raw['at'] !== 'number') return undefined;
    return {
        messageId: raw['messageId'],
        ids: raw['ids'].filter((id): id is string => typeof id === 'string'),
        name: typeof raw['name'] === 'string' ? raw['name'] : '',
        delta: raw['delta'],
        at: raw['at'],
        by: typeof raw['by'] === 'string' ? raw['by'] : '',
        byName: typeof raw['byName'] === 'string' ? raw['byName'] : '',
    };
}

function sanitizeEvent(raw: unknown): CompEvent | undefined {
    if (!isRecord(raw) || typeof raw['id'] !== 'number' || typeof raw['name'] !== 'string' || !Array.isArray(raw['awards'])) return undefined;
    const points = typeof raw['points'] === 'number' && Number.isInteger(raw['points']) ? Math.min(MAX_POINTS, Math.max(1, raw['points'])) : DEFAULT_POINTS;
    return {
        id: raw['id'],
        name: raw['name'],
        description: typeof raw['description'] === 'string' ? raw['description'] : '',
        points,
        status: raw['status'] === 'ended' ? 'ended' : 'active',
        createdAt: typeof raw['createdAt'] === 'number' ? raw['createdAt'] : 0,
        createdByName: typeof raw['createdByName'] === 'string' ? raw['createdByName'] : '',
        ...(typeof raw['endedAt'] === 'number' ? { endedAt: raw['endedAt'] } : {}),
        awards: raw['awards'].map(sanitizeAward).filter((a): a is Award => a !== undefined),
    };
}

function load(): Record<string, GroupEvents> {
    const saved = readJsonFile(file);
    if (!isRecord(saved)) return {};

    const data: Record<string, GroupEvents> = {};
    for (const [groupId, entry] of Object.entries(saved)) {
        if (!isRecord(entry) || !Array.isArray(entry['events'])) continue;
        const events = entry['events'].map(sanitizeEvent).filter((e): e is CompEvent => e !== undefined);
        // Never more than one active event, even if the file was edited by hand.
        let seenActive = false;
        for (const event of events) {
            if (event.status === 'active') {
                if (seenActive) event.status = 'ended';
                seenActive = true;
            }
        }
        const highest = events.reduce((max, e) => Math.max(max, e.id), 0);
        data[groupId] = { next: Math.max(typeof entry['next'] === 'number' ? entry['next'] : 1, highest + 1), events };
    }
    return data;
}

let data = load();

const save = (): void => writeJsonFile(file, data);

const groupOf = (groupId: string): GroupEvents | undefined => (Object.hasOwn(data, groupId) ? data[groupId] : undefined);

/** The group's running event, if any. */
export const getActiveEvent = (groupId: string): CompEvent | undefined => groupOf(groupId)?.events.find((e) => e.status === 'active');

/** Starts an event. Returns undefined if the group already has an active one. */
export function createEvent(groupId: string, input: { name: string; description: string; createdByName: string }, now = Date.now()): CompEvent | undefined {
    if (getActiveEvent(groupId)) return undefined;

    const group = groupOf(groupId) ?? (data[groupId] = { next: 1, events: [] });
    const event: CompEvent = {
        id: group.next++,
        ...input,
        points: DEFAULT_POINTS,
        status: 'active',
        createdAt: now,
        awards: [],
    };
    group.events.push(event);
    save();
    return event;
}

/** Changes the points per answer of the ACTIVE event. */
export function setEventPoints(groupId: string, points: number): CompEvent | undefined {
    const event = getActiveEvent(groupId);
    if (!event) return undefined;
    event.points = points;
    save();
    return event;
}

export type AwardResult = 'ok' | 'no-event' | 'already-scored' | 'full';

/** Adds an award to the ACTIVE event. A message that was already scored is refused. */
export function addAward(groupId: string, award: Award): AwardResult {
    const event = getActiveEvent(groupId);
    if (!event) return 'no-event';
    if (event.awards.some((a) => a.messageId === award.messageId)) return 'already-scored';
    if (event.awards.length >= MAX_AWARDS) return 'full';

    event.awards.push(award);
    save();
    return 'ok';
}

/** Ends the ACTIVE event; its results are kept and can no longer change. */
export function endActiveEvent(groupId: string, now = Date.now()): CompEvent | undefined {
    const group = groupOf(groupId);
    const event = getActiveEvent(groupId);
    if (!group || !event) return undefined;

    event.status = 'ended';
    event.endedAt = now;

    // Keep only the newest ended events.
    const ended = group.events.filter((e) => e.status === 'ended');
    const drop = new Set(ended.slice(0, Math.max(0, ended.length - MAX_HISTORY)));
    group.events = group.events.filter((e) => !drop.has(e));
    save();
    return event;
}

/** Ended events, newest first. */
export const getHistory = (groupId: string): CompEvent[] => (groupOf(groupId)?.events.filter((e) => e.status === 'ended') ?? []).reverse();

/** One event of the group by its number. */
export const getEventById = (groupId: string, id: number): CompEvent | undefined => groupOf(groupId)?.events.find((e) => e.id === id);

/** Totals per participant, best first (people with equal points share a rank). */
export function standings(event: CompEvent): Standing[] {
    const people: Omit<Standing, 'rank'>[] = [];
    for (const award of event.awards) {
        let person = people.find((p) => p.ids.some((id) => award.ids.includes(id)));
        if (!person) {
            person = { ids: [], name: award.name, points: 0, correct: 0, wrong: 0 };
            people.push(person);
        }
        person.ids = [...new Set([...person.ids, ...award.ids])];
        if (award.name) person.name = award.name;
        person.points += award.delta;
        if (award.delta >= 0) person.correct++;
        else person.wrong++;
    }

    people.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
    return people.map((p) => ({ ...p, rank: 1 + people.filter((other) => other.points > p.points).length }));
}

/** Re-reads data/events.json (used by the tests to prove events survive a restart). */
export function reloadEvents(): void {
    data = load();
}
