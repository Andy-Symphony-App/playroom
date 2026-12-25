# Lost in Doodle — Complete Cursor Implementation Specification

**Product:** Playroom  
**Game ID (proposed):** `lost-in-doodle`  
**Version:** 1.0 — implementation brief  
**Audience:** Cursor / Playroom developers  
**Status:** Ready for implementation against the existing repository; repository integration and playtesting remain to be verified.

## 0. Instructions to Cursor

Implement Lost in Doodle as a new native game within the existing Playroom platform. This document is the source of truth for its gameplay, experience, technical behaviour and acceptance criteria.

Before editing:
1. Read repository instructions, inspect the current architecture, game registration, lobby, room/player identity, reconnect handling, TV and phone clients, server state, persistence, audio, assets, testing and deployment.
2. Identify reusable features and propose a concise implementation plan, including files/modules to create or modify. Follow the existing conventions and supported frameworks rather than introducing a parallel stack.
3. Preserve all other games and shared functionality, including Beyond Belief. Make additive, backwards-compatible changes where possible.
4. Implement incrementally and verify the actual multiplayer flow, not just isolated screen mockups. Do not stop at a static UI.
5. Use original artwork, prompts, copy, sounds and identity. Do not copy an external game's interface, assets, prompt library or proprietary implementation.
6. Use existing approved audio and narration facilities when available. Do not silently introduce paid service dependencies or runtime AI requirements. Provide graceful silent/text alternatives.
7. Report any unresolved issue, actual test results, migration/setup instructions and any deviations from this specification. Never claim a test passed without running it.

Where examples use endpoint names, object names or folder names, map them onto the actual repository rather than treating illustrative names as existing APIs. The repo was not inspected when this brief was written.

## 1. Product definition

### 1.1 The pitch

**Lost in Doodle** — Good ideas. Terrible drawings. Unexpected endings.

A cooperative comedy drawing game where friends unknowingly build illustrated stories together. A secret opening scenario becomes a drawing; a different player interprets it and invents what happens next; another illustrates the continuation. Every story develops independently until the grand premiere, where the television reveals its ridiculous evolution.

This is a collaborative story-building game, not a quiz, a drawing skill test or a conventional score competition. Its distinctive mechanics are anonymous forward-story continuations, occasional constraints and plot twists, and a cinematic comic-strip premiere.

### 1.2 Core requirements (agreed)

- 3–12 players, all contributing simultaneously.
- Party mode only: no cumulative points, rankings or overall winner.
- Occasional drawing constraints, optional and accessibility-friendly.
- Each story length configurable.
- Animated playback of the actual strokes in the reveal.
- Automatic timed gameplay; manual, host-led reveals.
- End-of-game private gallery and downloadable comic-strip PNGs.
- Integrate with Playroom's existing room, player identities, TV and phone views.
- Use original prompts, visuals and copy. No AI-generated player drawings, answers, automatic judgement or scoring.

### 1.3 Recommended implementation defaults (configurable; not previously explicitly fixed)

- 4 contributions per story (alternating drawing and writing); options 4, 6 or 8.
- One set of parallel stories per game. Optionally run two sets.
- 45 seconds per normal drawing; 30 seconds per writing stage.
- Occasional challenge chance 25% per eligible drawing; no challenge on opening drawings.
- Family-friendly content pack enabled; other packs opt-in.
- Live session gallery available to room participants; no public sharing.
- Optional prompt narration, using the existing Playroom presenter capability if present.
- Target 15–25 minutes including player-led reveals; large groups, longer stories and a second set will take longer. Display an approximate duration when changing settings.

## 2. Gameplay rules

### 2.1 Parallel story construction

At the beginning of a set, generate exactly one original story per active player, assigning a different opening prompt to each story. Freeze the participant roster for that set. All players draw or write at the same time.

Four-contribution story:

1. **The Beginning (draw):** see only a private opening prompt; illustrate it.
2. **The Interpretation (write):** see another player's submitted drawing; describe what appears to be happening and invent a continuation in a single sentence.
3. **The Complication (draw):** see only the previous sentence; draw that continuation, with an optional challenge or plot twist.
4. **The Ending (write):** see only the latest drawing; invent a short, funny final event or ending.

For 6 or 8 contributions, insert further write-continuation/draw pairs before the final ending. The final contribution is always text. A writer is free to misinterpret an image. Do not ask them to guess a correct answer, reproduce the original prompt or simply caption the drawing without progressing the story.

Each player sees only the immediate prior contribution required for their current task. No prior chains, origin prompt, authors or other people's work is accessible before reveal. The opening author does not own the later story or receive private access to it.

All participants create one contribution each stage, to different stories over time.

### 2.2 Assignment algorithm

Use an authoritative server-side permutation per set. Let P be a random shuffle of the active participant IDs; create story S[i] originating with P[i]. At stage k (zero indexed), assign story S[i] to P[(i+k) mod N], N = player count. In subsequent sets reshuffle P.

- N stories, exactly N assignments each stage.
- Each contributor has exactly one active assignment per stage.
- No player receives the same story twice until all N contributors have been visited.
- For lengths exceeding N, contributors recur after a complete rotation, never on consecutive contributions to the same story.
- Never send the assignment's contributor identities or schedule to ordinary clients.
- Store the schedule to ensure deterministic reconnect/recovery; never reshuffle an active set.
- If a participant recognises their own story after a rotation, that's an acceptable limitation of small groups with long stories. Display a concise settings hint, not a gameplay error.
- Stories are revealed individually in a server-generated random order that is persisted. Do not reveal another story while one is being interpreted or drawn.

Example with six players and four contributions (A–F are one shuffled order):

| Story | Opening drawing | Continuation | Next drawing | Ending |
|---|---|---|---|---|
| A | A | B | C | D |
| B | B | C | D | E |
| C | C | D | E | F |
| D | D | E | F | A |
| E | E | F | A | B |
| F | F | A | B | C |

### 2.3 Challenges

Assign independently server-side at the start of eligible drawing stages, based on host setting. Supported settings: Off / Occasional (default 25%). No challenge in stage zero. At most one challenge per assignment. Announce the challenge privately before drawing begins; never alter restrictions mid-stroke. Persist it with the contribution for the reveal and gallery.

| Challenge | Behaviour |
|---|---|
| One Stroke | Permit one continuous stroke at a time; undo/clear allows restarting the attempt. Turn off eraser. |
| Disappearing Ink | Fade earlier strokes from the live drawing surface after a brief interval; retain full strokes in actual saved artwork. |
| Shape Shifter | Draw using rectangle, triangle and ellipse tools rather than freehand. |
| Speed Sketch | Individual deadline of 15 seconds; normal global stage deadline unchanged. Others can continue. |
| One Colour | Choose one of the approved high-contrast ink colours; palette locked for this assignment. |
| Plot Twist | Add a short, original supplementary instruction, e.g. “Gravity stops working.” No drawing restriction. |

Always provide a private “Skip challenge” action with no penalty. Restore standard tools/deadline when possible; a speed challenge already finalised cannot be reopened automatically. The host can disable challenges for the whole game. No forced non-dominant hand usage, and no restriction requiring a particular physical input device. Never reward or punish artistic performance.

### 2.4 Time and submissions

- Server sets one absolute stage deadline, with optional earlier individual deadlines.
- Phones display the deadline using server time synchronisation, not independent local timers.
- Active assignments can be submitted early. Draw/writing can be edited until submit/timeout; submit locks the current assignment.
- Automatically advance when every assignment is finalised, or when the global deadline expires, with a short consistent transition.
- At timeout commit the latest valid server-side draft. If unavailable, generate a neutral missing-contribution placeholder (not AI content).
- A missing drawing is displayed as a simple “No sketch arrived” illustration; a missing sentence is displayed as “The story took an unexpected pause. Continue from this missing page.” The next player can produce a contribution from that placeholder.
- Users may explicitly submit a blank drawing only after confirmation. No need to force a fake mark.
- Pausing freezes timers and blocks finalization due to time. Host resume shifts all outstanding deadlines by pause duration.
- No player can see another draft, even when they have finished early.

## 3. Game settings and host operations

Use the shared lobby and host identity, not a new authentication flow. The host may also play.

| Setting | Values | Default |
|---|---|---|
| Story length | 4 / 6 / 8 contributions | 4 |
| Sets | 1 / 2 | 1 |
| Drawing time | 30 / 45 / 60 / 90 seconds | 45 |
| Writing time | 20 / 30 / 45 seconds | 30 |
| Challenges | Off / Occasional | Occasional |
| Prompt packs | One or more available packs | General family-friendly |
| Gallery persistence | Room session / private save if platform supports it | Session |
| Narration | On / Off | On if available |
| Awards | On / Off | On |

Lock game settings once the first set begins, except for pause, accessibility controls, audio and host timer overrides. Minimum 3, maximum 12 active players. At cap, additional participants are spectators if platform supports it.

Host controls during creation: pause/resume, extend current stage by 15/30 seconds, finish stage now (confirm that unfinished drafts will lock), mute audio, abandon game (confirmation).

During premiere: play current reveal step, Next, Previous, replay drawing, pause/resume animation and optional skip animation to completed art. The reveal never automatically advances to the next contribution or story; individual stroke/caption animations may complete naturally. Host may hide a contribution from the public display before proceeding (with explicit confirmation). Hidden content must also be omitted from gallery/export for the room's public game results; show a neutral placeholder.

After last reveal: continue to awards or skip; final screen offers gallery, play again, or return to Playroom. No permanent deletion of unrelated player data on exit.

## 4. State machine

Server is authoritative. Use existing framework patterns and persisted room/session state. Suggested logical states:

```
LOBBY -> INTRO -> SET_START
      -> DRAW_STAGE (stage 0)
      -> WRITE_STAGE (stage 1)
      -> DRAW_STAGE (stage 2)
      -> WRITE_STAGE (stage 3, final ending in 4-stage game)
      -> [repeat draw/write for longer configured stories]
      -> SET_COMPLETE
      -> [SET_START if another set remains]
      -> PREMIERE_INTRO
      -> PREMIERE_STORY (story index + step index; host controlled)
      -> [PREMIERE_STORY until all stories revealed]
      -> AWARDS_VOTE (optional)
      -> AWARDS_RESULTS
      -> GAME_COMPLETE / GALLERY
```

Model pause separately (pausedAt, deadlines, remaining time) rather than losing the prior state. Animation playback has a separate replay state, not an authoritative game-stage transition. Use monotonically increasing state revision and phase/assignment IDs; reject stale actions safely. Handle multiple clients sending advance/submit simultaneously with atomic or transactional state updates. Every valid transition must be idempotent.

## 5. Screen system and visual identity

### 5.1 Design tokens

Use a distinct playful illustrated sketchbook style with a dark ink foundation, bright pastel accents, paper-like canvases and clean typography. Original graphic assets only.

| Token | Value |
|---|---|
| Ink background | #22203C |
| Ink raised | #373451 |
| Paper | #FFFCF5 |
| Yellow | #FFCE65 |
| Pink | #FF8FBC |
| Mint | #70E3C5 |
| Lavender | #A7A2FC |
| Paper text | #22203C |
| Dark text | #FFFCF5 |

Use an available rounded display font and highly legible body font. Avoid excessive novelty lettering. Check text contrast; use dark ink text on light pastel surfaces (not white on pale backgrounds). Use shared design tokens where possible without changing other games.

TV layout: 16:9, responsive fullscreen, no scrolling, no tiny UI, consistent safe margins (approximately 5% horizontal and vertical), strong typographic hierarchy. At 720p keep principal text and timers readily readable; test 720p/1080p/4K and 16:10 fallback. Use motion to emphasise phase changes rather than continuously distracting. Provide reduced-motion mode and avoid flashing effects.

Phone layout: portrait-first, touch targets at least 44 CSS px, high contrast, avoid accidental browser gestures only on the drawing surface, respect safe area and dynamic viewport. Canvas must visibly fit without clipping controls. Support landscape and resizing. Waiting screens minimal.

### 5.2 Shared TV screens

**Lobby:** title, brief playful tagline, existing room join instructions/code or QR, avatars, connected status, player count, selected game settings, waiting status. No private prompts.

**Intro:** short original narrator script and animated sequence: “Draw it. Continue someone else's story. Watch everything go wrong.” Show each idea sequentially; veteran players can skip.

**Drawing:** clear phase label, giant timer, original pencil animation, grid of players with “Drawing…” or “Finished” status. Do not show prompts, drawings or challenge assignments. Use adaptive grid for 3–12.

**Writing:** same structure, new mint or lavender accent, instruction “What happens next?” and statuses. In final stage use “Give the story an ending.” Never show private incoming drawings.

**Waiting/transition:** cheerful short animation; no artificial long delays. Status reflects server state.

**Premiere intro:** “It's premiere time!” with number of completed stories. Wait for host to start.

**Premiere story:** show title derived from original prompt and step label. At step zero reveal original prompt; then reveal each contribution on separate manual advance. Use a large clean paper area for artwork, with contributor avatar/name only once that step is revealed. Reproduce actual strokes in order. For writing, display exact submitted sentence with appropriate wrapping; reveal challenge card before the corresponding drawing on that step. Keep the previous scene visible as a thumbnail only after it is public and if it fits; otherwise transition fullscreen. At end of a story display an overview comic layout on TV (4, 6 or 8 panels), without tiny text; for longer panels offer manual pagination or an enlarged sequential view. Never show an unrevealed panel to the TV client.

**Awards voting:** explain optional audience choice; display categories and progress without private ballots. Keep time short and allow abstention.

**Awards results:** present winners as shared fun moments, not a leaderboard; tie presentation supported. Display author/story and artwork only where relevant and already public.

**Final screen:** “That's a wrap!”, gallery QR/link via existing room mechanisms, Play Again/Return to Playroom as authorised host actions. No obligation to download.

### 5.3 Phone screens

- **Waiting/lobby:** avatar/name, room status, host controls if authorised.
- **Draw:** private opening prompt or immediate preceding text; challenge label if any; timer; canvas; toolbar; submit. Never show the previous artist's name.
- **Write:** private preceding drawing on large paper, timer, one textarea with 160-character limit and live count. Guidance for intermediate stage: “What do you think is happening? Add what happens next.” Final: “Write a funny ending to this scene.” No AI assistance, autocomplete content generation or correctness checks.
- **Submitted:** private confirmation and waiting status. No early access to next stage.
- **Premiere:** minimal “Watch the TV” with current public story index; host has a collapsible replay console separate from personal participation.
- **Vote:** list only eligible already-revealed candidates with thumbnails and descriptive labels; one choice per category, can skip. Lock/submit acknowledgement.
- **Gallery:** completed stories only, contributor names and captions, artwork, replay, download. Author names are not exposed on private creation screens.

## 6. Drawing engine

Build as a reusable Playroom drawing component, with game-specific restrictions supplied by configuration. Prefer a supported native canvas/vector approach in the existing frontend; no unnecessary large dependency.

### 6.1 Tools

- Pencil, eraser, six accessible colours (ink #222222, red #F04747, blue #2572E5, green #289C61, orange #B87400, purple #9856CB).
- Three brush sizes proportional to fixed logical canvas, e.g. 2/5/9 at 800 logical pixels wide.
- Undo / redo at action level; clear with confirmation.
- Rectangle, ellipse, triangle support for shape challenge.
- No text stamps, image uploads, externally loaded images, drawing AI or complex layer panel.
- Use pointer events for touch, mouse, stylus; handle pointercancel, pointerup outside canvas, multi-touch and resize. Only capture drawing gestures on canvas; allow phone navigation elsewhere.
- High-DPI rendering and consistent 4:3 logical aspect ratio with letterboxing if required. Normalise coordinates to shared logical dimensions (e.g. 800 x 600) independent of viewport. Never distort art when rendering on TV or export.
- Immediate local ink rendering; do not block strokes on network. Autosave server drafts in debounced batches and on completed actions. Local draft recovery keyed by room, session, assignment and player; clear when invalid or game expires.

### 6.2 Suggested vector data contract

```ts
type Point = { x: number; y: number; t: number };
// x/y: logical pixels; t: milliseconds relative to action start
type DrawAction =
  | { kind: "stroke"; id: string; tool: "pen" | "eraser";
      color: string; width: number; points: Point[] }
  | { kind: "shape"; id: string; shape: "rectangle" | "ellipse" | "triangle";
      color: string; width: number; start: Point; end: Point }
  | { kind: "clear"; id: string };
type Artwork = {
  schemaVersion: 1;
  width: 800;
  height: 600;
  actions: DrawAction[]; // canonical effective actions after undo/redo
};
```

Use ordered, immutable finalized actions. Redo buffer is local and not exported. For clear, preserve effective pre-clear actions only if replay needs them; use a consistent canonical rendered output. Replay represents the effective submitted artwork, not abandoned/undone attempts. Eraser must be faithfully reproduced in preview, TV and PNG (use consistent compositing against paper). Disappearing ink modifies only the local live presentation, never the saved action stream.

Validate all payloads server-side: allowed tools, colours, sizes, numeric bounds, finite coordinates/timestamps, maximum point count, action count and encoded bytes. Suggested initial limits: 500 actions, 20,000 points, 1 MB serialized drawing; tune via profiling and document actual limits. Simplify/downsample long strokes while preserving shape, prevent unbounded client memory growth. Reject invalid payload safely with an actionable message; never execute or render arbitrary client-supplied SVG, HTML or scripts.

### 6.3 Animated replay

Use one deterministic renderer for phone preview, TV replay and comic exports. Replay the canonical actions in order with point timing; compress prolonged gaps and scale to a target 2–5 second animation, with max 8 seconds by default. Final rendered frame must match thumbnail/export. Replay controls:

- Replay from start.
- Pause/resume, skip to final, previous/next step.
- Reduced-motion mode shows final image immediately.
- Cancel animation cleanly on navigation, reconnect or unmount.
- Host controls replay commands with state revision; TV does not advance story automatically when animation ends.
- On TV reconnect, restore selected public step; show final frame if animation completion state is unknown (host may replay).

## 7. Story and content library

Provide original curated prompts. Initial content deliverable: at least 200 distinct, family-friendly opening prompts before general launch; smaller reviewed fixture set may be used for internal development. Separate optional packs for Christmas, work, animals, fantasy, holidays and adult humour. Adult packs must explicitly be enabled; no surprise adult prompt in family mode.

A good opening prompt describes something surprising, visually clear, and simple enough to draw without knowing specialist facts. Avoid specific commercial characters, copyrighted artwork, existing game prompts, graphic content, personal information and unnecessary text-dependent jokes.

Suggested schema:

```json
{
  "id": "lid-general-001",
  "packId": "general-family",
  "locale": "en-GB",
  "text": "A hedgehog trying to inflate an enormous balloon.",
  "type": "opening",
  "reviewStatus": "approved",
  "enabled": true
}
```

Plot twists use type "twist" and are stored separately or in a type-filtered collection. Draw without replacement within a session; shuffle between games and gracefully warn if the selected packs cannot supply enough unique approved prompts. Do not silently repeat or generate unreviewed content. If pack selection yields too few prompts, prevent start and offer another pack.

Original opening seed examples (review before publishing):
1. A hedgehog trying to inflate an enormous balloon.
2. A lighthouse keeper baking a cake in a storm.
3. A golden retriever delivering a parcel to the moon.
4. A knight trying to assemble flat-pack furniture.
5. An octopus stuck in a jumper.
6. A giant snail running a drive-through restaurant.
7. A penguin attempting to teach a camel to ice skate.
8. A chef trying to catch a runaway pancake.
9. A wizard whose spell accidentally creates a queue of ducks.
10. A badger playing the drums at a wedding.
11. A crew of tiny builders repairing an enormous shoe.
12. A bus driver picking up a cloud.
13. A pirate trying to return an unwanted birthday present.
14. A goat stealing someone's deckchair at the seaside.
15. A robot taking its dog to a job interview.
16. A librarian chasing a flying book.
17. A gorilla trying to squeeze into a photo booth.
18. A diver finding a telephone box at the bottom of a lake.
19. A family of mice moving into a piano.
20. A fox trying to buy an umbrella from a vending machine.
21. A snowman accidentally joining a summer barbecue.
22. A chef cooking dinner on top of a moving train.
23. A squirrel desperately trying to park a shopping trolley.
24. A magician pulling a confused horse from a sock.

Original twist seeds:
- Everything floats upwards.
- A tiny marching band arrives.
- The scene takes place underwater.
- The protagonist's shoes become enormous.
- A sudden snowstorm interrupts the plan.
- The furniture comes to life.
- The characters swap sizes.
- A very confused delivery driver appears.

No runtime AI requirement. Track content IDs within session so prompts are not repeated.

## 8. Data and API integration

Use existing transport, persistence and identity layers. Suggested logical entities (adapt names and storage):

| Entity | Essential fields |
|---|---|
| GameSession | sessionId, roomId, settings, status, phase, phaseId, revision, hostId, setIndex, stageIndex, deadline, pausedAt |
| Set | setId, roster, persisted permutation, stories, completion |
| Story | storyId, setId, openingPromptId, ordered contribution IDs, reveal status |
| Assignment | assignmentId, storyId, stageIndex, kind, assignedPlayerId, challenge, deadline, status, draftRevision |
| Contribution | contributionId, assignmentId, authorId, sealed artwork or text, challenge metadata, submittedAt, source (player/draft/missing), hidden |
| Premiere | story order, current story/step, revealed IDs, replay command revision |
| AwardBallot | sessionId, voterId, category, candidateId, lock status |
| Gallery | owner/room access, final story snapshots, visibility, retention |

All IDs opaque. Persist canonical room snapshots and final content as suitable for the existing infrastructure. Store versioned vector payload separately if needed. Avoid storing third-party analytics or raw player drawing content in application logs.

### 8.1 Public projection

TV and non-owning clients receive only phase, deadlines, connection/finished statuses, permitted controls, already-public reveal steps and post-reveal gallery/award data. Never put private prompts, other players' assignments or artwork in public room payload, HTML bootstraps, CSS-hidden elements, websocket broadcast or logs.

### 8.2 Private projection

Authenticated or existing room-token-identified player gets one active assignment with the minimal allowed input (opening prompt or immediately preceding contribution), own draft/progress, challenge and private deadline. Host also receives authorised controls but does not gain access to other players' secret creation stages.

### 8.3 Logical client commands

Map to existing HTTP/websocket mechanisms; do not add parallel infrastructure merely to match these names.

- host.start(settings)
- player.saveDraft(assignmentId, expectedRevision, draft)
- player.submit(assignmentId, expectedRevision, payload, requestId)
- player.skipChallenge(assignmentId)
- host.pause / resume / extend / finishStage
- host.premiereNext / premierePrevious / replay / skipReplay / hideContribution
- player.vote(category, candidateId, requestId)
- host.closeAwards / skipAwards / returnToMenu
- gallery.getStory(storyId), gallery.download(storyId)

Server validates authentication, membership, assigned player, phase, current IDs, revision, data bounds and role permissions. Request IDs make repeated finalisation safe. A late draft must not overwrite a submitted result. Encode/escape all names and sentences as text; never inject markup into TV views, thumbnails, narration or exported image.

## 9. Awards (no competition)

Optional at the end, once all stories are public:
- Questionable Artist — funniest drawing.
- Lost in Translation — biggest misunderstanding (written continuation).
- Plot Twist of the Night — favourite development (written continuation or twist-associated contribution).
- Best Picture — funniest completed story.

Candidate sets come only from eligible visible contributions/stories. No rankings, points or algorithmic judgement. Permit voting for any candidate since stories are shared creative work; avoid self-voting restrictions that would leave few options in a 3-player game. Allow abstention, one vote per category, change before lock, and a combined 30–60 second ballot window. If categories are empty, skip them. Ties share the award; no votes means omit award. Display winners only. Use thumbnail and exact public sentence to help players remember entries. Keep ballots private; optionally show winning total, not individual choices.

## 10. Premiere, gallery and exports

### 10.1 Gallery

After each story is completely revealed, it becomes eligible for the room's gallery; final gallery includes all visible completed stories. Display story cards with original prompt, panel count and contributor names. Detail page shows:
- Opening prompt.
- Every drawing, text continuation and ending in order.
- Challenge tag when present.
- Contributor attribution per actual panel.
- Drawing replay buttons.
- Download comic.

Author names must remain display names, not linked account identifiers. Sanitise user content; allow host removal/hiding using existing moderation mechanisms. Do not expose unrevealed content via gallery endpoints, predictable URLs or exports. No public gallery or auto-posting.

Default storage lifetime follows existing private room/session retention. If Playroom has account saves, provide an explicit private-save option; otherwise session gallery is sufficient and report the limitation, don't invent a permanent cloud service. Explain to users whether gallery links expire and encourage download. Support deletion according to existing platform policies. Downloaded files may be shared by their recipients; do not promise revocation of downloaded files.

### 10.2 Comic PNG export

Generate from final canonical strokes and escaped text, not an arbitrary screen screenshot. Render a high-resolution comic with a Lost in Doodle title, original prompt, panels in reading order, author display names and challenge tags. No room code, IDs, private metadata or hidden content.

- Grid adapts to 4/6/8 contributions with uniform visual reading order.
- Maintain artwork aspect ratio on paper background.
- Wrap text at actual rendered font measurement; expand tile height where needed.
- Use a sensible output size (e.g. 1600 px width, dynamic height with documented maximum); no clipping or tiny type.
- PNG download works in supported desktop/mobile browsers; provide explicit save/download interaction and existing fallback share flow where supported.
- Filename safe slug plus story index, e.g. `lost-in-doodle-story-03.png`.
- Ensure rendered PNG opens and is visually checked, not just that bytes exist.
- Optional “download all” may be deferred; single story download is required.

## 11. Audio and virtual presenter

Use original or appropriately licensed audio assets; do not copy another game's cues or music. Reuse Playroom's audio system. If narration unavailable, implement text and visual cues without blocking the game. No new speech recordings of players.

Suggested original presenter lines:
- Intro: “One idea becomes a drawing. Someone else takes the story somewhere unexpected. What could possibly go wrong?”
- Draw: “You've got forty-five seconds. Make it recognisable. Or don't.”
- Write: “What on earth is that? Tell us what happens next.”
- Final writing: “Give this story the ending it deserves.”
- Premiere: “The masterpieces are ready. Let's see where it all went wrong.”
- Final: “That is absolutely not what anyone had in mind. See you next time!”

Use dynamic timers rather than hard-coded time references when settings differ. Phase cues brief; play gentle original backing track during creation only if already available/authorised. Duck or silence under speech and during audience reactions. Keep host audio control and mute. Respect browser autoplay restrictions through existing user gesture/audio unlock. No TTS of player-submitted captions by default unless existing safe narration integration handles arbitrary user text and host explicitly enables it; captions always visible. Audio failure never stalls gameplay.

## 12. Reconnection, edge cases and fairness

- Refresh/reconnect restores identity, current authorised assignment, draft revision, submitted status and remaining server deadline.
- On network loss, allow local draft edits until local estimate of deadline; reconnect and reconcile only if server assignment is still open. Never revive a final assignment or accept late votes.
- If a player disconnects, keep their roster slot during the set. At deadline use their latest valid draft or neutral placeholder. No need to wait indefinitely; reconnect restores slot.
- Late joins spectate until next set or next game where supported; never change active permutation mid-set.
- If active roster falls below minimum, host may pause or end after a sensible grace period. Existing set can finish with placeholders by host choice; new set requires at least 3 active players.
- Host disconnect uses existing host transfer/recovery rules. If no eligible host during creation, timers may finish current stage; do not advance indefinitely into empty rooms. Premiere always waits for a valid host.
- TV disconnect does not interrupt phones; reconnect restores current permitted view.
- Handle blank drawings, short text, emoji, Unicode, max-length messages, duplicated submits, two open phones for same player, stale tabs, conflicting host changes and timeouts during pause.
- Do not use automated audio transcription, prior player content as AI input, semantic grading or personal data profiling.

## 13. Performance and accessibility

- Keep creation input smooth on modest mobile devices; draw locally, batch persistence, avoid broadcasting stroke data to the TV.
- Do not load all story assets on every phone. Serve authorised low-resolution previews, full stroke data only when required.
- Profile 12 concurrent drawing clients across 8 contributions; document payload sizes and measured results.
- Use visible canvas and tool labels, keyboard-accessible toolbar, focus/aria labels and status announcements; never use colour alone to communicate ready or locked.
- Respect reduced motion and audio mute. Timers clear, not dependent on sound; host can extend time. Challenges skippable without penalty.
- A fully nonvisual drawing workflow is outside initial scope; document this limitation, do not falsely claim complete accessibility.
- Family pack content and moderation must be checked before public display. Avoid storing private screenshots of other players.

## 14. Build stages and acceptance gates

### Stage A — Platform integration and game engine
Register game in Playroom. Implement settings validation, authoritative transitions, parallel assignment, private/public projections, deadlines and pause/override. Unit tests for N=3,4,6,8,12 and lengths 4/6/8. Test two sets and unique prompts. Gate: playable state engine with fixtures and no secret leaks.

### Stage B — Canvas and writing clients
Implement drawing component, touch input, undo/redo/clear, eraser, vector encoding, draft sync, submission, private writing and waiting. Add challenges and accessibility skip. Gate: actual multiplayer users can draw and write concurrently; timeout locks latest valid draft.

### Stage C — Television and premiere
Implement all TV states, manual host reveal progression, animated replay, captions and original visual style. Gate: entire game can be completed end to end with three or more live clients, and no private content appears before reveal.

### Stage D — Gallery, awards and export
Implement awards, completed story access, replay gallery, PNG export, content hiding and game completion/replay. Gate: real exported file opens and matches canonical story, access control tested.

### Stage E — Content, sound and polish
Build verified original prompt packs, add narrator/audio hooks, transitions, responsive layout, accessibility controls. Gate: complete UI at tested resolutions and phone sizes, minimum launch prompt count satisfied, no audio blocking.

### Stage F — Regression and release
Run unit, integration and browser E2E tests, actual multi-device or simulated-client sessions with realistic networking, inspect every screen, verify no unintended clipping, confirm all other Playroom games still work. Report test commands/results and known gaps.

## 15. Acceptance test matrix

| ID | Verification |
|---|---|
| LID-01 | Game is discoverable in existing Playroom menu, joins existing lobby, rejects starts outside 3–12 players. |
| LID-02 | Settings 4/6/8 contributions produce respective exact number of alternating steps, final step writing. Two sets work without prompt repeats. |
| LID-03 | For 3, 4, 6, 8 and 12 players, each stage has N stories and N distinct player assignments; no consecutive repeat contributor to same story; storage/reconnect preserves schedule. |
| LID-04 | No private prompts, drafts, assignments or future contribution data in shared TV/other client payloads before reveal; direct unauthorised requests denied. |
| LID-05 | Canvas works with mouse, stylus, touch; orientation/resize does not mutate strokes; single stroke, undo, redo, eraser, clear and shape output correct. |
| LID-06 | Server clamps/rejects malformed, oversized or invalid vector payload; text and names escaped in all views. |
| LID-07 | Early submissions lock; all-finished advances automatically; timer expiry locks last valid drafts or creates placeholders. Duplicate submit idempotent. |
| LID-08 | Each drawing challenge works; challenge skip restores tools safely; speed deadline independent; disappearing ink replay retains full art. |
| LID-09 | Pause/resume and host extension preserve correct server-derived countdown; unauthorised host actions fail. |
| LID-10 | Reconnection mid-stage restores own draft and assignment; submitted/expired draft cannot overwrite final contribution. |
| LID-11 | Three-player disconnect and 12-player concurrent submissions produce no deadlock; roster remains stable; missing content routed. |
| LID-12 | Premiere does not auto-advance steps; Next/Previous/replay/skip work; current step survives TV reconnect. |
| LID-13 | Replay and PNG have same final visual result, including eraser, shapes and clear, independent of device pixel ratio. |
| LID-14 | Host-hide prevents contribution appearing in public TV/gallery/export; neutral placeholder displayed. |
| LID-15 | Awards allow one vote/category, abstention, ties, skipped categories; no overall scores or leaderboard. |
| LID-16 | Gallery shows only complete/revealed stories for authorised room; direct URL cannot leak unfinished stories. |
| LID-17 | PNG exports 4/6/8 panels, wraps maximum text, opens on desktop and mobile, has no crop/clipping or private identifiers. |
| LID-18 | Every TV state fits 720p, 1080p and 4K; phone UI usable at 320px, 375px, 430px widths and landscape; no accidental page scroll during strokes. |
| LID-19 | Narration muted/unavailable does not block progress; phase cues and host audio controls work where audio supported. |
| LID-20 | At least 200 distinct reviewed original opening prompts for launch, pack filtering works, no repeat within game. |
| LID-21 | Existing Playroom lobby, host/room identity and unrelated game regression tests pass. |
| LID-22 | Play again resets votes, assignments, timers and content while retaining valid room identities and permitted settings. |
| LID-23 | Browser back, refresh, stale commands, two-tab collisions and reduced-motion preferences handled gracefully. |

## 16. Final developer handoff

At completion, provide:
- Summary of actual implementation and architecture reuse.
- Files changed and any migrations/environment requirements.
- How to start a local game, join phones and test with simulated/live players.
- Tests actually run, counts, failures and known limitations.
- Sample screenshots at supported TV and phone sizes and an exported example comic.
- Any deferred content/audio/persistence work and reason.
- A short playtesting checklist: are continuations funny, do challenges interrupt flow, are timers appropriate, are reveals paced well, is gallery export easy?

Do not claim the game is production-ready solely because individual screens render. Complete the authoritative multiplayer loop, verify privacy and export, and test the gameplay with real people if available. The main design uncertainty is whether the "interpret and continue" instruction produces enough organic misunderstanding. Keep it as the core original mechanic for the first release; adjust prompt phrasing and challenge frequency after playtesting rather than reverting to a copy of an existing game.

**End of specification**
