import type { HouseholdProfile } from '@playroom/household';

const MAX_TILE_WORDS = 3;

/**
 * Word tiles drawn from consenting profiles: names, hobbies, habits, and pet species.
 * Private notes, sayings, and running jokes stay out of the word bank.
 */
export function householdWordTiles(profiles: HouseholdProfile[]): string[] {
  const words = profiles
    .filter((profile) => profile.personalisationConsent)
    .flatMap((profile) => [profile.name, ...profile.hobbies, ...profile.habits, ...(profile.petSpecies ? [profile.petSpecies] : [])])
    .map((value) => value.trim())
    .filter((value) => value.length > 0 && value.split(/\s+/).length <= MAX_TILE_WORDS);
  const seen = new Set<string>();
  return words.filter((value) => {
    const key = value.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
