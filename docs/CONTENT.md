# Content library

The content library lives in `packages/content`. Each item has a unique ID, type, category, rating, tags, provider, attribution, licence, enabled and flagged status, usage count, last played date, and a deduplication hash.

## Content types

Type-specific Zod schemas validate:

- trivia questions
- creative writing prompts
- word tiles
- truth or lie cards
- Beyond Belief rounds
- panel show episodes
- connected story questions
- mystery objects
- custom household trivia
- future media-based content

## Starter pack

An original Playroom pack is seeded on start so development and tests can run offline. Missing starter items are inserted without replacing household or imported content. Legacy starter trivia is reclassified once; later operator edits and review decisions survive restart. The Shake It! source bank contains 525 original rows plus the earlier starter trivia; duplicate rows may be omitted by SQLite. Approval is an editorial designation, not proof of independent source verification. Word Mischief seeds 144 one-line generic prompts and 63 personalisable templates (`wm2-` IDs), plus the built-in vocabulary list. Older Playroom-provided Word Mischief prompts are disabled on start, not deleted.

Each trivia item has a review status: pending, approved, flagged, or disabled. Normal games use approved items only. Difficulty is one of children, easy, medium, hard, or expert. Family mixed quizzes exclude children and expert unless the host selects them.

Quiz packs define categories, tags, difficulty mix, and formats. A pack is offered as playable only when enough approved questions exist. The host sees the eligible count before starting.

Imported Open Trivia DB questions keep the provider metadata and stay pending until an operator approves them.

## Filtering and search

The operator dashboard can search, filter by category, difficulty, content profile, and review status, edit classification, approve, disable, bulk-classify, import, and export content. Matching question counts for Shake It! use the current pack, category, difficulty, format, and content preferences. Hosts can flag a question or prompt after a reveal. Flags enter a local review queue and do not delete the item.

Correct answers, solutions, and explanations are stripped from public and player-facing content until Shake It! reveals them.

## Beyond Belief rounds

The local library stores each round as `beyond-belief-round`. A round has a subject, category, Easy/Medium/Hard difficulty, audience rating, one factual dossier, two fictional dossiers, and separate reveal evidence. Each dossier has a title, narrative, details, prepared questions and answers, and a caveat. Evidence includes a short explanation, event date and location, source names and HTTP(S) URLs, and the date the evidence was checked. Source URLs belong in evidence, never in the dossier. Playroom does not fetch these links during validation or play.

- `POST /api/operator/beyond-belief/packs` takes the bare round object and creates a pending row, regardless of the supplied review status. Duplicate IDs or factual narratives are rejected. The generic operator content list supports `contentType=beyond-belief-round`, search, category, difficulty, audience rating, and review status.
- The generic operator export/import format uses normal content envelopes. Imports validate the complete round and require the payload's ID, classification, and review status to match its row. Round trips preserve review and usage; imports do not replace existing rows. PATCH and bulk review validate the full record, and changing a dossier, evidence or audience rating on an approved item requires approval again.
- Gameplay draws locally from approved, enabled, unflagged rows, applies the match filters, and orders them with unseen rounds first, then least recently used. The library never sends story rows through the public content path. Gameplay sends evidence only at reveal through its own projection.
- Household content is authored and reviewed by the operator. A scenario or contributed anecdote is eligible only with personalisation enabled and a current, consenting contributor profile. A named or nicknamed household member in the text must also consent; excluded topics and age protections can make a reviewed round ineligible. A private contribution can omit URLs if it has a contributor profile and an evidence explanation recording how the account was checked. Automated scenario generation from household data is not implemented.

## Open Trivia DB

Playroom imports questions on the server from [Open Trivia DB](https://opentdb.com/). Gameplay never requires internet access after import.

Verified on 2026-12-24 from https://opentdb.com/api_config.php:

- The API is free and does not require a key.
- Data is licensed under CC BY-SA 4.0. Attribution is required.
- Local storage of imported questions is allowed and is the intended offline path.
- Each IP may make one API request every 5 seconds. Response code 5 means the rate limit was hit.
- A request can return at most 50 questions and one category.
- Session tokens expire after 6 hours of inactivity.
- Default responses are HTML-entity encoded. Playroom decodes those entities on import.

Automated tests mock provider responses. They do not call the live API.
