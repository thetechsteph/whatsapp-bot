/**
 * Login presentation: QR code (default) or phone-number pairing code.
 *
 * Pairing code: instead of scanning a QR with a second device, the bot asks WhatsApp for an
 * 8-character code and the person types it into the bot phone's "Link with phone number" screen.
 * It is set up with AUTH_METHOD=pairing and PAIRING_NUMBER (the BOT's own number, not the owner's).
 *
 * The QR always remains available: it is the default, and it is shown automatically if the
 * pairing settings are missing or WhatsApp refuses the code request.
 */
import type { WASocket } from '@whiskeysockets/baileys';

export type AuthMethod = 'qr' | 'pairing';

export interface AuthSettings {
    method: AuthMethod;
    /** Digits only, with country code. Empty unless method is "pairing". */
    number: string;
    /** Explains why pairing was not used (shown once at startup). */
    warning?: string;
}

/** Turns the raw .env values into safe settings, falling back to QR when anything is wrong. */
export function parseAuthSettings(method: string | undefined, number: string | undefined): AuthSettings {
    const wanted = (method ?? '').trim().toLowerCase();
    if (wanted === '' || wanted === 'qr') return { method: 'qr', number: '' };

    if (wanted !== 'pairing') {
        return { method: 'qr', number: '', warning: `Unknown AUTH_METHOD "${method}". Using QR login instead.` };
    }

    const digits = (number ?? '').replace(/[\s+\-()]/g, '');
    if (!/^\d{8,15}$/.test(digits)) {
        return {
            method: 'qr',
            number: '',
            warning: "AUTH_METHOD=pairing needs PAIRING_NUMBER: the bot's own phone number, digits with country code (for example 2348012345678). Using QR login instead.",
        };
    }
    return { method: 'pairing', number: digits };
}

/** "ABCD1234" -> "ABCD-1234" (easier to read and type). */
export const formatPairingCode = (code: string): string => (code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code);

/** Where the presenter sends its output (the real logger in the bot, a recorder in tests). */
export interface LoginOutput {
    showQr(qr: string): void;
    code(formatted: string): void;
    info(message: string): void;
    error(message: string): void;
}

type PairingSocket = Pick<WASocket, 'requestPairingCode'>;

/**
 * Creates the login presenter for ONE connection. Call it for every "qr" event of that connection.
 *
 * WhatsApp sends a fresh QR every ~20 seconds. In pairing mode those refreshes are ignored: the
 * code is requested once per connection (requesting again would replace the code the person is
 * typing). If the connection drops, the reconnect creates a new presenter and a new code.
 */
export function createLoginPresenter(settings: AuthSettings, out: LoginOutput): (socket: PairingSocket, qr: string) => Promise<void> {
    let state: 'idle' | 'requesting' | 'issued' | 'fallback' = 'idle';

    return async (socket, qr) => {
        if (settings.method === 'qr' || state === 'fallback') {
            out.showQr(qr);
            return;
        }
        if (state !== 'idle') return; // already requested (or in flight) for this connection

        state = 'requesting'; // set BEFORE waiting, so a second qr event cannot start another request
        try {
            const code = await socket.requestPairingCode(settings.number);
            state = 'issued';
            out.code(formatPairingCode(code));
            out.info("On the bot's phone: WhatsApp > Linked devices > Link a device > Link with phone number instead, then enter the code.");
        } catch (error) {
            state = 'fallback';
            out.error(`WhatsApp did not give a pairing code (${error instanceof Error ? error.message : String(error)}). Showing the QR code instead.`);
            out.showQr(qr);
        }
    };
}
