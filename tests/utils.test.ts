import './setup.js';

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import sharp from 'sharp';

import { calculate } from '../src/utils/calculator.js';
import { formatDuration } from '../src/utils/format.js';
import { imageToSticker, stickerToPng } from '../src/utils/sticker.js';

describe('calculator', () => {
    it('follows operator precedence and brackets', () => {
        assert.equal(calculate('2 + 3 * 4'), 14);
        assert.equal(calculate('(2 + 3) * 4'), 20);
        assert.equal(calculate('2 ^ 10'), 1024);
        assert.equal(calculate('-2 ^ 2'), -4);
        assert.equal(calculate('2 ^ -1'), 0.5);
        assert.equal(calculate('10 % 3'), 1);
        assert.equal(calculate('0.1 + 0.2'), 0.3);
    });
    it('rejects bad input', () => {
        for (const bad of ['', '1 +', '(1', '1/0', 'alert(1)', 'a+1', '1..2', '9'.repeat(200)]) assert.throws(() => calculate(bad), Error, bad);
    });
});

describe('formatDuration', () => {
    it('formats units', () => {
        assert.equal(formatDuration(5000), '5s');
        assert.equal(formatDuration(65_000), '1m 5s');
        assert.equal(formatDuration(93_784_000), '1d 2h 3m 4s');
    });
});

describe('sticker conversion', () => {
    it('turns an image into a 512x512 WebP and back into a PNG', async () => {
        const photo = await sharp({ create: { width: 200, height: 80, channels: 3, background: '#ff0066' } }).jpeg().toBuffer();
        const sticker = await imageToSticker(photo);
        const info = await sharp(sticker).metadata();
        assert.equal(info.format, 'webp');
        assert.equal(info.width, 512);
        assert.equal(info.height, 512);
        const png = await stickerToPng(sticker);
        assert.equal((await sharp(png).metadata()).format, 'png');
    });
});
