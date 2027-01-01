import './setup.js';

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import sharp from 'sharp';

import { getAllCommands, getVisibleCommands } from '../src/commands/index.js';
import { config } from '../src/config/config.js';
import { invalidateGroup } from '../src/core/groups.js';
import { handleMessages, resetCooldowns } from '../src/core/handler.js';
import { getEmblemPng } from '../src/personality/emblem.js';
import { gothic, shortDescription } from '../src/personality/format.js';
import { linesFor } from '../src/personality/lines.js';
import type { Audience, Situation } from '../src/personality/lines.js';
import { ADMIN_LID, ADMIN_PN, BOT_PN, GROUP, MEMBER_LID, MEMBER_PN, OWNER_LID, OWNER_PN, groupMetadata, makeSocket, msg } from './helpers.js';

const asMember = { inGroup: true, participant: MEMBER_LID, participantAlt: MEMBER_PN, name: 'Tom' } as const;
const asAdmin = { inGroup: true, participant: ADMIN_LID, participantAlt: ADMIN_PN, name: 'Ada' } as const;
const asOwner = { inGroup: true, participant: OWNER_LID, participantAlt: OWNER_PN, name: 'Boss' } as const;

async function run(message: ReturnType<typeof msg>) {
    resetCooldowns();
    invalidateGroup(GROUP);
    const fake = makeSocket(groupMetadata());
    await handleMessages(fake.socket, [message]);
    return fake;
}

const hasLine = (text: string, situation: Situation, audience: Audience, name: string): boolean =>
    linesFor(situation, audience).some((line) => text.includes(line.replaceAll('{name}', name)));

describe('royal identity', () => {
    it('the bot is named and sworn as specified', () => {
        assert.equal(config.botName, "The Empress's Loyal Knight");
        assert.equal(config.tagline, 'Royal service. Absolute loyalty.');
        assert.equal(config.allegiance, 'The Empress of Thek');
        assert.match(config.oath, /sworn to serve the Empress of Thek and attend to the affairs of her kingdom/);
    });
});

describe('.menu', () => {
    it('opens with the full name in gothic, the tagline, the oath and a royal closing', async () => {
        const fake = await run(msg({ text: '.menu', ...asMember }));
        const text = fake.texts()[0] ?? '';
        const raw = String(fake.sent[0]?.content['text']);
        assert.ok(raw.startsWith(gothic("The Empress's Loyal Knight")), 'starts with the bot name');
        assert.equal(raw.split(gothic("The Empress's Loyal Knight")).length - 1, 1, 'the title appears once');
        assert.match(text, /Royal service\. Absolute loyalty\./);
        assert.match(text, /A loyal knight sworn to serve the Empress of Thek and attend to the affairs of her kingdom\./);
        assert.ok(hasLine(text, 'closing', 'member', 'Tom'));
    });

    it('addresses the Empress as Your Majesty', async () => {
        const text = (await run(msg({ text: '.menu', ...asOwner }))).texts()[0] ?? '';
        assert.match(text, /At your service, Your Majesty\./);
        assert.doesNotMatch((await run(msg({ text: '.menu', ...asMember }))).texts()[0] ?? '', /Your Majesty/);
    });

    it('lists every category with its real commands, spaced cleanly, and stays compact', async () => {
        const text = (await run(msg({ text: '.menu', ...asMember }))).texts()[0] ?? '';
        const visible = getVisibleCommands(false);
        for (const command of visible) assert.match(text, new RegExp(`\\.${command.name}(?![\\w])`));
        assert.ok(text.length < 2800, `overview is ${text.length} characters`);
        assert.doesNotMatch(text, /\n{3,}/, 'no stacked blank lines');
        assert.ok(text.split('\n').every((line) => line.length <= 100), 'no run-on lines');
        assert.doesNotMatch(text, /╭|╰|│/, 'the old box layout is gone');
        assert.doesNotMatch(text, /\p{Extended_Pictographic}/u, 'no emoji in the menu');
    });

    it('shows a category with a short description per command (and only commands that exist)', async () => {
        const text = (await run(msg({ text: '.menu group', ...asMember }))).texts()[0] ?? '';
        const groupCommands = getVisibleCommands(false).filter((c) => c.category === 'group');
        assert.ok(groupCommands.length > 10);
        for (const command of groupCommands) assert.ok(text.includes(`.${command.name}  ${shortDescription(command.description)}`), command.name);
        assert.doesNotMatch(text, /\.ping/, 'other categories are not mixed in');
    });

    it('accepts a partial category name and rejects unknown ones, listing the real categories', async () => {
        assert.match((await run(msg({ text: '.menu gen', ...asMember }))).texts()[0] ?? '', /\.ping/);
        const bad = (await run(msg({ text: '.menu kingdom', ...asMember }))).texts()[0] ?? '';
        assert.match(bad, /no category called "kingdom"\. Categories: general, group, utility, fun\./);
    });

    it('keeps owner commands out of sight for non-owners, even by name', async () => {
        assert.match((await run(msg({ text: '.menu owner', ...asMember }))).texts()[0] ?? '', /no category called "owner"/);
        const owner = (await run(msg({ text: '.menu owner', ...asOwner }))).texts()[0] ?? '';
        assert.match(owner, /\.shutdown/);
    });

    it('short descriptions are concise: one sentence, no brackets, never over 60 characters', () => {
        for (const command of getAllCommands()) {
            const short = shortDescription(command.description);
            assert.ok(short.length > 0 && short.length <= 60, `${command.name}: "${short}"`);
            assert.doesNotMatch(short, /[()]/, command.name);
            assert.doesNotMatch(short, /\.$/, command.name);
        }
    });
});

describe('.help, .info and the royal touches', () => {
    it('.help introduces the knight with a clean layout', async () => {
        const text = (await run(msg({ text: '.help', ...asMember }))).texts()[0] ?? '';
        assert.match(text, /Royal guidance/);
        assert.match(text, /\.menu/);
        assert.match(text, /Royal service\. Absolute loyalty\./);
    });

    it('.info (and .about) sends the emblem with the royal description', async () => {
        for (const text of ['.info', '.about']) {
            const { sent } = await run(msg({ text, ...asMember }));
            assert.ok(Buffer.isBuffer(sent[0]?.content['image']), 'the emblem image is attached');
            const caption = String(sent[0]?.content['caption']);
            assert.ok(caption.startsWith(gothic("The Empress's Loyal Knight")));
            assert.match(caption, /Allegiance: The Empress of Thek/);
            assert.match(caption, /sworn to serve the Empress of Thek/);
        }
    });

    it('.ping, .alive and .owner speak in character and keep their facts', async () => {
        assert.match((await run(msg({ text: '.ping', ...asOwner }))).texts()[0] ?? '', /^Pong, Your Majesty\. At your service\./);
        assert.match((await run(msg({ text: '.ping', ...asMember }))).texts()[0] ?? '', /^Pong\./);

        const alive = (await run(msg({ text: '.alive', ...asMember }))).texts()[0] ?? '';
        assert.match(alive, /Online for \d+s\./);

        const owner = (await run(msg({ text: '.owner', ...asMember }))).texts()[0] ?? '';
        assert.match(owner, /The Empress of Thek: Test Owner/);
        assert.match(owner, /Contact: https:\/\/wa\.me\/2348000000001/);
    });
});

describe('the emblem', () => {
    it('is a 512x512 PNG: gold sword on deep navy', async () => {
        const png = await getEmblemPng();
        const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
        assert.equal(info.width, 512);
        assert.equal(info.height, 512);

        const pixel = (x: number, y: number) => [0, 1, 2].map((c) => data[(y * info.width + x) * info.channels + c] as number);
        const [cr, cg, cb] = pixel(4, 4) as [number, number, number];
        assert.ok(cr < 40 && cg < 40 && cb < 70, 'corner is dark navy');
        const [br, bg, bb] = pixel(247, 200) as [number, number, number];
        assert.ok(br > 150 && bg > 110 && bb < 150 && br > bb + 50, `blade is gold (${br},${bg},${bb})`);
    });

    it('is drawn once and reused, in any requested size', async () => {
        assert.equal(await getEmblemPng(), await getEmblemPng());
        assert.equal((await sharp(await getEmblemPng(640)).metadata()).width, 640);
    });

    it('the artwork ships with the project', () => {
        const svg = new URL('../assets/emblem.svg', import.meta.url);
        assert.ok(existsSync(svg));
        assert.match(readFileSync(svg, 'utf8'), /<title>The Empress's Loyal Knight<\/title>/);
    });
});

describe('.setemblem', () => {
    it('is owner only', async () => {
        const text = (await run(msg({ text: '.setemblem', ...asAdmin }))).texts()[0] ?? '';
        assert.match(text, /This command is for the bot owner only\./);
    });

    it("sets the bot's profile picture to the emblem for the owner", async () => {
        resetCooldowns();
        const fake = makeSocket(groupMetadata());
        const calls: { jid: string; content: unknown }[] = [];
        (fake.socket as unknown as { updateProfilePicture: (jid: string, content: unknown) => Promise<void> }).updateProfilePicture = async (jid, content) => {
            calls.push({ jid, content });
        };
        await handleMessages(fake.socket, [msg({ text: '.setemblem', ...asOwner })]);
        assert.equal(calls[0]?.jid, BOT_PN);
        assert.ok(Buffer.isBuffer(calls[0]?.content));
        assert.match(fake.texts()[0] ?? '', /emblem now watches over my profile/);
    });

    it('reports a WhatsApp failure plainly', async () => {
        resetCooldowns();
        const fake = makeSocket(groupMetadata());
        (fake.socket as unknown as { updateProfilePicture: () => Promise<void> }).updateProfilePicture = async () => {
            throw new Error('rejected');
        };
        await handleMessages(fake.socket, [msg({ text: '.setemblem', ...asOwner })]);
        assert.match(fake.texts().join('\n'), /WhatsApp did not accept the profile picture/);
    });
});
