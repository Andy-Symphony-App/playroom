import {
  contentAllowed,
  resolveTemplate,
  type ContentPreferences,
  type PromptTemplate,
} from '@playroom/content';
import type { HouseholdProfile, HouseholdRelationship } from '@playroom/household';
import type { ContentTag } from '@playroom/shared';
import type { WordMischiefConfig } from './config.js';
import { WORD_MISCHIEF_GENERIC_PROMPTS, WORD_MISCHIEF_TEMPLATES, type WordMischiefPrompt } from './prompts.js';
import { shuffleInPlace } from './rng.js';

export interface ReservedPrompt {
  id: string;
  text: string;
  personalised: boolean;
}

export interface PromptSelectionContext {
  config: WordMischiefConfig;
  preferences: ContentPreferences;
  players: Array<{ displayName: string; householdProfileId: string | null }>;
  profiles: HouseholdProfile[];
  relationships: HouseholdRelationship[];
  libraryPrompts?: WordMischiefPrompt[];
  customPrompts: Array<{ id: string; template: string; contentRating: WordMischiefPrompt['contentRating']; tags: ContentTag[]; enabled: boolean }>;
  customVocabulary: string[];
  usedIds: Set<string>;
  skippedIds: string[];
  random: () => number;
}

function asTemplate(prompt: WordMischiefPrompt): PromptTemplate {
  return {
    id: prompt.id,
    template: prompt.prompt,
    contentRating: prompt.contentRating,
    tags: prompt.tags,
  };
}

function promptAllowed(prompt: WordMischiefPrompt, preferences: ContentPreferences): boolean {
  return contentAllowed(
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
      attribution: 'Playroom original',
      license: 'Playroom original',
      enabled: true,
      flagged: false,
      usageCount: 0,
      lastPlayedAt: null,
      dedupeHash: prompt.id,
      reviewStatus: 'approved',
      quizTags: [],
      payload: { prompt: prompt.prompt },
    },
    preferences,
  );
}

export function listEligiblePrompts(context: PromptSelectionContext): ReservedPrompt[] {
  const resolved: ReservedPrompt[] = [];
  const personalisationOn = context.config.personalisation === 'on' && context.config.promptRestriction !== 'generic';
  const prompts = context.libraryPrompts ?? [...WORD_MISCHIEF_GENERIC_PROMPTS, ...WORD_MISCHIEF_TEMPLATES];
  const matchesCategory = (category: string | undefined) =>
    !context.config.promptCategory || context.config.promptCategory === 'any' || (category ?? 'Everyday Nonsense') === context.config.promptCategory;

  if (context.config.promptRestriction !== 'personalised') {
    for (const prompt of prompts.filter((entry) => !entry.personalised)) {
      if (!promptAllowed(prompt, context.preferences) || context.skippedIds.includes(prompt.id)) {
        continue;
      }
      if (!matchesCategory(prompt.category)) {
        continue;
      }
      resolved.push({ id: prompt.id, text: prompt.prompt, personalised: false });
    }
    for (const custom of context.customPrompts) {
      if (!custom.enabled || custom.template.includes('{') || !matchesCategory(undefined)) {
        continue;
      }
      const prompt: WordMischiefPrompt = {
        id: custom.id,
        prompt: custom.template,
        contentRating: custom.contentRating,
        tags: custom.tags,
        personalised: false,
      };
      if (promptAllowed(prompt, context.preferences) && !context.skippedIds.includes(custom.id)) {
        resolved.push({ id: custom.id, text: custom.template, personalised: false });
      }
    }
  }

  if (personalisationOn) {
    const templates = [
      ...prompts.filter((prompt) => prompt.personalised),
      ...context.customPrompts
        .filter((custom) => custom.enabled && custom.template.includes('{'))
        .map((custom) => ({
          id: custom.id,
          prompt: custom.template,
          contentRating: custom.contentRating,
          tags: custom.tags,
          personalised: true,
          category: 'Everyday Nonsense',
        })),
    ];
    for (const template of templates) {
      const result = resolveTemplate(asTemplate(template), {
        players: context.players,
        profiles: context.profiles,
        relationships: context.relationships,
        preferences: context.preferences,
        customVocabulary: context.customVocabulary,
        skippedIds: context.skippedIds,
      });
      if (!matchesCategory(template.category)) {
        continue;
      }
      if (result) {
        resolved.push({ id: result.id, text: result.text, personalised: true });
      }
    }
  }

  return resolved;
}

function mentionedNames(text: string, names: string[]): string[] {
  const lower = text.toLowerCase();
  return names.filter((name) => name.trim().length > 1 && lower.includes(name.toLowerCase()));
}

export function reservePrompts(context: PromptSelectionContext, count: number): ReservedPrompt[] {
  const eligible = listEligiblePrompts(context);
  const unused = eligible.filter((prompt) => !context.usedIds.has(prompt.id));
  const pool = unused.length >= count ? unused : eligible;
  const names = context.profiles.filter((profile) => profile.personalisationConsent).map((profile) => profile.name);
  const shuffled = shuffleInPlace([...pool], context.random);
  const selected: ReservedPrompt[] = [];
  let lastNames: string[] = [];
  for (const prompt of shuffled) {
    if (selected.length >= count) {
      break;
    }
    const current = mentionedNames(prompt.text, names);
    if (current.length > 0 && current.some((name) => lastNames.includes(name)) && shuffled.length > count) {
      continue;
    }
    selected.push(prompt);
    lastNames = current;
  }
  if (selected.length < count) {
    for (const prompt of shuffled) {
      if (selected.length >= count) {
        break;
      }
      if (!selected.some((entry) => entry.id === prompt.id)) {
        selected.push(prompt);
      }
    }
  }
  return selected;
}
