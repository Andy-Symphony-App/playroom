import { mapOpenTdbQuestion, OpenTdbClient } from '../packages/content/src/opentdb.ts';

const client = new OpenTdbClient();
const questions = await client.fetchQuestions({ amount: 1, difficulty: 'easy', type: 'multiple' });
const question = questions[0];
if (!question) {
  throw new Error('Open Trivia DB returned no questions.');
}

const mapped = mapOpenTdbQuestion(question, 'smoke-1');
console.log(
  JSON.stringify(
    {
      count: questions.length,
      category: mapped.category,
      difficulty: mapped.difficulty,
      type: mapped.payload.format,
      hasQuestion: Boolean(mapped.payload.prompt),
      attribution: mapped.attribution,
      license: mapped.license,
    },
    null,
    2,
  ),
);
