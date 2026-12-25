# Phase 3.4 — Unified joining

Everyone joins through the public player URL and QR code. Hosting is an extra permission on a normal player identity.

## Joining

- The television and operator dashboard show one joining QR code.
- The first successfully registered player becomes the host and also plays.
- Later players join without host permission.
- Assignment happens inside the same server call, so two simultaneous joins cannot create two hosts.
- `/host` redirects to `/play`.

## Permissions

- Host commands are accepted only from the current host player's socket.
- Public session state names the host. It does not include reconnect tokens or a separate host credential.
- Unrevealed answers stay off public state and off every player's private view, including the host.
- The Mac operator can reassign hosting from Players.

## Transfer and recovery

- The host can transfer hosting to another connected player after confirmation.
- The previous host keeps their player identity and score.
- Refresh and reconnect restore the same player and, while they remain host, the same permission.
- A disconnected host keeps hosting for `PLAYROOM_HOST_GRACE_MS`, which defaults to 30 seconds.
- After that grace period, the earliest connected player receives hosting.
- The television and player phones show a notice when hosting changes.

## Out of scope

This phase does not add games, motion controls, or trusted HTTPS.
