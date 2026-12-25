export interface HouseholdProfile {
  id: string;
  name: string;
  avatar?: string;
  nicknames: string[];
  kind: 'person' | 'pet';
  petSpecies: string | null;
  ageClassification: string;
  hobbies: string[];
  personality: string[];
  habits: string[];
  favouriteSayings: string[];
  runningJokes: string[];
  customVocabulary: string[];
  personalisationConsent: boolean;
  excludedTopics: string[];
  privateNotes: string;
}

export interface HouseholdRelationship {
  id: string;
  fromProfileId: string;
  toProfileId: string;
  type: string;
  label?: string | null;
}

export interface ContentItem {
  id: string;
  contentType: string;
  category: string;
  difficulty?: string | null;
  reviewStatus?: string;
  usageCount?: number;
  enabled: boolean;
  flagged: boolean;
  attribution: string;
  license: string;
  provider: string;
  contentRating?: string;
  payload: Record<string, unknown>;
}
