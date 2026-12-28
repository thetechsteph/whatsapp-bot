import { unblockUser } from "../../config/access.js";
import type { Command } from "../types.js";
import { CommandError } from "../types.js";

export const unblockCommand: Command = {
  name: "unblock",
  description: "Unblock a user.",
  category: "owner",
  usage: "<phone number>",
  examples: ["{p}unblock 2348012345678"],
  ownerOnly: true,
  minArgs: 1,

  async run(ctx) {
    const rawNumber = ctx.args[0];

    if (!rawNumber) {
      throw new CommandError("Please provide a phone number.");
    }

    const number = rawNumber.replace(/\D/g, "");

    if (!/^\d{7,15}$/.test(number)) {
      throw new CommandError(
        "Please provide a valid international phone number, including country code.",
      );
    }

    const identity = `${number}@s.whatsapp.net`;

    unblockUser(identity);

    await ctx.reply(`✅ User +${number} has been unblocked.`);
  },
};
