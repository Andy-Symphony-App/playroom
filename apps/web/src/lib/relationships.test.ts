import { describe, expect, it } from 'vitest';
import { displayRelationships, friendlyRelationshipSentence } from './relationships';

const names: Record<string, string> = {
  alex: 'Alex',
  miso: 'Miso',
  sam: 'Sam',
};

describe('household relationship language', () => {
  it('uses friendly one-way sentences', () => {
    expect(friendlyRelationshipSentence('Alex', 'Miso', 'pet-owner')).toBe('Alex looks after Miso');
    expect(friendlyRelationshipSentence('Alex', 'Sam', 'parent')).toBe('Alex is a parent of Sam');
    expect(friendlyRelationshipSentence('Alex', 'Sam', 'sibling')).toBe('Alex and Sam are siblings');
  });

  it('hides stored inverse relationships', () => {
    const displayed = displayRelationships(
      [
        { id: '1', fromProfileId: 'miso', toProfileId: 'alex', type: 'owned-pet' },
        { id: '2', fromProfileId: 'alex', toProfileId: 'miso', type: 'pet-owner' },
        { id: '3', fromProfileId: 'alex', toProfileId: 'sam', type: 'sibling' },
        { id: '4', fromProfileId: 'sam', toProfileId: 'alex', type: 'sibling' },
      ],
      (id) => names[id] ?? 'Unknown',
    );
    expect(displayed.map((entry) => entry.sentence)).toEqual(['Alex looks after Miso', 'Alex and Sam are siblings']);
    expect(displayed[0]?.ids).toEqual(['2', '1']);
  });
});
