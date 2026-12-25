import type { ContentTag } from '@playroom/shared';
import { WORD_MISCHIEF_EXTRA_PROMPTS, WORD_MISCHIEF_EXTRA_TEMPLATES } from './prompts-extra.js';

export interface WordMischiefPrompt {
  id: string;
  prompt: string;
  contentRating: 'all-ages' | 'family-unfiltered' | 'after-dark';
  tags: ContentTag[];
  personalised: boolean;
  category?: string;
}

export const WORD_MISCHIEF_GENERIC_PROMPTS: WordMischiefPrompt[] = [
  {
    "id": "wm-generic-1",
    "prompt": "Write a weather forecast for a town made entirely of toast.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-2",
    "prompt": "Invent a polite complaint about a dragon who keeps borrowing sugar.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-3",
    "prompt": "Describe the opening ceremony of the International Sock Folding Games.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-4",
    "prompt": "Write the menu for a restaurant that only serves invisible soup.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-5",
    "prompt": "Explain why the moon has applied for a library card.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-6",
    "prompt": "Draft a travel brochure for a holiday inside a teapot.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-7",
    "prompt": "Write a bedtime story about a brave teaspoon.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-8",
    "prompt": "Invent the rules of a sport played entirely with cushions.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-9",
    "prompt": "Describe a museum exhibit called Ordinary Tuesday.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-10",
    "prompt": "Write a thank-you letter from a confused scarecrow.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-11",
    "prompt": "Create a slogan for a company that delivers silence.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-12",
    "prompt": "Explain how to train a pigeon to post letters politely.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-13",
    "prompt": "Write the minutes of a meeting held by garden gnomes.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-14",
    "prompt": "Describe a parade celebrating slightly burnt toast.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-15",
    "prompt": "Invent a new school subject called Advanced Daydreaming.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-16",
    "prompt": "Write a recipe for courage that uses pantry ingredients.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-17",
    "prompt": "Explain why umbrellas have started a trade union.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-18",
    "prompt": "Draft a missing-poster for a runaway meatball.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-19",
    "prompt": "Write a lullaby for a sleepless lighthouse.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-20",
    "prompt": "Describe the secret life of a very ambitious doormat.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-21",
    "prompt": "Invent a holiday where everyone swaps voices for an hour.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-22",
    "prompt": "Write an apology from a bicycle that arrived late.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-23",
    "prompt": "Create a guidebook for tourists visiting a kitchen drawer.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-24",
    "prompt": "Explain why the local geese have formed a marching band.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-25",
    "prompt": "Write a review of a play performed by teaspoons.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-26",
    "prompt": "Describe a weather warning for unexpected compliments.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-27",
    "prompt": "Invent a club for people who collect interesting crumbs.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-28",
    "prompt": "Write a job advert for a professional cloud herder.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-29",
    "prompt": "Explain how a sandwich became mayor of a small village.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-30",
    "prompt": "Draft a peace treaty between cats and vacuum cleaners.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-31",
    "prompt": "Write a diary entry from a suitcase on its first holiday.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-32",
    "prompt": "Describe a museum of forgotten sandwich fillings.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-33",
    "prompt": "Invent a new flavour of ice cream called Quiet Thunder.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-34",
    "prompt": "Write a letter to the future from a garden shed.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-35",
    "prompt": "Explain why the town clock has started telling jokes.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-36",
    "prompt": "Create a safety leaflet for riding a particularly dramatic sofa.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-37",
    "prompt": "Write a sports commentary for a race between snails and slippers.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-38",
    "prompt": "Describe a royal visit from the King of Slightly Damp Towels.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-39",
    "prompt": "Invent a board game where the winner must tell the truth kindly.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-40",
    "prompt": "Write a nature documentary about urban shopping trolleys.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-41",
    "prompt": "Explain why the bakery has hired a poet as night manager.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-42",
    "prompt": "Draft an invitation to a tea party for left-handed robots.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-43",
    "prompt": "Write a folk tale about a lantern that wanted to be a drum.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-44",
    "prompt": "Describe the annual festival of mismatched socks.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-45",
    "prompt": "Invent a new Olympic event called Competitive Tidying.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-46",
    "prompt": "Write a weather report from inside a snow globe.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-47",
    "prompt": "Explain why the library books have started whispering advice.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-48",
    "prompt": "Create a travel diary from a very small suitcase.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-49",
    "prompt": "Write a public notice about polite dragons in the park.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-50",
    "prompt": "Describe a cooking show hosted by a nervous cabbage.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-51",
    "prompt": "Invent a new punctuation mark for extremely good news.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-52",
    "prompt": "Write a letter of recommendation for a heroic teapot.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-53",
    "prompt": "Explain why the moon has started delivering newspapers.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-54",
    "prompt": "Draft a user manual for a machine that sorts giggles.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-55",
    "prompt": "Write a review of the world championship of quiet sneezes.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-56",
    "prompt": "Describe a village where every house is shaped like a boot.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-57",
    "prompt": "Invent a school motto for the Academy of Useful Nonsense.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-58",
    "prompt": "Write a song introduction for a choir of kettles.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-59",
    "prompt": "Explain why the local pigeons have opened a bakery.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-60",
    "prompt": "Create a map of a country that exists only on rainy afternoons.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-61",
    "prompt": "Write a postcard from a holiday spent inside a wardrobe.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-62",
    "prompt": "Describe a talent show judged entirely by houseplants.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-63",
    "prompt": "Invent a new breakfast cereal called Brave Flakes.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-64",
    "prompt": "Write a lost-property notice for a missing Tuesday.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-65",
    "prompt": "Explain why the town fountain has started serving cocoa.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-66",
    "prompt": "Draft a speech for the winner of the Kindness Cup.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-67",
    "prompt": "Write a nature note about migrating shopping lists.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-68",
    "prompt": "Describe a train that only stops at places beginning with B.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-69",
    "prompt": "Invent a museum of almost-useful inventions.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-70",
    "prompt": "Write a bedtime warning about overly ambitious slippers.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-71",
    "prompt": "Explain why the bakery window now displays poetry.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-72",
    "prompt": "Create a club newsletter for the Society of Careful Giants.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-73",
    "prompt": "Write a review of a concert performed by rain on a tin roof.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-74",
    "prompt": "Describe a village competition for the most dramatic sneeze.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-75",
    "prompt": "Invent a new dance called the Polite Potato.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-76",
    "prompt": "Write a letter from a lighthouse to a passing cloud.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-77",
    "prompt": "Explain why the local chess club now meets in a bakery.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-78",
    "prompt": "Draft a menu for a picnic held on a flying carpet of toast.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-79",
    "prompt": "Write a guidebook entry for the Museum of Small Triumphs.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-80",
    "prompt": "Describe a town where every street is named after a pudding.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-81",
    "prompt": "Invent a weather vane that points toward the nearest biscuit.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-82",
    "prompt": "Write a thank-you speech from a rescued rubber duck.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-83",
    "prompt": "Explain why the moon has opened a second-hand bookshop.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-84",
    "prompt": "Create a safety poster for people who talk to houseplants.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-85",
    "prompt": "Write a sports report about a chess match played with biscuits.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-86",
    "prompt": "Describe a parade of extremely proud watering cans.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-87",
    "prompt": "Invent a new school prize for the best dramatic pause.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-88",
    "prompt": "Write a diary page from a very tidy thunderstorm.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-89",
    "prompt": "Explain why the library now lends out spare courage.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-90",
    "prompt": "Draft a travel advert for a weekend in a teacup.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-91",
    "prompt": "Write a folk song about a goose who learned to knit.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-92",
    "prompt": "Describe a village where the mayor is a well-dressed turnip.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-93",
    "prompt": "Invent a new board game called Escape from the Laundry Basket.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-94",
    "prompt": "Write a review of the annual Invisible Orchestra concert.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-95",
    "prompt": "Explain why the postbox has started writing thank-you notes.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-96",
    "prompt": "Create a recipe for a cake that tells the truth.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-97",
    "prompt": "Write a public apology from a runaway shopping list.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-98",
    "prompt": "Describe a museum of heroic teaspoons.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-99",
    "prompt": "Invent a holiday called National Quiet Celebration.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-100",
    "prompt": "Write a letter from a garden gate to a passing breeze.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-101",
    "prompt": "Explain why the town band now includes a tuba and a toaster.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-102",
    "prompt": "Draft a bedtime story about a lantern looking for a friend.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-103",
    "prompt": "Write a nature documentary about migrating umbrellas.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-104",
    "prompt": "Describe a competition to invent the politest alarm clock.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-105",
    "prompt": "Invent a new flavour of jam called Brave Apricot.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-106",
    "prompt": "Write a review of a play performed entirely in whispers.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-107",
    "prompt": "Explain why the local bakery has hired a cloud as a consultant.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-108",
    "prompt": "Create a guidebook for visitors to the Island of Spare Buttons.",
    "contentRating": "all-ages",
    "tags": [],
    "personalised": false
  },
  {
    "id": "wm-generic-family-1",
    "prompt": "Write a dramatic apology from a toilet roll that ran out at the worst moment.",
    "contentRating": "family-unfiltered",
    "tags": [
      "toilet-humour",
      "embarrassment"
    ],
    "personalised": false
  },
  {
    "id": "wm-generic-family-2",
    "prompt": "Invent a family rule about who is allowed to finish the last biscuit.",
    "contentRating": "family-unfiltered",
    "tags": [
      "toilet-humour",
      "embarrassment"
    ],
    "personalised": false
  },
  {
    "id": "wm-generic-family-3",
    "prompt": "Describe a royal decree banning soggy socks in the living room.",
    "contentRating": "family-unfiltered",
    "tags": [
      "toilet-humour",
      "embarrassment"
    ],
    "personalised": false
  },
  {
    "id": "wm-generic-family-4",
    "prompt": "Write a complaint letter about a sibling who steals the remote.",
    "contentRating": "family-unfiltered",
    "tags": [
      "toilet-humour",
      "embarrassment"
    ],
    "personalised": false
  },
  {
    "id": "wm-generic-family-5",
    "prompt": "Explain why the dog has been elected head of household snacks.",
    "contentRating": "family-unfiltered",
    "tags": [
      "toilet-humour",
      "embarrassment"
    ],
    "personalised": false
  },
  {
    "id": "wm-generic-family-6",
    "prompt": "Draft a peace treaty after an argument about the last slice of pizza.",
    "contentRating": "family-unfiltered",
    "tags": [
      "toilet-humour",
      "embarrassment"
    ],
    "personalised": false
  },
  {
    "id": "wm-generic-family-7",
    "prompt": "Write a sports commentary for a race to the bathroom.",
    "contentRating": "family-unfiltered",
    "tags": [
      "toilet-humour",
      "embarrassment"
    ],
    "personalised": false
  },
  {
    "id": "wm-generic-family-8",
    "prompt": "Describe a family talent show judged by a very unimpressed cat.",
    "contentRating": "family-unfiltered",
    "tags": [
      "toilet-humour",
      "embarrassment"
    ],
    "personalised": false
  },
  {
    "id": "wm-generic-family-9",
    "prompt": "Invent a new household chore called Advanced Sofa Archaeology.",
    "contentRating": "family-unfiltered",
    "tags": [
      "toilet-humour",
      "embarrassment"
    ],
    "personalised": false
  },
  {
    "id": "wm-generic-family-10",
    "prompt": "Write a weather warning for incoming relatives and leftover trifle.",
    "contentRating": "family-unfiltered",
    "tags": [
      "toilet-humour",
      "embarrassment"
    ],
    "personalised": false
  },
  {
    "id": "wm-generic-dark-1",
    "prompt": "Write a nightclub review from a very tired disco ball.",
    "contentRating": "after-dark",
    "tags": [
      "alcohol",
      "dark-humour"
    ],
    "personalised": false
  },
  {
    "id": "wm-generic-dark-2",
    "prompt": "Invent a karaoke rulebook for people who cannot remember the chorus.",
    "contentRating": "after-dark",
    "tags": [
      "alcohol",
      "dark-humour"
    ],
    "personalised": false
  },
  {
    "id": "wm-generic-dark-3",
    "prompt": "Describe a midnight diner that only serves dramatic toast.",
    "contentRating": "after-dark",
    "tags": [
      "alcohol",
      "dark-humour"
    ],
    "personalised": false
  },
  {
    "id": "wm-generic-dark-4",
    "prompt": "Write a taxi driver diary from the last hour of a noisy Saturday.",
    "contentRating": "after-dark",
    "tags": [
      "alcohol",
      "dark-humour"
    ],
    "personalised": false
  },
  {
    "id": "wm-generic-dark-5",
    "prompt": "Explain why the hangover fairy now works office hours.",
    "contentRating": "after-dark",
    "tags": [
      "alcohol",
      "dark-humour"
    ],
    "personalised": false
  },
  {
    "id": "wm-generic-dark-6",
    "prompt": "Draft a polite complaint about a neighbour karaoke marathon.",
    "contentRating": "after-dark",
    "tags": [
      "alcohol",
      "dark-humour"
    ],
    "personalised": false
  },
  {
    "id": "wm-generic-dark-7",
    "prompt": "Write a travel guide to the Land of One More Song.",
    "contentRating": "after-dark",
    "tags": [
      "alcohol",
      "dark-humour"
    ],
    "personalised": false
  },
  {
    "id": "wm-generic-dark-8",
    "prompt": "Describe a secret society of people who leave parties early.",
    "contentRating": "after-dark",
    "tags": [
      "alcohol",
      "dark-humour"
    ],
    "personalised": false
  }
];

export const WORD_MISCHIEF_TEMPLATES: WordMischiefPrompt[] = [
  {
    "id": "wm-template-1",
    "prompt": "Write a formal complaint from {pet} to {owner}.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-2",
    "prompt": "Invent a ridiculous new hobby for {household_member}.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-3",
    "prompt": "Write an apology from {pet} for something they did in the garden.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-4",
    "prompt": "Explain why {household_member} has been banned from the biscuit tin.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-5",
    "prompt": "Write a travel brochure starring {household_member} as tour guide.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-6",
    "prompt": "Describe {pet} opening a very small bakery.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-7",
    "prompt": "Write a thank-you speech from {household_member} to the family kettle.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-8",
    "prompt": "Invent a superhero name and catchphrase for {household_member}.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-9",
    "prompt": "Write a weather report presented by {pet}.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-10",
    "prompt": "Explain why {household_member} has been chosen to look after the moon.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-11",
    "prompt": "Draft a menu designed entirely by {pet}.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-12",
    "prompt": "Write a diary entry from {household_member} after inventing a new dance.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-13",
    "prompt": "Describe {parent} winning a prize for the world most dramatic sneeze.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-14",
    "prompt": "Write a letter from {sibling} to a runaway sandwich.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-15",
    "prompt": "Invent a club founded by {household_member} and {pet}.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-16",
    "prompt": "Write a review of a concert performed by {household_member}.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-17",
    "prompt": "Explain why {owner} has appointed {pet} as official taste tester.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-18",
    "prompt": "Draft a bedtime story starring {household_member} and a brave teaspoon.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-19",
    "prompt": "Write a job advert for {household_member}, professional cloud herder.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-20",
    "prompt": "Describe {pet} becoming mayor of the kitchen.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-21",
    "prompt": "Invent a new family tradition started by {household_member}.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-22",
    "prompt": "Write a postcard from {household_member} on holiday in a teapot.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-23",
    "prompt": "Explain why {hobby} has become an Olympic sport in this household.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-24",
    "prompt": "Write a nature documentary about {habit}.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-25",
    "prompt": "Describe {running_joke} becoming a local tourist attraction.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-26",
    "prompt": "Invent a recipe that uses {custom_vocabulary} as the secret ingredient.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-27",
    "prompt": "Write a public notice about {household_member} and a missing slipper.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-28",
    "prompt": "Explain why {pet} has started attending evening classes.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-29",
    "prompt": "Draft a peace treaty between {household_member} and the vacuum cleaner.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-30",
    "prompt": "Write a sports report about {sibling} versus a particularly proud goose.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-31",
    "prompt": "Describe {partner} opening a museum of slightly wonky mugs.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-32",
    "prompt": "Invent a new board game designed by {household_member}.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-33",
    "prompt": "Write a letter from {pet} requesting a longer walk and a biscuit.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-34",
    "prompt": "Explain why {household_member} has been asked to judge a cabbage show.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-35",
    "prompt": "Draft a travel diary from {player} visiting the Island of Spare Buttons.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-36",
    "prompt": "Write a thank-you note from {household_member} to an umbrella.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-37",
    "prompt": "Describe {pet} hosting a tea party for garden birds.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-38",
    "prompt": "Invent a family motto chosen by {household_member}.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-39",
    "prompt": "Write a review of {household_member} performing a magic trick with toast.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-40",
    "prompt": "Explain why {parent} has been invited to open a new library of jokes.",
    "contentRating": "all-ages",
    "tags": [
      "personalised-humour"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-family-1",
    "prompt": "Write a dramatic complaint from {household_member} about the last biscuit.",
    "contentRating": "family-unfiltered",
    "tags": [
      "personalised-humour",
      "roasting"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-family-2",
    "prompt": "Explain why {sibling} has been banned from choosing the television programme.",
    "contentRating": "family-unfiltered",
    "tags": [
      "personalised-humour",
      "roasting"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-family-3",
    "prompt": "Invent a new excuse {household_member} uses to avoid washing up.",
    "contentRating": "family-unfiltered",
    "tags": [
      "personalised-humour",
      "roasting"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-family-4",
    "prompt": "Write a roast of {household_member} that stays affectionate and silly.",
    "contentRating": "family-unfiltered",
    "tags": [
      "personalised-humour",
      "roasting"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-family-5",
    "prompt": "Describe {pet} exposing a family secret about missing socks.",
    "contentRating": "family-unfiltered",
    "tags": [
      "personalised-humour",
      "roasting"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-family-6",
    "prompt": "Write a courtroom drama about who finished {household_member}'s leftovers.",
    "contentRating": "family-unfiltered",
    "tags": [
      "personalised-humour",
      "roasting"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-family-7",
    "prompt": "Explain why {household_member} now owes the household a ridiculous favour.",
    "contentRating": "family-unfiltered",
    "tags": [
      "personalised-humour",
      "roasting"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-family-8",
    "prompt": "Draft a family newsletter headline about {running_joke}.",
    "contentRating": "family-unfiltered",
    "tags": [
      "personalised-humour",
      "roasting"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-dark-1",
    "prompt": "Write a karaoke review starring {household_member}.",
    "contentRating": "after-dark",
    "tags": [
      "personalised-humour",
      "alcohol"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-dark-2",
    "prompt": "Invent a nightclub signature drink named after {household_member}.",
    "contentRating": "after-dark",
    "tags": [
      "personalised-humour",
      "alcohol"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-dark-3",
    "prompt": "Describe {household_member} surviving a very noisy Saturday night.",
    "contentRating": "after-dark",
    "tags": [
      "personalised-humour",
      "alcohol"
    ],
    "personalised": true
  },
  {
    "id": "wm-template-dark-4",
    "prompt": "Write a taxi confession from {player} after one more song.",
    "contentRating": "after-dark",
    "tags": [
      "personalised-humour",
      "alcohol"
    ],
    "personalised": true
  }
];

function inferPromptCategory(prompt: string): string {
  const text = prompt.toLowerCase();
  if (/christmas|santa|turkey|cracker/.test(text)) return 'Christmas Chaos';
  if (/dog|cat|pet|puppy|kitten/.test(text)) return 'Pets Behaving Badly';
  if (/apology|apologise|sorry/.test(text)) return 'Apology Letters';
  if (/review|restaurant|hotel|holiday/.test(text)) return 'Terrible Reviews';
  if (/warning|label/.test(text)) return 'Warning Labels';
  if (/excuse/.test(text)) return 'Questionable Excuses';
  if (/complaint/.test(text)) return 'Complaint Letters';
  if (/job|application|cv|interview/.test(text)) return 'Job Applications';
  if (/dating|profile/.test(text)) return 'Dating Profiles';
  if (/news|headline|report|neighbour/.test(text)) return 'Ridiculous News Reports';
  if (/toilet|bathroom|loo|underwear/.test(text)) return 'Toilet Humour';
  if (/accuse|blame/.test(text)) return 'Fictional Accusations';
  if (/announce|notice|cancelled/.test(text)) return 'Absurd Announcements';
  if (/habit|family tradition/.test(text)) return 'Family Habits';
  if (/mum|dad|parent|brother|sister|family/.test(text)) return 'Family Disasters';
  return 'Everyday Nonsense';
}

WORD_MISCHIEF_GENERIC_PROMPTS.push(...WORD_MISCHIEF_EXTRA_PROMPTS);
WORD_MISCHIEF_TEMPLATES.push(...WORD_MISCHIEF_EXTRA_TEMPLATES);
for (const prompt of [...WORD_MISCHIEF_GENERIC_PROMPTS, ...WORD_MISCHIEF_TEMPLATES]) {
  prompt.category ??= inferPromptCategory(prompt.prompt);
}

export const GENERIC_PROMPT_COUNT = WORD_MISCHIEF_GENERIC_PROMPTS.length;
export const TEMPLATE_PROMPT_COUNT = WORD_MISCHIEF_TEMPLATES.length;
