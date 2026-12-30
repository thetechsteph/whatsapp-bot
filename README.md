# 👑 The Empress's Loyal Knight

A modular, multipurpose WhatsApp bot built with TypeScript and Node.js, designed to explore backend development, event-driven architecture, automation, and extensible software systems.

**Project 002/100 — 100 Projects Before Uni**

🚧 **Status: In Development**

## About the Project

The Empress's Loyal Knight is a multipurpose WhatsApp bot built on Baileys, with a modular architecture designed to make adding and maintaining features easier.

The goal is to build more than a collection of disconnected commands. The project focuses on reusable components, structured command handling, permission management, and reliable event processing.

It also serves as a practical opportunity to explore backend engineering through hands-on development.

## Features

Implemented features include:

- **Modular Command System:** Commands are organised into categories and registered through a central registry. The menu and help system are generated from the registry.
- **Access and Permissions:** Owner verification, group admin checks, and command-level permission controls.
- **Group Management:** Group information, admin listing, member tagging, and group status posting.
- **Media Tools:** Image-to-sticker and sticker-to-image conversion.
- **Utilities:** Calculator, QR code generation, link shortening, translation, and weather integrations.
- **Fun Commands:** Jokes, quotes, facts, compliments, and an 8-ball command.
- **Owner Controls:** Prefix configuration, broadcasts, restart, and shutdown commands.
- **Connection Management:** Reconnection handling, graceful shutdown, and session persistence.
- **Error Handling:** Command failures are handled without bringing down the entire bot.

Features and integrations requiring external configuration may not work until their respective settings are provided.

## Tech Stack

| Technology | Purpose |
|---|---|
| TypeScript | Main programming language |
| Node.js | Runtime environment |
| Baileys | WhatsApp Web integration |
| dotenv | Environment configuration |
| sharp | Image processing |
| qrcode | QR code generation |
| qrcode-terminal | Terminal authentication QR |
| Git & GitHub | Version control |
| Node.js Test Runner | Automated testing |

## Architecture

The project follows a modular structure that separates application responsibilities.

```text
src/
├── index.ts
├── config/
│   ├── config.ts
│   └── settings.ts
├── core/
│   ├── connection.ts
│   ├── events.ts
│   ├── handler.ts
│   ├── context.ts
│   ├── identity.ts
│   ├── owner.ts
│   ├── groups.ts
│   ├── lifecycle.ts
│   └── baileysLogger.ts
├── commands/
│   ├── index.ts
│   ├── types.ts
│   ├── general/
│   ├── group/
│   ├── utility/
│   ├── fun/
│   └── owner/
├── utils/
└── types/
    └── index.ts

tests/
```

### Architectural Responsibilities

- **Core:** Manages WhatsApp connections, incoming events, message processing, identity resolution, and permissions.
- **Commands:** Contains individual commands organised by category.
- **Config:** Handles environment variables and runtime settings.
- **Utils:** Provides reusable helpers for logging, formatting, calculations, media, and HTTP requests.
- **Types:** Holds shared TypeScript definitions.
- **Tests:** Contains automated tests for application functionality.

The architecture is designed to evolve as more features are introduced.

## Current Progress

The foundational bot system and several command categories have been implemented.

Implemented so far:

- Node.js project initialisation.
- TypeScript configuration with strict type checking.
- Modular application structure.
- Baileys integration.
- WhatsApp QR authentication and credential persistence.
- Connection event handling and reconnection logic.
- Incoming message processing.
- Modular command registration.
- Dynamic menu and help system.
- Owner identity verification.
- Group admin and permission checks.
- General, group, utility, fun, and owner commands.
- Media conversion utilities.
- Group status posting.
- Error handling and graceful shutdown.
- Automated tests.

## Getting Started

### Prerequisites

- Node.js 20+
- npm
- Git
- A WhatsApp account for linking the bot

### Installation

Clone the repository:

```bash
git clone https://github.com/thetechsteph/whatsapp-bot.git
```

Navigate into the project:

```bash
cd whatsapp-bot
```

Install dependencies:

```bash
npm install
```

Create your environment file:

```bash
cp .env.example .env
```

Configure the required environment variables, then start the development server:

```bash
npm run dev
```

On the first run, scan the QR code displayed in the terminal using WhatsApp's Linked Devices feature.

Your authentication session is stored locally in the `auth/` directory.

**Important:** Never commit your `.env` file or authentication credentials.

## Configuration

The bot uses environment variables for configuration.

| Variable | Purpose |
|---|---|
| `OWNER_NUMBER` | Owner's WhatsApp number |
| `OWNER_LID` | Optional owner LID |
| `OWNER_NAME` | Owner display name |
| `PREFIX` | Default command prefix |
| `LOG_LEVEL` | Logging level |
| `NOTIFY_OWNER_ON_START` | Startup notification |
| `RESTART_ENABLED` | Enables restart command |
| `OPENWEATHER_API_KEY` | Weather integration |
| `TRANSLATE_API_URL` | Translation service endpoint |
| `TRANSLATE_API_KEY` | Optional translation API key |
| `ENABLE_SHORTLINK` | Enables link shortening |
| `BROADCAST_JIDS` | Configured broadcast destinations |

See `.env.example` for the available settings.

## Development Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start development mode |
| `npm run typecheck` | Run TypeScript checks |
| `npm test` | Run automated tests |
| `npm run build` | Compile the project |
| `npm start` | Run the compiled application |

### Adding a Command

1. Create a command file inside the appropriate category under `src/commands/`.
2. Export a command using the shared `Command` structure.
3. Register it in the category's `index.ts`.
4. The central registry makes it available to the menu and help system.

## Development Roadmap

- [x] Initialise Node.js and TypeScript.
- [x] Establish modular project architecture.
- [x] Integrate Baileys.
- [x] Implement WhatsApp authentication.
- [x] Build connection and reconnection handling.
- [x] Implement message processing.
- [x] Develop modular command handling.
- [x] Implement general, group, utility, fun, and owner commands.
- [x] Add permission checks.
- [x] Implement automated tests.
- [ ] Expand group management and moderation.
- [ ] Develop the bot's personality and response system.
- [ ] Introduce more interactive features.
- [ ] Expand persistent data management.
- [ ] Explore plugin-based extensibility.
- [ ] Introduce AI-powered features.
- [ ] Improve deployment and production reliability.

## Learning Objectives

Through this project, I aim to gain practical experience with:

- Event-driven programming.
- Asynchronous JavaScript and TypeScript.
- Backend application architecture.
- Modular software design.
- API and library integration.
- Authentication and session management.
- Permission systems.
- Database and persistent data management.
- Testing and debugging.
- Deployment and application reliability.

## Disclaimer

This project uses [Baileys](https://github.com/WhiskeySockets/Baileys), an unofficial WhatsApp Web API library. It is an independent learning project and is not affiliated with, endorsed, or supported by WhatsApp or Meta.

Unofficial integrations may carry account restriction and security risks. Use responsibly and protect authentication credentials.

---

Built as **Project 002** of my **100 Projects Before Uni** journey.

**Explore. Build. Learn. Repeat.**