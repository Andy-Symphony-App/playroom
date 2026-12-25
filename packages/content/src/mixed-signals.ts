import {
  CONTENT_TAGS,
  MIXED_SIGNALS_CATEGORIES,
  MIXED_SIGNALS_CATEGORY_LABELS,
  REVIEW_STATUSES,
  type MixedSignalsCategory,
} from '@playroom/shared';
import {
  isProtectedProfile,
  profileAllowsPersonalisation,
  promptInvolvesProtectedSubject,
  resolveRelationshipPlaceholder,
  topicIsExcluded,
  type HouseholdProfile,
  type HouseholdRelationship,
} from '@playroom/household';
import { z } from 'zod';
import { createDedupeHash } from './hash.js';
import { contentAllowed, type ContentPreferences } from './preferences.js';
import type { ContentItem } from './schemas.js';

export const MIXED_SIGNALS_CONTENT_TYPE = 'mixed-signals-round';

export const MIXED_SIGNALS_ACCESSIBILITY_TAGS = [
  'seated-friendly',
  'verbal-only',
  'physical-gesture',
  'facial-expression',
  'calm-pace',
] as const;

export type MixedSignalsAccessibilityTag = (typeof MIXED_SIGNALS_ACCESSIBILITY_TAGS)[number];

const text = (max: number) => z.string().trim().min(1).max(max);
const cleanText = (max: number) =>
  text(max).refine(
    (value) => !/(?:https?:\/\/|www\.)/iu.test(value),
    'External links are not permitted in Mixed Signals scenarios or agendas.',
  );

const UNSAFE_CHALLENGE_PATTERN =
  /\b(?:throw\s+(?:your\s+)?phone|toss\s+(?:your\s+)?device|kiss\s+|hug\s+someone|touch\s+another\s+player|wrestle|sprint\s+across|medical\s+history|prescription\s+medication)\b/iu;

export const mixedSignalsEvaluationRuleSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('option-wins'),
    optionId: text(80),
    allowTie: z.boolean().optional(),
  }),
  z.strictObject({
    type: z.literal('any-option-wins'),
    optionIds: z.array(text(80)).min(2).max(6),
    allowTie: z.boolean().optional(),
  }),
  z.strictObject({
    type: z.literal('option-min-votes'),
    optionId: text(80),
    minVotes: z.number().int().min(1).max(12),
  }),
  z.strictObject({
    type: z.literal('option-max-votes'),
    optionId: text(80),
    maxVotes: z.number().int().min(0).max(12),
  }),
  z.strictObject({
    type: z.literal('option-second-or-better'),
    optionId: text(80),
  }),
  z.strictObject({
    type: z.literal('min-distinct-options'),
    minOptions: z.number().int().min(2).max(8),
  }),
  z.strictObject({
    type: z.literal('close-margin'),
    maxLead: z.number().int().min(0).max(6),
  }),
  z.strictObject({
    type: z.literal('clear-winner'),
    minLead: z.number().int().min(1).max(8),
  }),
  z.strictObject({
    type: z.literal('self-min-votes'),
    minVotes: z.number().int().min(1).max(12),
  }),
  z.strictObject({
    type: z.literal('self-max-votes'),
    maxVotes: z.number().int().min(0).max(12),
  }),
  z.strictObject({
    type: z.literal('any-player-min-votes'),
    minVotes: z.number().int().min(2).max(12),
  }),
]);

export type MixedSignalsEvaluationRule = z.infer<typeof mixedSignalsEvaluationRuleSchema>;

export const mixedSignalsDecisionOptionSchema = z.strictObject({
  id: text(80),
  label: cleanText(180),
  fallbackLabel: cleanText(180).optional(),
});

export const mixedSignalsDecisionSchema = z.strictObject({
  prompt: cleanText(260),
  fallbackPrompt: cleanText(260).optional(),
  kind: z.enum(['options', 'player-nomination']),
  options: z.array(mixedSignalsDecisionOptionSchema).max(8),
  allowAbstain: z.boolean(),
  tieHandling: z.enum(['shared-top', 'strict-plurality']),
});

export type MixedSignalsDecisionConfig = z.infer<typeof mixedSignalsDecisionSchema>;

export const mixedSignalsAgendaSchema = z.strictObject({
  id: text(80),
  title: cleanText(100),
  description: cleanText(360),
  fallbackDescription: cleanText(360).optional(),
  accessibleAlternative: cleanText(360).optional(),
  physical: z.boolean().optional(),
  conflictGroup: text(60).optional(),
  rule: mixedSignalsEvaluationRuleSchema.optional(),
});

export type MixedSignalsAgendaDefinition = z.infer<typeof mixedSignalsAgendaSchema>;

const PLACEHOLDER_REGEX = /\{([a-z0-9_]+)\}/gu;

function hasPlaceholders(value: string): boolean {
  PLACEHOLDER_REGEX.lastIndex = 0;
  return PLACEHOLDER_REGEX.test(value);
}

function normalise(value: string): string {
  return value.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu, ' ');
}

const rawMixedSignalsPackSchema = z
  .strictObject({
    id: text(120),
    title: cleanText(140),
    roundCategory: z.enum(MIXED_SIGNALS_CATEGORIES),
    publicScenario: cleanText(600),
    fallbackScenario: cleanText(600).optional(),
    publicInstructions: cleanText(420),
    fictionalNotice: z.boolean(),
    minPlayers: z.number().int().min(4).max(12),
    maxPlayers: z.number().int().min(4).max(12),
    verificationMethod: z.enum(['automatic', 'participant']),
    decision: mixedSignalsDecisionSchema.optional(),
    agendas: z.array(mixedSignalsAgendaSchema).min(4).max(20),
    rating: z.enum(['all-ages', 'family-unfiltered', 'after-dark']),
    tags: z.array(z.enum(CONTENT_TAGS)).max(9),
    personalisationMode: z.enum(['none', 'optional', 'household']),
    accessibilityTags: z.array(z.enum(MIXED_SIGNALS_ACCESSIBILITY_TAGS)).min(1).max(5),
    requiresPhysical: z.boolean(),
    preparationSeconds: z.number().int().min(5).max(60),
    challengeSeconds: z.number().int().min(20).max(300),
    deductionSeconds: z.number().int().min(15).max(120),
    reviewStatus: z.enum(REVIEW_STATUSES),
  })
  .superRefine((pack, context) => {
    if (pack.maxPlayers < pack.minPlayers) {
      context.addIssue({
        code: 'custom',
        path: ['maxPlayers'],
        message: 'maxPlayers must be greater than or equal to minPlayers.',
      });
    }
    if (pack.agendas.length < pack.maxPlayers) {
      context.addIssue({
        code: 'custom',
        path: ['agendas'],
        message: `Round must provide at least ${pack.maxPlayers} distinct agendas to support ${pack.maxPlayers} players.`,
      });
    }

    const ids = new Set<string>();
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const [index, agenda] of pack.agendas.entries()) {
      if (ids.has(agenda.id)) {
        context.addIssue({ code: 'custom', path: ['agendas', index, 'id'], message: 'Duplicate agenda ID.' });
      }
      ids.add(agenda.id);
      const normTitle = normalise(agenda.title);
      if (titles.has(normTitle)) {
        context.addIssue({ code: 'custom', path: ['agendas', index, 'title'], message: 'Each agenda needs a distinct title.' });
      }
      titles.add(normTitle);
      const normDesc = normalise(agenda.description);
      if (descriptions.has(normDesc)) {
        context.addIssue({
          code: 'custom',
          path: ['agendas', index, 'description'],
          message: 'Each agenda needs a distinct objective description.',
        });
      }
      descriptions.add(normDesc);

      if (UNSAFE_CHALLENGE_PATTERN.test(agenda.description)) {
        context.addIssue({
          code: 'custom',
          path: ['agendas', index, 'description'],
          message: 'Agenda contains unsafe physical, contact, or sensitive medical instructions.',
        });
      }

      if (agenda.physical && !agenda.accessibleAlternative) {
        context.addIssue({
          code: 'custom',
          path: ['agendas', index, 'accessibleAlternative'],
          message: 'Physical or gesture agendas must provide a seated/non-physical accessibleAlternative.',
        });
      }

      if (pack.personalisationMode === 'optional' && hasPlaceholders(agenda.description) && !agenda.fallbackDescription) {
        context.addIssue({
          code: 'custom',
          path: ['agendas', index, 'fallbackDescription'],
          message: 'Optional personalised agendas with placeholders must include fallbackDescription.',
        });
      }
    }

    if (UNSAFE_CHALLENGE_PATTERN.test(pack.publicScenario) || UNSAFE_CHALLENGE_PATTERN.test(pack.publicInstructions)) {
      context.addIssue({
        code: 'custom',
        path: ['publicScenario'],
        message: 'Scenario contains unsafe physical, contact, or sensitive instructions.',
      });
    }

    if (pack.roundCategory === 'family-chaos' && !pack.fictionalNotice) {
      context.addIssue({
        code: 'custom',
        path: ['fictionalNotice'],
        message: 'Family Chaos scenarios must enable fictionalNotice so jokes are framed as fictional.',
      });
    }

    if (pack.personalisationMode !== 'none' && pack.tags.includes('explicit-sexual')) {
      context.addIssue({
        code: 'custom',
        path: ['tags'],
        message: 'Sexually explicit personalised scenarios involving identifiable household members are forbidden.',
      });
    }

    if (pack.personalisationMode === 'optional' && hasPlaceholders(pack.publicScenario) && !pack.fallbackScenario) {
      context.addIssue({
        code: 'custom',
        path: ['fallbackScenario'],
        message: 'Optional personalised scenarios with placeholders must include fallbackScenario.',
      });
    }

    if (pack.verificationMethod === 'automatic') {
      if (!pack.decision) {
        context.addIssue({
          code: 'custom',
          path: ['decision'],
          message: 'Automatic verification rounds require a public decision configuration.',
        });
      } else {
        const optionIds = new Set(pack.decision.options.map((opt) => opt.id));
        if (pack.decision.kind === 'options' && pack.decision.options.length < 3) {
          context.addIssue({
            code: 'custom',
            path: ['decision', 'options'],
            message: 'Options ballots must provide at least 3 distinct choices.',
          });
        }
        if (pack.decision.kind === 'options' && optionIds.size !== pack.decision.options.length) {
          context.addIssue({
            code: 'custom',
            path: ['decision', 'options'],
            message: 'Decision option IDs must be unique.',
          });
        }

        let strictPluralityWinners = 0;
        for (const [index, agenda] of pack.agendas.entries()) {
          if (!agenda.rule) {
            context.addIssue({
              code: 'custom',
              path: ['agendas', index, 'rule'],
              message: 'Every agenda in an automatic verification round must define an evaluation rule.',
            });
            continue;
          }
          const rule = agenda.rule;
          if (pack.decision.kind === 'options') {
            if (
              (rule.type === 'option-wins' ||
                rule.type === 'option-min-votes' ||
                rule.type === 'option-max-votes' ||
                rule.type === 'option-second-or-better') &&
              !optionIds.has(rule.optionId)
            ) {
              context.addIssue({
                code: 'custom',
                path: ['agendas', index, 'rule'],
                message: `Rule references unknown decision option "${rule.optionId}".`,
              });
            }
            if (rule.type === 'any-option-wins' && rule.optionIds.some((id) => !optionIds.has(id))) {
              context.addIssue({
                code: 'custom',
                path: ['agendas', index, 'rule'],
                message: 'Rule references an unknown decision option in optionIds.',
              });
            }
            if (rule.type === 'min-distinct-options' && rule.minOptions > Math.min(pack.minPlayers, pack.decision.options.length)) {
              context.addIssue({
                code: 'custom',
                path: ['agendas', index, 'rule'],
                message: 'minOptions cannot exceed minPlayers or option count.',
              });
            }
            if (rule.type === 'option-min-votes' && rule.minVotes > pack.minPlayers) {
              context.addIssue({
                code: 'custom',
                path: ['agendas', index, 'rule'],
                message: 'minVotes cannot exceed minPlayers.',
              });
            }
            if (rule.type === 'option-wins' && !rule.allowTie) {
              strictPluralityWinners += 1;
            }
          } else {
            if (
              rule.type !== 'self-min-votes' &&
              rule.type !== 'self-max-votes' &&
              rule.type !== 'any-player-min-votes' &&
              rule.type !== 'min-distinct-options' &&
              rule.type !== 'close-margin' &&
              rule.type !== 'clear-winner'
            ) {
              context.addIssue({
                code: 'custom',
                path: ['agendas', index, 'rule'],
                message: `Rule type "${rule.type}" is not compatible with player-nomination decisions.`,
              });
            }
          }
        }
        if (pack.decision.kind === 'options' && strictPluralityWinners > pack.decision.options.length * 2) {
          context.addIssue({
            code: 'custom',
            path: ['agendas'],
            message: 'Too many agendas require exclusive outright plurality wins, creating excessive imbalance.',
          });
        }
      }
    }
  });

export type MixedSignalsPack = z.infer<typeof rawMixedSignalsPackSchema>;

export const mixedSignalsPackSchema = rawMixedSignalsPackSchema;

export function mixedSignalsCategoryLabel(category: MixedSignalsCategory): string {
  return MIXED_SIGNALS_CATEGORY_LABELS[category];
}

export function mixedSignalsRowFields(item: ContentItem) {
  return {
    id: item.id,
    rating: item.contentRating,
    tags: item.tags,
    reviewStatus: item.reviewStatus,
  };
}

export function mixedSignalsStoredFields(payload: Record<string, unknown>) {
  const { id: _id, rating: _rating, tags: _tags, reviewStatus: _reviewStatus, ...rest } = payload;
  return rest;
}

export function mixedSignalsDedupeHash(pack: MixedSignalsPack): string {
  return createDedupeHash([
    MIXED_SIGNALS_CONTENT_TYPE,
    pack.roundCategory,
    normalise(pack.publicScenario),
  ]);
}

export function mixedSignalsContentItem(
  pack: MixedSignalsPack,
  provenance: 'playroom' | 'operator' = 'playroom',
): ContentItem {
  const valid = mixedSignalsPackSchema.parse(pack);
  return {
    id: valid.id,
    contentType: MIXED_SIGNALS_CONTENT_TYPE,
    category: mixedSignalsCategoryLabel(valid.roundCategory),
    difficulty: null,
    language: 'en',
    regionalRelevance: 'uk',
    contentRating: valid.rating,
    tags: valid.tags,
    provider: provenance,
    attribution: provenance === 'playroom' ? 'Playroom Mixed Signals' : 'Operator-authored Mixed Signals',
    license: provenance === 'playroom' ? 'Playroom original' : 'Operator-provided',
    enabled: valid.reviewStatus !== 'disabled',
    flagged: valid.reviewStatus === 'flagged',
    usageCount: 0,
    lastPlayedAt: null,
    dedupeHash: mixedSignalsDedupeHash(valid),
    reviewStatus: valid.reviewStatus,
    quizTags: [valid.roundCategory, ...valid.accessibilityTags],
    payload: valid,
  };
}

export interface MixedSignalsPersonalisationInput {
  players: Array<{ id?: string; displayName: string; householdProfileId: string | null }>;
  profiles: HouseholdProfile[];
  relationships: HouseholdRelationship[];
  preferences: ContentPreferences;
  personalisationEnabled: boolean;
  subjectUsageCounts?: Record<string, number>;
}

export interface ResolvedMixedSignalsPack {
  pack: MixedSignalsPack;
  publicScenario: string;
  decisionPrompt: string | null;
  decisionOptions: Array<{ id: string; label: string }>;
  agendas: MixedSignalsAgendaDefinition[];
  referencedSubjectIds: string[];
  usedFallback: boolean;
}

function pickBalanced<T extends { id: string }>(
  items: T[],
  seed: string,
  usageCounts: Record<string, number>,
  excludeIds: Set<string> = new Set(),
): T | null {
  const pool = items.filter((item) => !excludeIds.has(item.id));
  if (pool.length === 0) return null;
  const sorted = [...pool].sort((a, b) => {
    const diff = (usageCounts[a.id] ?? 0) - (usageCounts[b.id] ?? 0);
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });
  const minUsage = usageCounts[sorted[0]!.id] ?? 0;
  const leastUsed = sorted.filter((item) => (usageCounts[item.id] ?? 0) === minUsage);
  let hash = 0;
  for (const ch of seed) {
    hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  }
  return leastUsed[hash % leastUsed.length] ?? null;
}

function containsExcludedTopic(text: string, profiles: HouseholdProfile[]): boolean {
  const lower = normalise(text);
  return profiles.some((profile) =>
    profile.excludedTopics.some((topic) => {
      const clean = normalise(topic);
      return clean !== '' && topicIsExcluded(profile, topic) && lower.includes(clean);
    }),
  );
}

export function resolveMixedSignalsPackForHousehold(
  pack: MixedSignalsPack,
  input: MixedSignalsPersonalisationInput,
): ResolvedMixedSignalsPack | null {
  const item = mixedSignalsContentItem(pack, 'playroom');
  if (!contentAllowed(item, input.preferences)) {
    return null;
  }

  const usage = input.subjectUsageCounts ?? {};
  const consentingPeople = input.profiles.filter(
    (profile) => profile.kind === 'person' && profileAllowsPersonalisation(profile),
  );
  const consentingPets = input.profiles.filter(
    (profile) => profile.kind === 'pet' && profileAllowsPersonalisation(profile),
  );
  const guests = input.players.filter((player) => !player.householdProfileId);

  const canAttemptPersonalisation =
    input.personalisationEnabled &&
    pack.personalisationMode !== 'none' &&
    (consentingPeople.length > 0 || consentingPets.length > 0);

  if (pack.personalisationMode === 'household' && !canAttemptPersonalisation) {
    return null;
  }

  const allTemplateStrings = [
    pack.publicScenario,
    pack.decision?.prompt ?? '',
    ...(pack.decision?.options.map((opt) => opt.label) ?? []),
    ...pack.agendas.map((ag) => ag.description),
  ];
  const neededPlaceholders = new Set<string>();
  for (const str of allTemplateStrings) {
    for (const match of str.matchAll(PLACEHOLDER_REGEX)) {
      if (match[1]) neededPlaceholders.add(match[1]);
    }
  }

  if (neededPlaceholders.size > 0 && canAttemptPersonalisation) {
    const referencedIds = new Set<string>();
    const subject = pickBalanced(consentingPeople, `${pack.id}:subject`, usage);
    const secondPerson = pickBalanced(
      consentingPeople,
      `${pack.id}:person2`,
      usage,
      subject ? new Set([subject.id]) : new Set(),
    );
    const pet = pickBalanced(consentingPets, `${pack.id}:pet`, usage);
    const hobbySource =
      consentingPeople.find((p) => p.hobbies.length > 0 && p.id === subject?.id) ??
      consentingPeople.find((p) => p.hobbies.length > 0) ??
      null;
    const habitSource =
      consentingPeople.find((p) => p.habits.length > 0 && p.id === subject?.id) ??
      consentingPeople.find((p) => p.habits.length > 0) ??
      null;
    const sayingSource =
      consentingPeople.find((p) => p.favouriteSayings.length > 0 && p.id === subject?.id) ??
      consentingPeople.find((p) => p.favouriteSayings.length > 0) ??
      null;
    const jokeSource =
      consentingPeople.find((p) => p.runningJokes.length > 0 && p.id === subject?.id) ??
      consentingPeople.find((p) => p.runningJokes.length > 0) ??
      null;

    const values: Record<string, string | null> = {
      household_member: subject?.name ?? null,
      person: subject?.name ?? null,
      person1: subject?.name ?? null,
      person2: secondPerson?.name ?? null,
      nickname: subject?.nicknames[0] ?? subject?.name ?? null,
      pet: pet?.name ?? null,
      owner: pet
        ? resolveRelationshipPlaceholder('owner', pet, input.profiles, input.relationships)?.name ?? subject?.name ?? null
        : null,
      parent: subject
        ? resolveRelationshipPlaceholder('parent', subject, input.profiles, input.relationships)?.name ?? null
        : null,
      sibling: subject
        ? resolveRelationshipPlaceholder('sibling', subject, input.profiles, input.relationships)?.name ?? null
        : null,
      partner: subject
        ? resolveRelationshipPlaceholder('partner', subject, input.profiles, input.relationships)?.name ?? null
        : null,
      friend: subject
        ? resolveRelationshipPlaceholder('friend', subject, input.profiles, input.relationships)?.name ??
          guests[0]?.displayName ??
          secondPerson?.name ??
          null
        : null,
      guest: guests[0]?.displayName ?? secondPerson?.name ?? subject?.name ?? null,
      hobby: hobbySource?.hobbies[0] ?? null,
      habit: habitSource?.habits[0] ?? null,
      catchphrase: sayingSource?.favouriteSayings[0] ?? null,
      saying: sayingSource?.favouriteSayings[0] ?? null,
      running_joke: jokeSource?.runningJokes[0] ?? null,
      player: input.players[0]?.displayName ?? subject?.name ?? null,
    };

    const allResolved = [...neededPlaceholders].every((key) => Boolean(values[key]?.trim()));
    if (allResolved) {
      if (subject) referencedIds.add(subject.id);
      if (secondPerson && neededPlaceholders.has('person2')) referencedIds.add(secondPerson.id);
      if (pet && neededPlaceholders.has('pet')) referencedIds.add(pet.id);
      if (hobbySource && neededPlaceholders.has('hobby')) referencedIds.add(hobbySource.id);
      if (habitSource && neededPlaceholders.has('habit')) referencedIds.add(habitSource.id);
      if (sayingSource && (neededPlaceholders.has('catchphrase') || neededPlaceholders.has('saying'))) {
        referencedIds.add(sayingSource.id);
      }
      if (jokeSource && neededPlaceholders.has('running_joke')) referencedIds.add(jokeSource.id);

      const referencedProfiles = input.profiles.filter((profile) => referencedIds.has(profile.id));
      if (referencedProfiles.some(isProtectedProfile) && pack.rating !== 'all-ages') {
        if (pack.personalisationMode === 'household') return null;
      } else {
        const sub = (template: string) =>
          template.replace(PLACEHOLDER_REGEX, (_, key: string) => values[key] ?? '');
        const resolvedScenario = sub(pack.publicScenario);
        const resolvedDecisionPrompt = pack.decision ? sub(pack.decision.prompt) : null;
        const resolvedDecisionOptions = pack.decision
          ? pack.decision.options.map((opt) => ({ id: opt.id, label: sub(opt.label) }))
          : [];
        const resolvedAgendas = pack.agendas.map((ag) => ({
          ...ag,
          description: sub(ag.description),
        }));
        const combinedText = [
          resolvedScenario,
          resolvedDecisionPrompt ?? '',
          ...resolvedDecisionOptions.map((o) => o.label),
          ...resolvedAgendas.map((a) => a.description),
        ].join(' ');

        if (
          !containsExcludedTopic(combinedText, input.profiles) &&
          !promptInvolvesProtectedSubject(input.profiles, combinedText)
        ) {
          return {
            pack,
            publicScenario: resolvedScenario,
            decisionPrompt: resolvedDecisionPrompt,
            decisionOptions: resolvedDecisionOptions,
            agendas: resolvedAgendas,
            referencedSubjectIds: [...referencedIds],
            usedFallback: false,
          };
        }
        if (pack.personalisationMode === 'household') {
          return null;
        }
      }
    } else if (pack.personalisationMode === 'household') {
      return null;
    }
  }

  // Fallback / non-personalised resolution
  const fallbackScenario = hasPlaceholders(pack.publicScenario) ? pack.fallbackScenario : pack.publicScenario;
  if (!fallbackScenario || hasPlaceholders(fallbackScenario)) {
    return null;
  }
  const fallbackDecisionPrompt = pack.decision
    ? hasPlaceholders(pack.decision.prompt)
      ? pack.decision.fallbackPrompt ?? null
      : pack.decision.prompt
    : null;
  if (pack.decision && (!fallbackDecisionPrompt || hasPlaceholders(fallbackDecisionPrompt))) {
    return null;
  }
  const fallbackOptions = pack.decision
    ? pack.decision.options.map((opt) => ({
        id: opt.id,
        label: hasPlaceholders(opt.label) ? opt.fallbackLabel ?? '' : opt.label,
      }))
    : [];
  if (fallbackOptions.some((opt) => !opt.label || hasPlaceholders(opt.label))) {
    return null;
  }
  const fallbackAgendas: MixedSignalsAgendaDefinition[] = [];
  for (const ag of pack.agendas) {
    const desc = hasPlaceholders(ag.description) ? ag.fallbackDescription : ag.description;
    if (!desc || hasPlaceholders(desc)) {
      return null;
    }
    fallbackAgendas.push({ ...ag, description: desc });
  }

  const combinedFallbackText = [
    fallbackScenario,
    fallbackDecisionPrompt ?? '',
    ...fallbackOptions.map((o) => o.label),
    ...fallbackAgendas.map((a) => a.description),
  ].join(' ');

  if (
    containsExcludedTopic(combinedFallbackText, input.profiles) ||
    promptInvolvesProtectedSubject(input.profiles, combinedFallbackText)
  ) {
    return null;
  }

  return {
    pack,
    publicScenario: fallbackScenario,
    decisionPrompt: fallbackDecisionPrompt,
    decisionOptions: fallbackOptions,
    agendas: fallbackAgendas,
    referencedSubjectIds: [],
    usedFallback: neededPlaceholders.size > 0,
  };
}
