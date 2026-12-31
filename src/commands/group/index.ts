/** Group commands. Add a new one here after creating its file. */
import type { Command } from "../types.js";
import { activityCommand } from "./activity.js";
import { correctCommand } from "./correct.js";
import { endeventCommand } from "./endevent.js";
import { eventhistoryCommand } from "./eventhistory.js";
import { adminsCommand } from "./admins.js";
import { flagsCommand } from "./flags.js";
import { gcinfoCommand } from "./gcinfo.js";
import { gcstatusCommand } from "./gcstatus.js";
import { groupHelpCommand } from "./group.js";
import { hidetagCommand } from "./hidetag.js";
import { leaderboardCommand } from "./leaderboard.js";
import { leastactiveCommand } from "./leastactive.js";
import { modlogsCommand } from "./modlogs.js";
import { mypointsCommand } from "./mypoints.js";
import { rankCommand } from "./rank.js";
import { resetwarningsCommand } from "./resetwarnings.js";
import { rulesCommand } from "./rules.js";
import { seteventCommand } from "./setevent.js";
import { setpointsCommand } from "./setpoints.js";
import { setrulesCommand } from "./setrules.js";
import { tagallCommand } from "./tagall.js";
import { topactiveCommand } from "./topactive.js";
import { updateleaderboardCommand } from "./updateleaderboard.js";
import { warnCommand } from "./warn.js";
import { warnconfigCommand } from "./warnconfig.js";
import { warningsCommand } from "./warnings.js";
import { welcomeCommand } from "./welcome.js";
import { wrongCommand } from "./wrong.js";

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
  leaderboardCommand,
  topactiveCommand,
  leastactiveCommand,
  activityCommand,
  rankCommand,
  seteventCommand,
  setpointsCommand,
  correctCommand,
  wrongCommand,
  mypointsCommand,
  updateleaderboardCommand,
  endeventCommand,
  eventhistoryCommand,
];
