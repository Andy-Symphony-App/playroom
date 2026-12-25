import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { playroomQuizItems, starterPackItems } from '../packages/content/src/index.ts';
import { allocateWordBank, createRng, defaultWordMischiefConfig, listEligiblePrompts, WORD_MISCHIEF_GENERIC_PROMPTS, WORD_MISCHIEF_TEMPLATES, WORD_MISCHIEF_VOCABULARY } from '../games/word-mischief/src/index.ts';
import { describeReservation, reserveQuestions } from '../games/shake-it/src/select.ts';

const outDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../playtest-output/phase53-audit-2026-12-24');
mkdirSync(outDir, { recursive: true });

const trivia = [...starterPackItems.filter((item) => item.contentType === 'trivia-question'), ...playroomQuizItems];
const seen = new Set();
const unique = trivia.filter((item) => {
  if (seen.has(item.dedupeHash)) return false;
  seen.add(item.dedupeHash);
  return true;
});
const selectable = unique.filter((item) => item.enabled && item.reviewStatus === 'approved' && !item.flagged).map((item) => ({
  id: item.id,
  category: item.category,
  difficulty: item.difficulty,
  prompt: String(item.payload.prompt ?? ''),
  format: item.payload.format === 'boolean' ? 'boolean' : 'multiple',
  choices: Array.isArray(item.payload.choices) ? item.payload.choices.map(String) : [],
  correctAnswer: String(item.payload.correctAnswer ?? ''),
  explanation: typeof item.payload.explanation === 'string' ? item.payload.explanation : undefined,
  quizTags: item.quizTags,
}));

const familyRuns = Array.from({ length: 5 }, (_, index) => {
  const reserved = reserveQuestions(selectable, 10, `audit-${index}`, {
    quantity: 10,
    seed: `audit-${index}`,
    packId: 'family-quiz',
    difficulty: 'mixed',
    questionFormat: 'mixed',
  });
  return { seed: `audit-${index}`, questions: reserved.map((question) => question.id), distribution: describeReservation(reserved) };
});

const profiles = ['Riley', 'Morgan', 'Crumpet'].map((name, index) => ({
  id: `fixture-${index}`, name, kind: index === 2 ? 'pet' : 'person', ageClassification: 'adult',
  nicknames: [], hobbies: ['baking'], habits: ['collecting mugs'], favouriteSayings: [], runningJokes: [],
  personality: [], privateNotes: '', customVocabulary: [], excludedTopics: [], personalisationConsent: true,
}));
const promptSource = new Map([...WORD_MISCHIEF_GENERIC_PROMPTS, ...WORD_MISCHIEF_TEMPLATES].map((prompt) => [prompt.id, prompt]));
const samplePrompts = ['all-ages', 'family-unfiltered'].flatMap((profileId) => {
  const preferences = { profileId, customTags: [] };
  const eligible = listEligiblePrompts({
    config: defaultWordMischiefConfig, preferences, profiles, relationships: [],
    players: [{ displayName: 'Riley', householdProfileId: 'fixture-0' }],
    customPrompts: [], customVocabulary: [], usedIds: new Set(), skippedIds: [],
    random: createRng(`prompt-samples:${profileId}`),
  });
  const sample = [...eligible.filter((entry) => entry.personalised).slice(0, 5), ...eligible.filter((entry) => !entry.personalised).slice(0, 5)];
  return sample.map((prompt, index) => {
    const seed = `sample-${profileId}-${index}`;
    return {
      id: prompt.id, prompt: prompt.text, personalised: prompt.personalised, profileId,
      category: promptSource.get(prompt.id)?.category ?? null,
      contentRating: promptSource.get(prompt.id)?.contentRating ?? null,
      tiles: allocateWordBank({
        playerId: 'sample', roundId: prompt.id, seed, allowance: 65, preferences,
        householdNames: index % 2 === 0 ? profiles.map((profile) => profile.name) : [],
        customVocabulary: [], promptText: prompt.text,
      }, createRng(seed)).map((tile) => tile.value),
    };
  });
});

const byDifficulty = {};
const byCategory = {};
const duplicateGroups = new Map();
for (const item of trivia) {
  const prompt = String(item.payload.prompt).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const group = duplicateGroups.get(prompt) ?? [];
  group.push(item);
  duplicateGroups.set(prompt, group);
}
for (const item of selectable) {
  byDifficulty[item.difficulty] = (byDifficulty[item.difficulty] ?? 0) + 1;
  byCategory[item.category] = (byCategory[item.category] ?? 0) + 1;
}

writeFileSync(path.join(outDir, 'quiz-questions.json'), JSON.stringify(trivia, null, 2));
const starterPrompts = starterPackItems.filter((item) => item.contentType === 'creative-writing-prompt');
const withPromptReview = (prompt) => ({ ...prompt, source: 'Playroom original', reviewStatus: 'approved' });
writeFileSync(
  path.join(outDir, 'word-mischief-prompts.json'),
  JSON.stringify({
    generic: WORD_MISCHIEF_GENERIC_PROMPTS.map(withPromptReview),
    templates: WORD_MISCHIEF_TEMPLATES.map(withPromptReview),
    starterTemplates: starterPrompts,
  }, null, 2),
);
writeFileSync(path.join(outDir, 'vocabulary.json'), JSON.stringify(WORD_MISCHIEF_VOCABULARY, null, 2));
writeFileSync(path.join(outDir, 'family-quiz-distributions.json'), JSON.stringify(familyRuns, null, 2));
writeFileSync(path.join(outDir, 'sample-prompts-and-banks.json'), JSON.stringify(samplePrompts, null, 2));
writeFileSync(
  path.join(outDir, 'AUDIT.md'),
  [
    '# Phase 5.3 content audit',
    '',
    'This export lists the original source libraries, not private household or imported content.',
    'Difficulty and approval are editorial designations, not independent factual verification.',
    'Imported Open Trivia DB questions, if any, stay pending review until an operator approves them.',
    '',
    `- Playroom original quiz questions: ${playroomQuizItems.length}`,
    `- Starter trivia questions: ${trivia.length - playroomQuizItems.length}`,
    `- Approved unique questions after content hash deduplication: ${selectable.length}`,
    `- Approved questions with an explanation: ${selectable.filter((item) => item.explanation).length}`,
    `- Difficulty counts: ${JSON.stringify(byDifficulty)}`,
    `- Category counts: ${JSON.stringify(byCategory)}`,
    `- Word Mischief generic prompts: ${WORD_MISCHIEF_GENERIC_PROMPTS.length}`,
    `- Word Mischief templates: ${WORD_MISCHIEF_TEMPLATES.length}`,
    `- Earlier starter templates: ${starterPrompts.length}`,
    `- Vocabulary items: ${WORD_MISCHIEF_VOCABULARY.length}`,
    '',
    'Known audit findings: the former subjective goldfish-name question was replaced in the built-in starter; basic shapes and animals now use the children tier. Choice quality and source verification remain separate editorial checks. Operator-disabled items stay excluded after restart.',
    '',
    'Repeated question wording in source rows (includes duplicates rejected at seeding):',
    ...[...duplicateGroups.values()].filter((group) => group.length > 1).map((group) =>
      `- ${group[0].payload.prompt} (${group.map((entry) => `${entry.id}: ${entry.difficulty}, ${entry.payload.correctAnswer}`).join('; ')})`,
    ),
    '',
    'Automated tests cannot establish whether a Word Mischief answer is funny.',
    '',
  ].join('\n'),
);

console.log(`Wrote audit files to ${outDir}`);
