# Architecture

## Overview

Playroom is a pnpm monorepo with one Node.js server and one Vue client.

```text
apps/server           Fastify + Socket.IO authority
apps/web              Vue 3 interfaces for operator, TV, host, and player
packages/shared       Shared types, Zod schemas, and event names
packages/game-engine  Game registration contract, catalogue, and shared utilities
packages/device-input Capability reporting
packages/storage      SQLite access, migrations, backup, and restore
packages/household    Household profiles, relationships, and safety checks
packages/content      Content library, Open Trivia DB adapter, personalisation
packages/integrations Documented future extension points
packages/drawing      Shared vector drawing contract, validation, and canvas renderer
games/shake-it        Shake It! registration, match engine, and buzzer helper
games/word-mischief   Word Mischief registration, prompts, vocabulary, and match engine
games/beyond-belief   Beyond Belief registration, scoring, and match engine
games/lost-in-doodle  Lost in Doodle registration, prompts, assignment, and match engine
```

## Runtime

Development runs two processes:

- Fastify and Socket.IO on port 7420
- Vite on port 5173, proxying `/api`, `/connect-test`, and `/socket.io`

Production runs one process. The server serves the built Vue app and Socket.IO on port 7420.

## Authority

The server owns:

- session identity
- host permission and host commands
- player identity and reconnect tokens
- television screen
- selected category and game
- game configuration
- connected player list
- active Shake It!, Word Mischief, or Beyond Belief match, timers, private drafts, dossiers, votes, and scores
- advertised LAN URL and network selection
- durable household, content, and preference data

Clients render server state. Host buttons send commands. The server accepts those commands only from the socket of the player who currently holds host permission.

## Interfaces

| Route | Role |
| --- | --- |
| `/` | Operator home |
| `/operator/games` | Game catalogue |
| `/operator/players` | Active session, player QR, and host recovery |
| `/operator/household` | Household profiles and relationships |
| `/operator/content` | Content library |
| `/operator/settings` | Preferences, network, and backups |
| `/operator/diagnostics` | Technical network and connection details |
| `/operator/setup` | Optional games-night setup checklist |
| `/screen` | Television broadcast display |
| `/play` | Shared player controller. The current host also sees Host Controls. |
| `/host` | Redirects to `/play` |
| `/connect-test` | Public phone connection diagnostic |

During development, Control+Shift+E or Command+Shift+E leaves the current game and opens the operator home page. Players stay in the session.

## Security model for this phase

The network is treated as a trusted LAN, with a few hard rules:

- The first successfully registered player receives host permission. Later players do not.
- Host permission stays with that player across refresh and short disconnection. After the grace period, the server can assign it to the next connected player.
- Public session state names the host player. It does not include reconnect tokens or separate host credentials.
- Player reconnect uses a server-issued token. The operator can reassign hosting from the Mac.
- Operator APIs are available on loopback. Other devices need the operator token printed at startup.
- Session reset rotates the session ID and invalidates previous credentials. Player phones clear only those stale reconnect credentials and keep saved profile preferences.
- Private household notes and unrevealed answers stay off public and player state.

This is not a public-internet security model.

## State

The current phase keeps one in-memory session. A server restart starts a new session.

Shake It! personal bests also live in SQLite. They are scoped to household profile or a persistent guest key, question count, and scoring configuration.

Durable local data lives in SQLite:

- application and content preferences
- household profiles and relationships
- content packs and items
- custom vocabulary and prompts
- provider import state

See `docs/DATABASE.md`, `docs/HOUSEHOLD.md`, and `docs/CONTENT.md`.

## HTTPS

HTTP is enough for menus and lobbies. iOS motion, camera, and microphone need a secure context. Trusted HTTPS is a later gate and must not be bypassed.
