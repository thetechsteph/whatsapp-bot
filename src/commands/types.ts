/**
 * What a command looks like.
 *
 * To add a command: create a file in the right folder, export an object that
 * matches `Command`, and add it to that folder's index.ts. The menu, help,
 * aliases and permission checks all pick it up automatically.
 */
import type { AnyMessageContent, MiscMessageGenerationOptions, WAMessage, WASocket } from '@whiskeysockets/baileys';

import type { GroupContext } from '../core/groups.js';
import type { CommandCategory, SenderIdentity } from '../types/index.js';

/** Throw this inside a command to show a friendly message to the user. */
export class CommandError extends Error {}

/** Everything a command needs, prepared by the handler. */
export interface CommandContext {
    socket: WASocket;
    /** The raw WhatsApp message that triggered the command. */
    message: WAMessage;
    /** Chat to answer in (a private chat or a group). */
    chatId: string;
    isGroup: boolean;
    sender: SenderIdentity;
    isOwner: boolean;
    /** The prefix in use right now, e.g. "." */
    prefix: string;
    /** The command as typed, lower-cased (could be an alias). */
    commandName: string;
    /** Words after the command: ".echo a b" -> ["a", "b"] */
    args: string[];
    /** Everything after the command, exactly as typed: ".echo a  b" -> "a  b" */
    text: string;
    /** Reply to the message (quoted). Optionally mention people. */
    reply(text: string, mentions?: string[]): Promise<void>;
    /** Reply with the text exactly as given (no royal frame). Used where the text must be repeated faithfully. */
    replyPlain(text: string): Promise<void>;
    /** Send anything (image, sticker, ...) to the chat, quoting the message. */
    send(content: AnyMessageContent, options?: MiscMessageGenerationOptions): Promise<void>;
    /** Group details + admin checks. Only works in groups. */
    group(): Promise<GroupContext>;
}

export interface Command {
    name: string;
    description: string;
    category: CommandCategory;
    /** Other names that run the same command. */
    aliases?: string[];
    /** Shown by ".help <command>", e.g. "<text>". */
    usage?: string;
    /** Shown by ".help <command>". Use {p} where the prefix goes. */
    examples?: string[];

    // --- Permissions (checked by the handler before run() is called) ---
    ownerOnly?: boolean;
    /** Only works inside groups. */
    groupOnly?: boolean;
    /** Sender must be a group admin (the owner is also allowed). Implies groupOnly. */
    adminOnly?: boolean;
    /** The bot itself must be a group admin. Implies groupOnly. */
    botAdminRequired?: boolean;

    // --- Validation / abuse protection ---
    /** Minimum number of arguments. If fewer are given the usage is shown. */
    minArgs?: number;
    /** Seconds a user must wait between uses (owner is exempt). Default 2. */
    cooldownSeconds?: number;

    /**
     * "neutral" keeps error messages plain (used for moderation, where jokes would be out of place).
     * Everything else gets the knight's in-character preface on errors.
     */
    tone?: 'neutral';

    /** Return false to hide the command (e.g. a required API key is missing). */
    isAvailable?: () => boolean;
    /** Human note for the docs, e.g. "Needs OPENWEATHER_API_KEY". */
    needsConfig?: string;

    run(ctx: CommandContext): Promise<void>;
}
