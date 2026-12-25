import type {
  AgeClassification,
  HouseholdKind,
  PlayerAvatar,
  RelationshipType,
} from '@playroom/shared';

export interface HouseholdProfile {
  id: string;
  name: string;
  nicknames: string[];
  avatar: PlayerAvatar;
  kind: HouseholdKind;
  petSpecies: string | null;
  ageClassification: AgeClassification;
  hobbies: string[];
  personality: string[];
  habits: string[];
  favouriteSayings: string[];
  runningJokes: string[];
  customVocabulary: string[];
  personalisationConsent: boolean;
  excludedTopics: string[];
  privateNotes: string;
  createdAt: number;
  updatedAt: number;
}

export interface PublicHouseholdProfile {
  id: string;
  name: string;
  nicknames: string[];
  avatar: PlayerAvatar;
  kind: HouseholdKind;
  petSpecies: string | null;
}

export interface HouseholdRelationship {
  id: string;
  fromProfileId: string;
  toProfileId: string;
  type: RelationshipType;
  label: string | null;
  createdAt: number;
}

export interface HouseholdProfileInput {
  name: string;
  nicknames?: string[];
  avatar: PlayerAvatar;
  kind: HouseholdKind;
  petSpecies?: string | null;
  ageClassification?: AgeClassification;
  hobbies?: string[];
  personality?: string[];
  habits?: string[];
  favouriteSayings?: string[];
  runningJokes?: string[];
  customVocabulary?: string[];
  personalisationConsent?: boolean;
  excludedTopics?: string[];
  privateNotes?: string;
}
