import './setup.js';

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TITLE, frame, stripMarkers, unframe } from '../src/personality/frame.js';
import { invalidateGroup } from '../src/core/groups.js';
import { handleMessages, resetCooldowns } from '../src/core/handler.js';
import { ADMIN_LID, ADMIN_PN, GROUP, MEMBER_LID, MEMBER_PN, groupMetadata, makeSocket, msg } from './helpers.js';

const asMember = { inGroup: true, participant: MEMBER_LID, participantAlt: MEMBER_PN, name: 'Tom' } as const;
const asAdmin = { inGroup: true, participant: ADMIN_LID, participantAlt: ADMIN_PN, name: 'Ada' } as const;

async function run(message: ReturnType<typeof msg>) {
    resetCooldowns();
    invalidateGroup(GROUP);
    const fake = makeSocket(groupMetadata());
    await handleMessages(fake.socket, [message]);
    return fake;
}

/** Lines of a raw message that sit inside a monospace block. */
function insideBlocks(raw: string): string[] {
    let open = false;
    const inside: string[] = [];
    for (const line of raw.split('\n')) {
        const opens = (line.match(/```/g) ?? []).length;
        if (open || opens > 0) inside.push(line);
        if (opens % 2 === 1) open = !open;
    }
    return inside;
}

describe('reply frame', () => {
    it('puts the gothic name on top and the body in a monospace block', () => {
        assert.equal(TITLE, '𝕿𝖍𝖊 𝕰𝖒𝖕𝖗𝖊𝖘𝖘\'𝖘 𝕷𝖔𝖞𝖆𝖑 𝕶𝖓𝖎𝖌𝖍𝖙');
        assert.equal(frame('Pong.'), `${TITLE}\n\`\`\`Pong.\`\`\``);
        assert.equal(frame('Line one\n\nLine two'), `${TITLE}\n\`\`\`Line one\n\nLine two\`\`\``);
    });

    it('removes WhatsApp markers inside the block, but never multiplication signs or snake_case', () => {
        assert.equal(stripMarkers('*Bold* and _italic_ and `code`'), 'Bold and italic and code');
        assert.equal(stripMarkers('5*3*2 = *30*'), '5*3*2 = 30');
        assert.equal(stripMarkers('2 * 3 * 4'), '2 * 3 * 4');
        assert.equal(stripMarkers('my_file_name.txt is _new_.'), 'my_file_name.txt is new.');
    });

    it('keeps lines that tag people outside the block, so tags still work', () => {
        const raw = frame('@2348000000002 has been warned.\nReason: spam\nWarnings: 1/5\n@2348000000003 was told', { tagged: true });
        const lines = raw.split('\n');
        assert.equal(lines[0], TITLE);
        assert.equal(lines[1], '@2348000000002 has been warned.', 'tag line is plain');
        assert.equal(lines[2], '```Reason: spam');
        assert.equal(lines[3], 'Warnings: 1/5```');
        assert.equal(lines[4], '@2348000000003 was told');
    });

    it('does not add a second title, and can be switched off', () => {
        const raw = frame(`${TITLE}\nRoyal service.`);
        assert.equal(raw.split(TITLE).length - 1, 1);
        assert.equal(frame('hello *world*', {}, 'plain'), 'hello *world*');
    });

    it('unframe undoes the title and blocks', () => {
        assert.equal(unframe(frame('Pong.')), 'Pong.');
    });
});

describe('frame in real replies', () => {
    it('every reply has the title and a monospace body', async () => {
        for (const text of ['.ping', '.help', '.rules', '.knight']) {
            const raw = String((await run(msg({ text, ...asMember }))).sent[0]?.content['text']);
            assert.ok(raw.startsWith(TITLE), `${text}: ${raw}`);
            assert.match(raw, /```[\s\S]+```/, text);
        }
    });

    it('@tags stay outside the monospace block in real tagging commands', async () => {
        const tagall = String((await run(msg({ text: '.tagall Meeting', ...asAdmin }))).sent[0]?.content['text']);
        assert.ok(/@2348000000003/.test(tagall));
        assert.equal(insideBlocks(tagall).filter((l) => /@\d{5,}/.test(l)).length, 0, 'no tag line inside a block');
        assert.match(tagall, /```[\s\S]*Meeting[\s\S]*```/);
    });

    it('.calc keeps its multiplication signs', async () => {
        const text = (await run(msg({ text: '.calc 5*3*2', ...asMember }))).texts()[0] ?? '';
        assert.match(text, /5\*3\*2 = 30/);
    });

    it('.echo repeats the text exactly, without the frame', async () => {
        const raw = String((await run(msg({ text: '.echo *hi* _there_', ...asMember }))).sent[0]?.content['text']);
        assert.equal(raw, '*hi* _there_');
    });

    it('published announcements (leaderboard) are framed too', async () => {
        await run(msg({ text: '.setevent Quiz | desc', ...asAdmin }));
        const raw = String((await run(msg({ text: '.updateleaderboard', ...asAdmin }))).sent[0]?.content['text']);
        assert.ok(raw.startsWith(TITLE));
    });
});
