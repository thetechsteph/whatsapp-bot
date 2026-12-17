# WhatsApp Bot

A modular, multipurpose WhatsApp bot built with TypeScript and Node.js, designed to explore backend development, event-driven architecture, automation, and extensible software systems.

> 🚧 **Status: In Development**

## About the Project

This project is an attempt to build a multipurpose WhatsApp bot with a modular architecture that makes it easy to introduce new features without compromising maintainability.

Rather than building a bot with a collection of disconnected commands, the goal is to develop a structured system with reusable components, a command handler, and a plugin-based architecture.

The project also serves as a practical opportunity to strengthen my backend engineering skills through hands-on development.

## Planned Features

The bot is intended to support:

- **General Commands:** Help, menu, ping, and bot information.
- **Media Tools:** Sticker creation and image processing.
- **Group Management:** Welcome messages, group information, and moderation utilities.
- **Utilities:** Useful everyday tools and automated tasks.
- **AI Integration:** AI-powered conversations and text summarization.
- **Plugin System:** Modular feature registration and management.
- **Owner Controls:** Configuration and bot management.

Features will be introduced progressively as development continues.

## Tech Stack

| Technology | Purpose |
|---|---|
| TypeScript | Main programming language |
| Node.js | Runtime environment |
| Baileys | WhatsApp Web integration |
| qrcode-terminal | QR code authentication display |
| Git & GitHub | Version control and project tracking |

## Architecture

The project is organised around a modular structure that separates application responsibilities.

```text
src/
├── index.ts
├── config/
│   └── config.ts
├── core/
│   ├── connection.ts
│   └── handler.ts
├── commands/
│   └── index.ts
├── types/
│   └── index.ts
└── utils/
    ├── logger.ts
    └── extractMessage.ts
```

### Architectural Responsibilities

- **Core:** Handles WhatsApp connection management and incoming message processing.
- **Commands:** Manages bot commands and their execution.
- **Config:** Stores application configuration.
- **Types:** Contains reusable TypeScript definitions.
- **Utils:** Houses reusable helper functions and logging utilities.

The architecture will evolve as the application becomes more sophisticated.

## Current Progress

The foundational WhatsApp integration is working.

Implemented so far:

- Node.js project initialisation.
- TypeScript configuration with strict type checking.
- Development and build scripts.
- Modular project structure.
- Application logging utility.
- Baileys integration.
- WhatsApp QR code authentication.
- Authentication credential persistence.
- WhatsApp connection event handling.
- Basic reconnection logic.
- Incoming message event handling.
- Initial message text extraction.

## Getting Started

### Prerequisites

- Node.js
- npm
- Git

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

Start the development environment:

```bash
npm run dev
```

On the first run, scan the displayed QR code with WhatsApp. Your authentication session is stored locally in the `auth/` directory.

**Important:** Never commit your `auth/` directory or expose your session credentials.

## Development Roadmap

- [x] Initialise Node.js project.
- [x] Configure TypeScript.
- [x] Set up development and build scripts.
- [x] Establish initial project architecture.
- [x] Implement application logging.
- [x] Integrate Baileys.
- [x] Implement WhatsApp connection management.
- [x] Implement QR authentication and credential persistence.
- [x] Build initial message-processing pipeline.
- [x] Implement basic message text extraction.
- [ ] Develop command handling system.
- [ ] Implement `.ping` and `.menu` commands.
- [ ] Build plugin architecture.
- [ ] Develop additional bot features.
- [ ] Integrate database.
- [ ] Improve testing and error handling.
- [ ] Prepare for deployment.

## Learning Objectives

Through this project, I aim to gain practical experience with:

- Event-driven programming.
- Asynchronous JavaScript and TypeScript.
- Backend application architecture.
- API and library integration.
- Modular and plugin-based systems.
- Database management.
- Authentication and session management.
- Testing, debugging, and deployment.

## Disclaimer

This project uses Baileys, an unofficial WhatsApp Web API library. It is an independent learning project and is not affiliated with or endorsed by WhatsApp or Meta.

Unofficial integrations may carry account restriction and security risks. Use responsibly and protect authentication credentials.

---

Built as **Project 002 of my 100 Projects journey**.