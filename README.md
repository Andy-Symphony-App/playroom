# Playroom

Playroom is a local-network multiplayer entertainment platform. A Mac drives a television over HDMI. iPhones and iPads join through Safari as controllers. There are no player accounts, no app downloads, and no public game server.

## Quick start

You need a Mac on the same Wi-Fi as the phones and tablets, plus a television or monitor.

1. Install [Node.js](https://nodejs.org/) 22.12 or newer, then pnpm: `npm install -g pnpm`.
2. Download the code: `git clone https://github.com/Andy-Symphony-App/playroom.git && cd playroom`
3. Install and start: `pnpm install && pnpm playroom`
4. The terminal prints a **player URL** and a **connection test** URL. Open `http://127.0.0.1:7420/screen` on the television.
5. Everyone else scans the QR code on the television with their phone camera. The first person to join becomes the host and plays like everyone else.

Everything runs on your own computer. There are no accounts and nothing is uploaded. Household profiles and game history are kept in a local SQLite file under `data/`, which is not part of this repository. If phones cannot reach the Mac, open the operator Settings page to choose the right network, and check the Mac firewall prompt.

**Status:** Shake It!, Word Mischief, Beyond Belief, and Lost in Doodle are playable. Mixed Signals (Phase 8) is in progress and not yet playable. Physical iPhone, iPad, HDMI, and Safari checks have not been done yet; see `docs/TESTING.md`.

**Licence:** [PolyForm Noncommercial 1.0.0](LICENSE). Free for personal, family, and other noncommercial use.

## About

This repository currently implements Phase 0 through Phase 7, with Phase 8 started. Everyone joins from the player URL. The first registered player becomes the host. Shake It! supports solo and multiplayer play, quiz packs, and a family mixed difficulty. Word Mischief supports solo play and voted multiplayer rounds from two players. Beyond Belief supports solo and two-player practice, plus a three-to-twelve-player panel game. Lost in Doodle supports solo creative practice and a three-to-twelve-player party game.

## Requirements

- macOS
- Node.js 22.12 or newer
- pnpm 10 or newer

## Install

```bash
pnpm install
```

## Commands

| Command | Purpose |
| --- | --- |
| `pnpm install` | Install workspace dependencies |
| `pnpm dev` | Start the API server and Vite development UI |
| `pnpm playroom` | Build the production UI and start the single local server |
| `pnpm build` | Typecheck and build every package |
| `pnpm start` | Start the production server |
| `pnpm typecheck` | Run TypeScript checks |
| `pnpm lint` | Run ESLint |
| `pnpm test:unit` | Run unit tests |
| `pnpm test:integration` | Run server integration tests |
| `pnpm test` | Run unit and integration tests |
| `pnpm test:e2e` | Run Playwright browser tests |
| `pnpm exec playwright install chromium` | Install the Chromium browser used by Playwright |

`pnpm playroom` is the convenient way to start the living-room setup.

During development, press Control+Shift+E or Command+Shift+E to leave the current game and open the operator home page. Players stay in the session.

## Local URLs

Development (`pnpm dev`):

- Operator dashboard: [http://127.0.0.1:5173/](http://127.0.0.1:5173/)
- Television display: [http://127.0.0.1:5173/screen](http://127.0.0.1:5173/screen)
- Player controller: [http://127.0.0.1:5173/play](http://127.0.0.1:5173/play)

Production (`pnpm playroom` or `pnpm start`):

- Home: [http://127.0.0.1:7420/](http://127.0.0.1:7420/)
- Games: [http://127.0.0.1:7420/operator/games](http://127.0.0.1:7420/operator/games)
- Players: [http://127.0.0.1:7420/operator/players](http://127.0.0.1:7420/operator/players)
- Household: [http://127.0.0.1:7420/operator/household](http://127.0.0.1:7420/operator/household)
- Content: [http://127.0.0.1:7420/operator/content](http://127.0.0.1:7420/operator/content)
- Settings: [http://127.0.0.1:7420/operator/settings](http://127.0.0.1:7420/operator/settings)
- Diagnostics: [http://127.0.0.1:7420/operator/diagnostics](http://127.0.0.1:7420/operator/diagnostics)
- Television display: [http://127.0.0.1:7420/screen](http://127.0.0.1:7420/screen)
- Player controller: advertised LAN URL + `/play`
- Connection test: advertised LAN URL + `/connect-test`

Phones must use the advertised LAN address, not `127.0.0.1`. Playroom selects a suitable LAN address automatically. The operator dashboard can switch to another interface, a custom URL, or intentional local-only mode.

## First-run flow

1. Connect the Mac to the television with HDMI and extend the display.
2. Start Playroom with `pnpm playroom`.
3. Open Playroom on the Mac.
4. Confirm the automatically selected LAN address in Settings, or choose another interface if phones will use a different network.
5. Launch Playroom and move that window to the TV.
6. Invite everyone from the television QR. The first player to join becomes the host and also plays.
7. The host opens Shake It!, Word Mischief, Beyond Belief, or Lost in Doodle, uses Play Now or custom settings, and starts from the lobby. Shake It! uses Solo or Multiplayer. Word Mischief uses Solo, or a voted multiplayer game from two players. Beyond Belief uses practice for one or two players and a panel game from three players. Lost in Doodle uses solo practice for one player and a party game from three players.

## Current limits

- HTTP is supported for menus, lobbies, touchscreen Shake It! play, Word Mischief, Beyond Belief, and Lost in Doodle.
- iOS motion, camera, and microphone APIs require trusted HTTPS. That work is a later acceptance gate.
- Only one room is active.
- Session state lives in memory and resets if the server restarts.
- Household, content, and preferences persist in local SQLite.
- Shake It!, Word Mischief, Beyond Belief, and Lost in Doodle are playable. Other listed games remain coming soon.

See `docs/` for architecture, gameplay, household, content, database, testing, deployment, and status.
