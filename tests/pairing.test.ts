import './setup.js';

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createLoginPresenter, formatPairingCode, parseAuthSettings } from '../src/core/pairing.js';
import type { LoginOutput } from '../src/core/pairing.js';

/** Records what the presenter shows, and how often the code was requested. */
function harness(settings: ReturnType<typeof parseAuthSettings>, request: (n: string) => Promise<string>) {
    const seen = { qr: [] as string[], codes: [] as string[], errors: [] as string[], requests: [] as string[] };
    const out: LoginOutput = { showQr: (q) => seen.qr.push(q), code: (c) => seen.codes.push(c), info: () => undefined, error: (m) => seen.errors.push(m) };
    const socket = { requestPairingCode: async (n: string) => { seen.requests.push(n); return request(n); } };
    return { seen, present: createLoginPresenter(settings, out), socket: socket as never };
}

describe('auth settings', () => {
    it('defaults to QR, and cleans a valid pairing number', () => {
        assert.deepEqual(parseAuthSettings(undefined, undefined), { method: 'qr', number: '' });
        assert.deepEqual(parseAuthSettings('qr', '2348012345678'), { method: 'qr', number: '' });
        assert.deepEqual(parseAuthSettings(' Pairing ', '+234 801-234 (5678)'), { method: 'pairing', number: '2348012345678' });
    });

    it('falls back to QR with a warning when pairing is misconfigured', () => {
        for (const [method, number] of [['pairing', ''], ['pairing', 'abc'], ['pairing', '123'], ['pairing', '1'.repeat(16)], ['code', '2348012345678']] as const) {
            const settings = parseAuthSettings(method, number);
            assert.equal(settings.method, 'qr', `${method}/${number}`);
            assert.ok(settings.warning, `${method}/${number}`);
        }
    });

    it('formats codes for easy typing', () => {
        assert.equal(formatPairingCode('ABCD1234'), 'ABCD-1234');
        assert.equal(formatPairingCode('SHORT'), 'SHORT');
    });
});

describe('login presenter', () => {
    const pairing = parseAuthSettings('pairing', '2348012345678');

    it('QR mode shows every QR and never asks for a code', async () => {
        const h = harness(parseAuthSettings('qr', undefined), async () => 'NOPE0000');
        await h.present(h.socket, 'qr1');
        await h.present(h.socket, 'qr2');
        assert.deepEqual(h.seen.qr, ['qr1', 'qr2']);
        assert.equal(h.seen.requests.length, 0);
    });

    it('pairing mode requests the code ONCE per connection, however many QR refreshes arrive', async () => {
        const h = harness(pairing, async () => {
            await new Promise((resolve) => setTimeout(resolve, 30)); // slow reply: refreshes arrive while waiting
            return 'ABCD1234';
        });
        await Promise.all(['qr1', 'qr2', 'qr3'].map((qr) => h.present(h.socket, qr))); // concurrent refreshes
        await h.present(h.socket, 'qr4'); // and a later one
        await h.present(h.socket, 'qr5');

        assert.deepEqual(h.seen.requests, ['2348012345678'], 'exactly one request, with the cleaned number');
        assert.deepEqual(h.seen.codes, ['ABCD-1234']);
        assert.deepEqual(h.seen.qr, [], 'no QR is shown while the code is in use');
    });

    it('a new connection gets its own fresh code', async () => {
        const codes = ['AAAA1111', 'BBBB2222'];
        const first = harness(pairing, async () => codes[0] as string);
        const second = harness(pairing, async () => codes[1] as string);
        await first.present(first.socket, 'q');
        await second.present(second.socket, 'q');
        assert.deepEqual([first.seen.codes, second.seen.codes], [['AAAA-1111'], ['BBBB-2222']]);
    });

    it('falls back to the QR if WhatsApp refuses the code, and does not retry on the same connection', async () => {
        const h = harness(pairing, async () => { throw new Error('rate-overlimit'); });
        await h.present(h.socket, 'qr1');
        await h.present(h.socket, 'qr2');
        assert.equal(h.seen.requests.length, 1);
        assert.deepEqual(h.seen.qr, ['qr1', 'qr2']);
        assert.match(h.seen.errors[0] ?? '', /rate-overlimit.*Showing the QR code instead/);
    });
});
