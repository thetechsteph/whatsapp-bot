/**
 * WHO sent this message?
 *
 * WhatsApp now hides phone numbers in many chats and uses "LID" ids instead.
 * The same person can therefore appear as 12345@s.whatsapp.net (PN) in one
 * place and 98765@lid in another. Baileys gives us the second form in the
 * "...Alt" fields and keeps a PN<->LID lookup table, so we gather every form
 * we can and store them together.
 */
import { isJidGroup, isLidUser, isPnUser, jidDecode, jidNormalizedUser } from '@whiskeysockets/baileys';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';

import type { SenderIdentity } from '../types/index.js';
import { logger } from '../utils/logger.js';

/** "12345:7@s.whatsapp.net" -> "12345" (drops the device number and domain). */
export const userPart = (jid: string | null | undefined): string | undefined => (jid ? jidDecode(jid)?.user : undefined);


/**
 * Works out every identity we can find for a person, starting from one or two JIDs
 * (for example a quoted message's author or an @mention). Fills in the missing
 * PN/LID half from Baileys' lookup table.
 */
export async function resolveIdentity(
    socket: WASocket,
    jids: (string | null | undefined)[],
    name = 'Unknown',
): Promise<SenderIdentity> {
    const known = jids.filter((jid): jid is string => Boolean(jid)).map((jid) => jidNormalizedUser(jid));

    let pn = known.find((jid) => isPnUser(jid));
    let lid = known.find((jid) => isLidUser(jid));

    // Fill in the missing half from Baileys' lookup table.
    try {
        const mapping = socket.signalRepository.lidMapping;
        if (lid && !pn) {
            const found = await mapping.getPNForLID(lid);
            if (found) pn = jidNormalizedUser(found);
        } else if (pn && !lid) {
            const found = await mapping.getLIDForPN(pn);
            if (found) lid = jidNormalizedUser(found);
        }
    } catch (error) {
        logger.debug(`LID/PN lookup failed: ${String(error)}`);
    }

    return {
        jid: known[0] ?? pn ?? lid ?? '',
        pn,
        lid,
        name,
    };
}

export async function resolveSender(socket: WASocket, message: WAMessage): Promise<SenderIdentity> {
    const chatId = message.key.remoteJid ?? '';
    const inGroup = isJidGroup(chatId) === true;

    // In a group the sender is "participant"; in a private chat it is the chat itself.
    const primary = inGroup ? message.key.participant : message.key.remoteJid;
    const alternate = inGroup ? message.key.participantAlt : message.key.remoteJidAlt;

    return resolveIdentity(socket, [primary, alternate], message.pushName ?? 'Unknown');
}

//collects known identity for a sender

export function getIdentityKeys(sender: SenderIdentity): string[] {
    return [...new Set([sender.jid, sender.pn, sender.lid]
        .filter((jid): jid is string => Boolean(jid)))];
}

/** One stable id to store for a person: LID first (WhatsApp's newer id), then phone-number id. */
export const canonicalId = (identity: SenderIdentity): string => identity.lid ?? identity.pn ?? identity.jid;
