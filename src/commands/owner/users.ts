import { getAccessData } from "../../config/access.js";
import type { Command } from "../types.js";

export const usersCommand: Command = {
  name: "users",
  description: "List users approved to use the bot.",
  category: "owner",
  usage: "",
  examples: ["{p}users"],
  ownerOnly: true,

  async run(ctx) {
    const { approvedUsers, blockedUsers } = getAccessData();

    const approvedList = approvedUsers.length
      ? approvedUsers.map((user, index) => `${index + 1}. ${user}`).join("\n")
      : "No approved users.";

    const blockedList = blockedUsers.length
      ? blockedUsers.map((user, index) => `${index + 1}. ${user}`).join("\n")
      : "No blocked users.";

    await ctx.reply(
      `👥 *BOT ACCESS LIST*\n\n` +
        `🔓 *Approved Users (${approvedUsers.length})*\n${approvedList}\n\n` +
        `🚫 *Blocked Users (${blockedUsers.length})*\n${blockedList}`,
    );
  },
};
