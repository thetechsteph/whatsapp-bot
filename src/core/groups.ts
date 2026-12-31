/**
 * Group helpers: fetching group info (cached) and working out who is an admin.
 *
 * Group participants can be listed with PN or LID ids, so "is this person an
 * admin?" compares every identity we know for them, not just one.
 */
import type { GroupMetadata, GroupParticipant, WASocket } from '@whiskeysockets/baileys';

import type { SenderIdentity } from '../types/index.js';
import { userPart } from './identity.js';

/** Group info is cached briefly so busy groups do not trigger WhatsApp rate limits. */
const CACHE_MS = 60_000;
const cache = new Map<string, { at: number; metadata: GroupMetadata }>();

export async function getGroupMetadata(socket: WASocket, jid: string): Promise<GroupMetadata> {
    const hit = cache.get(jid);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.metadata;

    const metadata = await socket.groupMetadata(jid);
    cache.set(jid, { at: Date.now(), metadata });
    return metadata;
}

/** Forget a group's cached info (called when WhatsApp tells us it changed). */
export const invalidateGroup = (jid: string): void => {
    cache.delete(jid);
};

/** Everything a group command usually needs, worked out once. */
export interface GroupContext {
    metadata: GroupMetadata;
    admins: GroupParticipant[];
    senderIsAdmin: boolean;
    botIsAdmin: boolean;
}

/** All the id "user parts" a participant may be known by (PN, LID, raw id). */
const participantKeys = (p: GroupParticipant): string[] =>
    [p.id, p.lid, p.phoneNumber].map(userPart).filter((u): u is string => Boolean(u));

const isAdmin = (p: GroupParticipant): boolean => Boolean(p.admin) || p.isAdmin === true || p.isSuperAdmin === true;

export async function loadGroupContext(
    socket: WASocket,
    groupJid: string,
    sender: SenderIdentity,
): Promise<GroupContext> {
    const metadata = await getGroupMetadata(socket, groupJid);
    const admins = metadata.participants.filter(isAdmin);

    const senderKeys = [sender.jid, sender.pn, sender.lid].map(userPart).filter((u): u is string => Boolean(u));
    const botKeys = [socket.user?.id, socket.user?.lid].map(userPart).filter((u): u is string => Boolean(u));

    const matches = (keys: string[]) => (p: GroupParticipant) => participantKeys(p).some((k) => keys.includes(k));

    return {
        metadata,
        admins,
        senderIsAdmin: admins.some(matches(senderKeys)),
        botIsAdmin: admins.some(matches(botKeys)),
    };
}

/**
 * The group's owner (its creator), or undefined when WhatsApp does not tell us.
 * Uses the metadata "owner" field first, then falls back to the participant marked
 * "superadmin". Shared by .gcinfo and .admins so both always agree.
 */
export function findGroupOwner(metadata: GroupMetadata): GroupParticipant | undefined {
    const ownerKeys = [metadata.owner, metadata.ownerPn].map(userPart).filter((u): u is string => Boolean(u));

    return (
        metadata.participants.find((p) => participantKeys(p).some((key) => ownerKeys.includes(key))) ??
        metadata.participants.find((p) => p.admin === 'superadmin' || p.isSuperAdmin === true)
    );
}

/** Finds the group member who matches any of the given identity keys (PN or LID jids). */
export function findParticipant(metadata: GroupMetadata, identityKeys: string[]): GroupParticipant | undefined {
    const wanted = identityKeys.map(userPart).filter((u): u is string => Boolean(u));
    return metadata.participants.find((p) => participantKeys(p).some((key) => wanted.includes(key)));
}

/** True when the participant is a group admin or superadmin. */
export const isParticipantAdmin = (participant: GroupParticipant): boolean => isAdmin(participant);
