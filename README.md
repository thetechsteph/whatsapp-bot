# The Empress's Loyal Knight

> *Royal service. Absolute loyalty.*
> **Project 002** of my *100 Projects* journey.

A modular WhatsApp bot written in **TypeScript** on top of [Baileys](https://github.com/WhiskeySockets/Baileys) (an unofficial WhatsApp Web library). It has 65 commands across general, group, utility, fun and owner categories, a self-generating menu, proper owner/admin permission checks, and **group status posting** (`.gcstatus`), and a **warning and moderation system** with admin-reviewed spam/abuse flagging.


---

## Features

- **Modular command registry** – one file per command; menu and help are generated from the registry, so they can never go out of date.
- **Reliable owner verification** – works with phone-number (PN) *and* LID identities, in private chats and in groups.
- **Group permission checks** – admin-only and owner-only commands, bot-admin checks, cooldowns against mass pings.
- **Group status** – post text, images or videos to a group's WhatsApp status with `.gcstatus`.
- **Safe by design** – a failing command never crashes the bot; the calculator never uses `eval`; broadcasts need confirmation; secrets live only in `.env`.
- **Resilient connection** – exponential-backoff reconnects, correct handling of logout / replaced-session / restart codes, graceful shutdown.

## Commands

Default prefix is `.` (change with `.setprefix`). Commands marked 🛡️ need group admin rights, 👑 are owner-only, 🔑 stay hidden until configured.

### General
| Command | What it does |
|---|---|
| `.menu` (`.commands`) | Lists every available command |
| `.help [command]` | How to use the bot, or details for one command |
| `.ping` | Replies "Pong" with latency |
| `.alive` | Shows the bot is online |
| `.uptime` | How long the bot has been running |
| `.owner` | Owner contact information |
| `.info` (`.about`) | Bot information |
| `.runtime` | Node version, platform, memory, uptime |
| `.echo <text>` | Repeats text (never pings anyone) |
| `.version` | Current version |
| `.whoami` | Shows how the bot identifies you (full IDs in private chat only) – handy for setting up the owner |
| `.knight` | Summons the knight. A royal greeting for the Empress, a dry reply for everyone else |
| `.bye` (`.farewell`) | A farewell, in character |

### Group (groups only)
| Command | What it does |
|---|---|
| `.gcstatus <text>` 🛡️ (`.groupstatus`, `.gcstory`) | **Posts to the group's WhatsApp status.** Text, or send/reply to an image/video |
| `.gcinfo` (`.groupinfo`) | Name, description, member count, admin count, **owner**, created date (only when WhatsApp provides it), and the group's send/edit/join settings |
| `.admins` | Lists the group admins, with the **owner** listed first and labelled |
| `.rules` | Shows this group's rules (anyone who may use the bot) |
| `.setrules <text>` 🛡️ | Sets or updates this group's rules. Multi-line works; you can also reply to a message with `.setrules`. Max 2000 characters |
| `.welcome` 🛡️ | Shows welcome settings. `on` / `off` / `set <message>` / `reset`. The message must contain `{user}` (the new member, mentioned) and may contain `{group}`. Max 1000 characters |
| `.warn [reason]` 🛡️ | **Reply** to a member's message to warn them. Shows `Warnings: 2/5` and @mentions them. Admins, the owner, the bot and yourself cannot be warned; the same message cannot be warned twice |
| `.warnings` (`.warns`) | Members see their own warnings. Admins can check anyone (reply or @mention) and see the full history |
| `.resetwarnings` 🛡️ | Reset a member's warnings (reply or @mention). Recorded in the moderation log with who did it |
| `.warnconfig` 🛡️ | Shows settings. `limit <1-20>` (default 5), `action <none\|notify\|kick>` (default `none`), `detection <on\|off>`, `alerts <on\|off>` |
| `.modlogs [n]` 🛡️ | Recent moderation activity: who, to whom, what, why, when (UTC). Latest 200 entries per group are kept |
| `.flags` 🛡️ | Messages the detector flagged for review. `.flags dismiss <number\|all>` clears them |
| `.leaderboard [period]` (`.lb`) | Top 10 most active members with counts and the group total |
| `.topactive [period]` | Top 5 most active members |
| `.leastactive [period]` | Bottom 5 of the members who sent at least one message |
| `.activity [period]` (`.stats`) | Total messages, active vs silent members, average, busiest member |
| `.rank [period]` | Your rank and message count, or another member's (reply or @mention) |
| `.setevent <name> \| <description>` 🛡️ | Starts a competition event (one active event per group) |
| `.setpoints <1-1000>` 🛡️ | Points per correct answer for the active event (default 1; only affects later answers) |
| `.correct` / `.wrong` 🛡️ | **Reply** to a participant's answer to add / deduct the event's points. Each answer message can be scored once |
| `.mypoints` (`.points`) | Your score and rank in the active event (admins can check others) |
| `.updateleaderboard` 🛡️ | Publishes the current scoreboard (top 10) to the group |
| `.endevent` 🛡️ | Ends the event, posts the final results and freezes them |
| `.eventhistory [number]` (`.events`) | Past events with winners, or one event's full results |

Activity `period` is `day` (today), `week` (last 7 days, the default) or `month` (last 30 days); `daily`/`weekly`/`monthly` and `d`/`w`/`m` also work.
| `.tagall [message]` 🛡️ (`.everyone`) | Mentions everyone in **one** message (60 s cooldown) |
| `.hidetag <message>` 🛡️ (`.announce`) | Notifies everyone without showing names (60 s cooldown) |
| `.group` | Lists group commands |

### Utility
| Command | What it does |
|---|---|
| `.sticker` (`.s`) | Image → sticker (send with caption, or reply to an image) |
| `.toimg` (`.toimage`) | Sticker → image (reply to a sticker) |
| `.calc <expression>` | `+ - * / % ^` and brackets, e.g. `.calc 12 * (3 + 4)` |
| `.qr <text>` | Generates a QR code image |
| `.shortlink <url>` 🔑 | Shortens a link via is.gd – needs `ENABLE_SHORTLINK=true` |
| `.translate <lang> <text>` 🔑 | Needs `TRANSLATE_API_URL` (LibreTranslate-compatible) |
| `.weather <city>` 🔑 | Needs `OPENWEATHER_API_KEY` |

### Fun
`.joke` · `.quote` · `.fact` · `.compliment [name]` · `.8ball <question>` · `.ship <name> & <name>`

### Owner 👑
| Command | What it does |
|---|---|
| `.setprefix <prefix>` | Changes the prefix (1–3 symbols, saved in `data/settings.json`) |
| `.setemblem` | Sets the bot's WhatsApp profile picture to the knight's emblem |
| `.shutdown` | Graceful shutdown |
| `.restart` 🔑 | Needs `RESTART_ENABLED=true` and a process manager |
| `.broadcast <message>` 🔑 | Previews, then `.broadcast confirm` sends to `BROADCAST_JIDS` (max 20, 2 s apart) |

## How `.gcstatus` works

WhatsApp's *Group Status* is a 24-hour status visible only to a group's members. A bot posts one by sending the group a message flagged as a group status. Baileys 7.2.4 builds this itself when you pass `{ groupStatus: true }`, so no modified fork is needed (forks are a security risk for a logged-in account). A unit test confirms the installed Baileys produces the correct wrapper.

```
.gcstatus Meeting at 6pm!                 → text status
(photo/video with caption ".gcstatus …")  → media status
(reply to a photo/video with .gcstatus)   → posts that media
```

Only group admins (and the owner) can use it, so members can't spam the status through the bot.
**Community:** it works in any group, including a community's announcement group. It refuses to run in the community's top-level group. Whether that top-level space can receive posts is unverified.

## Installation

Requires **Node.js 20+** and a **spare WhatsApp number** (the account can be banned – see limitations).

```bash
npm install
cp .env.example .env     # then edit .env
npm run dev              # development (auto-restart on changes)
```

For a normal run: `npm run build && npm start`.

## Configuration (`.env`)

| Variable | Purpose |
|---|---|
| `OWNER_NUMBER` | Your number, digits only with country code (e.g. `2348012345678`) |
| `OWNER_LID` | Optional. Use `.whoami` in a private chat to see your LID |
| `OWNER_NAME` | Name shown by `.owner` |
| `PREFIX` | Default prefix (`.setprefix` overrides it) |
| `LOG_LEVEL` | `debug`, `info`, `warn`, `error` |
| `NOTIFY_OWNER_ON_START` | DM the owner when connected |
| `RESTART_ENABLED` | `true` only under pm2/systemd/Docker |
| `OPENWEATHER_API_KEY`, `TRANSLATE_API_URL`, `TRANSLATE_API_KEY`, `ENABLE_SHORTLINK`, `BROADCAST_JIDS` | Optional integrations |

`.env` is in `.gitignore`. Never commit it.

## WhatsApp authentication

1. Run the bot. A QR code prints in the terminal.
2. On the bot's phone: **WhatsApp → Settings → Linked devices → Link a device**, then scan.
   **Prefer a code over a QR?** Set `AUTH_METHOD=pairing` and `PAIRING_NUMBER=<the bot's own number, digits with country code>` in `.env`. The log then prints a code like `ABCD-EFGH` (requested once per connection) instead of a QR: on the bot's phone go to **Linked devices → Link a device → Link with phone number instead** and enter it. `PAIRING_NUMBER` is the bot's number, not `OWNER_NUMBER`. If the settings are wrong or WhatsApp refuses the code, the QR is shown automatically.
3. A reconnect right after scanning is normal. Wait for `… is online as …`.
4. The session is saved in `auth/` so you only scan once. **`auth/` is a login to the account: keep it private and out of Git.** To start over, stop the bot and delete `auth/`.

## Development commands

| Command | Purpose |
|---|---|
| `npm run dev` | Run with auto-restart (`tsx watch`) |
| `npm run typecheck` | Strict TypeScript check (source + tests) |
| `npm test` | 282 offline tests |
| `npm run build` | Compile to `dist/` |
| `npm start` | Run the compiled bot |

### Adding a command
1. Create `src/commands/<category>/mycommand.ts` exporting a `Command` (name, description, category, `run`).
2. Add it to that folder's `index.ts`.
3. Done – the menu, `.help`, aliases and permission checks pick it up.

## Project structure

```
src/
├── index.ts               entry point, shutdown + crash safety nets
├── config/
│   ├── config.ts          environment variables → typed config
│   └── settings.ts        runtime settings (prefix) saved to data/
├── core/
│   ├── connection.ts      WhatsApp login + reconnect logic
│   ├── events.ts          wires socket events to the handler
│   ├── handler.ts         filter → parse → permissions → cooldown → run
│   ├── context.ts         builds the object every command receives
│   ├── identity.ts        who sent it? (PN/LID resolution)
│   ├── owner.ts           the single owner-verification routine
│   ├── groups.ts          cached group info + admin checks
│   ├── lifecycle.ts       start time + graceful shutdown
│   └── baileysLogger.ts   quiet logger adapter for Baileys
├── commands/
│   ├── index.ts           the registry (menu is built from this)
│   ├── types.ts           the Command / CommandContext types
│   └── general/ group/ utility/ fun/ owner/   one file per command
├── utils/                 logger, formatting, calculator, media, http, stickers
└── types/index.ts         shared types
tests/                     offline tests (mock WhatsApp socket)
```

## Technologies

TypeScript 7 (strict, ESM, NodeNext) · Node.js · [Baileys 7.2.4](https://github.com/WhiskeySockets/Baileys) · `dotenv` (config) · `sharp` (stickers) · `qrcode` (QR images) · `qrcode-terminal` (login QR) · `@hapi/boom` (Baileys error types) · Node's built-in test runner.

## Security considerations

- Secrets (`.env`) and the login session (`auth/`) are Git-ignored; no key is hard-coded.
- External-API errors never include URLs, so API keys can't leak into chat or logs.
- Owner commands use one shared check; admin commands verify the sender against live group data.
- Users see a generic message on internal errors; details go to the server log only.
- The calculator parses expressions itself (no `eval`).
- Mass messaging is limited: `.tagall`/`.hidetag` are admin-only with cooldowns and send one message; `.broadcast` takes destinations only from `.env`, needs confirmation, and is rate-limited.
- No destructive group actions (kick, delete, etc.) are implemented.

## Group rules and welcome messages

- Rules and welcome settings are saved **per group** in `data/rules.json` and `data/welcome.json`, so they survive restarts.
- Welcome messages are sent when WhatsApp reports new members joining. The bot does not welcome itself, and joiners are mentioned. There is no goodbye feature.
- `.rules` follows the bot's access mode: when the bot is **private**, only approved users can use it, so members who are not approved cannot read the rules either. Set the access mode to public (or approve the members) if everyone in a group should be able to use `.rules`.

## Warnings and moderation

**Warnings.** Admins warn by replying to a member's message. Warnings, settings and the moderation log are saved **per group** (`data/moderation.json`, `data/modlogs.json`), so they survive restarts. Warnings follow the person even if WhatsApp shows them as a phone number in one place and a LID in another.

**At the limit nothing happens automatically unless an admin chose it.** The default action is `none` (the bot only announces that the limit was reached). `notify` tags the admins. `kick` removes the member, and is refused unless the bot is a group admin; it never removes admins, the owner or the bot, and the member's warnings are cleared afterwards. WhatsApp gives bots no way to mute or ban members, so those actions do not exist.

**Detection (flags for admin review).** Off by default; an admin turns it on per group with `.warnconfig detection on`. For each message from a non-admin it scores several clues together; one clue is never enough:

- *Spam:* flooding, the same text repeated, the same long text pasted by several members, mass mentions, link floods, character spam.
- *Harassment / hate:* insulting words (stronger when aimed at someone, addressed to "you", or repeated against the same member), threats, and slurs. Words are matched as whole words after undoing disguises like `1d10t`, `i d i o t` and `idiiiot`, and "you are not stupid" is not flagged.

A message that reaches a score of 3 is **flagged** and appears in `.flags`. Detection never warns, removes or messages anyone by itself. With `.warnconfig alerts on` the bot also posts one short, non-pinging notice (at most every 2 minutes) so admins know to look.

**Privacy.** Ordinary messages are never stored. Recent activity is kept only in memory, as timestamps and short hashes, for a few minutes. A flagged message stores a 100-character excerpt, deleted after 7 days, when an admin dismisses the flag, or when the sender deletes the message. Admins, the owner and the bot's own messages are not inspected.

**Custom words.** The built-in list is a small English starting point (the severe list is stored ROT13-encoded in the source). To add words, for example Pidgin, Yoruba or Hausa insults, create `data/moderation-terms.json` and restart:

```json
{ "mild": ["word1", "word2"], "severe": ["word3"] }
```

## The Royal Protocol

The knight is sworn to **the Empress of Thek**, who is whoever `OWNER_NUMBER` identifies. Its voice depends on who it is speaking to:

| Who | Tone |
|---|---|
| The Empress (the owner) | Devoted and theatrical: royal titles, dramatic acknowledgement, flattering wit |
| Group admins | Respectful and professional, occasionally cheeky |
| Members | Dry, sarcastic, playfully arrogant |
| Challengers (non-owners reaching for owner-only commands) | Dramatic disapproval and gentle reminders that the throne is occupied |

- **Where it applies:** greetings, `.knight`, `.bye`, permission refusals, cooldown notices, unknown commands, missing or invalid arguments, internal errors, and `.menu`, `.help`, `.info`, `.ping`, `.alive`, `.owner`. Other command output stays plain and natural.
- **The joke never hides the facts.** A refusal or error is an in-character line followed by the original plain message, so the reason or the correct usage is always shown. Personality only chooses words: permissions, access control and cooldowns are decided before it speaks and cannot be changed by it.
- **Gentle by design:** the humour is about the situation, never the person's worth. There are no insults. Moderation commands (`.warn`, `.warnings`, `.resetwarnings`, `.warnconfig`, `.modlogs`, `.flags`) stay neutral and professional.
- **Greetings:** `hello`, `hello everyone`, `hi`, `hii`, `hey`, `heyy` (stretched spellings too), only at the **start** of a short message (6 words or fewer) and only as a whole word, so "history" or "oh hello" do nothing. Cooldowns: once per person every 10 minutes and once per group every minute. People the bot would refuse commands from get no reply.
- **Identity and menu:** `.menu` opens with the bot's name in gothic lettering, the tagline "Royal service. Absolute loyalty.", and its oath. It lists every category's commands in rows, and `.menu <category>` gives short descriptions. Both are generated from the real command list, so they never show a command that does not exist or is unavailable.
- **Emblem:** a golden sword raised before a shield on deep navy (`assets/emblem.svg`, rendered to PNG with the existing `sharp` library). It is attached to `.info`, and the owner can set it as the bot's profile picture with `.setemblem`.
- **Reply frame:** every reply carries the bot's name in gothic lettering as its title, with the body in a monospace block. Lines that contain an @tag are kept outside the block so tags still display and notify, and WhatsApp `*bold*`/`_italic_` markers are removed inside the block (they would show as raw symbols). `.echo` repeats your text exactly, unframed. Set `REPLY_STYLE=plain` in `.env` to switch the frame off. The frame lives in `src/personality/frame.ts`.
- **Style rules:** gothic lettering for the bot's name and category headings; WhatsApp *bold*, _italic_ and `monospace` through the helpers in `src/personality/format.ts`; emoji kept to a small functional set (✅ ❌ for outcomes, medals for ranks, 🔴 🟠 for flag severity, ⚠ for warnings).
- **Changing the voice:** every line lives in `src/personality/lines.ts`, grouped by situation and audience. Edit or add lines there; no other file needs to change. Tests check that every situation has lines for every audience, that no line repeats back to back, and that no line contains insults or emoji.

## Activity tracking

The bot counts messages sent by members **in groups**, separately for each group, in `data/activity.json`. **Only numbers are stored, never message text.** Not counted: the bot's own messages, private chats, reactions, edits, deletions, group notices (joins/leaves) and duplicates. The same person is counted once even if WhatsApp shows them as a phone number and as a LID. Days are UTC and counts older than 35 days are deleted automatically. Only current group members are ranked. Names come from the name a member had when they last spoke, so leaderboards do not tag anyone unless a name was never saved.

Counts are saved in the background every few seconds and again at shutdown, so a hard crash can lose the last few seconds of counts. Statistics start when the bot first sees a group, and the commands say so when a period reaches back before that.

## Competitions and trivia

Admins run a quiz with `.setevent`, set the points with `.setpoints`, and score answers by **replying** to them with `.correct` or `.wrong`. Events and scores are saved per group in `data/events.json`, so they survive restarts.

- **No double scoring:** each answer message can be scored once, for or against; a second `.correct`/`.wrong` on it is refused. You cannot score your own answer, and the bot cannot be scored.
- **Frozen results:** `.endevent` ends the event and keeps its results (the last 20 events per group). Nothing can change an ended event; `.correct`, `.wrong`, `.setpoints` and `.updateleaderboard` only work on the active event.
- **Scores are a log of awards** (who, how many points, which message, which admin); totals are added up from it. Scores can go below zero with `.wrong`.
- **Separate from activity:** competition scores live in their own file and commands, and never mix with `.leaderboard`/`.rank` (message-count) rankings.
- Names on scoreboards come from names the activity tracker already saw, so a participant who has never been seen speaking may be tagged by phone number instead.

## Tagging members

Commands that tag people (`.tagall`, `.hidetag`, `.admins`, `.warn`, welcome messages, ...) tag by **phone number**, because tags made with an anonymous LID often fail to notify the person. The phone number is taken from the group's member list, or looked up from the LID. A LID is used only if no phone number can be found.

## Known limitations

- **Not live-tested.** Pairing, sending, stickers, group status and the third-party APIs (OpenWeather, LibreTranslate, is.gd) have not been exercised against the real services. WhatsApp pairing has had breakages across Baileys 7.x releases; if you see code 405 or pairing failures, check the Baileys issues.
- **Unofficial library = ban risk.** Use a spare number. For a business bot, use Meta's official WhatsApp Cloud API instead.
- **Development-grade session storage.** `auth/` uses Baileys' multi-file store, which is not recommended for production (many small files, no locking). A production deployment should use a database-backed auth store.
- **Group Status depends on WhatsApp.** It must be available for your account and the group; otherwise `.gcstatus` reports that WhatsApp rejected it. Admin *deletion* of a group status is not implemented (Baileys reports it as unreliable).
- **Stickers:** images only (no animated stickers), no pack name/author metadata. `.toimg` gives the first frame of animated stickers.
- **Messages sent from the bot's own number are ignored.** The bot must run on its own number, not your personal one, otherwise it never sees your commands.
- **State is in memory:** cooldowns and a pending broadcast are lost on restart.
- **`.restart`/`.shutdown`:** the bot can only exit; a supervisor restarts it. With pm2, `.shutdown` also restarts it unless `stop_exit_codes: [0]` is set. With systemd use `Restart=on-failure` (restart exits with code 75, shutdown with 0).
- **Detection is a set of guesses.** It will flag innocent messages (quotes, jokes, sarcasm) and miss others (other languages, coded or very subtle abuse). That is why it only flags for review and never acts. It does not understand images, voice notes or stickers.
- Detection memory (recent activity) resets when the bot restarts.
- `.warn` needs a reply; a warned member is notified by an @mention in the group, not a private message.
- Because of the access gate, in private mode members who are not approved cannot use `.warnings` on themselves, although warnings and detection still apply to them.
- Replies inside a monospace block cannot use bold or italic, and WhatsApp may show the gothic title poorly on very old phones or to screen readers. Only messages sent through the reply layer are framed: image captions, relayed `.hidetag` text, welcome messages and the flag notice stay as they are.
- The knight's replies are canned lines chosen at random (no AI), so the humour has a limited range, and the gothic headings use Unicode letters that screen readers may read poorly.
- A mistaken `.correct`/`.wrong` cannot be undone (there is no `.undo`); the answer cannot be re-scored.
- Activity statistics cover only the time since the bot started tracking a group; month and week views are rolling windows, not calendar weeks or months.
- Tagging by phone number depends on WhatsApp providing the number; in the rare case it cannot be found, that one tag falls back to the LID and may not notify.
- No database, plugin hot-loading or AI features yet.

## Future improvements

Database-backed auth and settings · animated stickers and sticker metadata · goodbye messages · moderation tools with safeguards · AI chat and summaries · plugin loading · more per-group settings · Docker setup.
