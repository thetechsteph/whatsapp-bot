/**
 * Is this sender the bot's owner?
 *
 * The owner is configured in ".env" as OWNER_NUMBER (phone number) and,
 * optionally, OWNER_LID. We compare against every identity we know for the
 * sender (see identity.ts), so it works whether WhatsApp shows the owner as a
 * phone number or as a LID, in private chats and in groups.
 */
import { jidNormalizedUser } from '@whiskeysockets/baileys';
import type { WASocket } from '@whiskeysockets/baileys';

import { config } from '../config/config.js';
import type { SenderIdentity } from '../types/index.js';
import { userPart } from './identity.js';

let cachedOwnerLid: string | undefined;

/** Looks up the owner's LID from their phone number (cached once found). */
async function ownerLidFromNumber(socket: WASocket): Promise<string | undefined> {
    if (cachedOwnerLid) return cachedOwnerLid;
    if (!config.ownerNumber) return undefined;

    try {
        const found = await socket.signalRepository.lidMapping.getLIDForPN(`${config.ownerNumber}@s.whatsapp.net`);
        if (found) cachedOwnerLid = userPart(jidNormalizedUser(found));
    } catch {
        // No mapping yet - the other checks below may still match.
    }
    return cachedOwnerLid;
}

export async function isOwner(socket: WASocket, sender: SenderIdentity): Promise<boolean> {
    if (!config.ownerNumber && !config.ownerLid) return false;

    const senderPn = userPart(sender.pn);
    const senderLid = userPart(sender.lid);

    if (config.ownerNumber && senderPn === config.ownerNumber) return true;
    if (config.ownerLid && senderLid === config.ownerLid) return true;

    if (senderLid) {
        const ownerLid = await ownerLidFromNumber(socket);
        if (ownerLid && ownerLid === senderLid) return true;
    }
    return false;
}

/** The owner's chat JID, used for DMs (startup notice, ".broadcast" preview). */
export const ownerJid = (): string | undefined =>
    config.ownerNumber ? `${config.ownerNumber}@s.whatsapp.net` : undefined;
