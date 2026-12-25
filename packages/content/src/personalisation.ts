import {
  profileAllowsPersonalisation,
  promptInvolvesProtectedSubject,
  resolveRelationshipPlaceholder,
  topicIsExcluded,
  type HouseholdProfile,
  type HouseholdRelationship,
} from '@playroom/household';
import type { ContentTag } from '@playroom/shared';
import { contentAllowed, type ContentPreferences } from './preferences.js';
import type { ContentItem } from './schemas.js';

export interface PromptTemplate {
  id: string;
  template: string;
  contentRating: ContentItem['contentRating'];
  tags: ContentTag[];
}

export interface ResolvedPrompt {
  id: string;
  template: string;
  text: string;
  placeholders: Record<string, string>;
}

export interface PersonalisationContext {
  players: Array<{ displayName: string; householdProfileId: string | null }>;
  profiles: HouseholdProfile[];
  relationships: HouseholdRelationship[];
  preferences: ContentPreferences;
  customVocabulary: string[];
  skippedIds?: string[];
  /** Varies which household member a template picks; without it the choice is stable per template. */
  seed?: string;
}

const PLACEHOLDER_PATTERN = /\{([a-z0-9_]+)\}/g;

const PRONOUN_FORMS: Record<string, Record<'he' | 'she' | 'they', string>> = {
  they: { he: 'he', she: 'she', they: 'they' },
  their: { he: 'his', she: 'her', they: 'their' },
  them: { he: 'him', she: 'her', they: 'them' },
  theirs: { he: 'his', she: 'hers', they: 'theirs' },
  themselves: { he: 'himself', she: 'herself', they: 'themselves' },
};
// Which name a pronoun refers to: the first of these that appears in the template.
const PRONOUN_SUBJECTS = [
  'pet', 'person', 'household_member', 'nickname', 'mother', 'father', 'brother', 'sister', 'parent', 'sibling',
  'partner', 'owner', 'person1',
];

function placeholdersIn(template: string): string[] {
  return [...template.matchAll(PLACEHOLDER_PATTERN)].map((match) => match[1] ?? '');
}

function consentingPeople(profiles: HouseholdProfile[]): HouseholdProfile[] {
  return profiles.filter((profile) => profile.kind === 'person' && profileAllowsPersonalisation(profile));
}

function consentingPets(profiles: HouseholdProfile[]): HouseholdProfile[] {
  return profiles.filter((profile) => profile.kind === 'pet' && profileAllowsPersonalisation(profile));
}

function pickDeterministic<T>(items: T[], seed: string): T | null {
  if (items.length === 0) {
    return null;
  }
  let hash = 0;
  for (const char of seed) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return items[hash % items.length] ?? null;
}

function resolvePlaceholder(
  placeholder: string,
  templateId: string,
  context: PersonalisationContext,
): string | null {
  const key = context.seed ? `${templateId}:${context.seed}` : templateId;
  const people = consentingPeople(context.profiles).sort((a, b) => a.id.localeCompare(b.id));
  const pets = consentingPets(context.profiles).sort((a, b) => a.id.localeCompare(b.id));
  const subject = pickDeterministic(people, `${key}:subject`);
  const pet = pickDeterministic(pets, `${key}:pet`);

  switch (placeholder) {
    case 'player':
      return pickDeterministic(
        [...context.players].sort((a, b) => a.displayName.localeCompare(b.displayName)),
        `${key}:player`,
      )?.displayName ?? null;
    case 'household_member':
      return subject?.name ?? null;
    case 'pet':
      return pet?.name ?? null;
    case 'owner': {
      if (!pet) {
        return null;
      }
      return resolveRelationshipPlaceholder('owner', pet, context.profiles, context.relationships)?.name ?? null;
    }
    case 'parent':
    case 'sibling':
    case 'partner': {
      if (!subject) {
        return null;
      }
      return resolveRelationshipPlaceholder(placeholder, subject, context.profiles, context.relationships)?.name ?? null;
    }
    case 'person':
    case 'nickname':
      return subject?.nicknames[0] ?? subject?.name ?? null;
    case 'mother':
    case 'father': {
      // Households often have profiles literally named Mum and Dad with no relationship labels.
      const named = people.find((profile) =>
        placeholder === 'mother' ? /^(mum|mom|mother|mam|mummy)$/i.test(profile.name.trim()) : /^(dad|father|daddy)$/i.test(profile.name.trim()),
      );
      if (!subject) {
        return named?.name ?? null;
      }
      const parents = context.profiles.filter((profile) =>
        context.relationships.some(
          (relationship) =>
            relationship.fromProfileId === subject.id &&
            relationship.toProfileId === profile.id &&
            relationship.type === 'child' &&
            profileAllowsPersonalisation(profile),
        ),
      );
      const labelled = parents.find((profile) => {
        const relationship = context.relationships.find(
          (entry) => entry.fromProfileId === subject.id && entry.toProfileId === profile.id && entry.type === 'child',
        );
        const label = relationship?.label?.toLowerCase() ?? '';
        return placeholder === 'mother' ? /mum|mom|mother|mam/.test(label) : /dad|father|pa\b/.test(label);
      });
      return (labelled ?? (parents.length === 1 ? parents[0] : null) ?? named)?.name ?? null;
    }
    case 'brother':
    case 'sister': {
      if (!subject) {
        return null;
      }
      const siblings = context.profiles.filter((profile) =>
        context.relationships.some(
          (relationship) =>
            relationship.fromProfileId === subject.id &&
            relationship.toProfileId === profile.id &&
            relationship.type === 'sibling' &&
            profileAllowsPersonalisation(profile),
        ),
      );
      const labelled = siblings.find((profile) => {
        const relationship = context.relationships.find(
          (entry) => entry.fromProfileId === subject.id && entry.toProfileId === profile.id && entry.type === 'sibling',
        );
        const label = relationship?.label?.toLowerCase() ?? '';
        return placeholder === 'brother' ? /brother/.test(label) : /sister/.test(label);
      });
      return (labelled ?? (siblings.length === 1 ? siblings[0] : null))?.name ?? null;
    }
    case 'person1': {
      const people = consentingPeople(context.profiles).sort((a, b) => a.id.localeCompare(b.id));
      return pickDeterministic(people, `${key}:person1`)?.name ?? null;
    }
    case 'person2': {
      const people = consentingPeople(context.profiles).sort((a, b) => a.id.localeCompare(b.id));
      const first = pickDeterministic(people, `${key}:person1`);
      const rest = people.filter((person) => person.id !== first?.id);
      return pickDeterministic(rest, `${key}:person2`)?.name ?? null;
    }
    case 'hobby':
      return subject?.hobbies[0] ?? null;
    case 'habit':
      return subject?.habits[0] ?? null;
    case 'running_joke':
      return subject?.runningJokes[0] ?? null;
    case 'custom_vocabulary':
      return subject?.customVocabulary[0] ?? context.customVocabulary[0] ?? null;
    default:
      return null;
  }
}

function templateAsContentItem(template: PromptTemplate): ContentItem {
  return {
    id: template.id,
    contentType: 'creative-writing-prompt',
    category: 'Personalisation',
    difficulty: null,
    language: 'en',
    regionalRelevance: 'uk',
    contentRating: template.contentRating,
    tags: template.tags,
    provider: 'playroom',
    attribution: 'Playroom',
    license: 'Playroom original',
    enabled: true,
    flagged: false,
    usageCount: 0,
    lastPlayedAt: null,
    dedupeHash: template.id,
    reviewStatus: 'approved',
    quizTags: [],
    payload: { prompt: template.template },
  };
}

function excludedByHousehold(text: string, profiles: HouseholdProfile[]): boolean {
  return profiles.some((profile) =>
    profile.excludedTopics.some((topic) => topicIsExcluded(profile, topic) && text.toLowerCase().includes(topic.toLowerCase())),
  );
}

export function resolveTemplate(
  template: PromptTemplate,
  context: PersonalisationContext,
): ResolvedPrompt | null {
  if (context.skippedIds?.includes(template.id)) {
    return null;
  }
  if (!contentAllowed(templateAsContentItem(template), context.preferences)) {
    return null;
  }

  const required = placeholdersIn(template.template);
  const resolved: Record<string, string> = {};
  const isPronoun = (placeholder: string) => placeholder in PRONOUN_FORMS;
  for (const placeholder of required.filter((entry) => !isPronoun(entry))) {
    const value = resolvePlaceholder(placeholder, template.id, context);
    if (!value) {
      return null;
    }
    resolved[placeholder] = value;
  }
  for (const placeholder of required.filter(isPronoun)) {
    // Pronouns follow the template's main subject; with no pronouns recorded the wording stays neutral.
    const subjectName = PRONOUN_SUBJECTS.map((entry) => resolved[entry]).find(Boolean);
    if (!subjectName) {
      return null;
    }
    const lowered = subjectName.toLowerCase();
    const profile = context.profiles.find(
      (entry) => entry.name.toLowerCase() === lowered || entry.nicknames.some((nickname) => nickname.toLowerCase() === lowered),
    );
    resolved[placeholder] = PRONOUN_FORMS[placeholder]![profile?.pronouns ?? 'they']!;
  }

  const text = template.template.replace(PLACEHOLDER_PATTERN, (_, key: string) => resolved[key] ?? `{${key}}`);
  if (/\{[a-z0-9_]+\}/.test(text)) {
    return null;
  }
  if (promptInvolvesProtectedSubject(context.profiles, text)) {
    return null;
  }
  if (excludedByHousehold(text, context.profiles)) {
    return null;
  }
  return {
    id: template.id,
    template: template.template,
    text,
    placeholders: resolved,
  };
}

export function previewPrompts(
  templates: PromptTemplate[],
  context: PersonalisationContext,
): ResolvedPrompt[] {
  return templates
    .map((template) => resolveTemplate(template, context))
    .filter((prompt): prompt is ResolvedPrompt => prompt !== null);
}

export const builtinPromptTemplates: PromptTemplate[] = [
  {
    id: 'starter-prompt-1',
    template: 'Write a formal complaint from {pet} to {owner}.',
    contentRating: 'all-ages',
    tags: ['personalised-humour'],
  },
  {
    id: 'starter-prompt-2',
    template: 'Explain why {household_member} has been banned from a supermarket.',
    contentRating: 'family-unfiltered',
    tags: ['personalised-humour', 'embarrassment'],
  },
  {
    id: 'starter-prompt-3',
    template: 'Write an apology from {pet} for something {they} did in the garden.',
    contentRating: 'all-ages',
    tags: ['personalised-humour'],
  },
  {
    id: 'starter-prompt-4',
    template: 'Invent a ridiculous new hobby for {household_member}.',
    contentRating: 'all-ages',
    tags: ['personalised-humour'],
  },
];
