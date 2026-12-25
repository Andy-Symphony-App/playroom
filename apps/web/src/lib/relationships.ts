import type { HouseholdRelationship } from './operator-types';

const INVERSE: Record<string, string> = {
  parent: 'child',
  child: 'parent',
  sibling: 'sibling',
  partner: 'partner',
  grandparent: 'grandchild',
  grandchild: 'grandparent',
  friend: 'friend',
  'pet-owner': 'owned-pet',
  'owned-pet': 'pet-owner',
};

const CANONICAL = new Set(['parent', 'grandparent', 'pet-owner', 'sibling', 'partner', 'friend', 'custom']);

export interface DisplayRelationship {
  id: string;
  ids: string[];
  sentence: string;
}

function pairKey(relationship: HouseholdRelationship): string {
  const inverse = INVERSE[relationship.type] ?? relationship.type;
  const ends = [relationship.fromProfileId, relationship.toProfileId].sort();
  const types = [relationship.type, inverse].sort();
  return `${ends[0]}:${ends[1]}:${types[0]}:${types[1]}`;
}

function preferCanonical(current: HouseholdRelationship, candidate: HouseholdRelationship): HouseholdRelationship {
  if (CANONICAL.has(candidate.type) && !CANONICAL.has(current.type)) {
    return candidate;
  }
  return current;
}

export function friendlyRelationshipSentence(
  fromName: string,
  toName: string,
  type: string,
  label?: string | null,
): string {
  switch (type) {
    case 'parent':
      return `${fromName} is a parent of ${toName}`;
    case 'child':
      return `${fromName} is a child of ${toName}`;
    case 'sibling':
      return `${fromName} and ${toName} are siblings`;
    case 'partner':
      return `${fromName} and ${toName} are partners`;
    case 'grandparent':
      return `${fromName} is a grandparent of ${toName}`;
    case 'grandchild':
      return `${fromName} is a grandchild of ${toName}`;
    case 'friend':
      return `${fromName} and ${toName} are friends`;
    case 'pet-owner':
      return `${fromName} looks after ${toName}`;
    case 'owned-pet':
      return `${toName} looks after ${fromName}`;
    case 'custom':
      return label ? `${fromName} is ${label} of ${toName}` : `${fromName} is connected to ${toName}`;
    default:
      return `${fromName} is connected to ${toName}`;
  }
}

export function displayRelationships(
  relationships: HouseholdRelationship[],
  nameFor: (id: string) => string,
): DisplayRelationship[] {
  const grouped = new Map<string, HouseholdRelationship>();
  for (const relationship of relationships) {
    const key = pairKey(relationship);
    const existing = grouped.get(key);
    grouped.set(key, existing ? preferCanonical(existing, relationship) : relationship);
  }

  return [...grouped.values()].map((relationship) => {
    const inverseType = INVERSE[relationship.type];
    const inverse = relationships.find(
      (entry) =>
        entry.id !== relationship.id &&
        entry.fromProfileId === relationship.toProfileId &&
        entry.toProfileId === relationship.fromProfileId &&
        entry.type === inverseType,
    );
    return {
      id: relationship.id,
      ids: inverse ? [relationship.id, inverse.id] : [relationship.id],
      sentence: friendlyRelationshipSentence(
        nameFor(relationship.fromProfileId),
        nameFor(relationship.toProfileId),
        relationship.type,
        relationship.label,
      ),
    };
  });
}
