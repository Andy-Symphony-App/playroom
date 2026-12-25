# Status

## Phase

Phase 7 Lost in Doodle is implemented and awaiting review. Phase 8 Mixed Signals has started: shared types and the round content contract exist, but the game is not registered or playable yet. Shake It! remains playable in solo and multiplayer. Word Mischief supports solo play and voted multiplayer rounds from two players. Beyond Belief supports solo and two-player practice, plus a three-to-twelve-player panel game. Lost in Doodle supports solo creative practice and a three-to-twelve-player party game. Motion detection and trusted HTTPS have not started.

## Working

- Existing Phase 0–2 platform, household data, and content libraries
- Operator household editor for nicknames, hobbies, habits, personality, sayings, jokes, vocabulary, personalisation consent, excluded topics, and age classification
- Shake It! configuration, question reservation, and offline starter questions
- Server-authoritative match, timers, buzzers, scoring, pause, skip, and reconnection
- Television, player, and host gameplay interfaces
- Television audio cues with mute and volume
- Host participation through the normal player buzzer
- Automatic LAN advertised URL selection, manual overrides, and network change detection
- Player, host, and connection-test QR codes generated from the advertised URL
- Operator network diagnostics and a structured active-session view
- Redesigned operator home, games, players, household, content, settings, and diagnostics pages
- Guided games-night checklist and optional setup
- One public player joining QR, with the first registered player becoming the host
- Host gameplay through the standard player interface, with a separate controls drawer
- Host transfer, disconnection grace, and operator host recovery
- Stale session credentials return the player to joining while keeping saved profile preferences
- Shake It! presets for 5, 10, and 20 questions, with advanced settings retained
- Question text on the answering phone, without revealing correctness early
- Distinct default player colours and emoji avatars, while keeping saved preferences
- Television status based on connected display browsers, without claiming HDMI
- Explicit loading states for household, content, and settings preferences
- Broadcast television screens with category artwork, sofa-distance gameplay, hidden gameplay QR codes, and podium results
- Separate host Play and Host Controls views, with automatic Play mode for a participating host
- Simplified player joining, optional customisation, and compact gameplay headers
- Quick Game, Family Game, and Big Quiz presets
- Shake It! solo mode for one connected player, with performance stats, personal bests, and rematch
- Shake It! television and phone presentation with a dedicated arcade identity
- Host controls in a discreet overlay during play
- Operator journey, connection versus network readiness, and one-line household relationships
- Word Mischief as a playable Party game with original artwork, rules, host configuration, lobby, television presentation, mobile word builder, results, rematch, and return to menu
- Server-authoritative Word Mischief rounds, private word banks, drafts, anonymous submissions, voting, scoring, pause, skip, reconnect, and manual reveal progression
- Solo Word Mischief without fabricated votes or scores; every multiplayer round ends with a favourite vote (two players may vote for their own answer, and a split is a tie)
- Original starter library of 126 generic prompts, 52 personalisable templates, and 212 vocabulary items
- Household, pet, and relationship prompt personalisation with content-profile filtering
- After Dark can be selected without linking players to adult household profiles
- Development shortcut Control+Shift+E or Command+Shift+E leaves the current game and opens the operator home page
- Word Mischief scrapbook television identity, distinct from the Shake It! arcade theme
- Shake It! family quiz library with children, easy, medium, hard, and expert difficulties
- Curated quiz packs, balanced question reservation, durable question history, and answer explanations
- Word Mischief prompt categories, household personalisation, and reusable grammar connectors
- Word Mischief phone builder uses a word bank and drag-and-drop canvas
- Word Mischief builder: no punctuation tiles, an 80–180% word zoom, a scrolling canvas, and a side-by-side landscape layout
- Word Mischief prompt library rewritten as 207 one-line comic setups (144 generic, 63 household templates) with extra comic vocabulary; old Playroom prompts are disabled, not deleted
- Household profiles in the production database: Ian, Chris, Andy, Mum, Dad, Grandad, and golden retrievers Tucker, Kizzy, and Eadie, all with personalisation consent; old test profiles removed after a backup
- Choose Game → Configure → Lobby → Start Game, with Play Now for default settings
- The television moves from welcome to Choose a Game after the first player joins
- Operator content review, bulk classification, import and export, and a host flag queue
- Beyond Belief as a playable Panel Shows game with private dossiers, spoken presentation, interrogation, confidence voting, factual reveal, and rematch
- Beyond Belief operator round creation, evidence validation, review, import/export, and least-recently-used selection from the local library
- Fourteen approved original Beyond Belief rounds with locally stored source metadata
- Phase 5.3 readiness fixes: explicit quiz difficulties work with packs, Word Mischief uses the approved prompt library, and anonymous ballots use the shuffled reveal order
- Lost in Doodle as a playable Party game: private prompts, alternating draw and write pages routed to different stories, optional challenges, drafts that survive refresh and rotation, host-paced television premiere with drawing replay, optional audience awards, private gallery, and PNG comic download
- Lost in Doodle library of 288 original prompts: 264 all-ages, 9 Family Unfiltered, 7 After Dark, and 8 household-personalisable templates
- Shared `packages/drawing` vector canvas used by Lost in Doodle

## Not working yet

- Motion detection
- Trusted HTTPS
- Mixed Signals gameplay (Phase 8 in progress)
- Remaining catalogue games, including Lost for Words
- Lighting and MQTT integrations
- Raspberry Pi packaging

## Hardware

Physical iPhone, iPad, HDMI, and LAN tests are pending.

## Automated results recorded on 2026-12-24

Phase 3.2:

- Unit tests: 56 passed
- Integration tests: 13 passed
- Playwright: 14 passed, including navigation, Shake It! gameplay, and responsive operator home
- Lint and typecheck: passed
- Production build: passed

Phase 3.3:

- Unit tests: 64 passed
- Integration tests: 15 passed
- Playwright: 15 passed
- Lint and typecheck: passed
- Production build: passed

UX and entertainment experience redesign:

- Unit tests: 68 passed
- Integration tests: 15 passed
- Playwright: 15 passed
- Lint and typecheck: passed
- Production build: passed
- Simulated games night, ties, long questions, twelve-player lobby, reconnect, pause, stealing, scoring, and return to menu: passed
- Viewport screenshots: `playtest-output/ux-redesign-2026-12-24/`
- Physical iPhone, iPad, HDMI, and LAN tests: pending

Phase 3.4:

- Unit tests: 70 passed
- Integration tests: 17 passed
- Playwright: 15 passed
- Lint and typecheck: passed
- Production build: passed
- Simulated checks: first-player host assignment, simultaneous joins, host participation, permission enforcement, host transfer, refresh, temporary disconnection, grace-period reassignment, operator recovery, twelve-player sessions, and return to menu
- Physical iPhone, iPad, HDMI, and LAN tests: pending

Stale-session recovery:

- Unit tests: 72 passed
- Integration tests: 18 passed
- Playwright: 17 passed
- Lint and typecheck: passed
- Production build: passed
- Simulated checks: server restart, session reset, stale browser storage, old `/host` links, reconnecting players, first-player host assignment after stale credentials are cleared, and waiting for a new session
- Physical iPhone, iPad, HDMI, and LAN tests: pending

Phase 4:

- Unit tests: 75 passed
- Integration tests: 19 passed
- Playwright: 18 passed, including a participating-host multiplayer game and a solo rematch without rejoining
- Lint and typecheck: passed
- Production build: passed
- Production gameplay on port 7420: one player joined, became host, finished a solo match, rematched without rejoining, then finished a two-player match
- Viewport screenshots: `playtest-output/phase4-2026-12-24/`
- Household profiles Alex, Miso, and Phase3 Test remained after the production restart
- Physical iPhone, iPad, HDMI, LAN, and television sound tests: pending

Phase 4 addendum — emoji player avatars:

- Unit tests: 82 passed
- Integration tests: 20 passed
- Playwright: 19 passed, including emoji picker, custom emoji validation, and television lobby glyphs
- Lint and typecheck: passed
- Production build: passed
- Production checks on port 7420: curated picker, custom emoji rejection, host crown, profile editing, household-linked avatars, reconnect, twelve-player lobby, duplicate choices, host transfer, and desktop plus simulated mobile viewports
- Household profiles Alex, Miso, and Phase3 Test remained, with geometric `comet` avatars migrated to `☄️`
- Personal bests and household relationships remained
- Screenshots: `playtest-output/emoji-avatars-2026-12-24/`
- Physical Safari emoji rendering on iPhone and iPad: pending

Phase 5 — Word Mischief:

- Unit tests: 94 passed
- Integration tests: 23 passed
- Playwright: 23 passed, including Shake It! preservation and Word Mischief solo, creative, competitive, and twelve-player lobby flows
- Lint and typecheck: passed
- Production build: passed
- Production gameplay on port 7420: solo creative round, three-player competitive voting, host participation, rematch and return to menu, and Shake It! still listed as playable
- Viewport screenshots: `playtest-output/phase5-word-mischief-2026-12-24/`
- Household profiles Alex, Miso, and Phase3 Test remained
- Physical iPhone, iPad, HDMI, LAN, Safari, and television sound tests: pending

## Phase 5.2 interface refinement (2026-12-24)

- Phone and iPad controller is a fixed-height screen: compact header, one content area, and an action bar that stays visible. Player profile, host controls and player management are overlays.
- Flow is Choose a game, Set up (Play Now or Customise Settings), Lobby, Start. Before this change the Start buttons sat 873 px down the page on 390 × 844 and 375 × 667 viewports.
- Word Mischief has cut-out word tiles, a drag-and-drop message canvas, a locked-message state, and a host Next message button.
- Television lobby, setup, reveal, voting and results layouts were redrawn for sofa distance. Host-change notices disappear after a few seconds.
- `e2e/usability.spec.ts` asserts that primary actions are inside the initial viewport and unobstructed, on small, standard and large iPhone sizes (including Safari-height variants) and iPad portrait and landscape.
- Playwright builds the web app into a temporary folder, so test runs no longer overwrite the `apps/web/dist` served by a running Playroom.
- Screenshots: `playtest-output/phase52-2026-12-24/`. Physical devices remain untested.

## Phase 6 — Beyond Belief (2026-12-25)

- Unit tests: 154 passed, including timed voting that host Advance cannot skip
- Integration tests: 29 passed, 1 skipped (opt-in soak suite)
- Playwright: 50 passed on the earlier full isolated run. After the voting-timer lock, Beyond Belief practice, competitive, twelve-player, visual, and the three-game games-night checks passed again (12 tests)
- Lint and typecheck: passed
- Production build: passed
- Production gameplay on port 7420: Shake It! solo buzz and correct answer, Word Mischief solo writing and reveal, Beyond Belief practice through voting and the factual reveal, then session reset
- Fourteen approved original Beyond Belief rounds remain in the local library
- Household profiles Alex, Miso, and Phase3 Test remained, with 2 relationships, 4 Shake It! personal bests, and 807 content items
- Screenshots: `playtest-output/phase6-beyond-belief-2026-12-24/`
- Physical iPhone, iPad, HDMI, LAN, Safari, and television sound tests: pending
