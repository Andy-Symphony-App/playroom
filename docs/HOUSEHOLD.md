# Household engine

The household service lives in `packages/household`. It is independent of any one game.

## Profiles

A household profile can be a person or a pet. Profiles store:

- name and nicknames
- avatar, stored as a single emoji
- person or pet classification
- pet species where applicable
- optional age classification
- hobbies, personality, habits, favourite sayings, running jokes
- custom vocabulary
- personalisation consent
- excluded topics
- private notes

The operator dashboard can create and edit those fields. Private notes stay operator-only. Saving a profile without sending private notes keeps the existing notes. Public clients receive a reduced profile with id, name, nicknames, avatar, kind, and species.

Guests can join a session without linking a household profile.

## Relationships

Relationships are stored between two individual profiles. Playroom does not assign a global Mum or Dad role.

Supported types:

- parent and child
- siblings
- partners
- grandparents and grandchildren
- friends
- pet and owner
- custom labels

When the operator saves a relationship, the inverse edge is stored as well so placeholders such as `{parent}` and `{owner}` can be resolved from either side. The operator dashboard shows each pair once, in friendly language such as “Alex looks after Miso”.

## Personalisation consent

A profile is used in generated prompts only when personalisation consent is enabled. Excluded topics block matching prompt text. Sexualised prompts involving children, teens, or pets are rejected.
