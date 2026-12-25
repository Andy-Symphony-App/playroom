import { maxRating, type ContentPreferences } from '@playroom/content';
import type { HouseholdProfile } from '@playroom/household';

export type RatingCeiling = 'all-ages' | 'family-unfiltered' | 'after-dark';

const ORDER: Record<RatingCeiling, number> = { 'all-ages': 0, 'family-unfiltered': 1, 'after-dark': 2 };
const LABEL: Record<RatingCeiling, string> = {
  'all-ages': 'All Ages',
  'family-unfiltered': 'Family Unfiltered',
  'after-dark': 'After Dark',
};

/**
 * Only profiles explicitly marked child or teen restrict a session. Guests and unspecified or adult
 * profiles never block stronger content, so a household does not need adult links to play After Dark.
 */
export function ageRatingCeiling(
  players: Array<{ householdProfileId: string | null }>,
  profiles: HouseholdProfile[],
): { ceiling: RatingCeiling; reason: 'child' | 'teen' | null } {
  const linked = new Set(players.map((player) => player.householdProfileId).filter(Boolean));
  const ages = profiles.filter((profile) => linked.has(profile.id) && profile.kind !== 'pet').map((profile) => profile.ageClassification);
  if (ages.includes('child')) return { ceiling: 'all-ages', reason: 'child' };
  if (ages.includes('teen')) return { ceiling: 'family-unfiltered', reason: 'teen' };
  return { ceiling: 'after-dark', reason: null };
}

/** Returns a player-facing reason when the prompt or word rating exceeds the table's age ceiling. */
export function ageEligibilityProblem(
  players: Array<{ householdProfileId: string | null }>,
  profiles: HouseholdProfile[],
  ratings: ContentPreferences[],
): string | null {
  const { ceiling, reason } = ageRatingCeiling(players, profiles);
  const strongest = ratings.map((preferences) => maxRating(preferences)).sort((a, b) => ORDER[b] - ORDER[a])[0];
  if (!strongest || ORDER[strongest] <= ORDER[ceiling]) return null;
  const who = reason === 'child' ? 'a child profile' : 'a teen profile';
  return `${LABEL[strongest]} content isn't available while ${who} is playing. Choose ${LABEL[ceiling]} or lower.`;
}
