/**
 * Text normalisation and the word lists used by the detector.
 *
 * Matching works on whole WORDS (never on pieces of words), after undoing common
 * tricks: capital letters, accents, "1d10t"-style digits, stretched letters
 * ("idiiiot") and spaced-out letters ("i d i o t"). This avoids the classic problem
 * of flagging innocent words that merely CONTAIN a bad word.
 *
 * The lists are a small starting point, not a complete filter. The bot owner can add
 * terms (for example in other languages) in data/moderation-terms.json:
 *   { "mild": ["word", ...], "severe": ["word", ...] }
 */
import { join } from 'node:path';

import { isRecord, readJsonFile } from '../../utils/jsonFile.js';
import { config } from '../../config/config.js';

/** Insults. On their own they only count a little; context decides. */
const MILD_TERMS = [
    'idiot', 'stupid', 'moron', 'dumb', 'dumbass', 'loser', 'trash', 'garbage', 'ugly', 'useless',
    'pathetic', 'worthless', 'clown', 'fool', 'scum', 'retard', 'retarded', 'bastard', 'bitch',
    'slut', 'whore', 'mumu', 'olodo',
];

/** Widely recognised slurs, stored ROT13-encoded so plain slurs are not written in the source. */
const SEVERE_ENCODED = [
    'avttre',
    'snttbg',
    'xvxr',
    'puvax',
    'fcvp',
    'jrgonpx',
    'tbbx',
    'genaal',
    'enturnq',
    'gbjryurnq',
];

const rot13 = (text: string): string =>
    text.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97));

/** The built-in severe terms (exposed so tests can check the list is present without spelling it). */
export const builtInSevereTerms = (): string[] => SEVERE_ENCODED.map(rot13);

/** Words that, just before an insult, usually mean it is NOT being used as one ("you are not stupid"). */
const NEGATIONS = new Set(['not', 'no', 'never', 'isn', 'aren', 'wasn', 'don', 'doesn', 'didn', 'aint', 'cant', 'cannot', 'won', 'wouldn']);

/** Threats and "go hurt yourself" phrasing, matched on the cleaned-up text. */
const THREAT_PATTERNS: RegExp[] = [
    /\b(i|ill|we)\s*(will|ll|am going to|m going to|gonna|going to)?\s*(kill|find|hurt|beat|stab|shoot|destroy|murder)\s*(you|u|ya)\b/,
    /\b(kill|hang|end)\s*your\s*self\b/,
    /\b(go|please)\s*(and\s*)?(die|kys)\b/,
    /\bkys\b/,
];

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i', '+': 't' };

interface Terms {
    mild: Set<string>;
    severe: Set<string>;
}

let terms: Terms | undefined;

/** Words of one list in their matching form (lower-case, no accents). */
const prepare = (list: string[]): string[] => list.map((w) => w.toLowerCase().normalize('NFKD').replace(/[^a-z]/g, '')).filter(Boolean);

function loadTerms(): Terms {
    const mild = new Set(prepare(MILD_TERMS));
    const severe = new Set(prepare(builtInSevereTerms()));

    // Optional extra words from the bot owner.
    const custom = readJsonFile(join(config.dataDir, 'moderation-terms.json'));
    if (isRecord(custom)) {
        for (const word of prepare(Array.isArray(custom['mild']) ? custom['mild'].filter((w): w is string => typeof w === 'string') : [])) mild.add(word);
        for (const word of prepare(Array.isArray(custom['severe']) ? custom['severe'].filter((w): w is string => typeof w === 'string') : [])) severe.add(word);
    }
    return { mild, severe };
}

/** Re-reads the owner's custom word file (used by tests). */
export function reloadTerms(): void {
    terms = undefined;
}

/**
 * Lower-cases, strips accents and invisible characters, removes @mentions, and
 * splits into plain words. Digit/symbol look-alikes are converted only inside words
 * that also contain letters, so ordinary numbers stay numbers.
 */
export function tokenize(text: string): string[] {
    const cleaned = text
        .normalize('NFKD')
        .replace(/[\u0300-\u036f\u200b-\u200f\u2060\ufeff]/g, '') // accents + zero-width characters
        .toLowerCase()
        .replace(/@\d+/g, ' '); // mentions are not words

    const tokens: string[] = [];
    for (const raw of cleaned.split(/[^a-z0-9@$!+]+/)) {
        const word = raw.replace(/[!+]+$/, ''); // "stupid!" ends with punctuation, not an "i"
        if (!word) continue;
        const letters = word.replace(/[^a-z]/g, '').length;
        const mapped = letters >= 2 ? word.replace(/[0-9@$!+]/g, (c) => LEET[c] ?? c) : word;
        const clean = mapped.replace(/[^a-z0-9]/g, '');
        if (clean) tokens.push(clean);
    }

    // "i d i o t": three or more single letters in a row are joined into one word.
    const joined: string[] = [];
    for (let i = 0; i < tokens.length; i++) {
        let end = i;
        while (end < tokens.length && /^[a-z]$/.test(tokens[end] as string)) end++;
        if (end - i >= 3) {
            joined.push(tokens.slice(i, end).join(''));
            i = end - 1;
        } else {
            joined.push(tokens[i] as string);
        }
    }
    return joined;
}

/** Ways a stretched word might be spelled: as typed, runs of 3+ squeezed to 1, squeezed to 2. */
const variants = (word: string): string[] => [...new Set([word, word.replace(/(.)\1{2,}/g, '$1'), word.replace(/(.)\1{2,}/g, '$1$1')])];

export interface TermHits {
    mild: string[];
    severe: string[];
    threat: boolean;
}

/** Looks for listed words (as whole words) and threat phrasing. */
export function scanText(text: string): TermHits {
    terms ??= loadTerms();
    const tokens = tokenize(text);
    const mild = new Set<string>();
    const severe = new Set<string>();

    tokens.forEach((token, index) => {
        const candidates = variants(token).flatMap((v) => [v, v.replace(/s$/, '')]);
        const severeHit = candidates.find((c) => terms?.severe.has(c));
        if (severeHit) severe.add(severeHit);

        const mildHit = candidates.find((c) => terms?.mild.has(c));
        if (mildHit) {
            const before = tokens.slice(Math.max(0, index - 2), index);
            if (!before.some((t) => NEGATIONS.has(t))) mild.add(mildHit);
        }
    });

    // "shut up" is rude only as a phrase.
    if (/\bshut\s*up\b/.test(tokens.join(' '))) mild.add('shut up');

    const phrase = tokens.join(' ');
    return { mild: [...mild], severe: [...severe], threat: THREAT_PATTERNS.some((p) => p.test(phrase)) };
}

/** Words that address "you", which makes an insult personal. */
export const addressesSomeone = (text: string): boolean => tokenize(text).some((t) => ['you', 'youre', 'your', 'ur', 'u', 'ya', 'yu', 'yourself'].includes(t));
