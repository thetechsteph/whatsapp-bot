/** Types shared across the whole bot. */

/** The sections of the menu, in display order. */
export const CATEGORIES = ['general', 'group', 'utility', 'fun', 'owner'] as const;
export type CommandCategory = (typeof CATEGORIES)[number];

/**
 * WhatsApp identifies the same person in two ways:
 *  - PN  : phone-number JID  (12345@s.whatsapp.net)
 *  - LID : anonymous JID     (98765@lid)
 * Groups and chats may give us either one, so we keep both when we can find them.
 */
export interface SenderIdentity {
    /** The JID WhatsApp used in this message (PN or LID). */
    jid: string;
    /** Phone-number JID, if known. */
    pn: string | undefined;
    /** LID JID, if known. */
    lid: string | undefined;
    /** The display name the sender set for themselves. */
    name: string;
}
