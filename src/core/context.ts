/**
 * Builds the CommandContext object handed to every command.
 * Keeping this in one place means commands never touch raw Baileys details.
 */
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';

import type { CommandContext } from '../commands/types.js';
import { loadGroupContext } from './groups.js';
import type { GroupContext } from './groups.js';
import { resolveSender } from './identity.js';
import { isOwner } from './owner.js';

export interface ParsedCommand {
    prefix: string;
    commandName: string;
    args: string[];
    text: string;
}

export async function buildContext(
    socket: WASocket,
    message: WAMessage,
    chatId: string,
    isGroup: boolean,
    parsed: ParsedCommand,
): Promise<CommandContext> {
    const sender = await resolveSender(socket, message);
    const owner = await isOwner(socket, sender);

    // Group info is loaded only if a command asks for it, then reused.
    let groupInfo: Promise<GroupContext> | undefined;

    return {
        socket,
        message,
        chatId,
        isGroup,
        sender,
        isOwner: owner,
        ...parsed,

        async reply(text, mentions) {
            await socket.sendMessage(chatId, { text, ...(mentions ? { mentions } : {}) }, { quoted: message });
        },
        async send(content, options) {
            await socket.sendMessage(chatId, content, { quoted: message, ...options });
        },
        group() {
            if (!isGroup) return Promise.reject(new Error('This command only works in groups.'));
            groupInfo ??= loadGroupContext(socket, chatId, sender);
            return groupInfo;
        },
    };
}
