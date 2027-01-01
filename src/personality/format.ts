/**
 * Message formatting shared by every part of the bot, so responses look consistent.
 *
 * WhatsApp formatting: *bold*  _italic_  `monospace`. Gothic lettering is reserved for
 * the bot's name and category headings; everything else stays in plain type.
 */

/** Converts A-Z and a-z to bold gothic (Fraktur) letters. Everything else is left alone. */
export function gothic(text: string): string {
    return [...text]
        .map((char) => {
            const code = char.charCodeAt(0);
            if (code >= 65 && code <= 90) return String.fromCodePoint(0x1d56c + code - 65);
            if (code >= 97 && code <= 122) return String.fromCodePoint(0x1d586 + code - 97);
            return char;
        })
        .join('');
}

export const bold = (text: string): string => `*${text}*`;
export const italic = (text: string): string => `_${text}_`;
/** Inline monospace, used for commands: `.menu` */
export const mono = (text: string): string => `\`${text}\``;

/** A thin divider for structured replies. */
export const RULE = '────────────────';

/** The knight's mark, kept for royal announcements only. */
export const SWORD = '⚔';

/** A heading in gothic lettering, e.g. for a category. */
export const heading = (text: string): string => gothic(text);

/** Title, a blank line, then the lines. Used by structured replies (help, info, lists). */
export function panel(title: string, lines: string[]): string {
    return [bold(title), '', ...lines].join('\n');
}

/** The first sentence of a description, without brackets, trimmed to a menu-friendly length. */
export function shortDescription(description: string): string {
    const first = (description.replace(/\s*\([^)]*\)/g, '').split(/\.\s|\.$/)[0] ?? '').trim();
    if (first.length <= 60) return first;
    const cut = first.slice(0, 58).replace(/\s+\S*$/, '');
    return `${cut}…`;
}
