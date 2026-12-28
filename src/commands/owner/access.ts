import { getAccessData, setAccessMode } from "../../config/access.js";
import type { Command } from "../types.js";
import { CommandError } from "../types.js";

export const accessCommand: Command = {
  name: "access",
  description: "View or change the bot access mode.",
  category: "owner",
  usage: "[private|public]",
  examples: ["{p}access", "{p}access private", "{p}access public"],
  ownerOnly: true,

  async run(ctx) {
    const requestedMode = ctx.args[0]?.toLowerCase();

    if (!requestedMode) {
      const { mode } = getAccessData();
      await ctx.reply(`🔐 Current bot access mode: *${mode.toUpperCase()}*`);
      return;
    }

    if (requestedMode !== "private" && requestedMode !== "public") {
      throw new CommandError(
        "Invalid mode. Use `.access private` or `.access public`.",
      );
    }

    setAccessMode(requestedMode);

    await ctx.reply(
      `✅ Bot access mode changed to *${requestedMode.toUpperCase()}*.`,
    );
  },
};
