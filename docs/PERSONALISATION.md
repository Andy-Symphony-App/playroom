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

Original starter templates include:

- Write a formal complaint from {pet} to {owner}.
- Explain why {household_member} has been banned from a supermarket.
- Write an apology from {pet} for something they did in the garden.
- Invent a ridiculous new hobby for {household_member}.

The operator dashboard includes a preview tool. Unsuitable prompts can be skipped.
