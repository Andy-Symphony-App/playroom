# Gameplay

## Shake It!

Phase 3 makes Shake It! playable with touchscreen buzzers. Motion detection and trusted HTTPS remain later gates.

## Authority

The server owns the match. Clients render state and send buzz or answer events. Clients never advance the phase, award points, or decide a buzz winner.

`games/shake-it` contains the match engine, configuration schema, question reservation, and buzzer input helper. `apps/server` starts the match, ticks timers, and broadcasts public plus private views.

## Configuration

The host can choose a preset or set every option:

- Quick Game: 5 questions
- Family Game: 10 questions
- Big Quiz: 20 questions
- quiz pack, category, difficulty, and content preferences
- multiple-choice, true/false, or mixed formats
- question introduction, buzzer, and answer durations
- points for a correct answer
- optional incorrect-answer penalty
- whether other players may buzz after a wrong answer
- automatic or manual progression

Presets and the four primary settings stay visible. Timers, scoring, stealing, format, and progression stay in advanced settings. The host sees how many questions match and cannot start when there are too few.

The first player to join is the host and also plays. The television then leaves the welcome screen and shows Choose a Game, still with the joining QR. During a match that player uses the same buzzer and answers as everyone else. Extra controls stay in a separate Host Controls view and never include an unrevealed correct answer. Hosting can be transferred to another connected player. The answering phone shows the question above the choices.

Defaults: 5 questions, mixed difficulty and format, all-ages content, 3s introduction, 10s buzzers, 12s answers, 100 points, no penalty, stealing enabled, automatic progression.

An explicit difficulty plays only that level, even when a quiz pack is selected. Keep Family mixed selected to play a pack's curated mix. Pack totals describe the default mix; the lobby counts questions that match the saved settings and the server checks the full distribution at Start.

The server validates every setting. A game can start with one connected player. One player locks Solo mode. Two or more lock Multiplayer. A game cannot start without enough eligible questions unless the host chooses a smaller valid count.

## Question selection

Before the countdown, the server:

1. Filters the local library by pack, category, difficulty, format, review status, and content preferences.
2. Rejects the start if fewer eligible questions exist than the configured quantity.
3. Reserves a balanced set across categories and the requested difficulty mix.
4. Prefers unseen questions, then least-recently-used questions, and skips near-duplicates.
5. Shuffles question order and each question's choices once, using the session ID as the seed.
6. Records the requested and actual distribution, then marks the reserved questions as used.

After each question the television shows the correct answer, the successful player where applicable, points awarded, a short explanation when one exists, and the updated scores.

The same choice order is sent to every client. Automated tests use the original starter pack and do not call the network.

## State machine

Allowed phases:

- `lobby`
- `intro`
- `howto`
- `countdown`
- `question-intro`
- `buzzers-open`
- `player-locked`
- `answering`
- `validating`
- `buzzer-reopen`
- `reveal`
- `leaderboard`
- `next-question`
- `paused`
- `complete`
- `aborted`

The engine rejects transitions that are not in the allowed map. Pause stores the previous phase and remaining time. Resume restores both.

## Buzzers

Touch is the only live input in this phase. The reusable buzzer helper accepts a player ID, question ID, and source of `touch` or `motion`. Phase 4 motion detection should call the same helper.

The first valid event accepted by the server wins. The server ignores client timestamps.

Rejected events:

- early buzzes before the window opens
- late buzzes after the window closes
- duplicate buzzes from a player already locked out of the question
- buzzes from disconnected or unknown players
- unauthenticated sockets
- buzzes for a previous question ID

When a player wins, every other player is locked out immediately. A wrong answer or answer timeout locks that player out. If stealing is enabled and eligible players remain, the buzzer window reopens. The same player cannot answer twice on one question.

Network latency can affect who the server hears first. Playroom records server receipt time for diagnostics and does not claim perfect fairness on a busy LAN.

## Scoring

Points are awarded once per question for an accepted correct answer. An optional penalty subtracts points for a wrong answer and never drops a score below zero.

The question ends with a reveal when:

- a player answers correctly
- stealing is disabled after a miss
- every remaining player is locked out or disconnected
- nobody buzzes
- the host skips the question

Final rankings share a rank when scores are tied.

## Timers and reconnection

All deadlines run on the server. Clients display remaining time from `deadlineAt` or the paused remainder.

Refresh and reconnect restore the current public state and the player's private view. A brief disconnect during answering keeps the answer window open so a refresh does not forfeit the turn. If the answering player stays away until the answer timer expires, the server records a timeout and the match continues. A server restart still starts a new in-memory session.

## Television, players, and host

The television shows the Shake It! introduction, how to play, countdown, question details, choices, buzzer status, a progress timer, scores, reveals, leaderboards, a multiplayer podium, and a solo performance screen. Joining QR codes stay off the screen during active gameplay. It does not need clicks during play.

Players join with a display name. Avatar, colour, and household linking are optional. During play they get a compact header, a large buzzer, answer buttons, lockout, score, reconnect messaging, and final score. Correct answers stay hidden until reveal.

The current host can configure, start, pause, resume, skip, advance in manual mode, change television audio, abort with confirmation, transfer hosting, and return everyone to the main menu.

## Audio

The television plays original oscillator cues for introduction, countdown, buzzers opening, buzz, correct, incorrect, steal, time running out, round result, and game completion. A local asset loader can replace those cues later. No commercial game-show audio is used. Cues are identified by a server sequence number and remembered in `sessionStorage` so a refresh does not replay the last cue. Volume and mute are host-controlled. Gameplay does not require sound. Browser autoplay rules still apply; the television unlocks audio after a user gesture such as Full screen.

No external audio service or copyrighted game-show recording is used.

## Word Mischief

Word Mischief is a server-authoritative party game. Players receive private word tiles, build a message for a prompt, and watch anonymous reveals. Three or more players vote. Solo and two-player games keep the creative flow without invented votes or scores.

The host chooses Quick, Standard, or Extended presets, then rounds, writing time, content profile, prompt category, and household personalisation. Advanced settings cover word allowance, redraws, voting duration, points, presentation progression, and prompt restrictions. A match cannot start without enough eligible prompts.

Each player receives about 65 tiles by default, plus a reusable grammar bank that includes I, you, the, a, my, your, is, was, and, because, and with. The server validates those connectors separately from finite tiles. The phone builder is a word bank and a drag-and-drop canvas: players drag words onto the page, move them around, and drag a word off the page to remove it. On phones the canvas stays compact so every tile in the bank is visible. iPads keep a larger canvas.

Writing drafts stay on the server so refresh or reconnect restores unfinished work. The server validates every submitted tile. Authorship stays hidden until the author reveal. Manual presentation is the default so the host can advance each anonymous message.

Word Mischief reads approved, enabled library prompts at start. Private ballots follow the anonymous TV reveal order with the player's own message removed. The results distinguish a final round's winning message from the overall standings, and share round wins on a tie. After Dark is available without linking players to household profiles.

## Beyond Belief

Beyond Belief is a server-authoritative panel game. One to two players practise from public story cards. Three players have two storytellers and one investigator. Four or more players have three storytellers; everyone else investigates. The host is an ordinary participant and receives only the private information for their own role.

The host chooses Quick Investigation, Standard Investigation, or Full Panel Show, then category, difficulty, content profile, and household personalisation. Balanced matches play one case per connected player when that rotation is possible. Quick matches may give unequal role turns and then show role-specific scores without an overall ranking. Manual progression is the default for spoken presentation and interrogation. Voting and vote lock stay timed. The host cannot skip those stages with Advance; the round moves on when every investigator has voted or the voting timer ends.

Storytellers receive only their own dossier. Investigators receive public titles until they vote, plus optional question ideas during interrogation. The television shows titles, the active storyteller, and the ballot count. The true story, evidence, sources, and fictional labels appear only after voting closes. Source links stay hidden until the evidence stage.

Investigator scoring defaults to +100/0 when unsure, +200/−50 when confident, and +300/−100 when certain. A simpler mode awards the unsure values only. Storytellers earn `round(300 × votes for their story / valid votes)`, or zero when nobody voted. A disconnected storyteller gets 20 seconds to return. If the case cannot continue fairly, the host can skip it without scoring. A reconnect restores the same private dossier and never reassigns it to someone who already knows a conflicting account.

## Hardware

Physical iPhone, iPad, HDMI, and LAN playtests remain pending. See `docs/TESTING.md`.
