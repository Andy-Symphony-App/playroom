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
  /** How prompts refer to this profile. Null means unspecified, so wording stays neutral. */
  pronouns: Pronouns | null;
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

export type Pronouns = 'he' | 'she' | 'they';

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
  pronouns?: Pronouns | null;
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
