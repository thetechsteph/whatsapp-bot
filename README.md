# WhatsApp Bot 

A modular, multipurpose WhatsApp bot built with TypeScript and Node.js, designed to explore backend development, event-driven architecture, automation, and extensible software systems.

> 🚧 **Status: In Development**

## About the Project

This project is an attempt to build a multipurpose WhatsApp bot with a modular architecture that makes it easy to introduce new features without compromising the maintainability of the codebase.

Rather than building a bot with a collection of disconnected commands, the goal is to develop a structured system with reusable components, a command handler, and a plugin-based architecture.

The project also serves as a practical opportunity to strengthen my backend engineering skills through hands-on development.

## Planned Features

The bot is intended to support:

- **General Commands:** Help, menu, ping, bot information.
- **Media Tools:** Sticker creation and image processing.
- **Group Management:** Welcome messages, group information and moderation utilities.
- **Utilities:** Useful everyday tools and automated tasks.
- **AI Integration:** AI-powered conversations and text summarisation.
- **Plugin System:** Modular feature registration and management.
- **Owner Controls:** Configuration and bot management.

Features will be introduced progressively as development continues.

## Tech Stack

| Technology | Purpose |
|---|---|
| TypeScript | Main programming language |
| Node.js | Runtime environment |
| Baileys | WhatsApp Web integration |
| Git & GitHub | Version control and project tracking |

## Architecture

The project is being organised around a modular structure.

```text
src/
├── index.ts
├── config/
│   └── config.ts
├── core/
│   ├── connection.ts
│   ├── events.ts
│   └── handler.ts
├── commands/
│   └── index.ts
├── types/
│   └── index.ts
└── utils/
    └── logger.ts
```

### Architectural Responsibilities

- **Core:** Handles the WhatsApp connection, events and incoming messages.
- **Commands:** Manages bot commands and their execution.
- **Config:** Stores application configuration.
- **Types:** Contains reusable TypeScript definitions.
- **Utils:** Houses reusable helper functions.

The architecture will evolve as the application becomes more sophisticated.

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

## Development Roadmap

- [x] Initialise Node.js project.
- [x] Configure TypeScript.
- [x] Set up development and build scripts.
- [ ] Establish project architecture.
- [ ] Implement application logging.
- [ ] Integrate Baileys.
- [ ] Implement WhatsApp connection management.
- [ ] Build message-processing pipeline.
- [ ] Develop command handling system.
- [ ] Implement plugin architecture.
- [ ] Develop additional bot features.
- [ ] Integrate database.
- [ ] Implement testing and error handling.
- [ ] Deploy the application.

## Learning Objectives

Through this project, I aim to gain practical experience with:

- Event-driven programming.
- Asynchronous JavaScript and TypeScript.
- Backend application architecture.
- API and library integration.
- Modular and plugin-based systems.
- Database management.
- Authentication and session management.
- Testing, debugging and deployment.

## Disclaimer

This project uses Baileys, an unofficial WhatsApp Web API library. It is an independent learning project and is not affiliated with or endorsed by WhatsApp or Meta.

Unofficial integrations may carry account restriction and security risks. Use responsibly and protect authentication credentials.

Built as **Project 002 of my 100 Projects journey**