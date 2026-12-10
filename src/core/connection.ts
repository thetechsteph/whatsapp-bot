
import makeWASocket, {
    DisconnectReason,
    useMultiFileAuthState
} from '@whiskeysockets/baileys';

import qrcode from 'qrcode-terminal';

import { logger } from '../utils/logger.js';

import { handleMessages } from './handler.js';

type DisconnectError = {
    output?: {
        statusCode?: number;
    };
};

export async function startConnection(): Promise<void> {
    const { state, saveCreds } = await useMultiFileAuthState('./auth');

    const socket = makeWASocket({
        auth: state
    });

    socket.ev.on('messages.upsert', ({ messages, type }) => {
        if (type !== 'notify') return;

        handleMessages(messages);
    });

    socket.ev.on('creds.update', saveCreds);

    socket.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;

        console.log('Connection state:', connection);

        if (qr) {
            logger.info('Scan the QR code with WhatsApp.');
            qrcode.generate(qr, { small: true });
        }

        if (connection === 'open') {
            logger.success('WhatsApp connected successfully.');
        }

        if (connection === 'close') {
            const error = lastDisconnect?.error as
                | DisconnectError
                | undefined;

            const statusCode = error?.output?.statusCode;

            if (statusCode === DisconnectReason.loggedOut) {
                logger.error(
                    'WhatsApp session logged out. Delete the auth session and link again.'
                );
                return;
            }

            logger.warn('Connection closed. Reconnecting in 3 seconds...');

            setTimeout(() => {
                void startConnection();
            }, 3000);
        }
    });
}
