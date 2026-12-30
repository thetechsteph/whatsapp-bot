# 👑 The Empress's Loyal Knight

> *A loyal companion for your WhatsApp experience.*
> **Project 002** of my *100 Projects* journey.

A modular WhatsApp bot written in **TypeScript** on top of [Baileys](https://github.com/WhiskeySockets/Baileys) (an unofficial WhatsApp Web library). It has 43 commands across general, group, utility, fun and owner categories, a self-generating menu, proper owner/admin permission checks, and **group status posting** (`.gcstatus`).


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
| `.info` | Bot information |
| `.runtime` | Node version, platform, memory, uptime |
| `.echo <text>` | Repeats text (never pings anyone) |
| `.version` | Current version |
| `.whoami` | Shows how the bot identifies you (full IDs in private chat only) – handy for setting up the owner |

### Group (groups only)
| Command | What it does |
|---|---|
| `.gcstatus <text>` 🛡️ (`.groupstatus`, `.gcstory`) | **Posts to the group's WhatsApp status.** Text, or send/reply to an image/video |
| `.gcinfo` (`.groupinfo`) | Name, description, member count, admin count, **owner**, created date (only when WhatsApp provides it), and the group's send/edit/join settings |
| `.admins` | Lists the group admins, with the **owner** listed first and labelled |
| `.rules` | Shows this group's rules (anyone who may use the bot) |
| `.setrules <text>` 🛡️ | Sets or updates this group's rules. Multi-line works; you can also reply to a message with `.setrules`. Max 2000 characters |
| `.welcome` 🛡️ | Shows welcome settings. `on` / `off` / `set <message>` / `reset`. The message must contain `{user}` (the new member, mentioned) and may contain `{group}`. Max 1000 characters |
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
3. A reconnect right after scanning is normal. Wait for `… is online as …`.
4. The session is saved in `auth/` so you only scan once. **`auth/` is a login to the account: keep it private and out of Git.** To start over, stop the bot and delete `auth/`.

## Development commands

| Command | Purpose |
|---|---|
| `npm run dev` | Run with auto-restart (`tsx watch`) |
| `npm run typecheck` | Strict TypeScript check (source + tests) |
| `npm test` | 78 offline tests |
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

## Known limitations

- **Not live-tested.** Pairing, sending, stickers, group status and the third-party APIs (OpenWeather, LibreTranslate, is.gd) have not been exercised against the real services. WhatsApp pairing has had breakages across Baileys 7.x releases; if you see code 405 or pairing failures, check the Baileys issues.
- **Unofficial library = ban risk.** Use a spare number. For a business bot, use Meta's official WhatsApp Cloud API instead.
- **Development-grade session storage.** `auth/` uses Baileys' multi-file store, which is not recommended for production (many small files, no locking). A production deployment should use a database-backed auth store.
- **Group Status depends on WhatsApp.** It must be available for your account and the group; otherwise `.gcstatus` reports that WhatsApp rejected it. Admin *deletion* of a group status is not implemented (Baileys reports it as unreliable).
- **Stickers:** images only (no animated stickers), no pack name/author metadata. `.toimg` gives the first frame of animated stickers.
- **Messages sent from the bot's own number are ignored.** The bot must run on its own number, not your personal one, otherwise it never sees your commands.
- **State is in memory:** cooldowns and a pending broadcast are lost on restart.
- **`.restart`/`.shutdown`:** the bot can only exit; a supervisor restarts it. With pm2, `.shutdown` also restarts it unless `stop_exit_codes: [0]` is set. With systemd use `Restart=on-failure` (restart exits with code 75, shutdown with 0).
- No database, plugin hot-loading or AI features yet.

## Future improvements

Database-backed auth and settings · animated stickers and sticker metadata · goodbye messages · moderation tools with safeguards · AI chat and summaries · plugin loading · more per-group settings · Docker setup.
