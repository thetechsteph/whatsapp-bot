/**
 * Shared by the activity commands (.leaderboard, .topactive, .leastactive, .activity, .rank)
 * so they all rank members the same way.
 */
import { getStats, getTrackingSince, parsePeriod } from '../../config/activity.js';
import type { MemberStat, Period } from '../../config/activity.js';
import { findParticipant } from '../../core/groups.js';
import { mentionsOf } from '../../core/mentions.js';
import type { CommandContext } from '../types.js';
import { CommandError } from '../types.js';

/** The period used when none is typed. */
export const DEFAULT_PERIOD: Period = 'week';

export interface Ranked extends MemberStat {
    /** 1 = best. Members with the same count share a rank. */
    rank: number;
}

export interface Ranking {
    /** Members who sent at least one message in the period, best first. */
    entries: Ranked[];
    /** Total messages from those members. */
    total: number;
    /** Current number of members in the group. */
    groupSize: number;
    period: Period;
    /** First day this group was tracked, e.g. "2026-12-30". */
    since: string | undefined;
}

/** Reads the period from an argument ("week", "daily", ...). Throws a friendly error if it is not valid. */
export function periodFromArg(ctx: CommandContext, word: string | undefined): Period {
    if (!word) return DEFAULT_PERIOD;
    const period = parsePeriod(word);
    if (!period) throw new CommandError(`"${word}" is not a valid period. Use day, week or month.\nExample: ${ctx.prefix}${ctx.commandName} week`);
    return period;
}

export const periodLabel = (period: Period): string => ({ day: 'today', week: 'last 7 days', month: 'last 30 days' })[period];

export const medal = (rank: number): string => (rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `${rank}.`);

export const share = (count: number, total: number): string => (total > 0 ? `${Math.round((count / total) * 100)}%` : '0%');

export const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Ranks the group's CURRENT members by messages sent in the period. */
export async function loadRanking(ctx: CommandContext, period: Period): Promise<Ranking> {
    const { metadata } = await ctx.group();

    const entries = getStats(ctx.chatId, period)
        .filter((stat) => findParticipant(metadata, stat.ids)) // people who left are not ranked
        .sort((a, b) => b.count - a.count || b.lastAt - a.lastAt);

    const ranked: Ranked[] = entries.map((stat) => ({ ...stat, rank: 1 + entries.filter((other) => other.count > stat.count).length }));
    return {
        entries: ranked,
        total: ranked.reduce((sum, e) => sum + e.count, 0),
        groupSize: metadata.participants.length,
        period,
        since: getTrackingSince(ctx.chatId),
    };
}

/**
 * Display names for a list of ranked members. The name they had when they last spoke is used;
 * a tag (which notifies) is only a fallback for people whose name was never saved.
 */
export async function namesFor(ctx: CommandContext, entries: Ranked[]): Promise<{ names: string[]; mentions: string[] }> {
    const unnamed = entries.filter((e) => !e.name);
    const tags = await mentionsOf(ctx.socket, unnamed.map((e) => e.ids.find((id) => id.endsWith('@s.whatsapp.net')) ?? e.ids[0] ?? ''));
    const byEntry = new Map(unnamed.map((e, i) => [e, tags[i]] as const));

    return {
        names: entries.map((e) => e.name || byEntry.get(e)?.tag || 'Unknown'),
        mentions: [...byEntry.values()].flatMap((m) => (m ? [m.jid] : [])),
    };
}

/** "Tracking started on ..." note, shown only when the period reaches back before tracking began. */
export function trackingNote(ranking: Ranking): string {
    if (!ranking.since) return '';
    const days = { day: 0, week: 6, month: 29 }[ranking.period];
    const periodStart = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
    return ranking.since > periodStart ? `\n\n_Tracking started on ${ranking.since}, so earlier activity is not included._` : '';
}
