import {
  DEFAULT_WELCOME_MESSAGE,
  MAX_WELCOME_LENGTH,
  getWelcomeSettings,
  resetWelcomeSettings,
  setWelcomeEnabled,
  setWelcomeMessage,
} from "../../config/welcome.js";

import type { Command } from "../types.js";
import { CommandError } from "../types.js";

export const welcomeCommand: Command = {
  name: "welcome",
  description: "Configure group welcome messages.",
  category: "group",
  usage: "[on|off|set|reset]",
  examples: [
    "{p}welcome",
    "{p}welcome on",
    "{p}welcome off",
    "{p}welcome set Welcome {user} to {group}!",
    "{p}welcome reset",
  ],
  groupOnly: true,
  adminOnly: true,

  async run(ctx) {
    const action = ctx.args[0]?.toLowerCase();
    const settings = getWelcomeSettings(ctx.chatId);

    if (!action) {
      await ctx.reply(
        `👋 *WELCOME SETTINGS*\n\n` +
          `Status: ${settings.enabled ? "🟢 Enabled" : "🔴 Disabled"}\n` +
          `Message:\n${settings.message}\n\n` +
          `Use:\n` +
          `• ${ctx.prefix}welcome on\n` +
          `• ${ctx.prefix}welcome off\n` +
          `• ${ctx.prefix}welcome set <message>\n` +
          `• ${ctx.prefix}welcome reset\n\n` +
          `Placeholders: {user} (the new member) and {group} (the group name)`,
      );
      return;
    }

    switch (action) {
      case "on":
        setWelcomeEnabled(ctx.chatId, true);
        await ctx.reply("✅ Welcome messages enabled for this group.");
        break;

      case "off":
        setWelcomeEnabled(ctx.chatId, false);
        await ctx.reply("🔕 Welcome messages disabled for this group.");
        break;

      case "set": {
        // Take the text exactly as typed after "set", so line breaks are kept.
        const message = ctx.text.slice(ctx.args[0]?.length ?? 0).trim();

        if (!message) {
          throw new CommandError(
            `Please provide a welcome message.\nExample: ${ctx.prefix}welcome set Welcome {user} to {group}!`,
          );
        }
        if (message.length > MAX_WELCOME_LENGTH) {
          throw new CommandError(
            `That message is too long (${message.length}/${MAX_WELCOME_LENGTH} characters).`,
          );
        }
        // Without {user} the new member would not be mentioned.
        if (!message.includes("{user}")) {
          throw new CommandError(
            "Your message must include {user} so new members are mentioned.\n" +
              `Example: ${ctx.prefix}welcome set Welcome {user} to {group}!`,
          );
        }

        setWelcomeMessage(ctx.chatId, message);
        await ctx.reply("✅ Custom welcome message saved.");
        break;
      }

      case "reset":
        resetWelcomeSettings(ctx.chatId);
        await ctx.reply(
          `✅ Welcome settings reset.\n\nDefault message:\n${DEFAULT_WELCOME_MESSAGE}`,
        );
        break;

      default:
        throw new CommandError(
          `Invalid option. Use ${ctx.prefix}welcome, ${ctx.prefix}welcome on, ${ctx.prefix}welcome off, ${ctx.prefix}welcome set <message>, or ${ctx.prefix}welcome reset.`,
        );
    }
  },
};
