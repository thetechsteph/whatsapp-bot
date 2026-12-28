import {
  DEFAULT_WELCOME_MESSAGE,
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
          `• .welcome on\n` +
          `• .welcome off\n` +
          `• .welcome set <message>\n` +
          `• .welcome reset`,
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
        const message = ctx.args.slice(1).join(" ").trim();

        if (!message) {
          throw new CommandError(
            "Please provide a welcome message.\nExample: .welcome set Welcome {user} to {group}!",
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
          "Invalid option. Use .welcome, .welcome on, .welcome off, .welcome set <message>, or .welcome reset.",
        );
    }
  },
};
