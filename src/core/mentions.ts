/**
 * Tagging (@mentioning) people reliably.
 *
 * WhatsApp now identifies many members by an anonymous LID, but a mention made with a
 * LID often fails to tag (notify) the person. A mention made with their PHONE NUMBER
 * works. So every command builds its mentions here: we use the phone number whenever
 * we know it (from the group's member list, or by looking the LID up), and only fall
 * back to the LID when no phone number can be found.
 *
 * A Mention has two parts that must always be used together:
 *   tag - the visible "@2348..." text to put in the message
 *   jid - the id to put in the message's mentions list
 */
import { isLidUser, isPnUser, jidNormalizedUser } from '@whiskeysockets/baileys';
import type { GroupParticipant, WASocket } from '@whiskeysockets/baileys';

import { userPart } from './identity.js';

export interface Mention {
    tag: string;
    jid: string;
}

/** Best mentionable form of a person: a group participant, or any phone-number/LID jid. */
export async function mentionOf(socket: WASocket, who: GroupParticipant | string): Promise<Mention> {
    const jid = jidNormalizedUser(typeof who === 'string' ? who : who.id);
    let best = jid;

    const knownNumber = typeof who === 'string' ? undefined : who.phoneNumber;
    if (knownNumber) {
        best = jidNormalizedUser(knownNumber); // the group already told us their number
    } else if (isLidUser(jid) && !isPnUser(jid)) {
        try {
            const found = await socket.signalRepository.lidMapping.getPNForLID(jid);
            if (found) best = jidNormalizedUser(found);
        } catch {
            // No number known: the LID form is the best we have.
        }
    }
    return { jid: best, tag: `@${userPart(best) ?? best.split('@')[0]}` };
}

/** Same as mentionOf for a list (keeps the order). */
export function mentionsOf(socket: WASocket, people: (GroupParticipant | string)[]): Promise<Mention[]> {
    return Promise.all(people.map((person) => mentionOf(socket, person)));
}

/** Just the ids, for the "mentions" field of a message. */
export const jidsOf = (mentions: Mention[]): string[] => mentions.map((m) => m.jid);
