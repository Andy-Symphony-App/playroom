# Phase 4 — Shake It! complete game experience

Shake It! is Playroom's first fully polished game. One connected player can finish a genuine solo match. Multiplayer still supports up to twelve players.

## Play

- Everyone joins through the public player QR. The first registered player becomes the host and still plays.
- Host controls sit in a discreet overlay. Competitive buzzing and answering stay identical for every player.
- Solo mode starts automatically with one connected player. Multiplayer starts with two or more. The mode stays locked for that match.
- Solo skips steal opportunities, records correct, incorrect, unanswered, accuracy, and server-measured reaction times, and shows a performance screen instead of a podium.
- Personal bests are stored locally in SQLite, scoped to household profile or a persistent guest key, question count, and scoring configuration.
- Rematch starts another game without rejoining.

## Presentation

Shake It! uses its own midnight, yellow, violet, mint, and pink identity. Playroom branding stays on the operator dashboard and pre-game television screens. Television graphics cover introduction, how to play, countdown, buzzers, reveals, leaderboards, solo performance, and rematch. The phone is a dedicated controller with a large buzzer and readable answers.

## Out of scope

Players use emoji avatars on coloured circles. Geometric avatar names migrate automatically.

This phase does not add games, motion detection, or trusted HTTPS.

## Verification

Automated lint, typecheck, unit, integration, Playwright, and production-build checks passed on 2026-12-24. Production play on port 7420 confirmed solo rematch and a two-player match. Physical Safari, LAN, HDMI, and sound checks remain pending. Screenshots are in `playtest-output/phase4-2026-12-24/`.

The emoji avatar addendum replaced geometric marks with native emoji on coloured circles. Geometric names migrate automatically. Physical Safari emoji rendering remains pending. Screenshots are in `playtest-output/emoji-avatars-2026-12-24/`.
