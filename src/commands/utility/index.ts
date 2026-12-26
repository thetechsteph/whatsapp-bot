/** Utility commands. Add a new one here after creating its file. */
import type { Command } from '../types.js';
import { calcCommand } from './calc.js';
import { qrCommand } from './qr.js';
import { shortlinkCommand } from './shortlink.js';
import { stickerCommand } from './sticker.js';
import { toimgCommand } from './toimg.js';
import { translateCommand } from './translate.js';
import { weatherCommand } from './weather.js';

export const utilityCommands: Command[] = [
    stickerCommand,
    toimgCommand,
    calcCommand,
    qrCommand,
    shortlinkCommand,
    translateCommand,
    weatherCommand,
];
