import { openDatabase } from '@playroom/storage';
import { describe, expect, it } from 'vitest';
import { resolveRelationshipPlaceholder } from './relationships.js';
import { addRelationship, listProfiles, listRelationships, upsertProfile } from './repository.js';
import { promptInvolvesProtectedSubject } from './safety.js';

describe('household engine', () => {
  it('persists profiles and resolves relationships between individuals', () => {
    const database = openDatabase(':memory:');
    const alex = upsertProfile(database.db, 'alex', {
      name: 'Alex',
      avatar: 'comet',
      kind: 'person',
      ageClassification: 'adult',
    });
    const sam = upsertProfile(database.db, 'sam', {
      name: 'Sam',
      avatar: 'nova',
      kind: 'person',
      ageClassification: 'child',
    });
    const miso = upsertProfile(database.db, 'miso', {
      name: 'Miso',
      avatar: 'tide',
      kind: 'pet',
      petSpecies: 'cat',
    });
    addRelationship(database.db, {
      id: 'rel-1',
      fromProfileId: sam.id,
      toProfileId: alex.id,
      type: 'child',
      label: null,
    });
    addRelationship(database.db, {
      id: 'rel-2',
      fromProfileId: miso.id,
      toProfileId: alex.id,
      type: 'owned-pet',
      label: null,
    });

    const profiles = listProfiles(database.db);
    const relationships = listRelationships(database.db);
    expect(resolveRelationshipPlaceholder('parent', sam, profiles, relationships)?.name).toBe('Alex');
    expect(resolveRelationshipPlaceholder('owner', miso, profiles, relationships)?.name).toBe('Alex');
    expect(promptInvolvesProtectedSubject([sam], 'A sexualised joke about Sam')).toBe(true);
    database.close();
  });

  it('keeps private notes when an editor omits them', () => {
    const database = openDatabase(':memory:');
    upsertProfile(database.db, 'alex', {
      name: 'Alex',
      avatar: 'comet',
      kind: 'person',
      privateNotes: 'secret family note',
      nicknames: ['Al'],
    });
    const updated = upsertProfile(database.db, 'alex', {
      name: 'Alex',
      avatar: 'comet',
      kind: 'person',
      nicknames: ['Al'],
      hobbies: ['chess'],
    });
    expect(updated.privateNotes).toBe('secret family note');
    expect(updated.hobbies).toEqual(['chess']);
    expect(updated.avatar).toBe('☄️');
    database.close();
  });

  it('migrates a stored geometric avatar without resetting the profile', () => {
    const database = openDatabase(':memory:');
    database.db
      .prepare(
        `INSERT INTO household_profiles (
          id, name, nicknames_json, avatar, kind, pet_species, age_classification, hobbies_json, personality_json,
          habits_json, favourite_sayings_json, running_jokes_json, custom_vocabulary_json, personalisation_consent,
          excluded_topics_json, private_notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        'alex',
        'Alex',
        '[]',
        'tide',
        'person',
        null,
        'unspecified',
        '[]',
        '[]',
        '[]',
        '[]',
        '[]',
        '[]',
        1,
        '[]',
        '',
        1,
        1,
      );
    expect(listProfiles(database.db)[0]?.avatar).toBe('🌊');
    expect(listProfiles(database.db)[0]?.name).toBe('Alex');
    database.close();
  });

  it('stores pronouns, and an edit that omits them keeps the saved value', () => {
    const database = openDatabase(':memory:');
    const base = { name: 'Dad', avatar: '🦊', kind: 'person' as const, ageClassification: 'adult' as const };
    expect(upsertProfile(database.db, 'dad', base).pronouns).toBeNull();
    expect(upsertProfile(database.db, 'dad', { ...base, pronouns: 'he' }).pronouns).toBe('he');
    expect(upsertProfile(database.db, 'dad', { ...base, nicknames: ['Pops'] }).pronouns).toBe('he');
    expect(upsertProfile(database.db, 'dad', { ...base, pronouns: null }).pronouns).toBeNull();
    database.close();
  });

  it('resolves pet owners in both directions', () => {
    const database = openDatabase(':memory:');
    const owner = upsertProfile(database.db, 'andy', { name: 'Andy', avatar: '🦊', kind: 'person' });
    const dog = upsertProfile(database.db, 'tucker', { name: 'Tucker', avatar: '🐶', kind: 'pet', petSpecies: 'golden retriever' });
    addRelationship(database.db, { id: 'a', fromProfileId: dog.id, toProfileId: owner.id, type: 'owned-pet', label: null });
    addRelationship(database.db, { id: 'b', fromProfileId: owner.id, toProfileId: dog.id, type: 'pet-owner', label: null });
    const profiles = listProfiles(database.db);
    const relationships = listRelationships(database.db);
    expect(resolveRelationshipPlaceholder('owner', dog, profiles, relationships)?.name).toBe('Andy');
    expect(resolveRelationshipPlaceholder('pet', owner, profiles, relationships)?.name).toBe('Tucker');
    database.close();
  });
});
