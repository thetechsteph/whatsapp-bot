/**
 * Greetings: "hello", "hi", "hey"... said at the START of a message get an in-character
 * reply. Strict on purpose, so the knight never becomes a nuisance:
 *   - only at the very start of the message, as a whole word ("history" does not count)
 *   - only in short messages (a greeting, not a paragraph that happens to begin with "hey")
 *   - cooldowns: once per person every 10 minutes, and once per group every minute
 * People the bot would refuse commands from (blocked, or not approved in private mode) get no reply.
 */
import type { CommandContext } from '../commands/types.js';
import { audienceOf } from '../personality/audience.js';
import { say } from '../personality/lines.js';

/** hello, hello everyone, hi, hii, hey, heyy... (stretched spellings allowed). */
const GREETING = /^\s*(?:hello(?:\s+everyone)?|hi+|hey+)(?![\p{L}\p{N}_'’-])/iu;

/** A greeting is short. Longer messages that merely begin with "hey" are normal conversation. */
const MAX_WORDS = 6;

const PERSON_COOLDOWN_MS = 10 * 60_000;
const GROUP_COOLDOWN_MS = 60_000;

const personLast = new Map<string, number>();
const groupLast = new Map<string, number>();

/** Clears the cooldowns (used by the tests). */
export function resetGreetingCooldowns(): void {
    personLast.clear();
    groupLast.clear();
}

/** True if the text is a greeting we should answer. */
export const isGreeting = (text: string): boolean => GREETING.test(text) && text.trim().split(/\s+/).length <= MAX_WORDS;

/** Starts a cooldown unless one is running. Returns false while the person/group is still cooling down. */
function claim(ctx: CommandContext, now: number): boolean {
    const person = `${ctx.chatId}|${ctx.sender.jid}`;
    if (now - (personLast.get(person) ?? 0) < PERSON_COOLDOWN_MS) return false;
    if (ctx.isGroup && now - (groupLast.get(ctx.chatId) ?? 0) < GROUP_COOLDOWN_MS) return false;

    personLast.set(person, now);
    if (ctx.isGroup) groupLast.set(ctx.chatId, now);
    if (personLast.size > 5000) personLast.delete(personLast.keys().next().value as string);
    return true;
}

/** Replies to a greeting if it qualifies. `text` is the message text. Returns true if the bot replied. */
export async function greet(ctx: CommandContext, text: string, now = Date.now()): Promise<boolean> {
    if (!isGreeting(text) || !claim(ctx, now)) return false;

    const audience = await audienceOf(ctx);
    await ctx.reply(say('greeting', audience, { name: ctx.sender.name, prefix: ctx.prefix }));
    return true;
}
