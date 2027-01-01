import { addLog } from '../../config/modlogs.js';
import { MAX_LIMIT, MIN_LIMIT, WARN_ACTIONS, getSettings, updateSettings } from '../../config/moderation.js';
import type { ModSettings, WarnAction } from '../../config/moderation.js';
import { canonicalId } from '../../core/identity.js';
import type { Command, CommandContext } from '../types.js';
import { CommandError } from '../types.js';

const onOff = (value: boolean): string => (value ? 'on' : 'off');

const ACTION_TEXT: Record<WarnAction, string> = {
    none: 'none (only announce it)',
    notify: 'notify (tag the admins)',
    kick: 'kick (remove the member)',
};

function showSettings(settings: ModSettings, prefix: string): string {
    return [
        '*Warning settings*',
        '',
        `Limit: ${settings.limit} warnings`,
        `At the limit: ${ACTION_TEXT[settings.action]}`,
        `Detection (flags for admin review): ${onOff(settings.detection)}`,
        `Flag alerts in the group: ${onOff(settings.alerts)}`,
        '',
        `${prefix}warnconfig limit <${MIN_LIMIT}-${MAX_LIMIT}>`,
        `${prefix}warnconfig action <${WARN_ACTIONS.join('|')}>`,
        `${prefix}warnconfig detection <on|off>`,
        `${prefix}warnconfig alerts <on|off>`,
    ].join('\n');
}

/** Saves a change, writes it to the moderation log and confirms it. */
async function applyChange(ctx: CommandContext, patch: Partial<ModSettings>, detail: string): Promise<void> {
    updateSettings(ctx.chatId, patch);
    addLog(ctx.chatId, { action: 'config', by: canonicalId(ctx.sender), byName: ctx.sender.name, detail });
    await ctx.reply(`✅ ${detail}`);
}

export const warnconfigCommand: Command = {
    name: 'warnconfig',
    description: 'Configure warnings and detection for this group. Admins only.',
    category: 'group',
    tone: 'neutral',
    usage: '[limit <n> | action <none|notify|kick> | detection <on|off> | alerts <on|off>]',
    examples: ['{p}warnconfig', '{p}warnconfig limit 3', '{p}warnconfig action kick', '{p}warnconfig detection on'],
    adminOnly: true,
    cooldownSeconds: 2,
    async run(ctx) {
        const setting = ctx.args[0]?.toLowerCase();
        const value = ctx.args[1]?.toLowerCase();
        const current = getSettings(ctx.chatId);

        if (!setting) {
            await ctx.reply(showSettings(current, ctx.prefix));
            return;
        }

        switch (setting) {
            case 'limit': {
                const limit = Number(value);
                if (!value || !Number.isInteger(limit) || limit < MIN_LIMIT || limit > MAX_LIMIT) {
                    throw new CommandError(`The limit must be a whole number from ${MIN_LIMIT} to ${MAX_LIMIT}.`);
                }
                await applyChange(ctx, { limit }, `Warning limit changed: ${current.limit} → ${limit}.`);
                return;
            }

            case 'action': {
                if (!value || !WARN_ACTIONS.includes(value as WarnAction)) {
                    throw new CommandError(`Choose one: ${WARN_ACTIONS.join(', ')}.\nWhatsApp does not allow bots to mute or ban members, so removal is the only automatic action.`);
                }
                // Removing members needs admin rights, so check up front instead of failing later.
                if (value === 'kick' && !(await ctx.group()).botIsAdmin) {
                    throw new CommandError('I need to be a group admin before removal can be enabled. Please make me an admin first.');
                }
                await applyChange(ctx, { action: value as WarnAction }, `Action at the limit changed: ${current.action} → ${value}.`);
                return;
            }

            case 'detection':
            case 'alerts': {
                if (value !== 'on' && value !== 'off') throw new CommandError(`Use: ${ctx.prefix}warnconfig ${setting} on|off`);
                await applyChange(ctx, { [setting]: value === 'on' }, `${setting === 'detection' ? 'Detection' : 'Flag alerts'} turned ${value}.`);
                return;
            }

            default:
                throw new CommandError(`Unknown setting. Use ${ctx.prefix}warnconfig to see the options.`);
        }
    },
};
