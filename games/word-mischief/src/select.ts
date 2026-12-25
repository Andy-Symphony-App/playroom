import {
  contentAllowed,
  resolveTemplate,
  type ContentPreferences,
  type PromptTemplate,
} from '@playroom/content';
import type { HouseholdProfile, HouseholdRelationship } from '@playroom/household';
import type { ContentTag } from '@playroom/shared';
import type { WordMischiefConfig } from './config.js';
import { auditWordMischiefPrompt, isSexualPersonalised, maxContentRating } from './audit.js';
import {
  isShortAnswer,
  WORD_MISCHIEF_GENERIC_PROMPTS,
  WORD_MISCHIEF_TEMPLATES,
  type ResponseFormat,
  type VocabularyTheme,
  type WordMischiefPrompt,
} from './prompts.js';
import { shuffleInPlace } from './rng.js';

export interface ReservedPrompt {
  id: string;
  text: string;
  personalised: boolean;
  category?: string | undefined;
  format?: ResponseFormat | undefined;
  themes?: VocabularyTheme[] | undefined;
}

/** Roughly this share of a standard game's prompts are quick one-word or title answers. */
export const SHORT_ANSWER_SHARE = 0.3;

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
  seed?: string;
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

function reserved(prompt: WordMischiefPrompt, text: string, personalised: boolean): ReservedPrompt {
  return {
    id: prompt.id,
    text,
    personalised,
    ...(prompt.category ? { category: prompt.category } : {}),
    ...(prompt.format ? { format: prompt.format } : {}),
    ...(prompt.vocabularyThemes?.length ? { themes: prompt.vocabularyThemes } : {}),
  };
}

/** Topics excluded by anyone at the table apply to every prompt, not just prompts naming them. */
function excludedTopics(context: PromptSelectionContext): string[] {
  const linked = new Set(context.players.map((player) => player.householdProfileId).filter(Boolean));
  return context.profiles
    .filter((profile) => linked.has(profile.id))
    .flatMap((profile) => profile.excludedTopics.map((topic) => topic.toLowerCase().trim()))
    .filter(Boolean);
}

function hitsExcludedTopic(prompt: WordMischiefPrompt, text: string, topics: string[]): boolean {
  if (topics.length === 0) return false;
  const lower = text.toLowerCase();
  const promptTopics = (prompt.topics ?? []).map((topic) => topic.toLowerCase());
  const inText = (topic: string) => new RegExp(`\\b${topic.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(lower);
  return topics.some((topic) => promptTopics.includes(topic) || prompt.tags.includes(topic as ContentTag) || inText(topic));
}

/** Custom prompts keep their text; the audit only raises the rating used for filtering. */
function auditedCustom(custom: PromptSelectionContext['customPrompts'][number], personalised: boolean): WordMischiefPrompt {
  const audit = auditWordMischiefPrompt({ text: custom.template, contentRating: custom.contentRating, tags: custom.tags });
  return {
    id: custom.id,
    prompt: custom.template,
    contentRating: maxContentRating(custom.contentRating, audit.detectedRating),
    tags: [...new Set([...custom.tags, ...audit.detectedTags])],
    personalised,
  };
}

export function listEligiblePrompts(context: PromptSelectionContext): ReservedPrompt[] {
  const resolved: ReservedPrompt[] = [];
  const topics = excludedTopics(context);
  const personalisationOn = context.config.personalisation === 'on' && context.config.promptRestriction !== 'generic';
  const prompts = context.libraryPrompts ?? [...WORD_MISCHIEF_GENERIC_PROMPTS, ...WORD_MISCHIEF_TEMPLATES];
  const matchesCategory = (category: string | undefined) =>
    !context.config.promptCategory || context.config.promptCategory === 'any' || (category ?? 'Everyday Nonsense') === context.config.promptCategory;

  if (context.config.promptRestriction !== 'personalised') {
    for (const prompt of prompts.filter((entry) => !entry.personalised)) {
      if (!promptAllowed(prompt, context.preferences) || context.skippedIds.includes(prompt.id)) {
        continue;
      }
      if (!matchesCategory(prompt.category) || hitsExcludedTopic(prompt, prompt.prompt, topics)) {
        continue;
      }
      resolved.push(reserved(prompt, prompt.prompt, false));
    }
    for (const custom of context.customPrompts) {
      if (!custom.enabled || custom.template.includes('{') || !matchesCategory(undefined)) {
        continue;
      }
      const prompt = auditedCustom(custom, false);
      if (promptAllowed(prompt, context.preferences) && !context.skippedIds.includes(custom.id) && !hitsExcludedTopic(prompt, prompt.prompt, topics)) {
        resolved.push(reserved(prompt, custom.template, false));
      }
    }
  }

  if (personalisationOn) {
    const templates = [
      ...prompts.filter((prompt) => prompt.personalised),
      ...context.customPrompts
        .filter((custom) => custom.enabled && custom.template.includes('{'))
        .map((custom) => auditedCustom(custom, true)),
    ];
    for (const template of templates) {
      // Sexual scenarios never name real household members, whatever the content profile.
      if (isSexualPersonalised({ text: template.prompt, tags: template.tags })) {
        continue;
      }
      const result = resolveTemplate(asTemplate(template), {
        players: context.players,
        profiles: context.profiles,
        relationships: context.relationships,
        preferences: context.preferences,
        customVocabulary: context.customVocabulary,
        skippedIds: context.skippedIds,
        ...(context.seed ? { seed: context.seed } : {}),
      });
      if (!matchesCategory(template.category)) {
        continue;
      }
      if (result && !hitsExcludedTopic(template, result.text, topics)) {
        resolved.push(reserved({ ...template, id: result.id }, result.text, true));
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
  const shortQuota = Math.round(count * SHORT_ANSWER_SHARE);
  const shortFirst = shuffled.filter((prompt) => isShortAnswer(prompt.format)).slice(0, shortQuota);
  const ordered = shuffleInPlace(
    [...shortFirst, ...shuffled.filter((prompt) => !isShortAnswer(prompt.format)).slice(0, Math.max(0, count - shortFirst.length))],
    context.random,
  );
  const remainder = shuffled.filter((prompt) => !ordered.includes(prompt));
  const candidates = [...ordered, ...remainder];
  const selected: ReservedPrompt[] = [];
  let lastNames: string[] = [];
  for (const prompt of candidates) {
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
    for (const prompt of candidates) {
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
