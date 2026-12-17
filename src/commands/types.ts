import type { WASocket, WAMessage } from '@whiskeysockets/baileys';

export interface BotCommand {
    name: string;
    aliases?: string[];
    description: string;
    category: string;
    execute: (
        socket: WASocket,
        message: WAMessage,
        args: string[]
    ) => Promise<void>;
}