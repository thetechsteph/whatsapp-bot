import { config } from '../../config/config.js';
import { getQuotedText } from '../../utils/extractMessage.js';
import { fetchJson } from '../../utils/http.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';

interface TranslateResponse {
    translatedText?: string;
    error?: string;
}

export const translateCommand: Command = {
    name: 'translate',
    description: 'Translate text into another language.',
    category: 'utility',
    aliases: ['tr'],
    usage: '<language code> <text>  (or reply to a message)',
    examples: ['{p}translate es Good morning', 'Reply to a message with {p}translate fr'],
    minArgs: 1,
    cooldownSeconds: 5,
    needsConfig: 'Set TRANSLATE_API_URL (a LibreTranslate-compatible server) and optionally TRANSLATE_API_KEY',
    isAvailable: () => Boolean(config.translateUrl),
    async run(ctx) {
        const target = (ctx.args[0] as string).toLowerCase();
        if (!/^[a-z]{2,3}(-[a-z]{2,4})?$/.test(target)) throw new CommandError('🌍 Use a language code such as es, fr, de, ar, ja.');

        const text = ctx.args.slice(1).join(' ') || getQuotedText(ctx.message);
        if (!text) throw new CommandError(`🌍 Add some text, or reply to a message.\nExample: ${ctx.prefix}translate es Good morning`);
        if (text.length > 1000) throw new CommandError('🌍 That text is too long (max 1000 characters).');

        const { status, data } = await fetchJson<TranslateResponse>(`${config.translateUrl}/translate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ q: text, source: 'auto', target, format: 'text', ...(config.translateKey ? { api_key: config.translateKey } : {}) }),
        });

        if (status !== 200 || !data?.translatedText) throw new CommandError(`🌍 Translation failed${data?.error ? `: ${data.error}` : '.'}`);
        await ctx.reply(`🌍 *${target.toUpperCase()}*\n${data.translatedText}`);
    },
};
