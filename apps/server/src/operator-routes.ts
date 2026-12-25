import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { contentRatingSchema, contentTypeSchema, quizDifficultySchema, reviewStatusSchema, type ContentPatch } from '@playroom/content';
import type { HouseholdProfileInput } from '@playroom/household';
import {
  CONTENT_PROFILES,
  CONTENT_TAGS,
  RELATIONSHIP_TYPES,
  type ContentProfileId,
  type ContentTag,
  type RelationshipType,
} from '@playroom/shared';
import { isLoopbackAddress } from './network.js';
import type { PlatformServices } from './platform.js';
import type { SessionManager } from './session.js';
import { tokensEqual } from './tokens.js';

function headerToken(request: FastifyRequest): string | undefined {
  const header = request.headers['x-playroom-operator'];
  return typeof header === 'string' ? header : undefined;
}

const libraryQuerySchema = z.object({
  search: z.string().optional(),
  contentType: z.union([contentTypeSchema, z.literal('any')]).optional(),
  category: z.string().optional(),
  difficulty: z.union([quizDifficultySchema, z.literal('any')]).optional(),
  reviewStatus: z.union([reviewStatusSchema, z.literal('any')]).optional(),
  contentRating: z.union([contentRatingSchema, z.literal('any')]).optional(),
  contentProfile: z.union([contentRatingSchema, z.literal('any')]).optional(),
});

const classificationSchema = z.strictObject({
  category: z.string().trim().min(1).optional(),
  difficulty: quizDifficultySchema.nullable().optional(),
  reviewStatus: reviewStatusSchema.optional(),
});

const contentPatchSchema = classificationSchema.extend({
  contentRating: contentRatingSchema.optional(),
  enabled: z.boolean().optional(),
  flagged: z.boolean().optional(),
  quizTags: z.array(z.string()).optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
});

const idsSchema = z.array(z.string().trim().min(1));
const bulkReviewSchema = z.strictObject({
  ids: idsSchema,
  reviewStatus: reviewStatusSchema,
  confirm: z.literal(true, { error: 'Bulk review requires confirm: true.' }),
});
const bulkClassificationSchema = classificationSchema.extend({
  ids: idsSchema,
  confirm: z.literal(true, { error: 'Bulk classification requires confirm: true.' }),
});
const libraryImportSchema = z.object({ items: z.array(z.unknown()) });

function contentRequest<T>(reply: FastifyReply, action: () => T) {
  try {
    return action();
  } catch (error) {
    if (!(error instanceof z.ZodError)) throw error;
    return reply.code(400).send({
      error: error.issues.map((issue) => [issue.path.join('.'), issue.message].filter(Boolean).join(': ')).join('; '),
    });
  }
}

export function registerOperatorRoutes(
  app: FastifyInstance,
  input: {
    platform: PlatformServices;
    session: SessionManager;
    operatorToken: string;
  },
): void {
  const authorise = (request: FastifyRequest) => {
    const ip = request.ip;
    if (isLoopbackAddress(ip) || (headerToken(request) && tokensEqual(headerToken(request)!, input.operatorToken))) {
      return true;
    }
    return false;
  };

  app.addHook('preHandler', async (request, reply) => {
    if (!request.url.startsWith('/api/operator')) {
      return;
    }
    if (!authorise(request)) {
      return reply.code(401).send({ error: 'Operator authorisation is required.' });
    }
  });

  app.get('/api/household/public', async () => ({
    profiles: input.platform.listPublicHousehold(),
  }));

  app.get('/api/operator/status', async () => ({
    session: input.session.getPublicState(),
    preferences: input.platform.getPreferences(),
    importProgress: input.platform.importProgress,
    databasePath: input.platform.databasePath,
  }));

  app.get('/api/operator/household', async () => input.platform.listHousehold());

  app.post('/api/operator/household/profiles', async (request) => {
    const body = request.body as HouseholdProfileInput & { id?: string };
    return input.platform.saveHouseholdProfile(body.id, body);
  });

  app.delete('/api/operator/household/profiles/:id', async (request) => {
    const { id } = request.params as { id: string };
    input.platform.removeHouseholdProfile(id);
    return { ok: true };
  });

  app.post('/api/operator/household/relationships', async (request) => {
    const body = request.body as {
      fromProfileId: string;
      toProfileId: string;
      type: RelationshipType;
      label?: string | null;
    };
    if (!(RELATIONSHIP_TYPES as readonly string[]).includes(body.type)) {
      throw new Error('Unknown relationship type.');
    }
    return { relationships: input.platform.saveRelationship(body) };
  });

  app.delete('/api/operator/household/relationships/:id', async (request) => {
    const { id } = request.params as { id: string };
    input.platform.removeRelationship(id);
    return { ok: true };
  });

  app.get('/api/operator/preferences', async () => input.platform.getPreferences());

  app.put('/api/operator/preferences', async (request) => {
    const body = request.body as { profileId: ContentProfileId; customTags: ContentTag[] };
    if (!(CONTENT_PROFILES as readonly string[]).includes(body.profileId)) {
      throw new Error('Unknown content profile.');
    }
    const customTags = (body.customTags ?? []).filter((tag) => (CONTENT_TAGS as readonly string[]).includes(tag));
    return input.platform.savePreferences(body.profileId, customTags);
  });

  app.get('/api/operator/content', async (request, reply) => contentRequest(reply, () => {
    const query = libraryQuerySchema.parse(request.query);
    const rating = query.contentRating ?? query.contentProfile;
    return input.platform.listLibrary({
      search: query.search,
      category: query.category,
      contentType: query.contentType === 'any' ? undefined : query.contentType,
      difficulty: query.difficulty === 'any' ? undefined : query.difficulty,
      reviewStatus: query.reviewStatus === 'any' ? undefined : query.reviewStatus,
      contentRating: rating === 'any' ? undefined : rating,
    });
  }));

  app.patch('/api/operator/content/:id', async (request, reply) => contentRequest(reply, () => {
    const { id } = request.params as { id: string };
    // JSON has no undefined-valued properties; Zod's optional keys can only be omitted here.
    const patch = contentPatchSchema.parse(request.body) as ContentPatch;
    if (Object.keys(patch).every((key) => key === 'enabled' || key === 'flagged')) {
      return input.platform.setContentFlags(id, patch);
    }
    return input.platform.editContent(id, patch);
  }));

  app.post('/api/operator/content/bulk-review', async (request, reply) => contentRequest(reply, () => {
    const { ids, reviewStatus } = bulkReviewSchema.parse(request.body);
    return { items: input.platform.bulkReview(ids, reviewStatus) };
  }));

  app.post('/api/operator/content/bulk-classify', async (request, reply) => contentRequest(reply, () => {
    const body = bulkClassificationSchema.parse(request.body);
    return {
      items: input.platform.bulkClassify(body.ids, {
        ...(body.category !== undefined ? { category: body.category } : {}),
        ...(body.difficulty !== undefined ? { difficulty: body.difficulty } : {}),
        ...(body.reviewStatus !== undefined ? { reviewStatus: body.reviewStatus } : {}),
      }),
    };
  }));

  app.get('/api/operator/content/feedback', async () => ({ items: input.platform.feedbackQueue() }));

  app.post('/api/operator/content/feedback/:id/reviewed', async (request) => {
    const { id } = request.params as { id: string };
    return { items: input.platform.reviewFeedback(id) };
  });

  app.get('/api/operator/quiz-packs', async () => ({ packs: input.platform.quizPackAvailability() }));

  app.get('/api/operator/word-mischief/review', async () => input.platform.wordMischiefReview());

  app.get('/api/operator/word-bank-preview', async () => ({ tiles: input.platform.sampleWordBank() }));

  app.get('/api/operator/content/export', async () => input.platform.exportLibrary());

  app.post('/api/operator/content/import', async (request, reply) => contentRequest(reply, () => {
    const { items } = libraryImportSchema.parse(request.body);
    return input.platform.importLibrary(items);
  }));

  app.post('/api/operator/beyond-belief/packs', async (request, reply) => contentRequest(reply, () => {
    const pack = input.platform.createBeliefPack(request.body);
    return pack
      ? reply.code(201).send(pack)
      : reply.code(409).send({ error: 'A round with the same ID or factual narrative already exists.' });
  }));

  app.post('/api/operator/content/opentdb', async (request) => {
    const body = request.body as {
      amount: number;
      category?: number;
      difficulty?: 'easy' | 'medium' | 'hard';
      type?: 'multiple' | 'boolean';
    };
    return input.platform.importQuestions(body);
  });

  app.get('/api/operator/vocabulary', async () => ({ items: input.platform.vocabulary() }));

  app.post('/api/operator/vocabulary', async (request) => {
    const body = request.body as { id?: string; term: string; meaning: string; householdProfileId?: string | null };
    return input.platform.saveVocabulary(body);
  });

  app.delete('/api/operator/vocabulary/:id', async (request) => {
    const { id } = request.params as { id: string };
    input.platform.removeVocabulary(id);
    return { ok: true };
  });

  app.get('/api/operator/prompts', async () => ({ items: input.platform.prompts() }));

  app.post('/api/operator/prompts', async (request) => {
    const body = request.body as {
      id?: string;
      template: string;
      contentRating: 'all-ages' | 'family-unfiltered' | 'after-dark';
      tags: ContentTag[];
      enabled: boolean;
    };
    return input.platform.savePrompt(body);
  });

  app.delete('/api/operator/prompts/:id', async (request) => {
    const { id } = request.params as { id: string };
    input.platform.removePrompt(id);
    return { ok: true };
  });

  app.post('/api/operator/personalisation/preview', async () => ({
    prompts: input.platform.previewPersonalisation(
      input.session.getPublicState().players.map((player) => ({
        displayName: player.displayName,
        householdProfileId: player.householdProfileId,
      })),
      input.session.getSkippedPromptIds(),
    ),
  }));

  app.post('/api/operator/personalisation/skip', async (request) => {
    const body = request.body as { promptId: string };
    input.session.skipPrompt(body.promptId);
    return { skipped: input.session.getSkippedPromptIds() };
  });

  app.get('/api/operator/doodle/galleries', async () => ({
    galleries: input.platform.listDoodleGalleries().map((entry) => ({
      id: entry.id,
      sessionId: entry.sessionId,
      persistence: entry.persistence,
      createdAt: entry.createdAt,
      storyCount: entry.stories.length,
    })),
  }));

  app.delete('/api/operator/doodle/galleries/:id', async (request) => {
    const { id } = request.params as { id: string };
    input.platform.deleteDoodleGallery(id);
    return { ok: true };
  });

  app.post('/api/operator/database/backup', async () => ({
    backupPath: input.platform.backup(),
  }));

  app.post('/api/operator/database/restore', async (request, reply) => {
    const body = request.body as { backupPath: string; confirm?: boolean };
    if (!body.confirm) {
      return reply.code(400).send({ error: 'Restore requires confirm: true because it replaces the local database.' });
    }
    input.platform.restore(body.backupPath);
    return { ok: true };
  });
}
