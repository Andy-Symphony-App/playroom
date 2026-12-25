// Exports the Word Mischief prompt and vocabulary libraries for independent review.
// Usage: pnpm export:word-mischief [--db data/playroom.sqlite] [--out playtest-output/word-mischief-library]
// The optional database is opened read-only to add usage history and flag user-created prompts.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import {
  ALLOCATION_MIXES,
  answerLengthFor,
  auditWordMischiefPrompt,
  detectPromptTags,
  WORD_MISCHIEF_LIBRARY,
  WORD_MISCHIEF_VOCABULARY,
} from '../games/word-mischief/src/index.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argument = (name: string) => {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
};
const dbPath = argument('--db');
const outDir = path.resolve(root, argument('--out') ?? 'playtest-output/word-mischief-library');
mkdirSync(outDir, { recursive: true });

interface UsageRow { id: string; usage_count: number; last_played_at: number | null; enabled: number; flagged: number }
const usage = new Map<string, UsageRow>();
let userPrompts: Array<Record<string, unknown>> = [];
let userVocabulary: Array<Record<string, unknown>> = [];
if (dbPath) {
  const db = new DatabaseSync(path.resolve(root, dbPath), { readOnly: true });
  for (const row of db.prepare(`SELECT id, usage_count, last_played_at, enabled, flagged FROM content_items WHERE content_type = 'creative-writing-prompt'`).all() as unknown as UsageRow[]) {
    usage.set(row.id, row);
  }
  userPrompts = (db.prepare('SELECT id, template, content_rating, tags_json, enabled FROM custom_prompts').all() as Array<Record<string, unknown>>).map((row) => {
    const tags = JSON.parse(String(row.tags_json)) as never[];
    const audit = auditWordMischiefPrompt({ text: String(row.template), contentRating: row.content_rating as never, tags });
    return { id: row.id, text: row.template, contentRating: row.content_rating, tags, enabled: Boolean(row.enabled), ...audit };
  });
  userVocabulary = (db.prepare('SELECT id, term FROM custom_vocabulary').all() as Array<Record<string, unknown>>).map((row) => ({
    id: row.id,
    term: row.term,
    detectedTags: detectPromptTags(String(row.term)),
  }));
  db.close();
}

const prompts = WORD_MISCHIEF_LIBRARY.map((prompt) => {
  const row = usage.get(prompt.id);
  return {
    id: prompt.id,
    prompt: prompt.prompt,
    category: prompt.category,
    contentRating: prompt.contentRating,
    responseFormat: prompt.format ?? 'sentence',
    answerLength: prompt.answerLength ?? answerLengthFor(prompt.format),
    vocabularyThemes: prompt.vocabularyThemes ?? [],
    personalised: prompt.personalised,
    excludedTopicsMatched: prompt.topics ?? [],
    tags: prompt.tags,
    reviewStatus: prompt.playtested ? 'playtested' : 'editor-supplied, awaiting playtest',
    usage: row ? { usageCount: row.usage_count, lastPlayedAt: row.last_played_at, enabled: Boolean(row.enabled) } : null,
  };
});

const vocabulary = WORD_MISCHIEF_VOCABULARY.map((word) => ({
  value: word.value,
  category: word.category,
  rating: word.rating,
  tags: word.tags,
  themes: word.themes,
}));

const count = <T>(items: T[], key: (item: T) => string) =>
  items.reduce<Record<string, number>>((totals, item) => ({ ...totals, [key(item)]: (totals[key(item)] ?? 0) + 1 }), {});

const summary = {
  exportedAt: new Date().toISOString(),
  prompts: prompts.length,
  promptsByRating: count(prompts, (prompt) => prompt.contentRating),
  promptsByCategory: count(prompts, (prompt) => prompt.category ?? 'none'),
  promptsByLength: count(prompts, (prompt) => prompt.answerLength),
  vocabulary: vocabulary.length,
  vocabularyByRating: count(vocabulary, (word) => word.rating),
  vocabularyByCategory: count(vocabulary, (word) => word.category),
  allocationMixes: ALLOCATION_MIXES,
  userPromptsChecked: userPrompts.length,
  userPromptsFlagged: userPrompts.filter((prompt) => (prompt.issues as string[]).length > 0).length,
};

writeFileSync(path.join(outDir, 'word-mischief-prompts.json'), `${JSON.stringify(prompts, null, 2)}\n`);
writeFileSync(path.join(outDir, 'word-mischief-vocabulary.json'), `${JSON.stringify(vocabulary, null, 2)}\n`);
writeFileSync(path.join(outDir, 'word-mischief-summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
if (dbPath) {
  writeFileSync(path.join(outDir, 'word-mischief-user-content.json'), `${JSON.stringify({ prompts: userPrompts, vocabulary: userVocabulary }, null, 2)}\n`);
}

const lines = ['# Word Mischief prompt library', '', `Exported ${summary.exportedAt}. ${prompts.length} prompts. None are playtested yet.`, ''];
for (const [category, total] of Object.entries(summary.promptsByCategory)) {
  lines.push(`## ${category} (${total})`, '', '| Prompt | Rating | Format | Themes |', '| --- | --- | --- | --- |');
  for (const prompt of prompts.filter((entry) => (entry.category ?? 'none') === category)) {
    lines.push(`| ${prompt.prompt.replace(/\|/g, '\\|')} | ${prompt.contentRating} | ${prompt.responseFormat} | ${prompt.vocabularyThemes.join(', ')} |`);
  }
  lines.push('');
}
writeFileSync(path.join(outDir, 'word-mischief-prompts.md'), `${lines.join('\n')}\n`);

const vocabLines = ['# Word Mischief vocabulary', '', `${vocabulary.length} words.`, ''];
for (const rating of ['all-ages', 'family-unfiltered', 'after-dark'] as const) {
  vocabLines.push(`## ${rating}`, '');
  for (const [category] of Object.entries(summary.vocabularyByCategory)) {
    const words = vocabulary.filter((word) => word.rating === rating && word.category === category).map((word) => word.value);
    if (words.length) vocabLines.push(`- **${category}** (${words.length}): ${words.join(', ')}`);
  }
  vocabLines.push('');
}
writeFileSync(path.join(outDir, 'word-mischief-vocabulary.md'), `${vocabLines.join('\n')}\n`);

console.log(JSON.stringify({ outDir, ...summary, allocationMixes: undefined }, null, 2));
