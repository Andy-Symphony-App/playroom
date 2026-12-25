# Phase 5.3 play-readiness audit

## What changed

- **Shake It!** Reserves the full quiz server-side. The Family Quiz keeps the 30/50/20 Easy/Medium/Hard mix; explicit levels now work with packs. Unseen questions are spread across categories, then the selector falls back to least-recently played content. The lobby counts the saved settings; Start still checks the exact distribution. A wrong answer or timeout can reopen the buzzer for another player without revealing the answer.
- **Word Mischief** Reads approved, enabled prompts from the operator library. Ballot order and IDs no longer expose join order; votes are private and exclude the player's own message. Creative rounds don't show competitive scores. Round ties and the distinction between the last round and overall standings are explicit. After Dark later no longer requires adult-linked participants.
- **Presentation** The TV catalogue no longer overlaps the joining bar. The controller keeps its primary actions visible while the Word Mischief bank scrolls independently. The operator library remains separate from play.
- **Data** Both games remain under the existing server authority. SQLite migration `004_phase53_content_quality` adds content review, quiz tags, history, feedback and reservation logs. The production backup was checked before startup. The migrated database kept all 207 previous content IDs, 3 household profiles, 2 relationships, 4 personal bests and the content preferences unchanged. Later quiz edits and disabling survive server restarts.

## Measured content

- **540 approved unique quiz questions in production:** 49 Children, 157 Easy, 182 Medium, 112 Hard, 40 Expert. Of those, 519 have explanations in the built-in audit.
- **13 packs can start a default five-question quiz.** Approved eligible totals in the offline seed: Family Quiz 451; British Pub Quiz 163; Best of Britain 69; Film Night 26; Music Through the Decades 27; 1980s and 1990s 31; Food and Drink 21; Animal Kingdom 17; Science and Nature 74; Weird and Wonderful 18; Christmas Quiz 22; Children's Quiz 49; Brain Busters 152. Not every pack can fill every length, difficulty or format combination.
- **Word Mischief:** 250 approved prompt records on the live server, including 246 in the built-in Word Mischief source bank (176 general prompts and 70 personalisable templates). 256 built-in vocabulary entries, plus the separate reusable grammar connectors.
- The source [content audit](../playtest-output/phase53-audit-2026-12-24/AUDIT.md) includes all category counts and repeated source wording. The adjacent JSON files contain the original question, prompt and vocabulary exports, synthetic word banks, and five 10-question family distributions. The operator export remains the source for private or imported records. Approval is editorial, not independent fact-checking of every row. The former subjective goldfish-name question was replaced and the audit identified duplicate source rows.

## Verification

- The production application responds on [port 7420](http://127.0.0.1:7420/); `/screen` and `/play` were opened in Chromium without joining or writing gameplay data.
- Browser gameplay runs use an isolated port and disposable database. `PLAYROOM_TEST_USE_PRODUCTION_BUNDLE=1` reads the built frontend to exercise the exact deployed bundle without touching production data.
- The vocabulary suite generates 100 seeded banks and checks grammar-tile coverage and allocation size. Browser tests also compose messages using allocated words and reusable connectors. These are structural checks, not a humour or family playtest.
- Screenshots: [viewport captures](../playtest-output/phase53-2026-12-24/usability/) and [visual baselines](../e2e/visual-baselines/visual/). On the shortest phone viewport the bank and message need to scroll; submit and editing controls stay visible. A vote list may also need to scroll to the last option.
- Physical iPhone and iPad Safari, real LAN joining and reconnect, and HDMI and TV sound are still pending. Browser checks do not establish sofa readability on a particular TV or whether families will find the material funny.
