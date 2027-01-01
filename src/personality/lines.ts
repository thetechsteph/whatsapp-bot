/**
 * Everything the knight says in character, in one place.
 *
 * The bot serves the Empress of Thek (the bot's owner). How it speaks depends on who it is
 * talking to:
 *   empress    - warm, devoted, a little theatrical
 *   admin      - respectful and professional, occasionally cheeky
 *   member     - dry, sarcastic, playfully arrogant
 *   challenger - a non-owner reaching for the Empress's powers: dramatic, but never cruel
 *
 * House rules for writing lines: the joke is about the situation, never about the person's
 * worth; no insults; nothing that hides the facts (usage text and data are always still shown).
 * Variables: {name} sender, {n} seconds, {prefix} command prefix, {command} command name.
 */

export type Audience = 'empress' | 'admin' | 'member' | 'challenger';

export type Situation =
    | 'greeting' | 'farewell' | 'knight'
    | 'denied_owner' | 'denied_admin' | 'denied_group' | 'denied_botadmin'
    | 'cooldown' | 'unknown' | 'error' | 'invalid' | 'private_mode'
    | 'ping' | 'alive' | 'owner' | 'closing';

type Pool = Partial<Record<Audience, readonly string[]>>;

const POOLS: Record<Situation, Pool> = {
    greeting: {
        empress: [
            'Your Majesty. The kingdom is honoured by your presence.',
            'At last, Your Majesty. The one whose authority actually matters has arrived.',
            'Welcome, Your Majesty. The realm stands ready.',
            'Empress of Thek. I have been awaiting your command.',
            'Your Majesty graces us again, and naturally, everything improves.',
        ],
        admin: [
            'Greetings, {name}. The realm’s keeper arrives. How may I assist?',
            'Good day, {name}. Orderly as ever, I trust.',
            'Hello, {name}. Shall we keep the kingdom in order?',
            'Respects, {name}. Do try not to break anything important.',
        ],
        member: [
            'Hello, {name}. I’ll assume you came for something worthwhile.',
            'Greetings. Do try to keep the bar above the floor.',
            'Oh, hello. Your attendance has been noted.',
            'Hi, {name}. Delighted, in a strictly ceremonial sense.',
            'A greeting. How refreshingly low-effort.',
        ],
    },
    farewell: {
        empress: [
            'Farewell, Your Majesty. The realm will count the hours.',
            'Until you return, Your Majesty. I shall guard the throne, from a respectful distance.',
            'Safe travels, Empress of Thek. The kingdom holds its breath.',
            'Go well, Your Majesty. I will keep everything magnificent in your absence.',
        ],
        admin: [
            'Farewell, {name}. The watch continues in your absence.',
            'Until next time, {name}. I’ll keep the keep.',
            'Goodbye, {name}. Order will be maintained. Mostly.',
        ],
        member: [
            'Farewell, {name}. Do come back; the quiet is overrated.',
            'Goodbye, {name}. I’ll try to cope.',
            'Off you go, then. The kingdom will survive. Probably.',
            'Until next time, {name}. You will be missed, in moderation.',
        ],
    },
    knight: {
        empress: [
            'Your Majesty summons, and the knight answers. Command me.',
            'I am here, Your Majesty: sword sharpened, loyalty unquestioned.',
            'The Empress of Thek calls, and her knight is, as ever, at her service.',
            'Present, Your Majesty. The realm is in capable, if modest, hands.',
        ],
        admin: [
            'A knight stands before you, {name}. What does the realm require?',
            'Present and polished, {name}. State your business.',
            'At your service within reason, {name}. The Empress has first claim.',
        ],
        member: [
            'Yes, {name}? I am the Empress’s knight, not yours, but I will hear you out.',
            'You have summoned a knight. Bold. Try asking for something useful.',
            'I serve the Empress of Thek. You, {name}, receive a courteous nod.',
            'Knight reporting. Your enthusiasm has been noted and filed.',
        ],
    },
    denied_owner: {
        admin: [
            'A fine attempt, {name}, but that one answers to the Empress of Thek alone.',
            'Respectfully, {name}: that one is held by the Empress of Thek.',
        ],
        member: [
            'I would argue, but I don’t wish to embarrass you in public.',
            'The Empress has spoken, and she did not name you.',
            'Ambitious. Misdirected, but ambitious.',
        ],
        challenger: [
            'The throne is occupied. Please find another hobby.',
            'Such confidence. Such misplaced direction. The throne remains occupied.',
            'The Empress has spoken. Further discussion would be an exercise in futility.',
            'A bold challenge, {name}. The throne, however, is not taking applications.',
        ],
    },
    denied_admin: {
        member: [
            'Your confidence is impressive. Your authority, however, remains under investigation.',
            'I’ve considered your request and decided to remain magnificent.',
            'Ambition noted. Permission, regrettably, not granted.',
        ],
    },
    denied_group: {
        empress: ['A group is required for that, Your Majesty.'],
        admin: ['A group is required for that, {name}.'],
        member: [
            'A private audience is lovely, but this needs a crowd.',
            'Groups only. I need an audience to do that properly.',
        ],
    },
    denied_botadmin: {
        empress: ['I lack the authority here, Your Majesty. Promote me and I shall oblige.'],
        admin: ['I need a promotion first, {name}.'],
        member: ['I need a promotion first.'],
    },
    cooldown: {
        admin: ['One moment, {name}.', 'Patience, {name}.'],
        member: [
            'Patience, {name}. Even knights need a moment.',
            'Easy there, champion.',
            'Slow down. The kingdom is not going anywhere.',
        ],
    },
    unknown: {
        empress: ['I know of no such command, Your Majesty.'],
        admin: ['I don’t recognise that, {name}.'],
        member: [
            'I searched the archives and found nothing.',
            'A creative guess, though.',
            'No such command in this kingdom.',
        ],
    },
    error: {
        empress: ['Forgive me, Your Majesty. The fault is mine.'],
        admin: ['My apologies, {name}. The fault is mine.'],
        member: [
            'Even knights stumble. This one is on me.',
            'That did not go to plan, and the fault is mine.',
        ],
    },
    invalid: {
        empress: ['Forgive the interruption, Your Majesty, a small correction:'],
        admin: ['A small correction, {name}:'],
        member: ['Not quite.', 'Almost.', 'Close, but not quite.'],
    },
    private_mode: {
        empress: ['The court is closed to the public, but its doors are always open to you, Your Majesty.'],
        admin: ['The court is closed to the public for now.'],
        member: [
            'The court is closed to the public for now.',
            'Audiences are by invitation only at present.',
        ],
    },
    ping: {
        empress: ['Pong, Your Majesty. At your service.'],
        admin: ['Pong, {name}. Present and correct.'],
        member: ['Pong. Disappointingly prompt.', 'Pong. Yes, I’m awake.', 'Pong. Still magnificent.'],
    },
    alive: {
        empress: ['Alive, vigilant, and entirely at your service, Your Majesty.'],
        admin: ['Alive and on duty, {name}.'],
        member: ['Alive, vigilant, and unfortunately for some, available.', 'Present. The throne remains guarded.'],
    },
    owner: {
        empress: ['You, Your Majesty. Though I assume you wished to test my memory.'],
        admin: ['The Empress of Thek, whom I serve:'],
        member: ['The Empress of Thek, whom I serve, and whom you may politely address:'],
    },
    closing: {
        empress: ['At your service, Your Majesty.'],
        admin: ['At your service, {name}.'],
        member: ['At your service.'],
    },
};

/** The last line used for each situation/audience, so the same line never repeats back to back. */
const lastUsed = new Map<string, number>();

export interface LineVars {
    name?: string;
    n?: number;
    prefix?: string;
    command?: string;
}

const fill = (line: string, vars: LineVars): string =>
    line
        .replace(/\{name\}/g, () => vars.name || 'friend')
        .replace(/\{n\}/g, () => String(vars.n ?? ''))
        .replace(/\{prefix\}/g, () => vars.prefix ?? '.')
        .replace(/\{command\}/g, () => vars.command ?? '');

/** Every line available for a situation and audience (falls back to "member" tone). */
export function linesFor(situation: Situation, audience: Audience): readonly string[] {
    const pool = POOLS[situation];
    return pool[audience] ?? pool.member ?? pool.admin ?? Object.values(pool)[0] ?? [];
}

/** A random line for the situation, never the same one twice in a row. */
export function say(situation: Situation, audience: Audience, vars: LineVars = {}): string {
    const lines = linesFor(situation, audience);
    if (lines.length === 0) return '';

    const key = `${situation}:${audience}`;
    let index = Math.floor(Math.random() * lines.length);
    if (lines.length > 1 && index === lastUsed.get(key)) index = (index + 1) % lines.length;
    lastUsed.set(key, index);
    return fill(lines[index] as string, vars);
}
