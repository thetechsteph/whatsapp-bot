/**
 * The detector: looks at ONE message in the context of recent activity and decides
 * how suspicious it is. It never punishes anyone; its only output is a verdict that
 * the caller may turn into a flag for admin review.
 *
 * No single clue is trusted on its own. Each clue ("signal") adds points, and a
 * message is only worth an admin's attention at a score of 3 or more:
 *   - spam clues: flooding, the same text repeated, the same text pasted by several
 *     members, mass mentions, link floods, character spam
 *   - harassment/hate clues: insulting words (boosted when aimed at someone, when
 *     addressed to "you", or when repeated against the same person), threats, slurs
 *
 * Privacy: recent activity is kept only IN MEMORY, only as timestamps and short
 * hashes (never the message text), and is forgotten after a few minutes.
 */
import { addressesSomeone, scanText } from './terms.js';

export interface Observation {
    groupId: string;
    /** Stable id of the sender. */
    sender: string;
    /** When the message was sent (Unix milliseconds). */
    at: number;
    text: string;
    /** The message is a bot command (counted for flooding, not read for insults). */
    isCommand: boolean;
    mentionCount: number;
    /** Who the message is aimed at: the replied-to author or the first @mention. */
    target?: string;
}

export type Severity = 'none' | 'low' | 'medium' | 'high';

export interface Verdict {
    score: number;
    severity: Severity;
    /** Plain-language reasons, shown to admins. */
    signals: string[];
    /** Short machine labels, used to avoid flagging the same behaviour repeatedly. */
    kinds: string[];
}

/** Score at which a message is flagged / considered high priority. */
export const FLAG_SCORE = 3;
export const HIGH_SCORE = 5;

const FLOOD_WINDOW_MS = 10_000;
const REPEAT_WINDOW_MS = 60_000;
const COPY_WINDOW_MS = 120_000;
const TARGET_WINDOW_MS = 600_000;
const MAX_PER_KEY = 60;

// --- short-term memory (timestamps and hashes only) ---
const activity = new Map<string, number[]>();
const sentHashes = new Map<string, { hash: number; at: number }[]>();
const groupHashes = new Map<string, { hash: number; sender: string; at: number }[]>();
const targeting = new Map<string, number[]>();
let calls = 0;

/** A tiny fingerprint of a text (FNV-1a). Only this number is remembered, never the text. */
function fingerprint(text: string): number {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash;
}

/** Same text typed with different spacing/case/punctuation counts as the same text. */
const normalizeForRepeat = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Adds a timestamp and returns all timestamps still inside the window. */
function record(map: Map<string, number[]>, key: string, at: number, windowMs: number): number[] {
    const list = (map.get(key) ?? []).filter((t) => at - t < windowMs);
    list.push(at);
    map.set(key, list.slice(-MAX_PER_KEY));
    return list;
}

/** Forget old entries so memory use stays small even in very busy groups. */
function sweep(now: number): void {
    const cut = (list: number[], windowMs: number): number[] => list.filter((t) => now - t < windowMs);
    for (const [key, list] of activity) cut(list, FLOOD_WINDOW_MS).length ? activity.set(key, cut(list, FLOOD_WINDOW_MS)) : activity.delete(key);
    for (const [key, list] of targeting) cut(list, TARGET_WINDOW_MS).length ? targeting.set(key, cut(list, TARGET_WINDOW_MS)) : targeting.delete(key);
    for (const [key, list] of sentHashes) {
        const fresh = list.filter((h) => now - h.at < REPEAT_WINDOW_MS);
        fresh.length ? sentHashes.set(key, fresh) : sentHashes.delete(key);
    }
    for (const [key, list] of groupHashes) {
        const fresh = list.filter((h) => now - h.at < COPY_WINDOW_MS);
        fresh.length ? groupHashes.set(key, fresh) : groupHashes.delete(key);
    }
}

/** Clears all remembered activity (used by the tests). */
export function resetDetector(): void {
    activity.clear();
    sentHashes.clear();
    groupHashes.clear();
    targeting.clear();
    calls = 0;
}

const countLinks = (text: string): number => (text.match(/https?:\/\/\S+|www\.\S+|chat\.whatsapp\.com\/\S+/gi) ?? []).length;

export function analyze(obs: Observation): Verdict {
    if (++calls % 200 === 0) sweep(obs.at);

    let score = 0;
    const signals: string[] = [];
    const kinds: string[] = [];
    const add = (points: number, kind: string, reason: string): void => {
        score += points;
        signals.push(reason);
        if (!kinds.includes(kind)) kinds.push(kind);
    };

    const senderKey = `${obs.groupId}|${obs.sender}`;

    // 1. Flooding: too many messages too quickly.
    const recent = record(activity, senderKey, obs.at, FLOOD_WINDOW_MS).length;
    if (recent >= 12) add(4, 'flood', `flooding (${recent} messages in 10s)`);
    else if (recent >= 8) add(3, 'flood', `flooding (${recent} messages in 10s)`);
    else if (recent >= 5) add(1, 'flood', `fast posting (${recent} messages in 10s)`);

    // 2. Repeated text (same sender) and copy-paste across several members.
    const norm = normalizeForRepeat(obs.text);
    let repeated = false;
    if (norm.length >= 3 && !obs.isCommand) {
        const hash = fingerprint(norm);

        const mine = (sentHashes.get(senderKey) ?? []).filter((h) => obs.at - h.at < REPEAT_WINDOW_MS);
        mine.push({ hash, at: obs.at });
        sentHashes.set(senderKey, mine.slice(-MAX_PER_KEY));
        const times = mine.filter((h) => h.hash === hash).length;
        if (times >= 5) { add(4, 'repeat', `same message repeated ${times} times`); repeated = true; }
        else if (times >= 3) { add(3, 'repeat', `same message repeated ${times} times`); repeated = true; }

        if (norm.length >= 20) {
            const all = (groupHashes.get(obs.groupId) ?? []).filter((h) => obs.at - h.at < COPY_WINDOW_MS);
            all.push({ hash, sender: obs.sender, at: obs.at });
            groupHashes.set(obs.groupId, all.slice(-200));
            const senders = new Set(all.filter((h) => h.hash === hash).map((h) => h.sender)).size;
            if (senders >= 3) { add(3, 'copy', `same message posted by ${senders} different members`); repeated = true; }
        }
    }

    // 3. Mass mentions.
    if (obs.mentionCount >= 10) add(3, 'mention', `mass mention (${obs.mentionCount} people)`);
    else if (obs.mentionCount >= 5) add(1, 'mention', `many mentions (${obs.mentionCount} people)`);

    // 4. Links and character spam.
    const links = countLinks(obs.text);
    if (links >= 6) add(3, 'link', `link flood (${links} links)`);
    else if (links >= 3) add(2, 'link', `many links (${links} links)`);
    if (links >= 1 && repeated) add(1, 'link', 'link inside a repeated message');
    if (/(.)\1{14,}/u.test(obs.text) || obs.text.length > 1500) add(1, 'chars', 'character spam or an extremely long message');

    // 5. Harassment and hate. Commands are not read for this.
    if (!obs.isCommand && obs.text.trim()) {
        const hits = scanText(obs.text);
        const abusive = hits.mild.length > 0 || hits.severe.length > 0 || hits.threat;
        const directed = obs.target !== undefined;

        if (hits.severe.length > 0) add(directed ? 4 : 3, 'hate', `possible hate speech term${directed ? ', aimed at a member' : ''}`);
        if (hits.mild.length > 0) {
            let points = 1;
            if (directed) points += 1;
            if (addressesSomeone(obs.text)) points += 1;
            add(points, 'insult', `insulting language${directed ? ' aimed at a member' : addressesSomeone(obs.text) ? ' addressed to someone' : ''}`);
        }
        if (hits.threat) add(directed ? 5 : 4, 'threat', 'threatening language');

        if (abusive && directed) {
            const key = `${senderKey}|${obs.target}`;
            const earlier = (targeting.get(key) ?? []).filter((t) => obs.at - t < TARGET_WINDOW_MS).length;
            record(targeting, key, obs.at, TARGET_WINDOW_MS);
            if (earlier >= 2) add(2, 'harass', 'repeated targeting of the same member');
        }

        const letters = obs.text.replace(/[^\p{L}]/gu, '');
        const upper = letters.replace(/[^\p{Lu}]/gu, '');
        if (abusive && letters.length >= 20 && upper.length / letters.length > 0.8) add(1, 'caps', 'shouting (all capitals)');
    }

    const severity: Severity = score >= HIGH_SCORE ? 'high' : score >= FLAG_SCORE ? 'medium' : score >= 1 ? 'low' : 'none';
    return { score, severity, signals, kinds };
}
