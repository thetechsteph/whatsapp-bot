/**
 * Sends the welcome message when people join a group.
 * Kept separate from events.ts so it can be tested without a real WhatsApp connection.
 */
import type { GroupParticipant, WASocket } from '@whiskeysockets/baileys';

import { getWelcomeSettings } from '../config/welcome.js';
import { getGroupMetadata } from './groups.js';
import { userPart } from './identity.js';
import { jidsOf, mentionsOf } from './mentions.js';

/**
 * Fills in {user} and {group}. Function replacers are used on purpose: with a plain
 * string, characters like "$&" in a group name would be treated as special patterns.
 */
export function renderWelcomeMessage(template: string, users: string, group: string): string {
    return template.replace(/\{user\}/g, () => users).replace(/\{group\}/g, () => group);
}

export async function sendWelcome(socket: WASocket, groupId: string, participants: GroupParticipant[]): Promise<void> {
    const settings = getWelcomeSettings(groupId);
    if (!settings.enabled) return;

    // Do not welcome ourselves when the bot itself is added to a group.
    const botKeys = [socket.user?.id, socket.user?.lid].map(userPart).filter((u): u is string => Boolean(u));
    const joined = participants.filter(
        (p) => ![p.id, p.lid, p.phoneNumber].map(userPart).some((key) => key && botKeys.includes(key)),
    );
    if (joined.length === 0) return;

    const metadata = await getGroupMetadata(socket, groupId);
    const tagged = await mentionsOf(socket, joined);
    const mentions = jidsOf(tagged);
    const users = tagged.map((m) => m.tag).join(', ');

    await socket.sendMessage(groupId, {
        text: renderWelcomeMessage(settings.message, users, metadata.subject),
        mentions,
    });
}
