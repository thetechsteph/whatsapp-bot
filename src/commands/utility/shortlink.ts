import { config } from '../../config/config.js';
import { fetchJson } from '../../utils/http.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';

interface IsGdResponse {
    shorturl?: string;
    errormessage?: string;
}

export const shortlinkCommand: Command = {
    name: 'shortlink',
    description: 'Shorten a URL (uses the free is.gd service).',
    category: 'utility',
    aliases: ['short'],
    usage: '<url>',
    examples: ['{p}shortlink https://example.com/a/very/long/page'],
    minArgs: 1,
    cooldownSeconds: 5,
    needsConfig: 'Set ENABLE_SHORTLINK=true',
    isAvailable: () => config.shortlinkEnabled,
    async run(ctx) {
        // Only accept real http(s) links.
        let url: URL;
        try {
            url = new URL(ctx.args[0] as string);
            if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('bad protocol');
        } catch {
            throw new CommandError('🔗 Please send a valid link starting with http:// or https://');
        }

        const { data } = await fetchJson<IsGdResponse>(`https://is.gd/create.php?format=json&url=${encodeURIComponent(url.href)}`);
        if (!data?.shorturl) throw new CommandError(`🔗 Could not shorten that link${data?.errormessage ? `: ${data.errormessage}` : '.'}`);

        await ctx.reply(`🔗 ${data.shorturl}`);
    },
};
