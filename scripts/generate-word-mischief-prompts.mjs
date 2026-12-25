import { writeFileSync } from 'node:fs';

const genericAllAges = [
  'Write a weather forecast for a town made entirely of toast.',
  'Invent a polite complaint about a dragon who keeps borrowing sugar.',
  'Describe the opening ceremony of the International Sock Folding Games.',
  'Write the menu for a restaurant that only serves invisible soup.',
  'Explain why the moon has applied for a library card.',
  'Draft a travel brochure for a holiday inside a teapot.',
  'Write a bedtime story about a brave teaspoon.',
  'Invent the rules of a sport played entirely with cushions.',
  'Describe a museum exhibit called Ordinary Tuesday.',
  'Write a thank-you letter from a confused scarecrow.',
  'Create a slogan for a company that delivers silence.',
  'Explain how to train a pigeon to post letters politely.',
  'Write the minutes of a meeting held by garden gnomes.',
  'Describe a parade celebrating slightly burnt toast.',
  'Invent a new school subject called Advanced Daydreaming.',
  'Write a recipe for courage that uses pantry ingredients.',
  'Explain why umbrellas have started a trade union.',
  'Draft a missing-poster for a runaway meatball.',
  'Write a lullaby for a sleepless lighthouse.',
  'Describe the secret life of a very ambitious doormat.',
  'Invent a holiday where everyone swaps voices for an hour.',
  'Write an apology from a bicycle that arrived late.',
  'Create a guidebook for tourists visiting a kitchen drawer.',
  'Explain why the local geese have formed a marching band.',
  'Write a review of a play performed by teaspoons.',
  'Describe a weather warning for unexpected compliments.',
  'Invent a club for people who collect interesting crumbs.',
  'Write a job advert for a professional cloud herder.',
  'Explain how a sandwich became mayor of a small village.',
  'Draft a peace treaty between cats and vacuum cleaners.',
  'Write a diary entry from a suitcase on its first holiday.',
  'Describe a museum of forgotten sandwich fillings.',
  'Invent a new flavour of ice cream called Quiet Thunder.',
  'Write a letter to the future from a garden shed.',
  'Explain why the town clock has started telling jokes.',
  'Create a safety leaflet for riding a particularly dramatic sofa.',
  'Write a sports commentary for a race between snails and slippers.',
  'Describe a royal visit from the King of Slightly Damp Towels.',
  'Invent a board game where the winner must tell the truth kindly.',
  'Write a nature documentary about urban shopping trolleys.',
  'Explain why the bakery has hired a poet as night manager.',
  'Draft an invitation to a tea party for left-handed robots.',
  'Write a folk tale about a lantern that wanted to be a drum.',
  'Describe the annual festival of mismatched socks.',
  'Invent a new Olympic event called Competitive Tidying.',
  'Write a weather report from inside a snow globe.',
  'Explain why the library books have started whispering advice.',
  'Create a travel diary from a very small suitcase.',
  'Write a public notice about polite dragons in the park.',
  'Describe a cooking show hosted by a nervous cabbage.',
  'Invent a new punctuation mark for extremely good news.',
  'Write a letter of recommendation for a heroic teapot.',
  'Explain why the moon has started delivering newspapers.',
  'Draft a user manual for a machine that sorts giggles.',
  'Write a review of the world championship of quiet sneezes.',
  'Describe a village where every house is shaped like a boot.',
  'Invent a school motto for the Academy of Useful Nonsense.',
  'Write a song introduction for a choir of kettles.',
  'Explain why the local pigeons have opened a bakery.',
  'Create a map of a country that exists only on rainy afternoons.',
  'Write a postcard from a holiday spent inside a wardrobe.',
  'Describe a talent show judged entirely by houseplants.',
  'Invent a new breakfast cereal called Brave Flakes.',
  'Write a lost-property notice for a missing Tuesday.',
  'Explain why the town fountain has started serving cocoa.',
  'Draft a speech for the winner of the Kindness Cup.',
  'Write a nature note about migrating shopping lists.',
  'Describe a train that only stops at places beginning with B.',
  'Invent a museum of almost-useful inventions.',
  'Write a bedtime warning about overly ambitious slippers.',
  'Explain why the bakery window now displays poetry.',
  'Create a club newsletter for the Society of Careful Giants.',
  'Write a review of a concert performed by rain on a tin roof.',
  'Describe a village competition for the most dramatic sneeze.',
  'Invent a new dance called the Polite Potato.',
  'Write a letter from a lighthouse to a passing cloud.',
  'Explain why the local chess club now meets in a bakery.',
  'Draft a menu for a picnic held on a flying carpet of toast.',
  'Write a guidebook entry for the Museum of Small Triumphs.',
  'Describe a town where every street is named after a pudding.',
  'Invent a weather vane that points toward the nearest biscuit.',
  'Write a thank-you speech from a rescued rubber duck.',
  'Explain why the moon has opened a second-hand bookshop.',
  'Create a safety poster for people who talk to houseplants.',
  'Write a sports report about a chess match played with biscuits.',
  'Describe a parade of extremely proud watering cans.',
  'Invent a new school prize for the best dramatic pause.',
  'Write a diary page from a very tidy thunderstorm.',
  'Explain why the library now lends out spare courage.',
  'Draft a travel advert for a weekend in a teacup.',
  'Write a folk song about a goose who learned to knit.',
  'Describe a village where the mayor is a well-dressed turnip.',
  'Invent a new board game called Escape from the Laundry Basket.',
  'Write a review of the annual Invisible Orchestra concert.',
  'Explain why the postbox has started writing thank-you notes.',
  'Create a recipe for a cake that tells the truth.',
  'Write a public apology from a runaway shopping list.',
  'Describe a museum of heroic teaspoons.',
  'Invent a holiday called National Quiet Celebration.',
  'Write a letter from a garden gate to a passing breeze.',
  'Explain why the town band now includes a tuba and a toaster.',
  'Draft a bedtime story about a lantern looking for a friend.',
  'Write a nature documentary about migrating umbrellas.',
  'Describe a competition to invent the politest alarm clock.',
  'Invent a new flavour of jam called Brave Apricot.',
  'Write a review of a play performed entirely in whispers.',
  'Explain why the local bakery has hired a cloud as a consultant.',
  'Create a guidebook for visitors to the Island of Spare Buttons.',
];

const genericFamily = [
  'Write a dramatic apology from a toilet roll that ran out at the worst moment.',
  'Invent a family rule about who is allowed to finish the last biscuit.',
  'Describe a royal decree banning soggy socks in the living room.',
  'Write a complaint letter about a sibling who steals the remote.',
  'Explain why the dog has been elected head of household snacks.',
  'Draft a peace treaty after an argument about the last slice of pizza.',
  'Write a sports commentary for a race to the bathroom.',
  'Describe a family talent show judged by a very unimpressed cat.',
  'Invent a new household chore called Advanced Sofa Archaeology.',
  'Write a weather warning for incoming relatives and leftover trifle.',
];

const genericAfterDark = [
  'Write a nightclub review from a very tired disco ball.',
  'Invent a karaoke rulebook for people who cannot remember the chorus.',
  'Describe a midnight diner that only serves dramatic toast.',
  'Write a taxi driver diary from the last hour of a noisy Saturday.',
  'Explain why the hangover fairy now works office hours.',
  'Draft a polite complaint about a neighbour karaoke marathon.',
  'Write a travel guide to the Land of One More Song.',
  'Describe a secret society of people who leave parties early.',
];

const templatesAllAges = [
  'Write a formal complaint from {pet} to {owner}.',
  'Invent a ridiculous new hobby for {household_member}.',
  'Write an apology from {pet} for something they did in the garden.',
  'Explain why {household_member} has been banned from the biscuit tin.',
  'Write a travel brochure starring {household_member} as tour guide.',
  'Describe {pet} opening a very small bakery.',
  'Write a thank-you speech from {household_member} to the family kettle.',
  'Invent a superhero name and catchphrase for {household_member}.',
  'Write a weather report presented by {pet}.',
  'Explain why {household_member} has been chosen to look after the moon.',
  'Draft a menu designed entirely by {pet}.',
  'Write a diary entry from {household_member} after inventing a new dance.',
  'Describe {parent} winning a prize for the world most dramatic sneeze.',
  'Write a letter from {sibling} to a runaway sandwich.',
  'Invent a club founded by {household_member} and {pet}.',
  'Write a review of a concert performed by {household_member}.',
  'Explain why {owner} has appointed {pet} as official taste tester.',
  'Draft a bedtime story starring {household_member} and a brave teaspoon.',
  'Write a job advert for {household_member}, professional cloud herder.',
  'Describe {pet} becoming mayor of the kitchen.',
  'Invent a new family tradition started by {household_member}.',
  'Write a postcard from {household_member} on holiday in a teapot.',
  'Explain why {hobby} has become an Olympic sport in this household.',
  'Write a nature documentary about {habit}.',
  'Describe {running_joke} becoming a local tourist attraction.',
  'Invent a recipe that uses {custom_vocabulary} as the secret ingredient.',
  'Write a public notice about {household_member} and a missing slipper.',
  'Explain why {pet} has started attending evening classes.',
  'Draft a peace treaty between {household_member} and the vacuum cleaner.',
  'Write a sports report about {sibling} versus a particularly proud goose.',
  'Describe {partner} opening a museum of slightly wonky mugs.',
  'Invent a new board game designed by {household_member}.',
  'Write a letter from {pet} requesting a longer walk and a biscuit.',
  'Explain why {household_member} has been asked to judge a cabbage show.',
  'Draft a travel diary from {player} visiting the Island of Spare Buttons.',
  'Write a thank-you note from {household_member} to an umbrella.',
  'Describe {pet} hosting a tea party for garden birds.',
  'Invent a family motto chosen by {household_member}.',
  'Write a review of {household_member} performing a magic trick with toast.',
  'Explain why {parent} has been invited to open a new library of jokes.',
];

const templatesFamily = [
  'Write a dramatic complaint from {household_member} about the last biscuit.',
  'Explain why {sibling} has been banned from choosing the television programme.',
  'Invent a new excuse {household_member} uses to avoid washing up.',
  'Write a roast of {household_member} that stays affectionate and silly.',
  'Describe {pet} exposing a family secret about missing socks.',
  'Write a courtroom drama about who finished {household_member}\'s leftovers.',
  'Explain why {household_member} now owes the household a ridiculous favour.',
  'Draft a family newsletter headline about {running_joke}.',
];

const templatesAfterDark = [
  'Write a karaoke review starring {household_member}.',
  'Invent a nightclub signature drink named after {household_member}.',
  'Describe {household_member} surviving a very noisy Saturday night.',
  'Write a taxi confession from {player} after one more song.',
];

function item(id, prompt, rating, tags, personalised) {
  return { id, prompt, contentRating: rating, tags, personalised };
}

const generic = [
  ...genericAllAges.map((prompt, index) => item(`wm-generic-${index + 1}`, prompt, 'all-ages', [], false)),
  ...genericFamily.map((prompt, index) =>
    item(`wm-generic-family-${index + 1}`, prompt, 'family-unfiltered', ['toilet-humour', 'embarrassment'], false),
  ),
  ...genericAfterDark.map((prompt, index) =>
    item(`wm-generic-dark-${index + 1}`, prompt, 'after-dark', ['alcohol', 'dark-humour'], false),
  ),
];

const templates = [
  ...templatesAllAges.map((prompt, index) =>
    item(`wm-template-${index + 1}`, prompt, 'all-ages', ['personalised-humour'], true),
  ),
  ...templatesFamily.map((prompt, index) =>
    item(`wm-template-family-${index + 1}`, prompt, 'family-unfiltered', ['personalised-humour', 'roasting'], true),
  ),
  ...templatesAfterDark.map((prompt, index) =>
    item(`wm-template-dark-${index + 1}`, prompt, 'after-dark', ['personalised-humour', 'alcohol'], true),
  ),
];

if (generic.length < 100) {
  throw new Error(`Need 100 generic prompts, got ${generic.length}`);
}
if (templates.length < 50) {
  throw new Error(`Need 50 templates, got ${templates.length}`);
}

const unique = new Set([...generic, ...templates].map((entry) => entry.prompt.toLowerCase()));
if (unique.size !== generic.length + templates.length) {
  throw new Error('Duplicate prompts found');
}

const source = `import type { ContentTag } from '@playroom/shared';

export interface WordMischiefPrompt {
  id: string;
  prompt: string;
  contentRating: 'all-ages' | 'family-unfiltered' | 'after-dark';
  tags: ContentTag[];
  personalised: boolean;
}

export const WORD_MISCHIEF_GENERIC_PROMPTS: WordMischiefPrompt[] = ${JSON.stringify(generic, null, 2)};

export const WORD_MISCHIEF_TEMPLATES: WordMischiefPrompt[] = ${JSON.stringify(templates, null, 2)};

export const GENERIC_PROMPT_COUNT = WORD_MISCHIEF_GENERIC_PROMPTS.length;
export const TEMPLATE_PROMPT_COUNT = WORD_MISCHIEF_TEMPLATES.length;
`;

writeFileSync(new URL('../games/word-mischief/src/prompts.ts', import.meta.url), source);
console.log(`generic=${generic.length} templates=${templates.length}`);
