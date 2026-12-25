import { mkdirSync } from 'node:fs';
import path from 'node:path';
import {
  BEYOND_BELIEF_CONTENT_TYPE,
  beyondBeliefAllowedForHousehold,
  beyondBeliefContentItem,
  beyondBeliefPackSchema,
  builtinPromptTemplates,
  deleteCustomPrompt,
  deleteVocabulary,
  exportContent,
  getContentPreferences,
  importContent,
  importOpenTdbQuestions,
  listCategories,
  listContent,
  listPlayableTrivia,
  markContentUsed,
  getQuestionHistory,
  listContentFeedback,
  markFeedbackReviewed,
  updateContentItem,
  QUIZ_PACKS,
  listCustomPrompts,
  listVocabulary,
  OpenTdbClient,
  previewPrompts,
  redactContentItem,
  seedBeyondBelief,
  seedStarterPack,
  setContentPreferences,
  updateContentFlags,
  upsertCustomPrompt,
  upsertVocabulary,
  insertContentItem,
  withContentTransaction,
  type BeyondBeliefPack,
  type ContentItem,
  type ContentPatch,
  type ContentQuery,
  type ImportProgress,
} from '@playroom/content';
import { allocateWordBank, auditWordMischiefPrompt, createRng, customWordAllowed, detectPromptTags, listEligiblePrompts, wordMischiefConfigSchema, WORD_MISCHIEF_GENERIC_PROMPTS, WORD_MISCHIEF_TEMPLATES, type ResponseFormat, type VocabularyTheme, type WordMischiefConfig } from '@playroom/word-mischief';
import { createRng as createDoodleRng, doodleConfigSchema, listEligibleDoodlePrompts, LOST_IN_DOODLE_PROMPTS, type DoodleConfig } from '@playroom/lost-in-doodle';
import type { PublicDoodleStory } from '@playroom/shared';
import {
  addRelationship,
  deleteProfile,
  deleteRelationship,
  getProfile,
  listProfiles,
  listRelationships,
  toPublicProfile,
  upsertProfile,
  type HouseholdProfileInput,
} from '@playroom/household';
import type { ContentProfileId, ContentTag, PublicPlayer, PublicSessionState, RelationshipType } from '@playroom/shared';
import {
  backupDatabase,
  openDatabase,
  restoreDatabase,
  type PlayroomDatabase,
} from '@playroom/storage';
import { filterEligibleQuestions, reserveQuestions } from '@playroom/shake-it';
import { createToken } from './tokens.js';

export class PlatformServices {
  database: PlayroomDatabase;
  private packCache?: { database: PlayroomDatabase; revision: number; packs: PublicSessionState['quizPacks'] };
  importProgress: ImportProgress = {
    status: 'idle',
    requested: 0,
    imported: 0,
    duplicates: 0,
    message: null,
  };

  constructor(
    readonly databasePath: string,
    readonly backupDir: string,
    private readonly openTdbClient = new OpenTdbClient(),
  ) {
    this.database = openDatabase(databasePath);
    seedStarterPack(this.database.db);
    seedBeyondBelief(this.database.db);
    this.seedWordMischiefContent();
    this.seedDoodleContent();
    getContentPreferences(this.database.db);
  }

  close(): void {
    this.database.close();
  }

  reopen(): void {
    this.database.close();
    this.database = openDatabase(this.databasePath);
    seedStarterPack(this.database.db);
    seedBeyondBelief(this.database.db);
    this.seedWordMischiefContent();
    this.seedDoodleContent();
  }

  get db() {
    return this.database.db;
  }

  listPublicHousehold() {
    return listProfiles(this.db).map(toPublicProfile);
  }

  listHousehold() {
    return {
      profiles: listProfiles(this.db),
      relationships: listRelationships(this.db),
    };
  }

  saveHouseholdProfile(id: string | undefined, input: HouseholdProfileInput) {
    return upsertProfile(this.db, id ?? createToken(10), input);
  }

  removeHouseholdProfile(id: string) {
    deleteProfile(this.db, id);
  }

  saveRelationship(input: {
    fromProfileId: string;
    toProfileId: string;
    type: RelationshipType;
    label?: string | null;
  }) {
    if (!getProfile(this.db, input.fromProfileId) || !getProfile(this.db, input.toProfileId)) {
      throw new Error('Both household profiles must exist.');
    }
    const id = createToken(10);
    addRelationship(this.db, {
      id,
      fromProfileId: input.fromProfileId,
      toProfileId: input.toProfileId,
      type: input.type,
      label: input.label ?? null,
    });
    const inverse = inverseRelationship(input.type);
    if (inverse) {
      addRelationship(this.db, {
        id: createToken(10),
        fromProfileId: input.toProfileId,
        toProfileId: input.fromProfileId,
        type: inverse,
        label: input.label ?? null,
      });
    }
    return listRelationships(this.db);
  }

  removeRelationship(id: string) {
    deleteRelationship(this.db, id);
  }

  getPreferences() {
    return getContentPreferences(this.db);
  }

  savePreferences(profileId: ContentProfileId, customTags: ContentTag[]) {
    return setContentPreferences(this.db, { profileId, customTags });
  }

  listLibrary(query: ContentQuery) {
    return {
      items: listContent(this.db, { ...query, includeFlagged: true }),
      categories: listCategories(this.db),
    };
  }

  publicLibrary() {
    return listContent(this.db, {
      enabledOnly: true,
      preferences: getContentPreferences(this.db),
    }).filter((item) => item.contentType !== BEYOND_BELIEF_CONTENT_TYPE).map(redactContentItem);
  }

  setContentFlags(id: string, flags: { enabled?: boolean; flagged?: boolean; reviewStatus?: ContentItem['reviewStatus'] }) {
    return updateContentFlags(this.db, id, flags);
  }

  editContent(id: string, patch: ContentPatch) {
    return updateContentItem(this.db, id, patch);
  }

  bulkReview(ids: string[], reviewStatus: ContentItem['reviewStatus']) {
    return withContentTransaction(this.db, () =>
      ids.map((id) => updateContentFlags(this.db, id, { reviewStatus, flagged: reviewStatus === 'flagged', enabled: reviewStatus !== 'disabled' })),
    );
  }

  bulkClassify(
    ids: string[],
    patch: Partial<Pick<ContentItem, 'category' | 'difficulty' | 'reviewStatus'>>,
  ) {
    return withContentTransaction(this.db, () => ids.map((id) => updateContentItem(this.db, id, patch)));
  }

  feedbackQueue() {
    return listContentFeedback(this.db, true);
  }

  reviewFeedback(id: string) {
    markFeedbackReviewed(this.db, id);
    return this.feedbackQueue();
  }

  sampleWordBank() {
    return allocateWordBank(
      {
        playerId: 'preview',
        roundId: 'preview',
        seed: 'preview',
        allowance: 65,
        preferences: getContentPreferences(this.db),
        householdNames: listProfiles(this.db).filter((profile) => profile.personalisationConsent).map((profile) => profile.name),
        customVocabulary: listVocabulary(this.db).map((item) => item.term),
        promptText: "Write the dog's resignation letter.",
      },
      createRng('preview'),
    );
  }

  quizPackAvailability(): PublicSessionState['quizPacks'] {
    const revision = Number(this.db.prepare('SELECT total_changes() AS revision').get()?.revision);
    if (this.packCache?.database === this.database && this.packCache.revision === revision) {
      return this.packCache.packs;
    }
    const preferences = getContentPreferences(this.db);
    const items = this.eligibleTrivia({ contentProfile: preferences.profileId, questionFormat: 'mixed' }, false);
    const packs = QUIZ_PACKS.map((pack) => {
      const request = {
        quantity: 5,
        seed: 'pack',
        packId: pack.id,
        difficulty: 'mixed',
        questionFormat: 'mixed',
      };
      const eligible = filterEligibleQuestions(items, request);
      let playable = false;
      if (eligible.length >= pack.minApproved) {
        try {
          reserveQuestions(eligible, request.quantity, request.seed, request);
          playable = true;
        } catch {
          // A large pool alone does not guarantee that the requested mix is possible.
        }
      }
      return {
        id: pack.id,
        name: pack.name,
        eligibleCount: eligible.length,
        playable,
        minApproved: pack.minApproved,
      };
    });
    this.packCache = { database: this.database, revision, packs };
    return packs;
  }

  exportLibrary() {
    return exportContent(this.db);
  }

  importLibrary(items: unknown[]) {
    return importContent(this.db, items);
  }

  createBeliefPack(input: unknown): BeyondBeliefPack | null {
    const pack = beyondBeliefPackSchema.parse(input);
    pack.reviewStatus = 'pending';
    return insertContentItem(this.db, beyondBeliefContentItem(pack, 'operator'), null) ? pack : null;
  }

  eligibleBelief(
    config: { category: string; difficulty: string; contentProfile: ContentProfileId; personalisation: string },
    _participants: PublicPlayer[],
  ): BeyondBeliefPack[] {
    const profiles = listProfiles(this.db);
    const category = config.category.trim().toLowerCase();
    return listContent(this.db, {
      contentType: BEYOND_BELIEF_CONTENT_TYPE,
      enabledOnly: true,
      approvedOnly: true,
      preferences: { profileId: config.contentProfile, customTags: getContentPreferences(this.db).customTags },
    }).filter((item) =>
      (category === 'any' || item.category.toLowerCase() === category) &&
      (config.difficulty === 'any' || item.difficulty === config.difficulty),
    ).sort((a, b) =>
      (a.lastPlayedAt ?? Number.NEGATIVE_INFINITY) - (b.lastPlayedAt ?? Number.NEGATIVE_INFINITY) ||
      a.usageCount - b.usageCount || a.id.localeCompare(b.id),
    ).flatMap((item) => {
      const pack = beyondBeliefPackSchema.safeParse(item.payload);
      return pack.success && beyondBeliefAllowedForHousehold(pack.data, profiles, config.personalisation) ? [pack.data] : [];
    });
  }

  markBeliefUsed(id: string, now = Date.now()): void {
    markContentUsed(this.db, id, now, BEYOND_BELIEF_CONTENT_TYPE);
  }

  eligibleTrivia(config: Record<string, string | number>, withHistory = true) {
    const preferences = getContentPreferences(this.db);
    const profileId = typeof config.contentProfile === 'string' ? config.contentProfile : preferences.profileId;
    return listPlayableTrivia(this.db, {
      category: 'any',
      difficulty: 'mixed',
      questionFormat: typeof config.questionFormat === 'string' ? config.questionFormat : 'mixed',
      packId: typeof config.quizPack === 'string' ? config.quizPack : undefined,
      preferences: {
        profileId: profileId as ContentProfileId,
        customTags: preferences.customTags,
      },
    }).map((item) => {
      const history = withHistory ? getQuestionHistory(this.db, item.id) : null;
      return {
        id: item.id,
        category: item.category,
        difficulty: item.difficulty,
        prompt: String(item.payload.prompt ?? ''),
        format: item.payload.format === 'boolean' ? ('boolean' as const) : ('multiple' as const),
        choices: Array.isArray(item.payload.choices) ? item.payload.choices.map(String) : [],
        correctAnswer: String(item.payload.correctAnswer ?? ''),
        explanation: typeof item.payload.explanation === 'string' ? item.payload.explanation : undefined,
        lastPlayedAt: history?.lastPlayedAt ?? item.lastPlayedAt,
        playCount: history?.playCount ?? item.usageCount,
        quizTags: item.quizTags,
      };
    });
  }

  markQuestionsUsed(ids: string[]): void {
    for (const id of ids) {
      markContentUsed(this.db, id);
    }
  }

  usedPromptIds(): Set<string> {
    return new Set(
      (
        this.db.prepare(`SELECT id FROM content_items WHERE content_type = 'creative-writing-prompt' AND usage_count > 0`).all() as Array<{
          id: string;
        }>
      ).map((row) => row.id),
    );
  }

  wordMischiefPromptContext(config: WordMischiefConfig, players: PublicPlayer[], seed: string) {
    const preferences = { profileId: config.contentProfile, customTags: getContentPreferences(this.db).customTags };
    const profiles = listProfiles(this.db);
    const personal = config.personalisation === 'on';
    const consentingIds = new Set(profiles.filter((profile) => profile.personalisationConsent).map((profile) => profile.id));
    const libraryPrompts = listContent(this.db, {
      contentType: 'creative-writing-prompt',
      enabledOnly: true,
      approvedOnly: true,
      preferences,
    }).flatMap((item) => {
      const prompt = item.payload.prompt;
      if (typeof prompt !== 'string' || !prompt.trim()) return [];
      const payload = item.payload;
      const category = typeof payload.promptCategory === 'string' ? payload.promptCategory : item.category;
      const strings = (value: unknown) => (Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []);
      return [{
        id: item.id, prompt, tags: item.tags, contentRating: item.contentRating, category, personalised: prompt.includes('{'),
        ...(typeof payload.responseFormat === 'string' ? { format: payload.responseFormat as ResponseFormat } : {}),
        ...(strings(payload.vocabularyThemes).length ? { vocabularyThemes: strings(payload.vocabularyThemes) as VocabularyTheme[] } : {}),
        ...(strings(payload.topics).length ? { topics: strings(payload.topics) } : {}),
      }];
    });
    return {
      config, preferences, players, profiles, libraryPrompts,
      relationships: listRelationships(this.db),
      customPrompts: listCustomPrompts(this.db),
      customVocabulary: personal ? listVocabulary(this.db)
        .filter((entry) => entry.householdProfileId === null || consentingIds.has(entry.householdProfileId))
        .map((entry) => entry.term)
        .filter((term) => customWordAllowed(term, preferences)) : [],
      usedIds: this.usedPromptIds(),
      skippedIds: [],
      random: createRng(seed),
      seed,
    };
  }

  private seedWordMischiefContent(): void {
    const prompts = [...WORD_MISCHIEF_GENERIC_PROMPTS, ...WORD_MISCHIEF_TEMPLATES];
    const refresh = this.db.prepare(`
      UPDATE content_items SET content_rating = ?, tags_json = ?, payload_json = ?, updated_at = ?
      WHERE id = ? AND provider = 'playroom' AND (content_rating != ? OR tags_json != ? OR payload_json != ?)
    `);
    const now = Date.now();
    for (const prompt of prompts) {
      const payload = {
        prompt: prompt.prompt,
        promptCategory: prompt.category,
        ...(prompt.format ? { responseFormat: prompt.format } : {}),
        ...(prompt.answerLength ? { answerLength: prompt.answerLength } : {}),
        ...(prompt.vocabularyThemes?.length ? { vocabularyThemes: prompt.vocabularyThemes } : {}),
        ...(prompt.topics?.length ? { topics: prompt.topics } : {}),
        ...(prompt.source ? { editorialSource: prompt.source } : {}),
        playtested: prompt.playtested ?? false,
      };
      const tagsJson = JSON.stringify(prompt.tags);
      const payloadJson = JSON.stringify(payload);
      // Library edits refresh text and metadata; enabled, review, and usage history stay as the operator left them.
      refresh.run(prompt.contentRating, tagsJson, payloadJson, now, prompt.id, prompt.contentRating, tagsJson, payloadJson);
      insertContentItem(
        this.db,
        {
          id: prompt.id,
          contentType: 'creative-writing-prompt',
          category: 'Word Mischief',
          difficulty: null,
          language: 'en',
          regionalRelevance: 'uk',
          contentRating: prompt.contentRating,
          tags: prompt.tags,
          provider: 'playroom',
          attribution: 'Playroom original Word Mischief pack',
          license: 'Playroom original',
          enabled: true,
          flagged: false,
          usageCount: 0,
          lastPlayedAt: null,
          dedupeHash: `word-mischief:${prompt.id}`,
          reviewStatus: 'approved',
          quizTags: [],
          payload,
        },
        'starter-pack',
      );
    }
    this.retireOldWordMischiefPrompts(new Set(prompts.map((prompt) => prompt.id)));
  }

  /**
   * Playroom-provided creative prompts that are no longer in the library are disabled, never deleted,
   * so usage history survives and operator-written custom prompts are untouched.
   */
  private retireOldWordMischiefPrompts(currentIds: Set<string>): void {
    const rows = this.db.prepare(`
      SELECT id FROM content_items
      WHERE content_type = 'creative-writing-prompt' AND provider = 'playroom' AND enabled = 1
        AND (id LIKE 'wm-%' OR id LIKE 'wm2-%' OR id LIKE 'starter-prompt-%')
    `).all() as Array<{ id: string }>;
    const retire = this.db.prepare(`UPDATE content_items SET enabled = 0, updated_at = ? WHERE id = ?`);
    const now = Date.now();
    for (const row of rows) {
      if (!currentIds.has(row.id)) retire.run(now, row.id);
    }
  }

  /**
   * Flags questionable user-created Word Mischief content for the operator. Nothing is edited,
   * disabled, or deleted here; selection separately treats detected rude words as a rating floor.
   */
  wordMischiefReview() {
    const customPrompts = listCustomPrompts(this.db).map((prompt) => ({
      id: prompt.id,
      text: prompt.template,
      contentRating: prompt.contentRating,
      tags: prompt.tags,
      enabled: prompt.enabled,
      ...auditWordMischiefPrompt({ text: prompt.template, contentRating: prompt.contentRating, tags: prompt.tags }),
    }));
    const importedPrompts = listContent(this.db, { contentType: 'creative-writing-prompt', includeFlagged: true })
      .filter((item) => item.provider !== 'playroom' && typeof item.payload.prompt === 'string')
      .map((item) => {
        const text = String(item.payload.prompt);
        return {
          id: item.id,
          text,
          contentRating: item.contentRating,
          tags: item.tags,
          enabled: item.enabled,
          provider: item.provider,
          ...auditWordMischiefPrompt({ text, contentRating: item.contentRating, tags: item.tags }),
        };
      });
    const vocabulary = listVocabulary(this.db).map((entry) => ({
      id: entry.id,
      term: entry.term,
      detectedTags: detectPromptTags(entry.term),
    }));
    return {
      flaggedPrompts: [...customPrompts, ...importedPrompts].filter((entry) => entry.issues.length > 0),
      flaggedVocabulary: vocabulary.filter((entry) => entry.detectedTags.length > 0),
      checkedPrompts: customPrompts.length + importedPrompts.length,
      checkedVocabulary: vocabulary.length,
    };
  }

  doodlePromptContext(config: DoodleConfig, players: PublicPlayer[], seed: string) {
    const preferences = { profileId: config.contentProfile, customTags: getContentPreferences(this.db).customTags };
    return {
      config,
      preferences,
      players,
      profiles: listProfiles(this.db),
      relationships: listRelationships(this.db),
      customPrompts: listCustomPrompts(this.db),
      usedIds: new Set<string>(),
      random: createDoodleRng(seed),
    };
  }

  doodleMatchingCount(config: Record<string, string | number> | null, players: PublicPlayer[]): number | null {
    if (!config) return null;
    const parsed = doodleConfigSchema.safeParse(config);
    if (!parsed.success) return null;
    return listEligibleDoodlePrompts(this.doodlePromptContext(parsed.data, players, 'count')).length;
  }

  saveDoodleGallery(sessionId: string, stories: PublicDoodleStory[], persistence: 'session' | 'private'): void {
    if (stories.length === 0) return;
    const id = `${sessionId}:${stories.map((story) => story.id).join(',')}`;
    this.db.prepare(`
      INSERT INTO doodle_galleries (id, session_id, persistence, stories_json, created_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET stories_json = excluded.stories_json, persistence = excluded.persistence
    `).run(id, sessionId, persistence, JSON.stringify(stories), Date.now());
    const extras = this.db.prepare(`SELECT id FROM doodle_galleries ORDER BY created_at DESC`).all() as Array<{ id: string }>;
    for (const row of extras.slice(10)) {
      this.db.prepare(`DELETE FROM doodle_galleries WHERE id = ?`).run(row.id);
    }
  }

  listDoodleGalleries(): Array<{ id: string; sessionId: string; persistence: string; createdAt: number; stories: PublicDoodleStory[] }> {
    return (this.db.prepare(`SELECT id, session_id, persistence, stories_json, created_at FROM doodle_galleries ORDER BY created_at DESC`).all() as Array<{
      id: string;
      session_id: string;
      persistence: string;
      stories_json: string;
      created_at: number;
    }>).map((row) => ({
      id: row.id,
      sessionId: row.session_id,
      persistence: row.persistence,
      createdAt: row.created_at,
      stories: JSON.parse(row.stories_json) as PublicDoodleStory[],
    }));
  }

  deleteDoodleGallery(id: string): void {
    this.db.prepare(`DELETE FROM doodle_galleries WHERE id = ?`).run(id);
  }

  private seedDoodleContent(): void {
    for (const prompt of LOST_IN_DOODLE_PROMPTS) {
      insertContentItem(
        this.db,
        {
          id: prompt.id,
          contentType: 'drawing-prompt',
          category: 'Lost in Doodle',
          difficulty: null,
          language: 'en',
          regionalRelevance: 'uk',
          contentRating: prompt.contentRating,
          tags: prompt.tags,
          provider: 'playroom',
          attribution: 'Playroom original Lost in Doodle pack',
          license: 'Playroom original',
          enabled: true,
          flagged: false,
          usageCount: 0,
          lastPlayedAt: null,
          dedupeHash: `lost-in-doodle:${prompt.id}`,
          reviewStatus: 'approved',
          quizTags: [],
          payload: { prompt: prompt.text, packId: prompt.packId },
        },
        'starter-pack',
      );
    }
  }

  matchingCount(config: Record<string, string | number> | null, players: PublicPlayer[]): number | null {
    if (!config) {
      return null;
    }
    if (typeof config.roundCount === 'number') {
      const parsed = wordMischiefConfigSchema.safeParse(config);
      return parsed.success ? listEligiblePrompts(this.wordMischiefPromptContext(parsed.data, players, 'count')).length : null;
    }
    const eligible = this.eligibleTrivia(config, false);
    return filterEligibleQuestions(eligible, {
      quantity: typeof config.questionQuantity === 'number' ? config.questionQuantity : 5,
      seed: 'count',
      category: typeof config.category === 'string' ? config.category : 'any',
      difficulty: typeof config.difficulty === 'string' ? config.difficulty : 'mixed',
      questionFormat: typeof config.questionFormat === 'string' ? config.questionFormat : 'mixed',
      packId: typeof config.quizPack === 'string' ? config.quizPack : 'family-quiz',
    }).length;
  }

  async importQuestions(request: {
    amount: number;
    category?: number | undefined;
    difficulty?: 'easy' | 'medium' | 'hard' | undefined;
    type?: 'multiple' | 'boolean' | undefined;
  }) {
    this.importProgress = await importOpenTdbQuestions(this.db, this.openTdbClient, request, (progress) => {
      this.importProgress = progress;
    });
    return this.importProgress;
  }

  vocabulary() {
    return listVocabulary(this.db);
  }

  saveVocabulary(input: { id?: string; term: string; meaning: string; householdProfileId?: string | null }) {
    return upsertVocabulary(this.db, {
      id: input.id ?? createToken(8),
      term: input.term,
      meaning: input.meaning,
      householdProfileId: input.householdProfileId ?? null,
    });
  }

  removeVocabulary(id: string) {
    deleteVocabulary(this.db, id);
  }

  prompts() {
    return listCustomPrompts(this.db);
  }

  savePrompt(input: {
    id?: string;
    template: string;
    contentRating: 'all-ages' | 'family-unfiltered' | 'after-dark';
    tags: ContentTag[];
    enabled: boolean;
  }) {
    return upsertCustomPrompt(this.db, {
      id: input.id ?? createToken(8),
      template: input.template,
      contentRating: input.contentRating,
      tags: input.tags,
      enabled: input.enabled,
    });
  }

  removePrompt(id: string) {
    deleteCustomPrompt(this.db, id);
  }

  previewPersonalisation(
    players: Array<{ displayName: string; householdProfileId: string | null }>,
    skippedIds: string[] = [],
  ) {
    const custom = listCustomPrompts(this.db)
      .filter((prompt) => prompt.enabled)
      .map((prompt) => ({
        id: prompt.id,
        template: prompt.template,
        contentRating: prompt.contentRating,
        tags: prompt.tags,
      }));
    return previewPrompts([...builtinPromptTemplates, ...custom], {
      players,
      profiles: listProfiles(this.db),
      relationships: listRelationships(this.db),
      preferences: getContentPreferences(this.db),
      customVocabulary: listVocabulary(this.db).map((entry) => entry.term),
      skippedIds,
    });
  }

  backup() {
    if (this.databasePath === ':memory:') {
      throw new Error('In-memory databases cannot be backed up.');
    }
    mkdirSync(this.backupDir, { recursive: true });
    const backupPath = path.join(this.backupDir, `playroom-${Date.now()}.sqlite`);
    this.database.close();
    backupDatabase(this.databasePath, backupPath);
    this.database = openDatabase(this.databasePath);
    return backupPath;
  }

  restore(backupPath: string) {
    if (this.databasePath === ':memory:') {
      throw new Error('In-memory databases cannot be restored.');
    }
    this.database.close();
    restoreDatabase(backupPath, this.databasePath);
    this.database = openDatabase(this.databasePath);
    seedBeyondBelief(this.database.db);
  }
}

function inverseRelationship(type: RelationshipType): RelationshipType | null {
  switch (type) {
    case 'parent':
      return 'child';
    case 'child':
      return 'parent';
    case 'sibling':
      return 'sibling';
    case 'partner':
      return 'partner';
    case 'grandparent':
      return 'grandchild';
    case 'grandchild':
      return 'grandparent';
    case 'friend':
      return 'friend';
    case 'pet-owner':
      return 'owned-pet';
    case 'owned-pet':
      return 'pet-owner';
    default:
      return null;
  }
}
