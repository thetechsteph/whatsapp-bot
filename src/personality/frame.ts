/**
 * The reply frame: every reply from the knight carries the bot's name as a gothic title, with the
 * body in a monospace block.
 *
 *   𝕿𝖍𝖊 𝕰𝖒𝖕𝖗𝖊𝖘𝖘'𝖘 𝕷𝖔𝖞𝖆𝖑 𝕶𝖓𝖎𝖌𝖍𝖙
 *   ```the reply text```
 *
 * Details that keep replies working:
 *  - Lines containing an @tag stay OUTSIDE the monospace block, so tags render and notify exactly as before.
 *  - *bold*, _italic_ and `code` markers are removed inside the block (WhatsApp would show them as raw symbols).
 *  - A reply that already starts with the title (the menu, for example) does not get a second one.
 *  - REPLY_STYLE=plain in .env switches the frame off.
 */
import { config } from '../config/config.js';
import { gothic } from './format.js';

export const TITLE = gothic(config.botName);

/** Removes WhatsApp style markers, but not a lone "*" used as a multiplication sign. */
export function stripMarkers(line: string): string {
    return line
        .replace(/(?<![\w*])\*(?=\S)([^*\n]*?\S)\*(?![\w*])/g, '$1')
        .replace(/(^|[\s(])_(?=\S)([^_\n]*?\S)_(?=[\s.,;:!?)]|$)/g, '$1$2')
        .replace(/`([^`\n]+)`/g, '$1');
}

const hasTag = (line: string): boolean => /@\d{5,}/.test(line);

/** Puts a reply in the royal frame. `tagged` is true when the message mentions people. */
export function frame(text: string, options: { tagged?: boolean } = {}, style: string = config.replyStyle): string {
    if (style === 'plain' || !text.trim()) return text;

    const lines = text.split('\n');
    const hasTitle = lines[0] === TITLE;
    const body = hasTitle ? lines.slice(1) : lines;

    // Group lines: tag lines stay plain, everything else goes into monospace blocks.
    const parts: string[] = [];
    let block: string[] = [];
    const flush = (): void => {
        const trimmed = block.join('\n').trim();
        if (trimmed) parts.push(`\`\`\`${trimmed}\`\`\``);
        block = [];
    };
    for (const line of body) {
        if (options.tagged && hasTag(line)) {
            flush();
            parts.push(line);
        } else {
            block.push(stripMarkers(line));
        }
    }
    flush();

    return [TITLE, ...parts].join('\n');
}

/** Undoes frame() as far as possible (title and blocks removed). Used by the tests. */
export function unframe(text: string): string {
    const lines = text.split('\n');
    if (lines[0] === TITLE) lines.shift();
    return lines.join('\n').replace(/```/g, '');
}
