/**
 * The knight's emblem: a sword raised before a shield, in gold on deep navy.
 * It is drawn as an SVG (assets/emblem.svg) and rendered to PNG with "sharp",
 * which the bot already uses for stickers, so no extra dependency is needed.
 */
import { readFile } from 'node:fs/promises';

import sharp from 'sharp';

const cache = new Map<number, Buffer>();

/** The emblem as a square PNG (default 512 px). Rendered once, then kept in memory. */
export async function getEmblemPng(size = 512): Promise<Buffer> {
    const cached = cache.get(size);
    if (cached) return cached;

    // From both src/personality and dist/personality the assets folder is two levels up.
    const svg = await readFile(new URL('../../assets/emblem.svg', import.meta.url));
    const png = await sharp(svg, { density: 300 }).resize(size, size).png().toBuffer();
    cache.set(size, png);
    return png;
}
