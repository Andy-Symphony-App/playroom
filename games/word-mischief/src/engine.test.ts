import { describe, expect, it } from 'vitest';
import { allocateWordBank, eligibleVocabulary } from './allocate.js';
import { defaultWordMischiefConfig } from './config.js';
import { WordMischiefMatch } from './engine.js';
import { GENERIC_PROMPT_COUNT, TEMPLATE_PROMPT_COUNT, WORD_MISCHIEF_GENERIC_PROMPTS, WORD_MISCHIEF_TEMPLATES } from './prompts.js';
import { createRng } from './rng.js';
import { listEligiblePrompts, reservePrompts } from './select.js';
import { VOCABULARY_COUNT } from './vocabulary.js';

const preferences = { profileId: 'all-ages' as const, customTags: [] };

function match(playerCount: number, now = { value: 0 }) {
  const players = Array.from({ length: playerCount }, (_, index) => ({
    id: `p${index + 1}`,
    displayName: `P${index + 1}`,
    connected: true,
    householdProfileId: null,
  }));
  const prompts = reservePrompts(
    {
      config: { ...defaultWordMischiefConfig, roundCount: 1, writingSeconds: 15, progression: 'manual' },
      preferences,
      players,
      profiles: [],
      relationships: [],
      customPrompts: [],
      customVocabulary: [],
      usedIds: new Set(),
      skippedIds: [],
      random: createRng('prompts'),
    },
    1,
  );
  const game = new WordMischiefMatch(
    { ...defaultWordMischiefConfig, roundCount: 1, writingSeconds: 15, votingSeconds: 10, progression: 'manual' },
    prompts,
    players,
    { now: () => now.value, preferences, seed: 'test-seed' },
  );
  game.start();
  return { game, now, players };
}

function advanceToWriting(game: WordMischiefMatch, now: { value: number }) {
  now.value += 3000;
  game.tick();
  now.value += 4000;
  game.tick();
  now.value += 3000;
  game.tick();
  now.value += 5000;
  game.tick();
}

describe('word mischief library', () => {
  it('ships at least 100 generic prompts and 50 templates without duplicates', () => {
    expect(GENERIC_PROMPT_COUNT).toBeGreaterThanOrEqual(100);
    expect(TEMPLATE_PROMPT_COUNT).toBeGreaterThanOrEqual(50);
    const texts = [...WORD_MISCHIEF_GENERIC_PROMPTS, ...WORD_MISCHIEF_TEMPLATES].map((entry) => entry.prompt.toLowerCase());
    expect(new Set(texts).size).toBe(texts.length);
    expect(VOCABULARY_COUNT).toBeGreaterThan(150);
  });

  it('filters after-dark prompts out of all-ages sessions', () => {
    const eligible = listEligiblePrompts({
      config: defaultWordMischiefConfig,
      preferences,
      players: [],
      profiles: [],
      relationships: [],
      customPrompts: [],
      customVocabulary: [],
      usedIds: new Set(),
      skippedIds: [],
      random: createRng('filter'),
    });
    expect(eligible.some((prompt) => prompt.id.includes('dark'))).toBe(false);
  });
});

describe('word allocation', () => {
  it('deals about 45 tiles with connecting words and seeded repeats', () => {
    const first = allocateWordBank(
      {
        playerId: 'p1',
        roundId: 'r1',
        seed: 'seed',
        allowance: 45,
        preferences,
        householdNames: ['Miso'],
        customVocabulary: ['biscuit-tin'],
      },
      createRng('alloc'),
    );
    const second = allocateWordBank(
      {
        playerId: 'p1',
        roundId: 'r1',
        seed: 'seed',
        allowance: 45,
        preferences,
        householdNames: ['Miso'],
        customVocabulary: ['biscuit-tin'],
      },
      createRng('alloc'),
    );
    expect(first).toHaveLength(45);
    expect(first.map((tile) => tile.id)).toEqual(second.map((tile) => tile.id));
    expect(first.filter((tile) => tile.category === 'connector' || tile.category === 'article' || tile.category === 'pronoun').length).toBeGreaterThanOrEqual(12);
    expect(new Set(first.map((tile) => tile.id)).size).toBe(45);
  });
});

describe('word mischief match', () => {
  it('keeps submissions anonymous until the author reveal', () => {
    const { game, now } = match(3);
    advanceToWriting(game, now);
    const view = game.getPlayerView('p1');
    game.submit('p1', [view.tiles[0]!.id, view.tiles[1]!.id]);
    game.submit('p2', [game.getPlayerView('p2').tiles[0]!.id]);
    game.submit('p3', [game.getPlayerView('p3').tiles[0]!.id]);
    now.value += 2000;
    game.tick();
    const reveal = game.getPublicState();
    expect(reveal.phase).toBe('reveal');
    expect(reveal.submissions[0]?.authorId).toBeNull();
    expect(JSON.stringify(reveal)).not.toContain('"playerId":"p1"');
  });

  it('rejects invalid, duplicated, late, self, and repeated votes', () => {
    const { game, now } = match(3);
    advanceToWriting(game, now);
    const tiles = game.getPlayerView('p1').tiles;
    expect(() => game.submit('p1', ['not-a-tile'])).toThrow(/tile/i);
    expect(() => game.submit('p1', [tiles[0]!.id, tiles[0]!.id])).toThrow(/once/i);
    game.saveDraft('p1', [tiles[0]!.id]);
    now.value += 20000;
    game.tick();
    expect(() => game.submit('p1', [tiles[1]!.id])).toThrow(/closed/i);

    const competitive = match(3);
    advanceToWriting(competitive.game, competitive.now);
    competitive.game.submit('p1', [competitive.game.getPlayerView('p1').tiles[0]!.id]);
    competitive.game.submit('p2', [competitive.game.getPlayerView('p2').tiles[0]!.id]);
    competitive.game.submit('p3', [competitive.game.getPlayerView('p3').tiles[0]!.id]);
    competitive.now.value += 2000;
    competitive.game.tick();
    competitive.game.advance();
    competitive.game.advance();
    competitive.game.advance();
    expect(competitive.game.getPublicState().phase).toBe('voting');
    const tableOrder = competitive.game.getPublicState().submissions.map((entry) => entry.id);
    for (const id of ['p1', 'p2', 'p3']) {
      const options = competitive.game.getPlayerView(id).voteOptions;
      expect(options).toHaveLength(2);
      expect(options.map((entry) => entry.id)).toEqual(tableOrder.filter((entry) => options.some((option) => option.id === entry)));
    }
    const p1Submission = competitive.game.getPlayerView('p1').voteOptions[0]!;
    expect(() => competitive.game.vote('p1', competitive.game.getPublicState().submissions.find((entry) => !competitive.game.getPlayerView('p1').voteOptions.some((option) => option.id === entry.id))!.id)).toThrow(/own/i);
    competitive.game.vote('p1', p1Submission.id);
    expect(() => competitive.game.vote('p1', p1Submission.id)).toThrow(/already/i);
  });

  it('locks empty drafts out of the reveal and stays non-competitive with one submission', () => {
    const { game, now } = match(3);
    advanceToWriting(game, now);
    game.submit('p1', [game.getPlayerView('p1').tiles[0]!.id]);
    now.value += 20000;
    game.tick();
    now.value += 2000;
    game.tick();
    expect(game.getPublicState().submissions).toHaveLength(1);
    expect(game.getPublicState().competitive).toBe(false);
  });

  it('does not fabricate votes or scores in solo mode', () => {
    const solo = match(1);
    advanceToWriting(solo.game, solo.now);
    solo.game.submit('p1', [solo.game.getPlayerView('p1').tiles[0]!.id]);
    solo.now.value += 2000;
    solo.game.tick();
    solo.game.advance();
    expect(solo.game.getPublicState().phase).toBe('author-reveal');
    expect(solo.game.getPublicState().scores.p1).toBe(0);
    expect(solo.game.getPublicState().competitive).toBe(false);
  });

  it('lets two players vote for any answer, including their own, and ties a split vote', () => {
    const duo = match(2);
    advanceToWriting(duo.game, duo.now);
    duo.game.submit('p1', [duo.game.getPlayerView('p1').tiles[0]!.id]);
    duo.game.submit('p2', [duo.game.getPlayerView('p2').tiles[0]!.id]);
    duo.now.value += 2000;
    duo.game.tick();
    duo.game.advance();
    duo.game.advance();
    expect(duo.game.getPublicState().phase).toBe('voting');
    expect(duo.game.getPublicState().competitive).toBe(true);
    const p1Options = duo.game.getPlayerView('p1').voteOptions;
    expect(p1Options).toHaveLength(2);
    expect(p1Options.filter((option) => option.mine)).toHaveLength(1);
    const p1Own = p1Options.find((option) => option.mine)!;
    const p2Own = duo.game.getPlayerView('p2').voteOptions.find((option) => option.mine)!;
    expect(JSON.stringify(duo.game.getPublicState())).not.toContain('"mine"');

    duo.game.vote('p1', p1Own.id);
    expect(duo.game.getPublicState().phase).toBe('voting');
    duo.game.vote('p2', p2Own.id);
    const scored = duo.game.getPublicState();
    expect(scored.phase).toBe('author-reveal');
    expect([...scored.roundWinnerIds].sort()).toEqual(['p1', 'p2']);
    expect(scored.scores).toEqual({ p1: 200, p2: 200 });
  });

  it('gives a two-player round to the answer both players picked', () => {
    const duo = match(2);
    advanceToWriting(duo.game, duo.now);
    duo.game.submit('p1', [duo.game.getPlayerView('p1').tiles[0]!.id]);
    duo.game.submit('p2', [duo.game.getPlayerView('p2').tiles[0]!.id]);
    duo.now.value += 2000;
    duo.game.tick();
    duo.game.advance();
    duo.game.advance();
    const p2Answer = duo.game.getPlayerView('p2').voteOptions.find((option) => option.mine)!;
    duo.game.vote('p1', p2Answer.id);
    duo.game.vote('p2', p2Answer.id);
    const scored = duo.game.getPublicState();
    expect(scored.roundWinnerIds).toEqual(['p2']);
    expect(scored.scores).toEqual({ p1: 0, p2: 300 });
  });

  it('closes two-player voting when the timer runs out', () => {
    const duo = match(2);
    advanceToWriting(duo.game, duo.now);
    duo.game.submit('p1', [duo.game.getPlayerView('p1').tiles[0]!.id]);
    duo.game.submit('p2', [duo.game.getPlayerView('p2').tiles[0]!.id]);
    duo.now.value += 2000;
    duo.game.tick();
    duo.game.advance();
    duo.game.advance();
    duo.game.vote('p1', duo.game.getPlayerView('p1').voteOptions[0]!.id);
    duo.now.value += 11000;
    duo.game.tick();
    expect(duo.game.getPublicState().phase).toBe('author-reveal');
  });

  it('awards tied round winners the bonus and restores a draft after pause', () => {
    const { game, now } = match(3);
    advanceToWriting(game, now);
    const draft = [game.getPlayerView('p1').tiles[0]!.id];
    game.saveDraft('p1', draft);
    game.pause();
    expect(game.getPublicState().paused).toBe(true);
    game.resume();
    expect(game.getPlayerView('p1').draftTileIds).toEqual(draft);

    game.submit('p1', [game.getPlayerView('p1').tiles[0]!.id]);
    game.submit('p2', [game.getPlayerView('p2').tiles[0]!.id]);
    game.submit('p3', [game.getPlayerView('p3').tiles[0]!.id]);
    now.value += 2000;
    game.tick();
    game.advance();
    game.advance();
    game.advance();
    const submissions = game.getPublicState().submissions;
    game.vote('p1', submissions.find((entry) => game.getPlayerView('p1').voteOptions.some((option) => option.id === entry.id))!.id);
    game.vote('p2', submissions.find((entry) => game.getPlayerView('p2').voteOptions.some((option) => option.id === entry.id))!.id);
    game.vote('p3', submissions.find((entry) => game.getPlayerView('p3').voteOptions.some((option) => option.id === entry.id))!.id);
    const scored = game.getPublicState();
    expect(scored.phase).toBe('author-reveal');
    expect(Object.values(scored.scores).some((score) => score >= 100)).toBe(true);
  });

  it('keeps twelve independent banks and continues after a disconnect', () => {
    const { game, now } = match(12);
    advanceToWriting(game, now);
    const banks = Array.from({ length: 12 }, (_, index) => game.getPlayerView(`p${index + 1}`).tiles.map((tile) => tile.id));
    expect(new Set(banks.flat()).size).toBe(12 * defaultWordMischiefConfig.wordAllowance);
    game.saveDraft('p1', [game.getPlayerView('p1').tiles[0]!.id]);
    game.setPlayerConnected('p12', false);
    for (let index = 1; index <= 11; index += 1) {
      game.submit(`p${index}`, [game.getPlayerView(`p${index}`).tiles[0]!.id]);
    }
    expect(game.getPublicState().phase).toBe('submission-lock');
    expect(game.getPlayerView('p1').draftTileIds.length).toBeGreaterThan(0);
  });

  it('lets the host play on equal terms and hides author ids in public reveal payloads', () => {
    const { game, now } = match(3);
    advanceToWriting(game, now);
    game.submit('p1', [game.getPlayerView('p1').tiles[0]!.id, game.getPlayerView('p1').tiles[1]!.id]);
    game.submit('p2', [game.getPlayerView('p2').tiles[0]!.id]);
    game.submit('p3', [game.getPlayerView('p3').tiles[0]!.id]);
    now.value += 2000;
    game.tick();
    const reveal = game.getPublicState();
    expect(reveal.submissions.every((entry) => entry.authorId === null && entry.authorName === null)).toBe(true);
    expect(reveal.submissions.every((entry) => !entry.id.includes('p1') && !entry.id.includes('p2'))).toBe(true);
    expect(game.getPlayerView('p1').score).toBe(0);
  });
});

describe('personalisation and content filters', () => {
  const alex = {
    id: 'alex',
    name: 'Alex',
    nicknames: [],
    avatar: '🦊',
    kind: 'person' as const,
    petSpecies: null,
    ageClassification: 'adult' as const,
    pronouns: null,
    hobbies: ['baking'],
    personality: [],
    habits: [],
    favouriteSayings: [],
    runningJokes: [],
    customVocabulary: [],
    personalisationConsent: true,
    excludedTopics: [],
    privateNotes: 'do not leak this note',
    createdAt: 1,
    updatedAt: 1,
  };
  const miso = {
    ...alex,
    id: 'miso',
    name: 'Miso',
    kind: 'pet' as const,
    petSpecies: 'cat',
    hobbies: [],
  };

  it('resolves household templates and never returns private notes', () => {
    const eligible = listEligiblePrompts({
      config: defaultWordMischiefConfig,
      preferences,
      players: [{ displayName: 'Alex', householdProfileId: 'alex' }],
      profiles: [alex, miso],
      relationships: [
        {
          id: 'rel-1',
          fromProfileId: 'miso',
          toProfileId: 'alex',
          type: 'owned-pet',
          label: null,
          createdAt: 1,
        },
      ],
      customPrompts: [],
      customVocabulary: [],
      usedIds: new Set(),
      skippedIds: [],
      random: createRng('personal'),
    });
    expect(eligible.some((prompt) => prompt.personalised && prompt.text.includes('Miso'))).toBe(true);
    expect(JSON.stringify(eligible)).not.toContain('do not leak this note');
  });

  it('falls back to generic prompts when a template cannot resolve', () => {
    const eligible = listEligiblePrompts({
      config: defaultWordMischiefConfig,
      preferences,
      players: [],
      profiles: [],
      relationships: [],
      customPrompts: [],
      customVocabulary: [],
      usedIds: new Set(),
      skippedIds: [],
      random: createRng('fallback'),
    });
    expect(eligible.every((prompt) => !prompt.personalised)).toBe(true);
    expect(eligible.length).toBeGreaterThanOrEqual(75);
  });

  it('lets reusable connectors appear more than once and redraws only selected unused tiles', () => {
    const { game, now } = match(2);
    advanceToWriting(game, now);
    const view = game.getPlayerView('p1');
    expect(view.reusableConnectors).toEqual(expect.arrayContaining(['I', 'you', 'the', 'a']));
    game.saveDraft('p1', ['connector:I', 'connector:I', view.tiles[0]!.id]);
    const unused = view.tiles.slice(1, 3).map((tile) => tile.id);
    const kept = view.tiles[0]!.id;
    game.redraw('p1', unused);
    const next = game.getPlayerView('p1');
    expect(next.tiles.some((tile) => tile.id === kept)).toBe(true);
    expect(next.draftTileIds).toEqual(['connector:I', 'connector:I', kept]);
    expect(next.redrawsLeft).toBe(defaultWordMischiefConfig.redrawAllowance - 1);
  });

  it('keeps after-dark vocabulary out of all-ages banks', () => {
    const allAges = eligibleVocabulary(preferences);
    const afterDark = eligibleVocabulary({ profileId: 'after-dark', customTags: [] });
    expect(allAges.some((word) => word.value === 'hangover')).toBe(false);
    expect(afterDark.some((word) => word.value === 'threesome')).toBe(true);
    const family = eligibleVocabulary({ profileId: 'family-unfiltered', customTags: [] });
    expect(family.some((word) => word.value === 'underpants')).toBe(true);
    expect(family.some((word) => word.value === 'hangover')).toBe(true);
    expect(family.some((word) => word.value === 'bollocks')).toBe(true);
    expect(family.some((word) => word.value === 'threesome')).toBe(false);
    expect(allAges.every((word) => word.rating === 'all-ages')).toBe(true);
    const noSwearing = eligibleVocabulary({ profileId: 'custom', customTags: ['toilet-humour'] });
    expect(noSwearing.some((word) => word.value === 'fart')).toBe(true);
    expect(noSwearing.some((word) => word.value === 'bollocks')).toBe(false);
  });
});

describe('word mischief presentation progress', () => {
  it('reports the total message count while revealing one at a time', () => {
    const { game, now } = match(3);
    advanceToWriting(game, now);
    for (const id of ['p1', 'p2', 'p3']) {
      game.submit(id, [game.getPlayerView(id).tiles[0]!.id]);
    }
    now.value += 2000;
    game.tick();
    const state = game.getPublicState();
    expect(state.phase).toBe('reveal');
    expect(state.submissions).toHaveLength(1);
    expect(state.submissionCount).toBe(3);
    expect(state.submissions[0]?.authorName).toBeNull();
  });
});
