/**
 * The heart of the bot: every incoming message passes through here.
 *
 *   message -> filter -> parse ".command args" -> find command
 *           -> permission checks -> cooldown -> validate args -> run
 *
 * Nothing in here is allowed to throw upwards: one broken command must never
 * take the whole bot down.
 */
import { isJidBroadcast, isJidGroup, isJidNewsletter, isJidStatusBroadcast } from '@whiskeysockets/baileys';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';

import { getAccessData, isApproved, isBlocked } from '../config/access.js';
import { getIdentityKeys } from './identity.js';

import { findCommand } from '../commands/index.js';
import { CommandError } from '../commands/types.js';
import type { Command, CommandContext } from '../commands/types.js';
import { getPrefix } from '../config/settings.js';
import { extractMessageText } from '../utils/extractMessage.js';
import { logger } from '../utils/logger.js';
import { audienceOf } from '../personality/audience.js';
import { say } from '../personality/lines.js';
import type { Situation } from '../personality/lines.js';
import { greet, isGreeting } from './greetings.js';
import { buildContext } from './context.js';
import type { ParsedCommand } from './context.js';
import { startedAt } from './lifecycle.js';

/** Messages older than this (relative to startup) are replays, not new commands. */
const STALE_GRACE_MS = 30_000;
const cooldowns = new Map<string, number>();

/** Splits "  .Echo  hello   world " into its parts. Returns undefined if it is not a command. */
export function parseCommand(rawText: string, prefix: string): ParsedCommand | undefined {
    const text = rawText.trim();
    if (!text.startsWith(prefix)) return undefined;

    const withoutPrefix = text.slice(prefix.length).trimStart();
    const [first = '', ...rest] = withoutPrefix.split(/\s+/);
    if (!first) return undefined;

    return {
        prefix,
        commandName: first.toLowerCase(),
        args: rest.filter(Boolean),
        text: withoutPrefix.slice(first.length).trim(),
    };
}

/** Should this message be ignored completely? */
function shouldIgnore(message: WAMessage): boolean {
    const chatId = message.key.remoteJid;
    if (!message.message || !chatId) return true;
    if (message.key.fromMe) return true; // never react to our own messages
    if (isJidStatusBroadcast(chatId) || isJidBroadcast(chatId) || isJidNewsletter(chatId)) return true;

    const sentAt = Number(message.messageTimestamp ?? 0) * 1000;
    return sentAt > 0 && sentAt < startedAt - STALE_GRACE_MS;
}

/**
 * An in-character line followed by the plain facts. The joke never replaces the reason,
 * so people always know exactly why something was refused.
 */
async function flavored(ctx: CommandContext, situation: Situation, fact: string, challenger = false): Promise<string> {
    const audience = await audienceOf(ctx);
    const tone = challenger && audience === 'member' ? 'challenger' : audience;
    return `${say(situation, tone, { name: ctx.sender.name, prefix: ctx.prefix })}\n${fact}`;
}

/** Puts a short in-character remark in front of an invalid-argument message (moderation stays plain). */
async function invalidPreface(ctx: CommandContext, command: Command, message: string): Promise<string> {
    if (command.tone === 'neutral') return message;
    return `${say('invalid', await audienceOf(ctx), { name: ctx.sender.name })}\n${message}`;
}

/** True when the sender is not allowed to use the bot at all (blocked, or not approved in private mode). */
function accessDenial(ctx: CommandContext): 'blocked' | 'private' | undefined {
    if (ctx.isOwner) return undefined; // the owner always has access
    const identities = getIdentityKeys(ctx.sender);
    if (isBlocked(identities)) return 'blocked';
    if (getAccessData().mode === 'private' && !isApproved(identities)) return 'private';
    return undefined;
}

/** Returns a refusal message, or undefined when the sender may run the command. */
async function checkPermissions(command: Command, ctx: CommandContext): Promise<string | undefined> {
    const denial = accessDenial(ctx);
    if (denial === 'blocked') return 'You are not permitted to use this bot.'; // firm, no jokes
    if (denial === 'private') return flavored(ctx, 'private_mode', 'This bot is currently private. You need approval to use it.');

    // Preserve existing owner-only restrictions.
    if (command.ownerOnly && !ctx.isOwner) {
        return flavored(ctx, 'denied_owner', 'This command is for the bot owner only.', true);
    }

    const needsGroup = command.groupOnly || command.adminOnly || command.botAdminRequired;

    if (needsGroup && !ctx.isGroup) {
        return flavored(ctx, 'denied_group', 'This command only works inside a group.');
    }

    if (command.adminOnly || command.botAdminRequired) {
        const group = await ctx.group();

        if (command.adminOnly && !group.senderIsAdmin && !ctx.isOwner) {
            return flavored(ctx, 'denied_admin', 'Only group admins can use this command.');
        }

        if (command.botAdminRequired && !group.botIsAdmin) {
            return flavored(ctx, 'denied_botadmin', 'I need to be a group admin to do that. Please make me an admin first.');
        }
    }

    return undefined;
}

/** Returns seconds left to wait, or 0 when the command may run now. */
function checkCooldown(command: Command, ctx: CommandContext): number {
    if (ctx.isOwner) return 0;

    const key = `${ctx.sender.jid}:${command.name}`;
    const now = Date.now();
    const waitMs = (command.cooldownSeconds ?? 2) * 1000;
    const readyAt = cooldowns.get(key) ?? 0;

    if (now < readyAt) return Math.ceil((readyAt - now) / 1000);
    cooldowns.set(key, now + waitMs);
    return 0;
}

/** Clears all cooldowns (used by the tests). */
export const resetCooldowns = (): void => cooldowns.clear();

export const usageText = (command: Command, prefix: string): string =>
    `Usage: ${prefix}${command.name}${command.usage ? ` ${command.usage}` : ''}`;

async function handleOne(socket: WASocket, message: WAMessage): Promise<void> {
    if (shouldIgnore(message)) return;

    const chatId = message.key.remoteJid as string; // shouldIgnore guarantees it exists
    const isGroup = isJidGroup(chatId) === true;
    const prefix = getPrefix();

    const text = extractMessageText(message);
    const parsed = parseCommand(text, prefix);
    if (!parsed) {
        // Not a command. If it is a short greeting ("hello", "hey"...), answer in character, but only
        // for people who are allowed to use the bot at all.
        if (isGreeting(text)) {
            const ctx = await buildContext(socket, message, chatId, isGroup, { prefix, commandName: 'greeting', args: [], text: '' });
            if (!accessDenial(ctx)) await greet(ctx, text).catch((error: unknown) => logger.warn(`Greeting failed: ${String(error)}`));
        }
        return;
    }

    const command = findCommand(parsed.commandName);
    if (!command) {
        // Only answer unknown commands in private chats; in groups other bots may share the prefix.
        if (!isGroup) {
            const unknownCtx = await buildContext(socket, message, chatId, isGroup, parsed);
            await unknownCtx.reply(await flavored(unknownCtx, 'unknown', `Unknown command. Send ${prefix}menu to see what I can do.`));
        }
        return;
    }

    const ctx = await buildContext(socket, message, chatId, isGroup, parsed);

    try {
        const refusal = await checkPermissions(command, ctx);
        if (refusal) return await ctx.reply(refusal);

        // Check the arguments BEFORE the cooldown, so a typo does not make the user wait.
        if (ctx.args.length < (command.minArgs ?? 0)) return await ctx.reply(await invalidPreface(ctx, command, usageText(command, prefix)));

        const wait = checkCooldown(command, ctx);
        if (wait > 0) return await ctx.reply(await flavored(ctx, 'cooldown', `Please wait ${wait}s before using ${prefix}${command.name} again.`));

        await command.run(ctx);
    } catch (error) {
        if (error instanceof CommandError) {
            await invalidPreface(ctx, command, error.message).then((text) => ctx.reply(text)).catch(() => undefined);
            return;
        }
        // Log the details for the developer, show only a safe message to the user.
        logger.error(`Command "${command.name}" failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`);
        const failure = 'Something went wrong while running that command. Please try again later.';
        await (command.tone === 'neutral' ? Promise.resolve(failure) : flavored(ctx, 'error', failure)).then((text) => ctx.reply(text)).catch(() => undefined);
    }
}

/** Entry point called for every batch of incoming messages. */
export async function handleMessages(socket: WASocket, messages: WAMessage[]): Promise<void> {
    for (const message of messages) {
        try {
            await handleOne(socket, message);
        } catch (error) {
            logger.error(`Message handling failed: ${String(error)}`);
        }
    }
}
