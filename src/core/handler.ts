import type {WAMessage} from "@whiskeysockets/baileys"

export function handleMessages(messages: WAMessage[]): void {
    for (const message of messages) {
        if (message.key.fromMe) continue;

        console.log('Incoming message:', message);
    }
}