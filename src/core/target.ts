/**
 * Works out WHICH member a moderation command is about.
 * The target is the author of the message the admin replied to, or (when allowed)
 * the first person @mentioned. We then check they are really a member of this group.
 */
import type { GroupParticipant } from '@whiskeysockets/baileys';

import type { CommandContext } from '../commands/types.js';
import { CommandError } from '../commands/types.js';
import type { SenderIdentity } from '../types/index.js';
import { getMentionedJids, getQuotedAuthor } from '../utils/extractMessage.js';
import { findParticipant, isParticipantAdmin } from './groups.js';
import { getIdentityKeys, resolveIdentity, userPart } from './identity.js';
import { isOwner } from './owner.js';

export interface Target {
    identity: SenderIdentity;
    /** The group member record, or undefined if they are no longer in the group. */
    participant: GroupParticipant | undefined;
    isBot: boolean;
    isSelf: boolean;
    isAdmin: boolean;
    isOwner: boolean;
}

interface Options {
    /** Also accept an @mention (otherwise only a reply works). */
    allowMention: boolean;
    /** Shown when no target could be found. */
    usage: string;
}

export async function resolveTarget(ctx: CommandContext, options: Options): Promise<Target> {
    const jid = getQuotedAuthor(ctx.message) ?? (options.allowMention ? getMentionedJids(ctx.message)[0] : undefined);
    if (!jid) throw new CommandError(options.usage);

    const identity = await resolveIdentity(ctx.socket, [jid]);
    const keys = getIdentityKeys(identity);
    if (keys.length === 0) throw new CommandError("I couldn't tell who that message was from. Please try again.");

    const { metadata } = await ctx.group();
    const participant = findParticipant(metadata, keys);

    // Compare people by the "user part" of their ids (PN and LID forms both included).
    const parts = (jids: (string | null | undefined)[]): string[] => jids.map(userPart).filter((u): u is string => Boolean(u));
    const targetParts = parts(keys);
    const matches = (others: string[]): boolean => parts(others).some((part) => targetParts.includes(part));

    return {
        identity,
        participant,
        isBot: matches([ctx.socket.user?.id, ctx.socket.user?.lid].filter((id): id is string => Boolean(id))),
        isSelf: matches(getIdentityKeys(ctx.sender)),
        isAdmin: participant ? isParticipantAdmin(participant) : false,
        isOwner: await isOwner(ctx.socket, identity),
    };
}
