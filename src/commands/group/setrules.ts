import { MAX_RULES_LENGTH, setRules } from '../../config/rules.js';
import { getQuotedText } from '../../utils/extractMessage.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';

export const setrulesCommand: Command = {
    name: 'setrules',
    description: "Set or update this group's rules (admins only).",
    category: 'group',
    usage: '<rules text>  (or reply to a message)',
    examples: ['{p}setrules 1. Be kind\n2. No spam', 'Reply to a message with {p}setrules'],
    adminOnly: true,
    cooldownSeconds: 5,
    async run(ctx) {
        // The rules can be typed after the command, or taken from a message the admin replied to.
        // ctx.text (not ctx.args) keeps the line breaks of multi-line rules.
        const text = (ctx.text || getQuotedText(ctx.message)).trim();

        if (!text) {
            throw new CommandError(
                `Usage: ${ctx.prefix}setrules <rules text>\nYou can also reply to a message with ${ctx.prefix}setrules.`,
            );
        }
        if (text.length > MAX_RULES_LENGTH) {
            throw new CommandError(`Those rules are too long (${text.length}/${MAX_RULES_LENGTH} characters).`);
        }

        setRules(ctx.chatId, text);
        await ctx.reply(`✅ Group rules saved. Members can read them with ${ctx.prefix}rules.`);
    },
};
