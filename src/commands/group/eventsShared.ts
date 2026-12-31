/** Helpers shared by the competition commands (.setevent, .correct, .updateleaderboard, ...). */
import type { CompEvent, Standing } from '../../config/events.js';
import { standings } from '../../config/events.js';
import { mentionsOf } from '../../core/mentions.js';
import type { CommandContext } from '../types.js';
import { CommandError } from '../types.js';
import { medal, plural } from './activityShared.js';
import { getActiveEvent } from '../../config/events.js';

/** How many places a published scoreboard shows. */
const SHOWN = 10;

export const signed = (n: number): string => (n > 0 ? `+${n}` : String(n));

/** The group's running event, or a friendly error explaining there is none. */
export function requireActiveEvent(ctx: CommandContext): CompEvent {
    const event = getActiveEvent(ctx.chatId);
    if (!event) throw new CommandError(`There is no active event. An admin can start one with ${ctx.prefix}setevent <name> | <description>.`);
    return event;
}

/**
 * Names for the standings: the saved name is used, and a phone-number tag (which notifies)
 * only for people whose name was never saved.
 */
export async function standingNames(ctx: CommandContext, list: Standing[]): Promise<{ names: string[]; mentions: string[] }> {
    const unnamed = list.filter((s) => !s.name);
    const tags = await mentionsOf(ctx.socket, unnamed.map((s) => s.ids.find((id) => id.endsWith('@s.whatsapp.net')) ?? s.ids[0] ?? ''));
    const tagFor = new Map(unnamed.map((s, i) => [s, tags[i]] as const));
    return {
        names: list.map((s) => s.name || tagFor.get(s)?.tag || 'Unknown'),
        mentions: [...tagFor.values()].flatMap((m) => (m ? [m.jid] : [])),
    };
}

/** The scoreboard text for an event (top 10), plus any tags it needs. */
export async function renderScoreboard(ctx: CommandContext, event: CompEvent, heading: string): Promise<{ text: string; mentions: string[] }> {
    const board = standings(event);
    const top = board.slice(0, SHOWN);
    const { names, mentions } = await standingNames(ctx, top);

    const lines = top.map((s, i) => `${medal(s.rank)} ${names[i]} — *${s.points}* pts (${s.correct} ✅ ${s.wrong} ❌)`);
    const more = board.length > SHOWN ? `\n…and ${board.length - SHOWN} more` : '';
    const body = board.length ? lines.join('\n') + more : 'No points have been awarded yet.';

    return {
        text: `${heading}\n🎯 *${event.name}*\n\n${body}\n\n👥 ${plural(board.length, 'participant')}`,
        mentions,
    };
}
