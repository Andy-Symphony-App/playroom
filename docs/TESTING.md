# Testing

Playroom distinguishes three kinds of evidence.

## Automated tests

- Unit tests cover the session manager, registry, capability reporting, network helpers, automatic and manual address selection, QR image decoding, SQLite migrations, household relationships, content filtering, personalisation, the mocked Open Trivia DB adapter, session credential matching, emoji avatar validation and migration, the Shake It! match engine, the Word Mischief match engine, Beyond Belief scoring, private dossiers, role rotation, and timed voting that host Advance cannot skip.
- Integration tests cover first-player host assignment, simultaneous joins, host transfer, refresh, grace-period reassignment, operator recovery, reconnect, stale credentials after a session reset, host-command authorisation, twelve-player sessions, emoji avatar joins, geometric avatar migration, duplicate emoji choices, invalid custom emoji rejection, session reset, operator exit from a game back to the menu, private-data leakage, advertised URL and QR regeneration, the public connection test, player identity preservation, offline startup, a complete offline Shake It! game, Word Mischief solo, two-player and three-player voting, late-submission, After Dark without household-profile gating, and rematch flows, and Beyond Belief solo practice plus a three-player case that keeps dossiers and the true story private until reveal and rejects host Advance during voting.
- Playwright tests cover television layout, host navigation from the shared player controller, player joining, emoji avatar picking, custom emoji validation, stale session recovery, mobile viewports, the connection-test page, operator navigation, refresh, history, keyboard access, network settings, player QR visibility, household loading, a complete simulated Shake It! game with a participating host, a solo rematch without rejoining, Word Mischief solo, two-player voting, competitive, drag-and-drop canvas, word zoom, canvas scrolling, landscape layout, no punctuation tiles, every bank tile visible on phone and iPad writing screens, and twelve-player lobby flows, Beyond Belief practice and competitive cases, and a games night that plays all three games before transferring host.
- Viewport screenshots for the entertainment redesign are stored in `playtest-output/ux-redesign-2026-12-24/`.
- Viewport screenshots for the Phase 4 Shake It! experience are stored in `playtest-output/phase4-2026-12-24/`.
- Viewport screenshots for emoji player avatars are stored in `playtest-output/emoji-avatars-2026-12-24/`.
- Viewport screenshots for Word Mischief are stored in `playtest-output/phase5-word-mischief-2026-12-24/`.
- Viewport screenshots for Beyond Belief are stored in `playtest-output/phase6-beyond-belief-2026-12-24/`.
- Viewport screenshots and an example comic export for Lost in Doodle are stored in `playtest-output/phase7-lost-in-doodle-2026-12-25/`.
- `e2e/games-night.spec.ts` plays Shake It!, Word Mischief, Beyond Belief, and Lost in Doodle with four players before transferring host.

Commands:

```bash
pnpm test:unit
pnpm test:integration
pnpm exec playwright install chromium
pnpm test:e2e
```

Automated tests use the local starter pack. They do not call Open Trivia DB.

An optional live smoke check can fetch one question:

```bash
pnpm --filter @playroom/server exec tsx ../../scripts/opentdb-smoke.ts
```

Respect the provider limit of one request every 5 seconds. Imported questions remain CC BY-SA 4.0 and need attribution.

## Simulated tests

Browser tests use Chromium with iPhone, iPad, and 1080p television viewports. They do not prove Safari hardware behaviour. Playwright WebKit is not required for this phase.

Development builds can add simulated players and simulate disconnect or reconnect from the operator dashboard. Those results are not hardware results.

## Real hardware tests

These remain pending until performed:

- iPhone Safari join over LAN
- iPhone `/connect-test` over the advertised LAN URL
- Personal hotspot join without internet access
- iPad Safari join over LAN
- First player becoming host by scanning the television QR
- Television rendering over HDMI at 1080p and 4K
- Native emoji avatar rendering in physical iPhone and iPad Safari
- Touchscreen Shake It! play on a physical phone and tablet
- Word Mischief writing, voting, and television reveals on a physical phone, tablet, and HDMI display
- Beyond Belief practice and panel play on a physical phone, tablet, and HDMI display
- Lost in Doodle finger and Apple Pencil drawing in physical Safari, rotation during drawing, and comic PNG download on iPhone and iPad
- Reconnect after locking a phone
- macOS firewall prompt
- Guest Wi-Fi client isolation
- Trusted HTTPS sensor checks

Record the date, device, OS version, and result here when a hardware test is actually run.

## Hardware log

| Date | Device | Check | Result |
| --- | --- | --- | --- |
| — | — | No physical-device tests recorded | Pending |

## Automated results recorded on 2026-12-24

Phase 0/1 revalidation:

- Unit tests: 15 passed
- Integration tests: 3 passed
- Playwright: 7 passed, 8 skipped by project filter

Phase 1.1/2:

- Unit tests: 31 passed
- Integration tests: 5 passed
- Playwright: 7 passed, 0 skipped
- Lint and typecheck: passed
- Production build: passed

Phase 3:

- Unit tests: 41 passed
- Integration tests: 8 passed
- Playwright: 8 passed, including a complete simulated Shake It! game
- Lint and typecheck: passed
- Production build: passed
- Optional Open Trivia DB smoke: 1 question fetched

Phase 3.1:

- Unit tests: 54 passed
- Integration tests: 13 passed
- Playwright: 10 passed, including the public connection-test page
- Lint and typecheck: passed
- Production build: passed
- Physical iPhone, hotspot, and shared Wi-Fi isolation tests: pending

Phase 3.2:

- Unit tests: 56 passed
- Integration tests: 13 passed
- Playwright: 14 passed
- Lint and typecheck: passed
- Production build: passed

Phase 3.3:

- Unit tests: 64 passed
- Integration tests: 15 passed
- Playwright: 15 passed
- Lint and typecheck: passed
- Production build: passed
- Simulated three-player games night: host paired on one phone, buzzed, answered, scored 100, and won; stealing, pause, confirmations, presets, and lobby return also passed
- Physical iPhone, iPad, HDMI, and LAN tests: pending

UX and entertainment experience redesign:

- Unit tests: 68 passed
- Integration tests: 15 passed
- Playwright: 15 passed
- Lint and typecheck: passed
- Production build: passed
- Simulated production-build games night with a participating host and two independent players: passed, including pause, stealing, scoring, winner, and return to menu
- Additional simulated checks: two-player tie, long question, long player names, twelve-player lobby, reconnect
- Viewport screenshots captured at 1920×1080, 3840×2160, iPhone, and iPad sizes
- Physical iPhone, iPad, HDMI, and LAN tests: pending

Phase 3.4:

- Unit tests: 70 passed
- Integration tests: 17 passed
- Playwright: 15 passed
- Lint and typecheck: passed
- Production build: passed
- Simulated checks: simultaneous first joins, twelve-player sessions, host participation, permission enforcement, host transfer, refresh, temporary disconnection, extended disconnection, operator recovery, and return to menu
- Physical iPhone, iPad, HDMI, and LAN tests: pending

Phase 4:

- Unit tests: 75 passed
- Integration tests: 19 passed
- Playwright: 18 passed
- Lint and typecheck: passed
- Production build: passed
- Production play on port 7420: solo join and host assignment, solo performance, rematch without rejoining, two-player winner, and stale credentials returning to joining
- Screenshots: `playtest-output/phase4-2026-12-24/`
- Physical Safari, LAN, HDMI, and television sound tests: pending

Phase 4 addendum — emoji player avatars:

- Unit tests: 82 passed
- Integration tests: 20 passed
- Playwright: 19 passed
- Lint and typecheck: passed
- Production build: passed
- Production checks on port 7420: picker, custom validation, host crown, profile editing, household avatars, reconnect, twelve-player lobby, duplicates, host transfer, desktop and simulated mobile viewports
- Household profiles, relationships, and personal bests remained after migration `003_emoji_avatars`
- Screenshots: `playtest-output/emoji-avatars-2026-12-24/`
- Physical Safari emoji rendering on iPhone and iPad: pending

Phase 5 — Word Mischief:

- Unit tests: 94 passed
- Integration tests: 23 passed
- Playwright: 23 passed
- Lint and typecheck: passed
- Production build: passed
- Production play on port 7420: solo writing and reveal, three-player voting and scoring, host participation, return to menu, and Shake It! remaining playable
- Screenshots: `playtest-output/phase5-word-mischief-2026-12-24/`
- Simulated Chromium viewports do not replace physical Safari, LAN, HDMI, or sound checks
- Physical iPhone, iPad, HDMI, LAN, and television sound tests: pending

## Viewport usability tests

`pnpm exec playwright test e2e/usability.spec.ts --project=tv-1080p` checks primary actions against the initial viewport and writes viewport screenshots to `test-results/usability-shots` (override with `PLAYROOM_SHOTS`). These are browser emulations, not physical devices.

## Phase 5.3 readiness audit (2026-12-24)

- 135 unit tests passed, including explicit quiz difficulties, category balance, history, prompt approval, anonymous ballot order, and preservation of trivia edits across seeding.
- Integration: 27 passed, 1 skipped (opt-in soak suite).
- Lint, typecheck, and production frontend build passed.
- The production-bundle games-night test passed with four players completing both games, transferring host, and playing again. The small-phone, whole multiplayer usability, and twelve-player lobby checks also passed on the production bundle.
- The visual baseline passed on a fresh isolated run without snapshot updates. It covers welcomes at 720p, 1080p and 4K, five controller viewport sizes, and selected lobby and gameplay views. Dynamic QR, timer and tile content is masked; the unmasked viewport captures are available separately for review.
- The production TV and player views were smoke-tested without joining. Migration `004_phase53_content_quality` preserved household data, content identities and preferences when compared against the pre-migration backup.
- Physical Safari, LAN, HDMI and TV sound remain pending. See the [readiness report](PHASE5.3-READINESS.md) for content totals, known limitations and screenshot locations.

## Phase 6 — Beyond Belief (2026-12-25)

- Unit tests: 154 passed
- Integration tests: 29 passed, 1 skipped
- Playwright: 50 passed on the earlier full isolated run. After host Advance was blocked during voting and vote lock, 12 Beyond Belief and games-night tests passed again
- Lint and typecheck: passed
- Production play on port 7420: Shake It! solo, Word Mischief solo, Beyond Belief practice, and session reset
- Screenshots: `playtest-output/phase6-beyond-belief-2026-12-24/`
- Simulated Chromium viewports do not replace physical Safari, LAN, HDMI, or sound checks
- Physical iPhone, iPad, HDMI, LAN, and television sound tests: pending
