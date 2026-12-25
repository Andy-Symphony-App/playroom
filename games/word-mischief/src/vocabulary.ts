export type WordCategory =
  | 'connector'
  | 'pronoun'
  | 'article'
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'phrase'
  | 'unusual';

export type WordRating = 'all-ages' | 'family-unfiltered' | 'after-dark';

export interface VocabularyWord {
  value: string;
  category: WordCategory;
  rating: WordRating;
}

function words(category: WordCategory, rating: WordRating, values: string[]): VocabularyWord[] {
  return values.map((value) => ({ value, category, rating }));
}

export const STARTER_VOCABULARY: VocabularyWord[] = [
  ...words('article', 'all-ages', ['a', 'an', 'the', 'some', 'any', 'every', 'this', 'that', 'these', 'those']),
  ...words('pronoun', 'all-ages', [
    'I', 'you', 'we', 'they', 'he', 'she', 'it', 'me', 'us', 'them', 'my', 'your', 'our', 'their', 'someone', 'nobody', 'everyone',
  ]),
  ...words('connector', 'all-ages', [
    'and', 'or', 'but', 'because', 'if', 'when', 'while', 'although', 'so', 'then', 'than', 'with', 'without', 'from', 'to',
    'of', 'in', 'on', 'at', 'for', 'about', 'into', 'over', 'under', 'after', 'before', 'until', 'despite', 'instead',
  ]),
  ...words('noun', 'all-ages', [
    'biscuit', 'kettle', 'umbrella', 'pigeon', 'ladder', 'cushion', 'teapot', 'sandwich', 'garden', 'cupboard', 'slipper',
    'postbox', 'bicycle', 'lantern', 'pickle', 'walrus', 'turnip', 'banjo', 'cactus', 'muffin', 'wardrobe',
    'toaster', 'hedgehog', 'pancake', 'lighthouse', 'accordion', 'cabbage', 'doormat', 'suitcase', 'thunder', 'whisper',
    'parade', 'riddle', 'moonbeam', 'teacup', 'goose', 'button', 'marble', 'hammock', 'pepper', 'onion', 'sausage',
    'custard', 'jelly', 'trifle', 'scone', 'crumpet', 'dumpling', 'picklejar', 'nightcap', 'scarecrow',
  ]),
  ...words('verb', 'all-ages', [
    'is', 'was', 'are', 'were', 'be', 'been', 'have', 'has', 'had', 'do', 'does', 'did', 'can', 'will', 'would',
    'go', 'goes', 'went', 'get', 'got', 'make', 'made', 'say', 'said', 'see', 'saw', 'come', 'came', 'take', 'took',
    'know', 'think', 'want', 'need', 'like', 'look', 'find', 'give', 'tell', 'work', 'call', 'try', 'ask', 'feel',
    'wobble', 'whisper', 'juggle', 'nibble', 'tumble', 'sprinkle', 'gallop', 'tiptoe', 'snore', 'giggle', 'bounce',
    'shuffle', 'drizzle', 'sparkle', 'mumble', 'tickle', 'haggle', 'ponder', 'scamper', 'bellow', 'glide', 'scribble',
    'unwrap', 'marinade', 'parade', 'applaud', 'vanish', 'invent', 'borrow', 'deliver',
  ]),
  ...words('adjective', 'all-ages', [
    'soggy', 'majestic', 'wonky', 'sparkly', 'grumpy', 'tiny', 'enormous', 'mysterious', 'buttery', 'crispy', 'sleepy',
    'brave', 'peculiar', 'velvet', 'rusty', 'cheerful', 'dramatic', 'invisible', 'ancient', 'fizzy', 'polite', 'clumsy',
  ]),
  ...words('adverb', 'all-ages', [
    'gently', 'wildly', 'suddenly', 'politely', 'loudly', 'quietly', 'almost', 'never', 'always', 'perhaps', 'rather',
    'extremely', 'barely', 'happily', 'awkwardly',
  ]),
  ...words('phrase', 'all-ages', [
    'good grief', 'once upon a time', 'hold the phone', 'what a pickle', 'bless my socks', 'in a flap', 'dear me',
    'fair enough', 'no bother', 'by accident',
  ]),
  ...words('unusual', 'all-ages', [
    'bamboozle', 'kerfuffle', 'lollygag', 'skedaddle', 'hullabaloo', 'gobsmacked', 'whippersnapper', 'flibbertigibbet',
    'brouhaha', 'rigmarole', 'cattywampus', 'snollygoster',
  ]),
  ...words('noun', 'family-unfiltered', ['bogey', 'whoopee', 'underpants', 'bogroll', 'burp']),
  ...words('adjective', 'family-unfiltered', ['stinky', 'snotty', 'bogging']),
  ...words('phrase', 'family-unfiltered', ['what a load of nonsense', 'oh for pity sake']),
  ...words('noun', 'after-dark', ['hangover', 'nightclub', 'karaoke']),
  ...words('adjective', 'after-dark', ['tipsy', 'rowdy']),
  ...words('phrase', 'after-dark', ['one more song']),
];

const unique = new Map<string, VocabularyWord>();
for (const word of STARTER_VOCABULARY) {
  unique.set(`${word.category}:${word.value.toLowerCase()}`, word);
}

export const WORD_MISCHIEF_VOCABULARY = [...unique.values()];

export const VOCABULARY_COUNT = WORD_MISCHIEF_VOCABULARY.length;

export const REUSABLE_CONNECTORS = ['I', 'you', 'the', 'a', 'my', 'your', 'is', 'was', 'and', 'because', 'with'] as const;

export const DEFAULT_ALLOCATION_MIX: Record<WordCategory, number> = {
  connector: 12,
  pronoun: 8,
  article: 6,
  noun: 14,
  verb: 12,
  adjective: 6,
  adverb: 3,
  phrase: 2,
  unusual: 2,
};

export function allocationMixFor(allowance: number): Record<WordCategory, number> {
  const base = { ...DEFAULT_ALLOCATION_MIX };
  const total = Object.values(base).reduce((sum, count) => sum + count, 0);
  if (allowance === total) {
    return base;
  }
  const scale = allowance / total;
  const scaled = Object.fromEntries(
    Object.entries(base).map(([category, count]) => [category, Math.max(1, Math.round(count * scale))]),
  ) as Record<WordCategory, number>;
  let current = Object.values(scaled).reduce((sum, count) => sum + count, 0);
  const order: WordCategory[] = ['noun', 'verb', 'connector', 'adjective', 'pronoun', 'article', 'adverb', 'phrase', 'unusual'];
  let index = 0;
  while (current < allowance) {
    const category = order[index % order.length]!;
    scaled[category] += 1;
    current += 1;
    index += 1;
  }
  while (current > allowance) {
    const category = [...order].reverse().find((entry) => scaled[entry] > 1);
    if (!category) {
      break;
    }
    scaled[category] -= 1;
    current -= 1;
  }
  return scaled;
}
