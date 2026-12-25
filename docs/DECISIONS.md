# Decisions

## 2026-12-25 — Every multiplayer Word Mischief round ends with a favourite vote

Any round with two or more players and at least two answers opens voting after the reveal. From three players a ballot still excludes your own answer. With two players, banning self-votes would force each vote, so both answers are on the ballot, your own is marked "Yours", and a split vote is a tie that gives both players the winner bonus. Solo play has no vote or score. The public `competitive` flag now means "this round was voted on". The `mine` marker is only sent on that player's private ballot.

## 2026-12-25 — Word Mischief prompts are one-line setups

Players build answers from about sixty word tiles, so prompts must be answerable in a single line. They are short comic setups such as "The dog's one-line resignation letter", not briefs to write a letter, story, or menu. The library was rewritten under new `wm2-` IDs. On start the server disables, but never deletes, Playroom-provided `wm-` and `starter-prompt-` creative prompts that are no longer in the library, so usage history survives and operator-written prompts are untouched. A content audit test enforces length, wording, grammar, categories, and allowed placeholders.

## 2026-12-25 — Personalised prompts rotate household members per game

Word Mischief passes the game seed to template personalisation, so a template such as "Why {household_member} has been banned from the garden centre" picks a different consenting family member in different games. Without a seed, other games keep the previous stable choice. Word banks shuffle household names and always deal any name the prompt mentions.

## 2026-12-25 — Word Mischief builder has no punctuation tiles, zooms, scrolls, and supports landscape

The word bank no longer deals punctuation. The engine still accepts punctuation IDs from older saved drafts. Players can zoom the words from 80% to 180%, and the choice is remembered on that device. The canvas scrolls when a message grows beyond it, and newly added words scroll into view. In landscape the canvas and the word bank sit side by side and scroll independently. Phones keep a taller canvas than before, between about 96 and 200 pixels.

## 2026-12-25 — The Lost in Doodle gallery counts as a finished game

The gallery has no deadline, so the server reports it, and the awards results, as host-paced phases. The server accepts Return to Menu, Play Again, and a new start from the gallery, matching the buttons the phones already show. The gallery is saved when it opens, so leaving from it keeps any private save.

## 2026-12-25 — Lost in Doodle is a party drawing game with solo practice

Lost in Doodle is registered under Party Games. One connected player can practise drawing, writing, premiere, gallery, and comic download without simulated contributors. Two players cannot start. Three to twelve players play the anonymous story game. Drawing and text pages stay private server-authorised contributions until the host reveals them. The gallery stays on this Mac and is not published.

## 2026-12-25 — Development shortcut leaves a game and opens the home page

Control+Shift+E or Command+Shift+E asks the server to leave the current game and return everyone to the main menu, then opens the operator home page in that browser. Players stay in the session. The server accepts the operator exit only from an authorised operator socket.

## 2026-12-25 — Word Mischief phones keep a compact canvas so every tile is visible

Superseded in part by the zoom, scroll, and landscape decision above. On phones the writing canvas stays a short strip and the word bank uses the remaining height, with smaller tiles on shorter screens, so the private words and connectors can all be seen at once. iPads keep a larger canvas. Dragging onto the canvas, rearranging, and dragging off to remove still work the same way.

## 2026-12-25 — Word Mischief phone builder is a drag-and-drop canvas

The writing screen keeps the private word bank and a message canvas. Players drag tiles onto the canvas, rearrange them there, and drag a tile off the canvas to remove it. Move, remove, undo, clear, shuffle, and redraw controls are gone from that screen. The server still stores the draft as an ordered tile list, using canvas reading order.

## 2026-12-25 — After Dark no longer requires adult household links

The host can select After Dark even when players are guests or linked to child, teen, or unspecified profiles. Content still follows the selected profile, household consent, excluded topics, and the rule against sexualised prompts involving children or pets.

## 2026-12-25 — Beyond Belief voting stays on the server timer

Host Advance cannot skip voting or vote lock. The round continues when every investigator has voted, or when the voting timer ends. The phone already hides Advance during those stages; the server now enforces the same rule.

## 2026-12-24 — Beyond Belief keeps dossiers and the true story on the server

Public state shows story titles and ballot counts only. Each storyteller receives their own dossier. Investigators vote privately. The factual story, sources, and fictional labels appear after voting closes. Balanced matches rotate roles; Quick matches report unequal turns instead of inventing a ranking.

## 2026-12-24 — Beyond Belief rounds use the local content library

Existing SQLite content rows own review, classification and usage. Story payloads keep factual and fictional dossiers separate from reveal evidence. The seed only inserts missing rounds. Operator-authored household scenarios need review, a consenting contributor, personalisation enabled and current exclusion checks; Playroom does not turn private household notes into stories.

## 2026-12-24 — TypeScript 6.0.3

TypeScript 7.1.2 is the current npm `latest`, but `typescript-eslint` 8.77.0 supports TypeScript `<6.1.0`. The repo uses TypeScript 6.0.3 so linting and typechecking stay compatible.

## 2026-12-24 — Fastify instead of a bare Node HTTP server

The Phase 0–1 brief specifies Fastify. Socket.IO attaches to the Fastify HTTP server.

## 2026-12-24 — HTTP for menus and lobbies

Trusted HTTPS is required later for iOS sensors. This phase documents that limit and does not fake a secure context.

## 2026-12-24 — Operator access on loopback

The Mac operator dashboard is available on localhost. Other devices need the operator token printed at startup. Host pairing remains a separate private token.

## 2026-12-24 — Shake It! is a preview

Shake It! can be configured and opened as a lobby preview. It is not playable.

## 2026-12-24 — Shake It! is playable with touch buzzers

Phase 3 makes Shake It! available. The server owns the match, timers, buzz winner, and scores. Touchscreen buzzers are the first input. Motion detection stays a later source for the same buzzer action.

## 2026-12-24 — Buzzer winners use server receipt order

Client timestamps are ignored. The first valid buzz accepted by the server wins. Network latency can still affect fairness.

## 2026-12-24 — Questions are reserved before the countdown

Shake It! selects and reserves the full question set before play starts. Choice order is shuffled once and reused on every client. A start is rejected when too few eligible questions exist.

## 2026-12-24 — Coming-soon games live in the registry

Unimplemented titles are registered as catalogue entries with `coming-soon` status. Only Shake It! has a game package.

## 2026-12-24 — Default port 7420

The production server defaults to port 7420. Port 3000 is commonly occupied on this Mac, including by other local development tools.

## 2026-12-24 — Host and player roles are separate

A paired host controls the television. Joining as a player is a separate identity so the host can play without receiving privileged information.

## 2026-12-24 — SQLite through node:sqlite

Phase 2 stores durable local data in SQLite. Playroom uses Node's built-in `node:sqlite` module to avoid native addon builds. Active sessions remain in memory.

## 2026-12-24 — Open Trivia DB is imported, then used offline

Open Trivia DB is a server-side import source only. Questions are stored locally under CC BY-SA 4.0 with attribution. Gameplay must not depend on a live network request.

## 2026-12-24 — Relationships are pairwise

Household relationships are stored between individual profiles. Playroom does not assign a global Mum or Dad role.

## 2026-12-24 — Playwright projects no longer skip unrelated tests

Television and mobile Playwright projects now match only the specs they are meant to run. Previous skips were project filters, not failing tests.

## 2026-12-24 — Automatic LAN advertised URLs

Playroom advertises a suitable LAN address by default. `PLAYROOM_ADVERTISED_URL` remains an explicit override. Localhost is used only for intentional local-only mode or when no suitable LAN address exists. QR codes are generated from the advertised URL rather than the operator browser origin.

## 2026-12-24 — Operator UI is a routed application

Phase 3.2 replaces the single long operator dashboard with routed pages. Technical diagnostics stay off the home page. Host pairing remains on the Players page and off the television.

## 2026-12-24 — Host pairing is prepared for the operator

A pairing QR disappears after it is used or expires. The authorised operator now receives a fresh single-use QR automatically when no host is paired. Replacing a paired host is a confirmed action and rotates the host credential. The television still never receives that credential.

## 2026-12-24 — Host controls stay secondary during play

The host participates through the normal player interface. Pause, skip, audio, player removal, ending the game, and returning to the lobby are in a drawer. Opening the drawer does not change match state.

## 2026-12-24 — Television is a broadcast surface

The television no longer keeps a persistent joining rail during play. Welcome and lobby screens still show the player QR. Gameplay uses large questions, a visible timer, announced outcomes, and a podium. Host pairing credentials stay off the television.

## 2026-12-24 — Host Play and Host Controls are separate views

A participating host enters Play automatically when a match starts. Competitive buzzing and answering use the player interface. Pause, skip, audio, removal, and ending the game stay in Host Controls and still require confirmation for destructive actions.

## 2026-12-24 — Hosting is a permission on a player

Phase 3.4 removes the separate host pairing QR from the games-night flow. Everyone joins through `/play`. The first registered player becomes the host and also plays. Host commands stay server-authorised. Transfer and operator recovery change the permission without changing either player's identity or score. A disconnected host keeps hosting until `PLAYROOM_HOST_GRACE_MS` expires, then the next connected player can receive it.

## 2026-12-24 — Stale player credentials return to joining

A server restart or session reset invalidates reconnect credentials. The player phone now compares stored credentials with the current session, clears only those credentials, and keeps the saved name, avatar, colour, and household preference. The player returns to the joining screen. The server still rejects expired credentials.

## 2026-12-24 — Shake It! supports genuine solo play

Shake It! can start with one connected player. The server locks Solo or Multiplayer for the match. Solo uses the same questions, timers, validation, and scoring as multiplayer, skips steal when nobody else can buzz, and stores personal bests in local SQLite.

## 2026-12-24 — Player avatars are emoji

Players choose a single emoji on a coloured circle. Geometric avatar names still migrate to emoji so saved phones and household profiles keep working. Native system emoji are used now. Rendering stays behind a small adapter so a local emoji library can replace them later.

## 2026-12-24 — LAN HTTP joining cannot depend on randomUUID

Phones open Playroom over plain HTTP on the LAN address. That origin is not a secure context, so `crypto.randomUUID()` is unavailable. Join now creates the local player key with `crypto.getRandomValues()` when needed, so LAN joining works without trusted HTTPS.

## 2026-12-24 — Word Mischief is the second playable game

Word Mischief is an original Playroom party game. The server owns prompts, private word banks, drafts, anonymous submissions, votes, and scores. Solo games stay creative. Voting rules were revised on 2026-12-25: every multiplayer round now ends with a favourite vote. Lost for Words remains coming soon.

## 2026-12-24 — Phase 5.3 difficulty labels are editorial estimates

Shake It! now uses children, easy, medium, hard, and expert. Family mixed quizzes default to about 30% easy, 50% medium, and 20% hard. Children and expert questions stay out of that mix unless the host selects them. These labels remain editorial until enough real games have been observed.

## 2026-12-24 — Only approved questions enter normal games

Imported Open Trivia DB questions stay pending review. User-created questions are preserved and flagged for operator review rather than rewritten. Disabled or unapproved items stay out of ordinary play.

## 2026-12-24 — Word Mischief keeps restricted vocabulary

Players still build messages from allocated tiles. A small bank of reusable grammar connectors is validated separately from finite tiles. Standard play does not accept unrestricted free text.

## 2026-12-24 — The television opens Choose a Game after the first join

The welcome screen stays up until someone joins. The first registered player becomes the host, and the television then shows Choose a Game so the room can see the playable titles. The joining QR remains available on that screen.

## 2026-12-24 — Controller primary actions live in a persistent bar

Every controller screen has one primary action in a bottom bar that respects safe areas and the visible viewport height. Only the content above it scrolls. Unavailable actions stay visible with a reason. Host tools are overlays on the normal player screen, not a separate page.

## 2026-12-24 — Settings and lobby move in one command

`navigate.lobby` accepts an optional `config`. The server validates it and stays on the settings screen if it is invalid. Public Word Mischief state includes `submissionCount` (a number only) so the television can show reveal progress.

## 2026-12-24 — Duplicate taps are a client convenience

The controller briefly disables a button after it is tapped. The server still rejects invalid or repeated commands.

## 2026-12-24 — Usability is asserted against the viewport

Playwright scrolls elements into view before clicking, so a passing click proves nothing about visibility. Primary actions are checked before they are clicked.

## 2026-12-24 — Ballots follow the anonymous reveal order

Word Mischief shuffles submissions before assigning ballot IDs and uses the same order on TV and on private ballots. This prevents either the ordering or the IDs from revealing join order. From three players a ballot still excludes the player's own message.
