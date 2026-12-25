# Playroom agent notes

## Purpose

Playroom is a local-only multiplayer platform. The server is authoritative for session state, host permissions, navigation, player identity, and gameplay.

## Current phase

Phase 7 adds Lost in Doodle. Everyone uses the player URL. The first registered player becomes the host. Solo and multiplayer Shake It! remain playable. Word Mischief supports solo play and voted multiplayer rounds from two players. Beyond Belief supports solo and two-player practice, plus a three-to-twelve-player panel game. Lost in Doodle supports solo creative practice and a three-to-twelve-player party game.

- hosting is an extra server-authorised permission on a normal player identity
- the host uses the same player interface, with Host Controls shown separately during play
- the television shows one joining QR code
- the Mac can reassign hosting if recovery is needed

Preserve playable Shake It!, Word Mischief, Beyond Belief, and Lost in Doodle, production port 7420, household data, player profiles, and Phase 3.1 network reliability. Do not implement motion detection, trusted HTTPS, or another playable game during this phase.

## Rules

- Keep the server authoritative. Do not trust client UI restrictions.
- Hosting is an additional server-authorised permission on a normal player identity.
- Never expose host credentials or unrevealed answers through public session state.
- Do not claim sensor compatibility without physical-device HTTPS tests.
- Do not add Docker, cloud services, public tunnels, or authentication providers.
- Do not implement lighting or MQTT integrations yet.
- Keep household data local. Do not expose private notes or correct answers to unauthorised clients.
- Prefer the smallest abstraction that the current phase needs.
- Update `docs/STATUS.md`, `docs/DECISIONS.md`, and `docs/BACKLOG.md` when behaviour changes.

## Commands

Use the root scripts in `README.md`. Run unit tests after backend changes.

## Hardware

Physical iPhone, iPad, HDMI, and LAN checks stay pending until someone actually performs them. Record the result in `docs/TESTING.md`.
