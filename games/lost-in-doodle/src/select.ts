import {
  contentAllowed,
  resolveTemplate,
  type ContentPreferences,
  type PromptTemplate,
} from '@playroom/content';
import type { HouseholdProfile, HouseholdRelationship } from '@playroom/household';
import type { ContentTag } from '@playroom/shared';
import type { DoodleConfig } from './config.js';
import { LOST_IN_DOODLE_PROMPTS, type DoodlePrompt } from './prompts.js';
import { shuffleInPlace } from './rng.js';

export interface ReservedDoodlePrompt {
  id: string;
  text: string;
  personalised: boolean;
}

export interface DoodlePromptContext {
  config: DoodleConfig;
  preferences: ContentPreferences;
  players: Array<{ displayName: string; householdProfileId: string | null }>;
  profiles: HouseholdProfile[];
  relationships: HouseholdRelationship[];
  customPrompts: Array<{ id: string; template: string; contentRating: DoodlePrompt['contentRating']; tags: ContentTag[]; enabled: boolean }>;
  usedIds: Set<string>;
  random: () => number;
}

function asTemplate(prompt: DoodlePrompt): PromptTemplate {
  return {
    id: prompt.id,
    template: prompt.text,
    contentRating: prompt.contentRating,
    tags: prompt.tags,
  };
}

function promptAllowed(prompt: DoodlePrompt, preferences: ContentPreferences): boolean {
  return contentAllowed(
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
      attribution: 'Playroom original',
      license: 'Playroom original',
      enabled: prompt.enabled,
      flagged: false,
      usageCount: 0,
      lastPlayedAt: null,
      dedupeHash: prompt.id,
      reviewStatus: 'approved',
      quizTags: [],
      payload: { prompt: prompt.text },
    },
    preferences,
  );
}

function packMatches(prompt: DoodlePrompt, packId: DoodleConfig['promptPack']): boolean {
  if (packId === 'any') return prompt.packId !== 'after-dark' || prompt.contentRating !== 'all-ages';
  if (packId === 'general-family') return prompt.packId === 'general-family' || prompt.packId === 'personalised';
  return prompt.packId === packId || prompt.packId === 'personalised';
}

export function listEligibleDoodlePrompts(context: DoodlePromptContext): ReservedDoodlePrompt[] {
  const resolved: ReservedDoodlePrompt[] = [];
  const personalisationOn = context.config.personalisation === 'on';
  const pack = context.config.promptPack;

  for (const prompt of LOST_IN_DOODLE_PROMPTS.filter((entry) => !entry.personalised)) {
    if (!packMatches(prompt, pack) || !promptAllowed(prompt, context.preferences)) continue;
    resolved.push({ id: prompt.id, text: prompt.text, personalised: false });
  }

  for (const custom of context.customPrompts) {
    if (!custom.enabled || custom.template.includes('{')) continue;
    const prompt: DoodlePrompt = {
      id: custom.id,
      packId: 'custom',
      locale: 'en-GB',
      text: custom.template,
      type: 'opening',
      reviewStatus: 'approved',
      enabled: true,
      contentRating: custom.contentRating,
      tags: custom.tags,
      personalised: false,
    };
    if (promptAllowed(prompt, context.preferences)) {
      resolved.push({ id: custom.id, text: custom.template, personalised: false });
    }
  }

  if (personalisationOn) {
    for (const prompt of LOST_IN_DOODLE_PROMPTS.filter((entry) => entry.personalised)) {
      const result = resolveTemplate(asTemplate(prompt), {
        players: context.players,
        profiles: context.profiles,
        relationships: context.relationships,
        preferences: context.preferences,
        customVocabulary: [],
      });
      if (result) resolved.push({ id: result.id, text: result.text, personalised: true });
    }
  }

  return resolved;
}

export function reserveDoodlePrompts(context: DoodlePromptContext, count: number): ReservedDoodlePrompt[] {
  const eligible = listEligibleDoodlePrompts(context);
  const unused = eligible.filter((prompt) => !context.usedIds.has(prompt.id));
  const pool = unused.length >= count ? unused : eligible.filter((prompt) => !context.usedIds.has(prompt.id));
  if (pool.length < count) {
    return shuffleInPlace([...pool], context.random);
  }
  return shuffleInPlace([...pool], context.random).slice(0, count);
}
