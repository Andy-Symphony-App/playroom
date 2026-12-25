import type { HouseholdProfile, HouseholdRelationship } from './types.js';

export function relatedProfiles(
  profileId: string,
  type: HouseholdRelationship['type'],
  profiles: HouseholdProfile[],
  relationships: HouseholdRelationship[],
): HouseholdProfile[] {
  const ids = relationships
    .filter((relationship) => relationship.fromProfileId === profileId && relationship.type === type)
    .map((relationship) => relationship.toProfileId);
  return profiles.filter((profile) => ids.includes(profile.id));
}

export function resolveRelationshipPlaceholder(
  placeholder: string,
  subject: HouseholdProfile,
  profiles: HouseholdProfile[],
  relationships: HouseholdRelationship[],
): HouseholdProfile | null {
  switch (placeholder) {
    case 'owner':
      return relatedProfiles(subject.id, 'owned-pet', profiles, relationships)[0]
        ?? relatedProfiles(subject.id, 'pet-owner', profiles, relationships)[0]
        ?? null;
    case 'pet':
      return subject.kind === 'pet'
        ? subject
        : relatedProfiles(subject.id, 'pet-owner', profiles, relationships)[0] ?? null;
    case 'parent':
      return relatedProfiles(subject.id, 'child', profiles, relationships)[0] ?? null;
    case 'sibling':
      return relatedProfiles(subject.id, 'sibling', profiles, relationships)[0] ?? null;
    case 'partner':
      return relatedProfiles(subject.id, 'partner', profiles, relationships)[0] ?? null;
    case 'household_member':
      return subject.kind === 'person' ? subject : null;
    default:
      return null;
  }
}
