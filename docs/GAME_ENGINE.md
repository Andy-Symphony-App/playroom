# Game engine

The shared contract now covers Shake It!, Word Mischief, Beyond Belief, and Lost in Doodle.

## Contract

Each game provides:

- unique ID
- display name
- description
- category
- availability: `coming-soon`, `preview`, or `available`
- minimum and maximum players
- configuration schema
- required device capabilities
- mechanics flags for shared systems

## Shared utilities

`packages/game-engine` provides:

- earliest-buzz arbitration
- scoreboard helpers
- round timer remaining time
- public/private state split
- secret-field stripping

Shake It! currently keeps its match engine in `games/shake-it` so the package does not import the registry that already depends on it. The server is the authority that ticks the match and broadcasts state.

## Registry

`packages/game-engine` is the single catalogue source. Television, host, and player interfaces read the catalogue from server state.

## Shake It!

`games/shake-it` registers Shake It! as `available` with touch as the required capability and a minimum of one player. Motion remains a later input source for the same buzzer action.

See `docs/GAMEPLAY.md` for the state machine, configuration, buzzers, scoring, audio, and reconnection.

## Word Mischief

`games/word-mischief` registers Word Mischief as `available` under Party, with touch as the required capability and one to twelve players. The server owns prompt reservation, private word banks, drafts, anonymous submissions, votes, and scores.

## Beyond Belief

`games/beyond-belief` registers Beyond Belief as `available` under Panel Shows, with touch as the required capability and one to twelve players. The server owns role assignment, private dossiers, spoken-round progression, investigator votes, confidence scoring, and the factual reveal. Host Advance cannot skip voting or vote lock. Public state never includes a storyteller dossier or the true story before the reveal.

## Lost in Doodle

`games/lost-in-doodle` registers Lost in Doodle as `available` under Party Games, with touch as the required capability. One player can use solo creative practice. Two players cannot start. Three to twelve players play the party game. The server owns story assignment, private drawing and writing pages, challenges, timed creation, host-led premieres, optional awards, and the private gallery. Public state never includes an unrevealed prompt, draft, or later page.

## Later games

- **Lost for Words** remains a coming-soon catalogue entry. Word Mischief is the playable party word game.
- **Believe Me!** uses rotating storytellers, private voting, and personalised or original prompts.
- **Strange But True** uses truth-or-lie cards, anonymous submissions, private voting, rotating judges, and scores.
