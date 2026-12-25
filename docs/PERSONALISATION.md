# Personalised prompt engine

Prompt generation is deterministic, offline, and template-based. It does not call AI or external services.

Supported placeholders:

- `{player}`
- `{household_member}`
- `{pet}`
- `{owner}`
- `{parent}`
- `{sibling}`
- `{partner}`
- `{hobby}`
- `{habit}`
- `{running_joke}`
- `{custom_vocabulary}`

A template is used only when every placeholder can be resolved from consenting household profiles, relationships, and participating players.

Without a seed, a template always picks the same household member. Word Mischief passes its game seed, so the same template picks different consenting family members in different games. The game seed keeps the choice the same within a game.

Word Mischief templates only use `{household_member}`, `{pet}`, `{person1}`, `{person2}`, and `{player}`. These resolve for any household with consenting people and pets, without needing labelled relationships. Examples:

- {pet}'s one-line resignation letter.
- Why {household_member} has been banned from the garden centre.
- Why {person1} and {person2} are no longer allowed to play Monopoly.

The older four `starter-prompt-` templates ask for long-form writing and are disabled for Word Mischief on start. They are not deleted.

The operator dashboard includes a preview tool. Unsuitable prompts can be skipped.
