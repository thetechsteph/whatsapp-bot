/** A fake WhatsApp socket + message builder so the whole pipeline can be tested offline. */
import type { GroupMetadata, WAMessage, WASocket } from '@whiskeysockets/baileys';
import { approveUser } from '../src/config/access.js';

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
export function makeSocket(meta: GroupMetadata = groupMetadata()) {
    const sent: Sent[] = [];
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
        updateMediaMessage: async (m: WAMessage) => m,
        sendMessage: async (jid: string, content: Record<string, unknown>, options?: Record<string, unknown>) => {
            sent.push({ jid, content, options });
            return {};
        },
    } as unknown as WASocket;

    return { socket, sent, texts: () => sent.map((s) => String(s.content['text'] ?? '')) };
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
}

let counter = 0;
export function msg(o: MsgOptions): WAMessage {
    const chat = o.inGroup ? GROUP : (o.from ?? MEMBER_PN);
    const contextInfo = o.quoted ? { stanzaId: 'Q1', participant: MEMBER_LID, quotedMessage: o.quoted } : undefined;
    return {
        key: {
            remoteJid: chat,
            id: `TEST${++counter}`,
            fromMe: o.fromMe ?? false,
            ...(o.inGroup ? { participant: o.participant, participantAlt: o.participantAlt } : { remoteJidAlt: o.fromAlt }),
        },
        pushName: 'Tester',
        messageTimestamp: Math.floor(Date.now() / 1000) - (o.ageSeconds ?? 0),
        message: contextInfo ? { extendedTextMessage: { text: o.text, contextInfo } } : { conversation: o.text },
    } as unknown as WAMessage;
}
