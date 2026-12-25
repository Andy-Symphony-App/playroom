import type { ContentTag } from '@playroom/shared';

export const RESPONSE_FORMATS = [
  'name',
  'title',
  'slogan',
  'three-words',
  'short-phrase',
  'sentence',
  'letter',
  'review',
  'announcement',
] as const;
export type ResponseFormat = (typeof RESPONSE_FORMATS)[number];
export type AnswerLength = 'short' | 'medium' | 'long';

export const VOCABULARY_THEMES = [
  'pets',
  'food',
  'pub',
  'toilet',
  'romance',
  'christmas',
  'work',
  'home',
  'british',
  'insult',
  'family',
  'body',
  'holiday',
] as const;
export type VocabularyTheme = (typeof VOCABULARY_THEMES)[number];

const SHORT_FORMATS: ReadonlySet<ResponseFormat> = new Set(['name', 'title', 'slogan', 'three-words', 'short-phrase']);
const LONG_FORMATS: ReadonlySet<ResponseFormat> = new Set(['letter', 'review', 'announcement']);

export function answerLengthFor(format: ResponseFormat | undefined): AnswerLength {
  if (format && SHORT_FORMATS.has(format)) return 'short';
  if (format && LONG_FORMATS.has(format)) return 'long';
  return 'medium';
}

export function isShortAnswer(format: ResponseFormat | undefined): boolean {
  return answerLengthFor(format) === 'short';
}

export interface WordMischiefPrompt {
  id: string;
  prompt: string;
  contentRating: 'all-ages' | 'family-unfiltered' | 'after-dark';
  tags: ContentTag[];
  personalised: boolean;
  category?: string;
  format?: ResponseFormat;
  answerLength?: AnswerLength;
  vocabularyThemes?: VocabularyTheme[];
  /** Topics a household can exclude, for example "drinking" or "toilet". */
  topics?: string[];
  /** Editor-supplied prompts came from the household's editorial brief; drafts still need human review. */
  source?: 'editor-supplied' | 'playroom-draft';
  playtested?: boolean;
}

const TAG_TOPICS: Partial<Record<ContentTag, string>> = {
  alcohol: 'drinking',
  'toilet-humour': 'toilet',
  'mild-innuendo': 'sex',
  'explicit-sexual': 'sex',
  'strong-language': 'swearing',
  roasting: 'roasting',
  embarrassment: 'embarrassment',
};

type Rating = WordMischiefPrompt['contentRating'];
interface EntryOptions {
  rating?: Rating;
  tags?: ContentTag[];
  themes?: VocabularyTheme[];
  topics?: string[];
}
type Entry = [prompt: string, format: ResponseFormat, options?: EntryOptions];

const PLACEHOLDER = /\{[a-z0-9_]+\}/;

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function group(category: string, defaults: EntryOptions, entries: Entry[]): WordMischiefPrompt[] {
  return entries.map(([prompt, format, options = {}], index) => {
    const personalised = PLACEHOLDER.test(prompt);
    const baseTags = options.tags ?? defaults.tags ?? [];
    const tags: ContentTag[] = personalised ? [...new Set<ContentTag>([...baseTags, 'personalised-humour'])] : [...baseTags];
    const topics = [
      ...new Set([...tags.map((tag) => TAG_TOPICS[tag]).filter((topic): topic is string => Boolean(topic)), ...(options.topics ?? [])]),
    ];
    return {
      id: `wm3-${slug(category)}-${index + 1}`,
      prompt,
      contentRating: options.rating ?? defaults.rating ?? 'all-ages',
      tags,
      personalised,
      category,
      format,
      answerLength: answerLengthFor(format),
      vocabularyThemes: options.themes ?? defaults.themes ?? [],
      topics,
      source: 'editor-supplied',
      playtested: false,
    };
  });
}

const FU: EntryOptions = { rating: 'family-unfiltered' };
const fu = (...tags: ContentTag[]): EntryOptions => ({ rating: 'family-unfiltered', tags });
const ad = (...tags: ContentTag[]): EntryOptions => ({ rating: 'after-dark', tags });

/**
 * Editorial standard: relatable situations that set up a joke, so players supply the absurdity.
 * Every prompt here comes from the household's editorial brief. None has been playtested yet.
 */
const LIBRARY: WordMischiefPrompt[] = [
  ...group('Terrible Excuses', { themes: ['work', 'home'] }, [
    ["What's the worst excuse for being late to work?", 'sentence'],
    ["Why haven't you done the washing up?", 'sentence'],
    ['Write an excuse for forgetting your wedding anniversary.', 'sentence', { themes: ['romance', 'family'] }],
    ['Why have you been kicked out of a restaurant?', 'sentence', { themes: ['food'] }],
    ["What's a terrible excuse for calling in sick?", 'sentence'],
    ["Explain why you're no longer allowed in the local pub.", 'sentence', { themes: ['pub', 'british'] }],
    ["The police are at your front door. What's your story?", 'sentence'],
    ['Why are you back from holiday three days early?', 'sentence', { themes: ['holiday'] }],
    ['Explain to your landlord why you won\'t be getting your deposit back.', 'sentence'],
    ['Write the worst excuse for being late to Christmas dinner.', 'sentence', { themes: ['christmas', 'family'] }],
  ]),
  ...group("Things You Shouldn't Say", { themes: ['family', 'romance'] }, [
    ["What's the worst thing to say on a first date?", 'sentence'],
    ["What shouldn't you say during a wedding speech?", 'sentence'],
    ["What's the worst thing to hear from your dentist?", 'sentence', { themes: ['body'] }],
    ["What shouldn't you say in a job interview?", 'sentence', { themes: ['work'] }],
    ["What's the worst thing to shout in a crowded lift?", 'sentence'],
    ["What shouldn't you say when meeting your partner's parents?", 'sentence'],
    ["What's the worst thing to hear from your taxi driver?", 'sentence'],
    ["What shouldn't you write in a birthday card?", 'sentence'],
    ["What's the worst thing to say when someone shows you their new baby?", 'sentence'],
    ["What shouldn't you say when somebody asks whether you like their cooking?", 'sentence', { themes: ['food'] }],
  ]),
  ...group('Complaints', { themes: ['home', 'food'] }, [
    ['Write a complaint to the manufacturer of your underwear.', 'letter', { themes: ['body'] }],
    ['Complain about your neighbour without mentioning their name.', 'sentence'],
    ['Write a furious email to your internet provider.', 'letter'],
    ['Write a complaint to Father Christmas.', 'letter', { themes: ['christmas'] }],
    ['Write a complaint about your Christmas presents.', 'sentence', { themes: ['christmas'] }],
    ['Write a complaint about the food at your local pub.', 'letter', { themes: ['food', 'pub'] }],
  ]),
  ...group('Bad Reviews', { themes: ['holiday', 'food'] }, [
    ['Write a one-star review of a hotel.', 'review'],
    ['Write a terrible review of a romantic restaurant.', 'review', { themes: ['food', 'romance'] }],
    ["Review the worst holiday you've ever been on.", 'review'],
    ['Leave a one-star review of a public toilet.', 'review', { themes: ['toilet'] }],
    ['Leave a review of a particularly disappointing massage.', 'review', { themes: ['body'] }],
  ]),
  ...group('Advertisements', { themes: ['home', 'food'] }, [
    ['Write an advert for something nobody wants to buy.', 'sentence'],
    ['Write an advert for the world\'s worst Sunday roast.', 'sentence', { themes: ['food', 'british'] }],
    ["Write an advert trying to sell {person}'s least useful possession.", 'sentence', { themes: ['family', 'home'] }],
    ['Write a slogan for the world\'s worst hotel.', 'slogan', { themes: ['holiday'] }],
    ['Write a slogan for a particularly ineffective deodorant.', 'slogan', { ...fu('toilet-humour'), themes: ['body'] }],
    ["Write an advert for the world's worst toilet paper.", 'sentence', { ...fu('toilet-humour'), themes: ['toilet'] }],
    ['Invent a slogan for diarrhoea medication.', 'slogan', { ...fu('toilet-humour'), themes: ['toilet', 'body'] }],
    ['Write a slogan for a supposedly romantic hotel.', 'slogan', { ...fu('mild-innuendo'), themes: ['romance', 'holiday'] }],
    ['Write an advert for a very disappointing romantic weekend.', 'sentence', { ...fu('mild-innuendo'), themes: ['romance', 'holiday'] }],
  ]),
  ...group('Apology Letters', { themes: ['family', 'home'] }, [
    ["Apologise for ruining somebody's birthday party.", 'letter'],
    ['Write an apology for taking the last Yorkshire pudding.', 'letter', { themes: ['food', 'british'] }],
    ['Apologise for ruining Christmas dinner.', 'letter', { themes: ['christmas', 'food'] }],
    ['Write an apology from {brother} to {mother}.', 'letter'],
    ['Write an apology for farting during a serious conversation.', 'letter', { ...fu('toilet-humour'), themes: ['toilet'] }],
    ['Write an apology for something you did whilst drunk.', 'letter', { ...fu('alcohol'), themes: ['pub'] }],
    ['Write an apology for your behaviour at the office Christmas party.', 'letter', { ...fu('alcohol', 'embarrassment'), themes: ['work', 'pub'] }],
    ['Write an apology to the kebab shop owner.', 'letter', { ...fu('alcohol'), themes: ['pub', 'food'] }],
  ]),
  ...group('Ridiculous Announcements', { themes: ['work', 'british'] }, [
    ["Announce your retirement from something you've never done.", 'announcement'],
    ["Write the headline of tomorrow's local newspaper.", 'title'],
    ["Announce the reason you've been fired.", 'announcement'],
    ['Write a resignation letter from your imaginary job.', 'letter'],
    ['Give an inspirational quote that inspires absolutely nobody.', 'short-phrase'],
    ['Write your manifesto for becoming Prime Minister.', 'announcement'],
    ['Announce your latest money-making scheme.', 'announcement'],
    ['Invent a new law that would improve your life.', 'sentence', { themes: ['home'] }],
    ['Write your final words before being kicked out of a family gathering.', 'sentence', { themes: ['family'] }],
  ]),
  ...group('Short Answers', {}, [
    ['Invent a terrible pub name.', 'name', { themes: ['pub', 'british'] }],
    ["Name the world's worst superhero.", 'name'],
    ['Invent a disgusting ice cream flavour.', 'name', { themes: ['food'] }],
    ["Write the title of Dad's autobiography.", 'title', { themes: ['family'] }],
    ['Invent an awful perfume.', 'name', { themes: ['body'] }],
    ["Describe Mum's driving in three words.", 'three-words', { themes: ['family'] }],
    ["Name a terrible children's television programme.", 'title'],
    ['Give the dog a professional job title.', 'title', { themes: ['pets', 'work'] }],
    ['Invent a new excuse for being hungover.', 'sentence', { ...fu('alcohol'), themes: ['pub'] }],
    ['Describe Christmas dinner using only three words.', 'three-words', { themes: ['christmas', 'food'] }],
    ['Invent the worst possible Secret Santa present.', 'short-phrase', { themes: ['christmas', 'work'] }],
  ]),
  ...group('Family Banter', { themes: ['family'] }, [
    ["What's your favourite thing about {person}?", 'short-phrase'],
    ['Describe {person} in three words.', 'three-words'],
    ['Give {person} a new nickname.', 'name'],
    ['Invent a superhero name for {person}.', 'name'],
    ['What would {person} be famous for?', 'short-phrase'],
    ['What would {person} do if {they} won the lottery?', 'sentence'],
    ['Write a warning label that should come with {person}.', 'short-phrase'],
    ['What would {person} put on {their} CV?', 'short-phrase', { themes: ['family', 'work'] }],
    ['Give {person} an award for {their} greatest achievement.', 'title'],
    ["Write {person}'s campaign slogan for Prime Minister.", 'slogan'],
    ['Write a formal complaint about {person}.', 'letter'],
    ['Invent a terrible new hobby for {person}.', 'short-phrase'],
    ["Write a slogan for {person}'s imaginary business.", 'slogan', { themes: ['family', 'work'] }],
    ["What's the most ridiculous thing {person} could spend £1,000 on?", 'short-phrase'],
  ]),
  ...group('Household Relationships', { themes: ['family', 'home'] }, [
    ['Make the case for banning {father} from B&Q.', 'sentence', { themes: ['family', 'british'] }],
    ["Write a review of Christmas dinner at {person}'s house.", 'review', { themes: ['christmas', 'food'] }],
    ['Invent a new household rule specifically for {person}.', 'sentence'],
    ['Write an acceptance speech for an award given to {sister}.', 'announcement'],
    ['Describe what happens when {person1} and {person2} attempt DIY together.', 'sentence'],
    ["Write a postcard from {person} on the world's worst holiday.", 'letter', { themes: ['family', 'holiday'] }],
    ['Explain why {person} would make a terrible spy.', 'sentence'],
    ['Write a description of {person} for a police sketch artist in a fictional comedy.', 'sentence', { themes: ['family', 'body'] }],
    ['Invent a TV programme starring {person}.', 'title'],
    ['Write a dating profile for {father}.', 'sentence', { themes: ['family', 'romance'] }],
  ]),
  ...group('Pets', { themes: ['pets'] }, [
    ['Write a letter from {pet} complaining about {their} dinner.', 'letter', { themes: ['pets', 'food'] }],
    ['What is {pet} thinking while watching you eat?', 'sentence', { themes: ['pets', 'food'] }],
    ["Write {pet}'s secret diary entry.", 'letter'],
    ['Write a job application on behalf of {pet}.', 'letter', { themes: ['pets', 'work'] }],
    ['Make the case for giving {pet} a pay rise.', 'sentence', { themes: ['pets', 'work'] }],
    ['Write an apology from {pet} for something {they} did in the garden.', 'letter'],
    ['What would {pet} say about {their} owners?', 'sentence', { themes: ['pets', 'family'] }],
    ['Write a one-star review of the vet from {pet}.', 'review'],
    ['What would {pet} put on {their} shopping list?', 'short-phrase', { themes: ['pets', 'food'] }],
    ["Write {pet}'s election manifesto.", 'announcement'],
    ['Write a formal complaint from {pet} about another family member.', 'letter', { themes: ['pets', 'family'] }],
    ["Invent the title of {pet}'s autobiography.", 'title'],
    ['What would {pet} say if {they} could talk for one minute?', 'sentence'],
    ["Write {pet}'s speech at a family wedding.", 'announcement', { themes: ['pets', 'family'] }],
    ['Why does {pet} think the best seat on the sofa belongs to {them}?', 'sentence', { themes: ['pets', 'home'] }],
    ['Write a resignation letter from {pet}.', 'letter', { themes: ['pets', 'work'] }],
    ["Write the dog's resignation letter.", 'letter', { themes: ['pets', 'work'] }],
  ]),
  ...group('British Humour', { themes: ['british', 'food', 'pub'] }, [
    ['Write a complaint about the price of a pint.', 'letter'],
    ['How did you get banned from a car boot sale?', 'sentence'],
    ['Invent a terrible new item for the Greggs menu.', 'name'],
    ['Write a review of a disastrous caravan holiday.', 'review', { themes: ['british', 'holiday'] }],
    ['Why is the neighbourhood WhatsApp group furious?', 'sentence', { themes: ['british', 'home'] }],
    ['Invent a new Olympic sport for British people.', 'name'],
    ["Write a strongly worded letter about somebody's parking.", 'letter', { themes: ['british', 'home'] }],
    ['Write an announcement for a delayed train.', 'announcement'],
    ['Invent a terrible theme for a village fête.', 'short-phrase'],
    ['Write a complaint about the weather.', 'letter', { themes: ['british', 'holiday'] }],
    ['Invent a new round for a pub quiz.', 'name'],
    ['Give a terrible slogan to a seaside resort.', 'slogan', { themes: ['british', 'holiday'] }],
    ["Explain why you've fallen out with your neighbour over the bins.", 'sentence', { themes: ['british', 'home'] }],
  ]),
  ...group('Christmas', { themes: ['christmas', 'food', 'family'] }, [
    ['Write a letter to Father Christmas explaining why you deserve to be on the naughty list.', 'letter'],
    ["What's the worst thing to find in your Christmas stocking?", 'short-phrase'],
    ["Write a resignation letter from one of Santa's elves.", 'letter', { themes: ['christmas', 'work'] }],
    ["Write an alternative King's Christmas speech.", 'announcement', { themes: ['christmas', 'british'] }],
    ['Invent a terrible Christmas tradition.', 'sentence'],
    ['Why has the family banned Christmas crackers?', 'sentence'],
    ['Write a complaint from a Christmas turkey.', 'letter'],
    ['Write the worst possible Christmas card message.', 'sentence'],
    ['Invent an excuse for not seeing your relatives at Christmas.', 'sentence'],
    ['Write a complaint from the person doing all the washing up.', 'letter', { themes: ['christmas', 'home'] }],
    ['Give {person} an award for {their} contribution to Christmas chaos.', 'title'],
    ["Explain why {pet} has been removed from Santa's nice list.", 'sentence', { themes: ['christmas', 'pets'] }],
  ]),
  ...group('Family Unfiltered', { ...FU, themes: ['toilet', 'body'] }, [
    ["What's the worst thing to discover in a hotel bed?", 'short-phrase', { ...fu('embarrassment'), themes: ['holiday', 'body'] }],
    ['Invent a terrible name for a curry house.', 'name', { ...FU, themes: ['food', 'toilet'] }],
    ["What's the worst thing to find in your underwear?", 'short-phrase', fu('toilet-humour')],
    ['Invent a new name for a public toilet.', 'name', fu('toilet-humour')],
    ["What's a terrible excuse for having to change your trousers?", 'sentence', fu('toilet-humour')],
    ['Write a warning sign for the bathroom after Christmas dinner.', 'short-phrase', { ...fu('toilet-humour'), themes: ['toilet', 'christmas'] }],
    ['Describe the morning after a particularly bad night out.', 'sentence', { ...fu('alcohol'), themes: ['pub', 'body'] }],
    ["What's the worst thing to accidentally send to the family WhatsApp group?", 'sentence', { ...fu('embarrassment'), themes: ['family', 'romance'] }],
    ['Invent a terrible name for a dating website.', 'name', { ...fu('mild-innuendo'), themes: ['romance'] }],
    ["What's the worst thing to discover in a second-hand sofa?", 'short-phrase', { ...fu('embarrassment'), themes: ['home', 'body'] }],
    ['Write a dating profile for someone with absolutely no redeeming qualities.', 'sentence', { ...fu('roasting'), themes: ['romance', 'insult'] }],
    ['Invent a disgusting new flavour of crisps.', 'name', { ...FU, themes: ['food', 'body'] }],
    ['Write a complaint about having to share a toilet with strangers.', 'letter', fu('toilet-humour')],
    ["What's the worst thing to say immediately after kissing someone?", 'sentence', { ...fu('mild-innuendo', 'embarrassment'), themes: ['romance'] }],
    ['Write a Christmas cracker joke that nobody would dare read aloud.', 'sentence', { ...fu('mild-innuendo'), themes: ['christmas', 'romance'] }],
  ]),
  ...group('Toilet Humour', { ...fu('toilet-humour'), themes: ['toilet', 'body'] }, [
    ["What's the worst thing to hear from the next toilet cubicle?", 'sentence'],
    ["Describe your last shit as though you're reviewing a fine wine.", 'review', fu('toilet-humour', 'strong-language')],
    ['Write an excuse for spending 45 minutes in the bathroom.', 'sentence'],
    ['Invent a name for a particularly aggressive fart.', 'name'],
    ['Write an apology to the person who used the toilet after you.', 'letter'],
    ["What's the worst thing to discover halfway through taking a shit?", 'short-phrase', fu('toilet-humour', 'strong-language')],
    ['Write a complaint to whoever invented white trousers.', 'letter'],
    ["What's the worst thing to shout whilst sitting on the toilet?", 'sentence'],
    ['Describe a fart using the language of a weather forecast.', 'announcement', { ...fu('toilet-humour'), themes: ['toilet', 'british'] }],
  ]),
  ...group('Questionable Situations', { ...fu('embarrassment'), themes: ['romance', 'pub'] }, [
    ["What's the worst thing to wake up next to?", 'short-phrase', fu('embarrassment', 'mild-innuendo')],
    ["Explain why you're naked in your neighbour's garden.", 'sentence', { ...fu('embarrassment'), themes: ['home', 'body'] }],
    ['What did you do to get banned from the hotel?', 'sentence', { ...fu('embarrassment'), themes: ['holiday', 'pub'] }],
    ["Write an excuse for being found in somebody else's bed.", 'sentence', fu('embarrassment', 'mild-innuendo')],
    ['How did your trousers end up hanging from a lamppost?', 'sentence', fu('embarrassment', 'alcohol')],
    ["What's the worst thing to accidentally leave in an Uber?", 'short-phrase'],
    ["Explain why you woke up wearing somebody else's underwear.", 'sentence', fu('embarrassment', 'mild-innuendo')],
    ["What's the worst thing to discover at the bottom of your partner's wardrobe?", 'short-phrase', fu('embarrassment', 'mild-innuendo')],
    ['Write an explanation for the questionable contents of your search history.', 'sentence', fu('embarrassment', 'mild-innuendo')],
  ]),
  ...group('Innuendo', { ...fu('mild-innuendo'), themes: ['romance', 'body'] }, [
    ["What's something you could say in the bedroom and at B&Q?", 'sentence', { ...fu('mild-innuendo'), themes: ['romance', 'home'] }],
    ['Invent a name for an adult shop in a sleepy English village.', 'name', { ...fu('mild-innuendo'), themes: ['romance', 'british'] }],
    ["What's the least seductive thing somebody could whisper in your ear?", 'sentence'],
    ['Invent a terrible chat-up line.', 'sentence'],
    ['Invent the title of a particularly disappointing romance novel.', 'title'],
    ['What\'s something you should never describe as "surprisingly small"?', 'short-phrase'],
    ["What's the worst thing to hear through the wall of your hotel room?", 'sentence', { ...fu('mild-innuendo'), themes: ['romance', 'holiday'] }],
  ]),
  ...group('After Dark', { ...ad('explicit-sexual'), themes: ['romance', 'body'] }, [
    ['Invent a euphemism for having sex.', 'short-phrase'],
    ['Write the worst possible review of a romantic encounter.', 'review'],
    ["What's the worst thing to announce immediately after sex?", 'sentence'],
    ['Invent a terrible safe word.', 'short-phrase'],
    ["What's the least sexy name for a stripper?", 'name'],
    ['Invent an excuse for an embarrassing bedroom injury.', 'sentence', ad('explicit-sexual', 'embarrassment')],
  ]),
  ...group('Insults and Roasts', { ...fu('roasting'), themes: ['insult'] }, [
    ['Invent an insult Shakespeare would be proud of.', 'short-phrase'],
    ["What's a polite way of calling somebody a complete dickhead?", 'sentence', fu('roasting', 'strong-language')],
    ['Write a motivational speech for somebody who is absolutely useless.', 'announcement'],
    ['Invent a new swear word and explain what it means.', 'sentence', fu('strong-language')],
    ["Write a reference for the worst employee you've ever met.", 'letter', { ...fu('roasting'), themes: ['insult', 'work'] }],
    ['Describe someone who has more money than sense.', 'sentence'],
    ["What's the most insulting compliment you can give someone?", 'sentence'],
    ['Write a customer service response to somebody who is clearly an idiot.', 'letter', { ...fu('roasting'), themes: ['insult', 'work'] }],
    ["Invent an award for the world's biggest bullshitter.", 'title', fu('roasting', 'strong-language')],
    ['Write advice for somebody who needs to get their shit together.', 'sentence', fu('roasting', 'strong-language')],
  ]),
  ...group('Drinking and Pubs', { ...fu('alcohol'), themes: ['pub', 'british'] }, [
    ['How did you get barred from Wetherspoons?', 'sentence'],
    ['Invent a cocktail named after a regrettable decision.', 'name'],
    ["What's the worst thing to discover in your messages after a night out?", 'short-phrase', { ...fu('alcohol', 'embarrassment'), themes: ['pub', 'romance'] }],
    ['Write a warning label for cheap tequila.', 'short-phrase'],
    ['Why did you come home with a traffic cone?', 'sentence'],
    ['Invent a drinking game nobody should ever actually play.', 'name'],
    ["What's the worst thing to announce during a drunken karaoke performance?", 'sentence', fu('alcohol', 'embarrassment')],
    ['Write a review of the morning after the night before.', 'review', { ...fu('alcohol'), themes: ['pub', 'body'] }],
  ]),
  ...group('Family Roasts', { ...fu('roasting'), themes: ['family', 'insult'] }, [
    ["What's {father}'s most useless talent?", 'short-phrase'],
    ['Write a warning sign for the bathroom after {person} has used it.', 'short-phrase', { ...fu('roasting', 'toilet-humour'), themes: ['family', 'toilet'] }],
    ['What would {mother} complain about if she became Prime Minister?', 'sentence'],
    ["Write a brutally honest review of {person}'s cooking.", 'review', { ...fu('roasting'), themes: ['family', 'food'] }],
    ["Invent an award for {person}'s most annoying habit.", 'title'],
    ["What's the worst excuse {brother} could give for forgetting your birthday?", 'sentence'],
    ["Write {person}'s imaginary pub banning notice.", 'announcement', { ...fu('roasting', 'alcohol'), themes: ['family', 'pub'] }],
    ["What would {pet} say about {person}'s personal hygiene?", 'sentence', { ...fu('roasting'), themes: ['pets', 'body'] }],
    ["Invent a perfume based on {person}'s personality.", 'name', { ...fu('roasting'), themes: ['family', 'body'] }],
    ["Write a resignation letter from {person}'s trousers after Christmas dinner.", 'letter', { ...fu('roasting'), themes: ['christmas', 'body'] }],
    ['Invent a ridiculous reason why {person} has appeared on Crimewatch.', 'sentence', { ...fu('roasting'), themes: ['family', 'british'] }],
    ["Write the opening line of {person}'s brutally honest autobiography.", 'sentence'],
    ["What's the most embarrassing thing {person} could accidentally say at a wedding?", 'sentence', fu('roasting', 'embarrassment')],
    ['Write an apology from {pet} for an exceptionally unpleasant smell.', 'letter', { ...fu('toilet-humour'), themes: ['pets', 'toilet'] }],
    ['Invent a ridiculous warning label for {person} after three glasses of wine.', 'short-phrase', { ...fu('roasting', 'alcohol'), themes: ['family', 'pub'] }],
  ]),
];

export const WORD_MISCHIEF_GENERIC_PROMPTS: WordMischiefPrompt[] = LIBRARY.filter((prompt) => !prompt.personalised);
export const WORD_MISCHIEF_TEMPLATES: WordMischiefPrompt[] = LIBRARY.filter((prompt) => prompt.personalised);
export const WORD_MISCHIEF_LIBRARY: WordMischiefPrompt[] = LIBRARY;

export const GENERIC_PROMPT_COUNT = WORD_MISCHIEF_GENERIC_PROMPTS.length;
export const TEMPLATE_PROMPT_COUNT = WORD_MISCHIEF_TEMPLATES.length;
