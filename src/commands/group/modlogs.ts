import { getLogs } from '../../config/modlogs.js';
import type { ModAction, ModLogEntry } from '../../config/modlogs.js';
import { mentionsOf } from '../../core/mentions.js';
import { formatDateTime } from '../../utils/format.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';

const DEFAULT_ENTRIES = 10;
const MAX_ENTRIES = 25;

const ACTION_LABEL: Record<ModAction, string> = {
    warn: '⚠️ Warn',
    reset: '♻️ Reset warnings',
    config: '⚙️ Settings',
    threshold: '🚨 Limit reached',
    kick: '🚪 Removed',
    kick_failed: '❗ Removal failed',
    flag_dismiss: '🔎 Flag dismissed',
};

export const modlogsCommand: Command = {
    name: 'modlogs',
    description: 'Show recent moderation activity. Admins only.',
    category: 'group',
    aliases: ['modlog'],
    usage: `[how many, up to ${MAX_ENTRIES}]`,
    examples: ['{p}modlogs', '{p}modlogs 20'],
    adminOnly: true,
    cooldownSeconds: 5,
    async run(ctx) {
        let count = DEFAULT_ENTRIES;
        if (ctx.args[0]) {
            count = Number(ctx.args[0]);
            if (!Number.isInteger(count) || count < 1 || count > MAX_ENTRIES) {
                throw new CommandError(`Please choose a number from 1 to ${MAX_ENTRIES}.`);
            }
        }

        const entries = getLogs(ctx.chatId, count);
        if (entries.length === 0) {
            await ctx.reply('📋 No moderation activity has been recorded for this group yet.');
            return;
        }

        // Names saved at the time are shown; a tag (which notifies) is only a fallback when no name was saved.
        const unnamed = [...new Set(entries.flatMap((e) => [!e.byName ? e.by : '', e.target && !e.targetName ? e.target : '']).filter(Boolean))];
        const tags = new Map((await mentionsOf(ctx.socket, unnamed)).map((m, i) => [unnamed[i] as string, m] as const));
        const mentions: string[] = [];
        const nameOf = (id: string | undefined, name: string | undefined): string => {
            if (name) return name;
            const tag = id ? tags.get(id) : undefined;
            if (!tag) return 'Unknown';
            mentions.push(tag.jid);
            return tag.tag;
        };

        const lines = entries.map((e: ModLogEntry) => {
            const people = e.target ? `${nameOf(e.by, e.byName)} → ${nameOf(e.target, e.targetName)}` : nameOf(e.by, e.byName);
            const extra = [e.reason ? `Reason: ${e.reason}` : '', e.detail ?? ''].filter(Boolean).join(' · ');
            return `${ACTION_LABEL[e.action]} · ${formatDateTime(e.at)}\n   ${people}${extra ? `\n   ${extra}` : ''}`;
        });

        await ctx.reply(`📋 *Moderation log (latest ${entries.length})*\n\n${lines.join('\n\n')}`, mentions.length ? mentions : undefined);
    },
};
