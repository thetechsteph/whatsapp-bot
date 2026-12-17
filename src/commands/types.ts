import type {WASocket, WAMessage} from '@whiskeysockets/baileys';

export interface BotCommand {
    name: string;
    description: string;
    category: string;
    execute: (
        socket: WASocket,
        message: WAMessage
    ) => Promise<void>;
}