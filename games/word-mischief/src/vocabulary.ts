import type { ContentTag } from '@playroom/shared';
import type { AnswerLength, VocabularyTheme } from './prompts.js';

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
  /** Content tags gate rude words exactly like prompts, including custom content profiles. */
  tags: ContentTag[];
  themes: VocabularyTheme[];
}

interface WordOptions {
  tags?: ContentTag[];
  themes?: VocabularyTheme[];
}

function words(category: WordCategory, rating: WordRating, values: string[], options: WordOptions = {}): VocabularyWord[] {
  return values.map((value) => ({ value, category, rating, tags: options.tags ?? [], themes: options.themes ?? [] }));
}

const FU = 'family-unfiltered';
const AD = 'after-dark';
const swear: WordOptions = { tags: ['strong-language'], themes: ['insult'] };
const toilet: WordOptions = { tags: ['toilet-humour'], themes: ['toilet', 'body'] };
const cheeky: WordOptions = { tags: ['mild-innuendo'], themes: ['romance', 'body'] };
const drink: WordOptions = { tags: ['alcohol'], themes: ['pub'] };
const sexual: WordOptions = { tags: ['explicit-sexual'], themes: ['romance', 'body'] };

export const AUXILIARY_VERBS = ['is', 'was', 'are', 'were', 'be', 'been', 'have', 'has', 'had', 'do', 'does', 'did', 'can', 'will', 'would', 'should', 'could', 'must'];

export const STARTER_VOCABULARY: VocabularyWord[] = [
  // Grammar: enough glue to build sentences, letters, and apologies.
  ...words('article', 'all-ages', ['a', 'an', 'the', 'some', 'any', 'every', 'this', 'that', 'these', 'those']),
  ...words('pronoun', 'all-ages', [
    'I', 'you', 'we', 'they', 'he', 'she', 'it', 'me', 'us', 'them', 'my', 'your', 'our', 'their', 'his', 'her',
    'someone', 'nobody', 'everyone', 'myself', 'yourself',
  ]),
  ...words('connector', 'all-ages', [
    'and', 'or', 'but', 'because', 'if', 'when', 'while', 'although', 'so', 'then', 'than', 'with', 'without', 'from', 'to',
    'of', 'in', 'on', 'at', 'for', 'about', 'into', 'over', 'under', 'after', 'before', 'until', 'despite', 'instead',
    'not', 'very', 'too', 'again', 'up', 'down', 'out', 'off', 'all', 'no', 'just', 'only', 'like', 'sorry', 'please',
  ]),
  ...words('verb', 'all-ages', AUXILIARY_VERBS),
  ...words('verb', 'all-ages', [
    'go', 'went', 'get', 'got', 'make', 'made', 'say', 'said', 'see', 'saw', 'come', 'came', 'take', 'took', 'know',
    'think', 'want', 'need', 'look', 'find', 'found', 'give', 'tell', 'call', 'try', 'ask', 'feel', 'wobble', 'juggle',
    'nibble', 'tumble', 'tiptoe', 'snore', 'giggle', 'bounce', 'shuffle', 'mumble', 'tickle', 'haggle', 'scribble',
    'unwrap', 'vanish', 'invent', 'borrow', 'sniff', 'sniffed', 'lick', 'licked', 'sneeze', 'sneezed', 'waddle',
    'dance', 'danced', 'scream', 'screamed', 'steal', 'stole', 'hide', 'hid', 'eat', 'ate', 'sing', 'sang', 'panic',
    'cry', 'faint', 'sit', 'sat', 'fall', 'fell', 'explode', 'exploded', 'smell', 'chase', 'bite', 'cuddle', 'blame',
    'forgot', 'broke', 'love', 'hate', 'lost', 'stuck', 'ruined', 'burnt', 'complain', 'apologise', 'quit', 'fired',
  ]),
  ...words('noun', 'all-ages', [
    'biscuit', 'kettle', 'umbrella', 'pigeon', 'ladder', 'cushion', 'teapot', 'sandwich', 'garden', 'cupboard', 'slipper',
    'bicycle', 'pickle', 'turnip', 'cactus', 'muffin', 'wardrobe', 'toaster', 'hedgehog', 'pancake', 'cabbage', 'doormat',
    'suitcase', 'teacup', 'goose', 'button', 'hammock', 'onion', 'scarecrow', 'baby', 'vicar', 'pirate', 'ninja',
    'wizard', 'goblin', 'dinosaur', 'llama', 'penguin', 'unicorn', 'trousers', 'pants', 'socks', 'wellies', 'pyjamas',
    'wig', 'moustache', 'mullet', 'potato', 'spaghetti', 'cheese', 'jam', 'sat nav', 'supermarket', 'wheelie bin',
    'trampoline', 'lawnmower', 'traffic cone', 'shopping trolley', 'bath', 'fridge', 'birthday', 'disco', 'karate',
    'bingo', 'nap', 'snack', 'disaster', 'secret', 'lottery', 'police', 'nightmare', 'mistake', 'smell', 'noise',
  ]),
  ...words('adjective', 'all-ages', [
    'soggy', 'wonky', 'sparkly', 'grumpy', 'tiny', 'enormous', 'mysterious', 'crispy', 'sleepy', 'brave', 'peculiar',
    'rusty', 'cheerful', 'dramatic', 'invisible', 'ancient', 'fizzy', 'polite', 'clumsy', 'sticky', 'crusty', 'lumpy',
    'cheesy', 'suspicious', 'ridiculous', 'ginormous', 'legendary', 'illegal', 'haunted', 'furious', 'smug', 'naughty',
    'nervous', 'useless', 'magnificent', 'disgusting', 'fabulous', 'tragic', 'feral', 'chunky', 'damp', 'awful',
    'terrible', 'questionable', 'sarcastic', 'lazy', 'tight', 'posh', 'common', 'dodgy',
  ]),
  ...words('adverb', 'all-ages', [
    'gently', 'wildly', 'suddenly', 'politely', 'loudly', 'quietly', 'almost', 'never', 'always', 'perhaps', 'rather',
    'extremely', 'barely', 'happily', 'awkwardly', 'secretly', 'sneakily', 'accidentally', 'dramatically', 'badly',
    'definitely', 'totally', 'proudly', 'furiously', 'honestly', 'apparently',
  ]),
  ...words('phrase', 'all-ages', [
    'good grief', 'hold the phone', 'what a pickle', 'in a flap', 'dear me', 'fair enough', 'no bother', 'by accident',
    'oh no', 'not again', 'absolutely not', 'every single day', 'at midnight', 'on purpose', 'nobody saw',
    'blame the dog', 'for the last time', 'in my pants', 'like a boss', 'no regrets', 'help me', 'never again',
    'in front of everyone', 'with a spoon', 'to be fair', 'with all due respect', 'no offence', 'bless them',
  ]),
  ...words('unusual', 'all-ages', [
    'bamboozle', 'kerfuffle', 'skedaddle', 'hullabaloo', 'gobsmacked', 'whippersnapper', 'brouhaha', 'rigmarole',
    'shenanigans', 'codswallop', 'balderdash', 'gubbins', 'faff', 'chuffed', 'bonkers', 'skint', 'knackered', 'mardy',
  ]),

  // Themes: relevant words a prompt can ask the allocator for.
  ...words('noun', 'all-ages', ['dog', 'cat', 'lead', 'walkies', 'bone', 'squirrel', 'postman', 'vet', 'tail', 'paws', 'fleas', 'treats', 'slobber', 'sofa', 'ball', 'cat flap'], { themes: ['pets'] }),
  ...words('verb', 'all-ages', ['bark', 'barked', 'fetch', 'drool', 'growl', 'wag'], { themes: ['pets'] }),
  ...words('adjective', 'all-ages', ['muddy', 'hairy', 'drooling', 'spoilt'], { themes: ['pets'] }),
  ...words('noun', 'all-ages', ['gravy', 'sprouts', 'sausage', 'custard', 'beans', 'toast', 'crisps', 'curry', 'kebab', 'pasty', 'sausage roll', 'chips', 'Yorkshire pudding', 'trifle', 'pie', 'microwave', 'leftovers', 'buffet'], { themes: ['food'] }),
  ...words('adjective', 'all-ages', ['burnt', 'greasy', 'spicy', 'lukewarm', 'undercooked'], { themes: ['food'] }),
  ...words('noun', 'all-ages', ['pub', 'landlord', 'darts', 'pub quiz', 'last orders', 'jukebox', 'karaoke', 'nightclub', 'taxi'], { themes: ['pub'] }),
  ...words('noun', 'all-ages', ['toilet', 'plunger', 'flush', 'bathroom', 'loo'], { themes: ['toilet'] }),
  ...words('noun', 'all-ages', ['date', 'kiss', 'wedding', 'candles', 'flowers', 'darling', 'sweetheart', 'ex', 'honeymoon', 'first date'], { themes: ['romance'] }),
  ...words('adjective', 'all-ages', ['romantic', 'desperate', 'clingy'], { themes: ['romance'] }),
  ...words('noun', 'all-ages', ['Christmas', 'Santa', 'turkey', 'cracker', 'tinsel', 'reindeer', 'elf', 'stocking', 'mince pie', 'Boxing Day', 'carols', 'sleigh', 'paper hat', 'Secret Santa'], { themes: ['christmas'] }),
  ...words('noun', 'all-ages', ['boss', 'meeting', 'email', 'spreadsheet', 'printer', 'Monday', 'payday', 'overtime', 'office', 'colleague', 'sick day', 'promotion', 'CV'], { themes: ['work'] }),
  ...words('noun', 'all-ages', ['neighbour', 'bins', 'washing up', 'remote', 'thermostat', 'deposit', 'hoover', 'loft', 'shed', 'wifi', 'parking'], { themes: ['home'] }),
  ...words('noun', 'all-ages', ['queue', 'drizzle', 'Greggs', 'caravan', 'B&Q', 'car boot sale', 'village fête', 'cuppa', 'roundabout', 'bank holiday', 'Wetherspoons', 'seaside', 'pier', 'seagull'], { themes: ['british'] }),
  ...words('unusual', 'all-ages', ['numpty', 'plonker', 'wally', 'muppet', 'doofus', 'pillock', 'nincompoop', 'twit'], { themes: ['insult'] }),
  ...words('noun', 'all-ages', ['Mum', 'Dad', 'Nan', 'Grandad', 'brother', 'sister', 'auntie', 'uncle', 'cousin', 'in-laws', 'family WhatsApp', 'Sunday dinner'], { themes: ['family'] }),
  ...words('noun', 'all-ages', ['armpit', 'toenail', 'belly', 'nostril', 'beard', 'knees'], { themes: ['body'] }),
  ...words('adjective', 'all-ages', ['sweaty', 'bald', 'wobbly', 'squishy'], { themes: ['body'] }),
  ...words('noun', 'all-ages', ['airport', 'hotel', 'sunburn', 'sunbed', 'pool', 'flip-flops', 'delay'], { themes: ['holiday'] }),

  // Family Unfiltered: swearing, toilet humour, drinking, and innuendo.
  ...words('unusual', FU, ['shit', 'shite', 'crap', 'bollocks', 'arse', 'bloody', 'bugger', 'sod', 'bullshit', 'fuck', 'fucking', 'piss'], swear),
  ...words('noun', FU, ['dickhead', 'knobhead', 'bellend', 'tosser', 'arsehole', 'wanker', 'twat', 'bastard', 'git', 'minger'], swear),
  ...words('phrase', FU, ['for fuck sake', 'piss off', 'bloody hell', 'what the hell', 'oh shit', 'sod off'], swear),
  ...words('noun', FU, ['bogey', 'whoopee cushion', 'underpants', 'bog roll', 'burp', 'bum', 'fart', 'wee', 'poo', 'snot', 'skid marks', 'diarrhoea', 'number two'], toilet),
  ...words('verb', FU, ['farted', 'burped', 'weed', 'trumped', 'mooned', 'pooed'], toilet),
  ...words('adjective', FU, ['stinky', 'snotty', 'bogging', 'smelly', 'parpy', 'crusty'], toilet),
  ...words('phrase', FU, ['who farted', 'silent but deadly', 'bare bum', 'follow through'], toilet),
  ...words('noun', FU, ['boobs', 'willy', 'bottom', 'thong', 'nipple', 'lovebite', 'cleavage', 'snog'], cheeky),
  ...words('verb', FU, ['snogged', 'flirted'], cheeky),
  ...words('adjective', FU, ['saucy', 'frisky', 'cheeky', 'naked', 'sexy'], cheeky),
  ...words('noun', FU, ['hangover', 'prosecco', 'pint', 'pints', 'lager', 'tequila', 'shots', 'stag do', 'hen do', 'wine'], drink),
  ...words('adjective', FU, ['tipsy', 'rowdy', 'hammered', 'pissed', 'wasted', 'steaming'], drink),
  ...words('phrase', FU, ['one more drink', 'walk of shame', 'what happens in Vegas', 'never drinking again'], drink),

  // After Dark: generic adult jokes. Never paired with personalised family prompts.
  ...words('noun', AD, ['sex', 'condom', 'handcuffs', 'lube', 'vibrator', 'threesome', 'quickie', 'one night stand', 'safe word', 'orgy', 'stripper'], sexual),
  ...words('verb', AD, ['shag', 'shagged', 'spanked', 'seduced'], sexual),
  ...words('adjective', AD, ['horny', 'kinky', 'filthy', 'aroused'], sexual),
  ...words('phrase', AD, ['in the bedroom', 'all night long', 'not tonight darling'], sexual),
];

const unique = new Map<string, VocabularyWord>();
for (const word of STARTER_VOCABULARY) {
  const key = `${word.category}:${word.value.toLowerCase()}`;
  const existing = unique.get(key);
  unique.set(key, existing ? { ...existing, themes: [...new Set([...existing.themes, ...word.themes])] } : word);
}

export const WORD_MISCHIEF_VOCABULARY = [...unique.values()];

export const VOCABULARY_COUNT = WORD_MISCHIEF_VOCABULARY.length;

export const REUSABLE_CONNECTORS = ['I', 'you', 'the', 'a', 'my', 'your', 'is', 'was', 'and', 'because', 'with'] as const;

/**
 * Short answers (names, titles, slogans) need interesting nouns and descriptions.
 * Letters, reviews, and announcements need grammar: connectors, pronouns, and verbs.
 */
export const ALLOCATION_MIXES: Record<AnswerLength, Record<WordCategory, number>> = {
  short: { connector: 5, pronoun: 3, article: 4, noun: 22, verb: 6, adjective: 15, adverb: 2, phrase: 3, unusual: 5 },
  medium: { connector: 11, pronoun: 7, article: 5, noun: 16, verb: 12, adjective: 7, adverb: 2, phrase: 3, unusual: 2 },
  long: { connector: 14, pronoun: 10, article: 6, noun: 12, verb: 14, adjective: 4, adverb: 2, phrase: 2, unusual: 1 },
};

export const DEFAULT_ALLOCATION_MIX: Record<WordCategory, number> = ALLOCATION_MIXES.medium;

export function allocationMixFor(allowance: number, length: AnswerLength = 'medium'): Record<WordCategory, number> {
  const base = { ...ALLOCATION_MIXES[length] };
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
