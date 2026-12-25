import type { DatabaseSync } from 'node:sqlite';
import { normalizeAvatar, parseAvatar } from '@playroom/shared';
import type { HouseholdProfile, HouseholdProfileInput, HouseholdRelationship, PublicHouseholdProfile } from './types.js';

function parseJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function mapProfile(row: Record<string, unknown>): HouseholdProfile {
  return {
    id: String(row.id),
    name: String(row.name),
    nicknames: parseJson(String(row.nicknames_json), []),
    avatar: normalizeAvatar(String(row.avatar)),
    kind: row.kind as HouseholdProfile['kind'],
    petSpecies: row.pet_species ? String(row.pet_species) : null,
    ageClassification: row.age_classification as HouseholdProfile['ageClassification'],
    pronouns: row.pronouns === 'he' || row.pronouns === 'she' || row.pronouns === 'they' ? row.pronouns : null,
    hobbies: parseJson(String(row.hobbies_json), []),
    personality: parseJson(String(row.personality_json), []),
    habits: parseJson(String(row.habits_json), []),
    favouriteSayings: parseJson(String(row.favourite_sayings_json), []),
    runningJokes: parseJson(String(row.running_jokes_json), []),
    customVocabulary: parseJson(String(row.custom_vocabulary_json), []),
    personalisationConsent: Boolean(row.personalisation_consent),
    excludedTopics: parseJson(String(row.excluded_topics_json), []),
    privateNotes: String(row.private_notes ?? ''),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

export function toPublicProfile(profile: HouseholdProfile): PublicHouseholdProfile {
  return {
    id: profile.id,
    name: profile.name,
    nicknames: profile.nicknames,
    avatar: profile.avatar,
    kind: profile.kind,
    petSpecies: profile.petSpecies,
  };
}

export function listProfiles(db: DatabaseSync): HouseholdProfile[] {
  return db.prepare('SELECT * FROM household_profiles ORDER BY name').all().map((row) => mapProfile(row as Record<string, unknown>));
}

export function getProfile(db: DatabaseSync, id: string): HouseholdProfile | null {
  const row = db.prepare('SELECT * FROM household_profiles WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? mapProfile(row) : null;
}

export function upsertProfile(db: DatabaseSync, id: string, input: HouseholdProfileInput, now = Date.now()): HouseholdProfile {
  const existing = getProfile(db, id);
  const avatar = parseAvatar(input.avatar);
  if (!avatar) {
    throw new Error('Choose one emoji.');
  }
  db.prepare(
    `INSERT INTO household_profiles (
      id, name, nicknames_json, avatar, kind, pet_species, age_classification, hobbies_json, personality_json,
      habits_json, favourite_sayings_json, running_jokes_json, custom_vocabulary_json, personalisation_consent,
      excluded_topics_json, private_notes, created_at, updated_at, pronouns
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      nicknames_json = excluded.nicknames_json,
      avatar = excluded.avatar,
      kind = excluded.kind,
      pet_species = excluded.pet_species,
      age_classification = excluded.age_classification,
      hobbies_json = excluded.hobbies_json,
      personality_json = excluded.personality_json,
      habits_json = excluded.habits_json,
      favourite_sayings_json = excluded.favourite_sayings_json,
      running_jokes_json = excluded.running_jokes_json,
      custom_vocabulary_json = excluded.custom_vocabulary_json,
      personalisation_consent = excluded.personalisation_consent,
      excluded_topics_json = excluded.excluded_topics_json,
      private_notes = excluded.private_notes,
      pronouns = excluded.pronouns,
      updated_at = excluded.updated_at`,
  ).run(
    id,
    input.name,
    JSON.stringify(input.nicknames ?? []),
    avatar,
    input.kind,
    input.petSpecies ?? null,
    input.ageClassification ?? 'unspecified',
    JSON.stringify(input.hobbies ?? []),
    JSON.stringify(input.personality ?? []),
    JSON.stringify(input.habits ?? []),
    JSON.stringify(input.favouriteSayings ?? []),
    JSON.stringify(input.runningJokes ?? []),
    JSON.stringify(input.customVocabulary ?? []),
    input.personalisationConsent === false ? 0 : 1,
    JSON.stringify(input.excludedTopics ?? []),
    input.privateNotes ?? existing?.privateNotes ?? '',
    existing?.createdAt ?? now,
    now,
    // Editors that predate pronouns omit the field; that must not wipe a saved value.
    (input.pronouns === undefined ? existing?.pronouns : input.pronouns) ?? '',
  );
  return getProfile(db, id)!;
}

export function deleteProfile(db: DatabaseSync, id: string): void {
  db.prepare('DELETE FROM household_relationships WHERE from_profile_id = ? OR to_profile_id = ?').run(id, id);
  db.prepare('DELETE FROM household_profiles WHERE id = ?').run(id);
}

export function listRelationships(db: DatabaseSync): HouseholdRelationship[] {
  return db.prepare('SELECT * FROM household_relationships').all().map((row) => {
    const record = row as Record<string, unknown>;
    return {
      id: String(record.id),
      fromProfileId: String(record.from_profile_id),
      toProfileId: String(record.to_profile_id),
      type: record.type as HouseholdRelationship['type'],
      label: record.label ? String(record.label) : null,
      createdAt: Number(record.created_at),
    };
  });
}

export function addRelationship(
  db: DatabaseSync,
  relationship: Omit<HouseholdRelationship, 'createdAt'> & { createdAt?: number },
): void {
  db.prepare(
    `INSERT INTO household_relationships (id, from_profile_id, to_profile_id, type, label, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    relationship.id,
    relationship.fromProfileId,
    relationship.toProfileId,
    relationship.type,
    relationship.label,
    relationship.createdAt ?? Date.now(),
  );
}

export function deleteRelationship(db: DatabaseSync, id: string): void {
  db.prepare('DELETE FROM household_relationships WHERE id = ?').run(id);
}
