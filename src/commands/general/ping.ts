import type { WASocket, WAMessage } from '@whiskeysockets/baileys';

export async function pingCommand(
    socket: WASocket,
    message: WAMessage
): Promise<void> {
    const chatId = message.key.remoteJid;

    if (!chatId) return;

    await socket.sendMessage(chatId, {
        text: 'Pong! 🏓'
    });
}