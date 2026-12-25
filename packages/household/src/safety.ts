import type { HouseholdProfile } from './types.js';

const SEXUAL_TOPICS = ['sex', 'sexual', 'intimate', 'nude', 'explicit'];

export function isProtectedProfile(profile: HouseholdProfile): boolean {
  return profile.kind === 'pet' || profile.ageClassification === 'child' || profile.ageClassification === 'teen';
}

export function promptInvolvesProtectedSubject(
  profiles: HouseholdProfile[],
  text: string,
): boolean {
  const lowered = text.toLowerCase();
  const sexual = SEXUAL_TOPICS.some((topic) => lowered.includes(topic));
  if (!sexual) {
    return false;
  }
  return profiles.some((profile) => isProtectedProfile(profile) && lowered.includes(profile.name.toLowerCase()));
}

export function profileAllowsPersonalisation(profile: HouseholdProfile): boolean {
  return profile.personalisationConsent;
}

export function topicIsExcluded(profile: HouseholdProfile, topic: string): boolean {
  return profile.excludedTopics.some((entry) => entry.toLowerCase() === topic.toLowerCase());
}
