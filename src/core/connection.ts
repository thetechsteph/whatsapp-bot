/**
 * Owns the WhatsApp connection: login (QR or pairing code), saving the session, and
 * reconnecting after drops - without hammering WhatsApp when something is wrong.
 */
import makeWASocket, {
    Browsers,
    DisconnectReason,
    fetchLatestWaWebVersion,
    useMultiFileAuthState,
} from '@whiskeysockets/baileys';
import type { WASocket } from '@whiskeysockets/baileys';
import type { Boom } from '@hapi/boom';
import qrcode from 'qrcode-terminal';

import { config } from '../config/config.js';
import { getPrefix } from '../config/settings.js';
import { logger } from '../utils/logger.js';
import { baileysLogger } from './baileysLogger.js';
import { registerEvents } from './events.js';
import { isShuttingDown, onShutdown, shutdown } from './lifecycle.js';
import { createLoginPresenter, parseAuthSettings } from './pairing.js';
import { ownerJid } from './owner.js';

/** Give up after this many failed reconnects in a row. */
const MAX_FAILED_ATTEMPTS = 10;

let failedAttempts = 0;
let current: WASocket | undefined;
let hasShownQr = false;
let authWarned = false;

/** QR (default) or phone-number pairing code, from .env. */
const authSettings = parseAuthSettings(config.authMethod, config.pairingNumber);

onShutdown(() => {
    current?.end(undefined); // close the WhatsApp connection cleanly
});

/** Ask WhatsApp Web which protocol version is current; fall back to Baileys' built-in one. */
async function latestVersion(): Promise<[number, number, number] | undefined> {
    try {
        const result = await fetchLatestWaWebVersion();
        return result.error ? undefined : result.version;
    } catch {
        return undefined;
    }
}

export async function startConnection(): Promise<void> {
    const { state, saveCreds } = await useMultiFileAuthState(config.authDir);
    const version = await latestVersion();

    const socket = makeWASocket({
        auth: state,
        ...(version ? { version } : {}),
        // Presenting as Chrome on Ubuntu and skipping full history sync avoids the
        // "428 before QR" rejection reported on Baileys 7.x (macOS "Desktop" + history sync).
        browser: Browsers.ubuntu('Chrome'),
        syncFullHistory: false,
        logger: baileysLogger,
        markOnlineOnConnect: false, // keeps phone notifications working
    });
    current = socket;

    if (authSettings.warning && !authWarned) {
        authWarned = true;
        logger.warn(authSettings.warning);
    }
    // One presenter per connection: in pairing mode it asks for the code once, however many QR refreshes arrive.
    const presentLogin = createLoginPresenter(authSettings, {
        showQr: (qr) => {
            logger.info('Scan this QR code: WhatsApp > Settings > Linked devices > Link a device');
            qrcode.generate(qr, { small: true });
        },
        code: (formatted) => logger.success(`Pairing code: ${formatted}`),
        info: (message) => logger.info(message),
        error: (message) => logger.error(message),
    });

    socket.ev.on('creds.update', saveCreds); // persist login whenever it changes
    registerEvents(socket);

    socket.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
        if (qr) {
            hasShownQr = true;
            void presentLogin(socket, qr);
        }

        if (connection === 'open') {
            failedAttempts = 0;
            onConnected(socket);
        }

        if (connection === 'close') {
            const code = (lastDisconnect?.error as Boom | undefined)?.output?.statusCode;
            void onDisconnected(code);
        }
    });
}

function onConnected(socket: WASocket): void {
    logger.success(`${config.botName} v${config.version} is online as ${socket.user?.id ?? 'unknown'}`);
    logger.info(`Prefix: "${getPrefix()}" · Owner configured: ${config.ownerNumber ? 'yes' : 'NO (set OWNER_NUMBER)'}`);

    const owner = ownerJid();
    if (config.notifyOwnerOnStart && owner) {
        socket
            .sendMessage(owner, { text: `${config.botName} is online.\nSend ${getPrefix()}menu to begin.` })
            .catch((error: unknown) => logger.warn(`Could not notify owner: ${String(error)}`));
    }
}

async function onDisconnected(code: number | undefined): Promise<void> {
    if (isShuttingDown()) return;

    if (code === DisconnectReason.loggedOut) {
        logger.error('WhatsApp logged this device out. Delete the "auth" folder and start again to re-link.');
        return shutdown(1, 'logged out');
    }
    if (code === DisconnectReason.connectionReplaced) {
        logger.error('Another session replaced this one. Make sure the bot is only running once.');
        return shutdown(1, 'connection replaced');
    }

    // 515 is a normal "please reconnect" right after scanning the QR code.
    if (code === DisconnectReason.restartRequired) {
        logger.info('WhatsApp asked for a restart of the connection (normal after linking).');
        return startConnection();
    }

    failedAttempts++;
    if (failedAttempts > MAX_FAILED_ATTEMPTS) {
        logger.error(`Giving up after ${MAX_FAILED_ATTEMPTS} failed reconnects (last code ${code ?? 'unknown'}).`);
        return shutdown(1, 'too many failed reconnects');
    }

    // Wait longer after each failure: 3s, 6s, 12s ... capped at 60s.
    const delay = Math.min(3000 * 2 ** (failedAttempts - 1), 60_000);
    logger.warn(`Disconnected (code ${code ?? 'unknown'}). Reconnecting in ${delay / 1000}s (attempt ${failedAttempts}/${MAX_FAILED_ATTEMPTS})...`);
    if (code === 428 && !hasShownQr) logger.warn('Code 428 before any QR means WhatsApp rejected the handshake. Make sure Baileys is 7.2.4 or newer (npm ls @whiskeysockets/baileys).');
    if (code === 405) logger.warn('Code 405 usually means WhatsApp rejected this client version. Update Baileys (npm update @whiskeysockets/baileys).');

    await new Promise((resolve) => setTimeout(resolve, delay));
    if (!isShuttingDown()) await startConnection();
}
