/** Group commands. Add a new one here after creating its file. */
import type { Command } from "../types.js";
import { adminsCommand } from "./admins.js";
import { flagsCommand } from "./flags.js";
import { gcinfoCommand } from "./gcinfo.js";
import { gcstatusCommand } from "./gcstatus.js";
import { groupHelpCommand } from "./group.js";
import { hidetagCommand } from "./hidetag.js";
import { modlogsCommand } from "./modlogs.js";
import { resetwarningsCommand } from "./resetwarnings.js";
import { rulesCommand } from "./rules.js";
import { setrulesCommand } from "./setrules.js";
import { tagallCommand } from "./tagall.js";
import { warnCommand } from "./warn.js";
import { warnconfigCommand } from "./warnconfig.js";
import { warningsCommand } from "./warnings.js";
import { welcomeCommand } from "./welcome.js";

export const groupCommands: Command[] = [
  gcstatusCommand,
  gcinfoCommand,
  adminsCommand,
  tagallCommand,
  hidetagCommand,
  groupHelpCommand,
  welcomeCommand,
  setrulesCommand,
  rulesCommand,
  warnCommand,
  warningsCommand,
  resetwarningsCommand,
  warnconfigCommand,
  modlogsCommand,
  flagsCommand,
];
