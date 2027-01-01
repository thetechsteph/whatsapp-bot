/** A fake WhatsApp socket + message builder so the whole pipeline can be tested offline. */
import type { GroupMetadata, WAMessage, WASocket } from '@whiskeysockets/baileys';

import { unframe } from '../src/personality/frame.js';

export const OWNER_PN = '2348000000001@s.whatsapp.net';
export const OWNER_LID = '7770001@lid';
export const MEMBER_PN = '2348000000002@s.whatsapp.net';
export const MEMBER_LID = '7770002@lid';
export const ADMIN_PN = '2348000000003@s.whatsapp.net';
export const ADMIN_LID = '7770003@lid';
export const GROUP = '120363000000000001@g.us';

export interface Sent {
    jid: string;
    content: Record<string, unknown>;
    options: Record<string, unknown> | undefined;
}

export function groupMetadata(overrides: Partial<GroupMetadata> = {}): GroupMetadata {
    return {
        id: GROUP,
        subject: 'Round Table',
        desc: 'Knights only',
        owner: ADMIN_LID,
        creation: 1_700_000_000,
        announce: true,
        restrict: false,
        participants: [
            { id: ADMIN_LID, lid: ADMIN_LID, phoneNumber: ADMIN_PN, admin: 'superadmin' },
            { id: MEMBER_LID, lid: MEMBER_LID, phoneNumber: MEMBER_PN, admin: null },
            { id: OWNER_LID, lid: OWNER_LID, phoneNumber: OWNER_PN, admin: null },
        ],
        ...overrides,
    } as GroupMetadata;
}

/** Builds a socket that records everything the bot sends. */
export interface Kick {
    groupId: string;
    participants: string[];
    action: string;
}

/** The bot's own ids as the fake socket reports them. */
export const BOT_LID = '9990001@lid';
export const BOT_PN = '2348999999999@s.whatsapp.net';

/** Same group, but the bot is a member and (by default) an admin. */
export function withBot(meta: GroupMetadata, admin = true): GroupMetadata {
    return {
        ...meta,
        participants: [...meta.participants, { id: BOT_LID, lid: BOT_LID, phoneNumber: BOT_PN, admin: admin ? 'admin' : null }],
    } as GroupMetadata;
}

export function makeSocket(meta: GroupMetadata = groupMetadata(), options: { kickStatus?: string } = {}) {
    const sent: Sent[] = [];
    const kicks: Kick[] = [];
    const lidToPn = new Map([[OWNER_LID, OWNER_PN], [MEMBER_LID, MEMBER_PN], [ADMIN_LID, ADMIN_PN]]);
    const pnToLid = new Map([...lidToPn].map(([lid, pn]) => [pn, lid]));

    const socket = {
        user: { id: '2348999999999:3@s.whatsapp.net', lid: '9990001:3@lid' },
        signalRepository: {
            lidMapping: {
                getPNForLID: async (lid: string) => lidToPn.get(lid) ?? null,
                getLIDForPN: async (pn: string) => pnToLid.get(pn) ?? null,
            },
        },
        groupMetadata: async () => meta,
        groupParticipantsUpdate: async (groupId: string, participants: string[], action: string) => {
            kicks.push({ groupId, participants, action });
            return participants.map((jid) => ({ status: options.kickStatus ?? '200', jid, content: {} }));
        },
        updateMediaMessage: async (m: WAMessage) => m,
        sendMessage: async (jid: string, content: Record<string, unknown>, options?: Record<string, unknown>) => {
            sent.push({ jid, content, options });
            return {};
        },
    } as unknown as WASocket;

    return { socket, sent, kicks, texts: () => sent.map((s) => unframe(String(s.content['text'] ?? ''))) };
}

interface MsgOptions {
    text: string;
    /** Private chat: the chat JID (PN or LID). Group chat: ignored. */
    from?: string;
    fromAlt?: string;
    inGroup?: boolean;
    participant?: string;
    participantAlt?: string;
    fromMe?: boolean;
    ageSeconds?: number;
    quoted?: Record<string, unknown>;
    /** Author of the replied-to message (default: MEMBER_LID). */
    quotedParticipant?: string;
    quotedId?: string;
    /** A reply whose original message was deleted: the author is known but the content is gone. */
    quotedGone?: boolean;
    /** People @mentioned in the message. */
    mentions?: string[];
    /** The sender's display name (default "Tester"). */
    name?: string;
}

let counter = 0;
export function msg(o: MsgOptions): WAMessage {
    const chat = o.inGroup ? GROUP : (o.from ?? MEMBER_PN);
    const isReply = Boolean(o.quoted) || o.quotedGone === true;
    const contextInfo =
        isReply || o.mentions
            ? {
                  ...(isReply
                      ? {
                            stanzaId: o.quotedId ?? 'Q1',
                            participant: o.quotedParticipant ?? MEMBER_LID,
                            ...(o.quoted ? { quotedMessage: o.quoted } : {}),
                        }
                      : {}),
                  ...(o.mentions ? { mentionedJid: o.mentions } : {}),
              }
            : undefined;
    return {
        key: {
            remoteJid: chat,
            id: `TEST${++counter}`,
            fromMe: o.fromMe ?? false,
            ...(o.inGroup ? { participant: o.participant, participantAlt: o.participantAlt } : { remoteJidAlt: o.fromAlt }),
        },
        pushName: o.name ?? 'Tester',
        messageTimestamp: Math.floor(Date.now() / 1000) - (o.ageSeconds ?? 0),
        message: contextInfo ? { extendedTextMessage: { text: o.text, contextInfo } } : { conversation: o.text },
    } as unknown as WAMessage;
}
