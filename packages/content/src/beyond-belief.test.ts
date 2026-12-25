import { openDatabase } from '@playroom/storage';
import { describe, expect, it } from 'vitest';
import { BEYOND_BELIEF_CONTENT_TYPE, beyondBeliefPackSchema } from './beyond-belief.js';
import { BEYOND_BELIEF_SEED } from './beyond-belief-seed.js';
import { recordContentFeedback } from './history.js';
import { exportContent, getContentItem, importContent, listContent, seedBeyondBelief, updateContentFlags } from './library.js';
import { redactContentItem } from './redact.js';

describe('Beyond Belief content rows', () => {
  it('seeds only missing rows, preserves review decisions and exports row-authoritative status', () => {
    const database = openDatabase(':memory:');
    try {
      expect(seedBeyondBelief(database.db)).toBe(BEYOND_BELIEF_SEED.length);
      const [item] = listContent(database.db, { contentType: BEYOND_BELIEF_CONTENT_TYPE, approvedOnly: true });
      expect(item).toBeDefined();
      recordContentFeedback(database.db, { id: 'flag-1', contentId: item!.id, reason: 'ambiguous-question' });
      const flagged = getContentItem(database.db, item!.id)!;
      expect(flagged).toMatchObject({ flagged: true, reviewStatus: 'flagged', payload: { reviewStatus: 'flagged' } });
      expect(redactContentItem(flagged).payload).toEqual({});
      updateContentFlags(database.db, item!.id, { reviewStatus: 'disabled' });
      expect(seedBeyondBelief(database.db)).toBe(0);
      const disabled = getContentItem(database.db, item!.id)!;
      expect(disabled).toMatchObject({ enabled: false, reviewStatus: 'disabled', payload: { reviewStatus: 'disabled' } });
      const copy = openDatabase(':memory:');
      try {
        expect(importContent(copy.db, exportContent(database.db).items).imported).toBe(BEYOND_BELIEF_SEED.length);
        expect(getContentItem(copy.db, disabled.id)).toEqual(disabled);
      } finally {
        copy.close();
      }
    } finally {
      database.close();
    }
  });

  it('requires complete, distinct dossiers and safe source fields', () => {
    const valid = beyondBeliefPackSchema.parse(BEYOND_BELIEF_SEED[0]);
    expect(beyondBeliefPackSchema.safeParse({ ...valid, difficulty: 'expert' }).success).toBe(false);
    expect(beyondBeliefPackSchema.safeParse({ ...valid, fictional: [valid.factual, valid.factual] }).success).toBe(false);
    expect(beyondBeliefPackSchema.safeParse({ ...valid, factual: { ...valid.factual, responses: [] } }).success).toBe(false);
    expect(beyondBeliefPackSchema.safeParse({ ...valid, factual: { ...valid.factual, narrative: 'Read https://example.com' } }).success).toBe(false);
    for (const url of ['javascript:alert(1)', 'https://reader:password@example.com']) {
      expect(beyondBeliefPackSchema.safeParse({ ...valid, evidence: { ...valid.evidence, sources: [{ name: 'Source', url }] } }).success).toBe(false);
    }
    expect(beyondBeliefPackSchema.safeParse({ ...valid, evidence: { ...valid.evidence, verifiedOn: '2026-02-31' } }).success).toBe(false);
    expect(beyondBeliefPackSchema.safeParse({ ...valid, evidence: { ...valid.evidence, sources: [] } }).success).toBe(false);
  });
});
