# Phase 3.2 — User experience and visual redesign

## Design system

Playroom now uses a shared visual language: dark charcoal surfaces, warm yellow branding, locally bundled Outfit and Bebas Neue, and category accent colours. Reusable cards, buttons, fields, dialogs, empty states, and status indicators live in the Vue client. Fonts and icons are local. There are no CDN assets.

## Navigation

The operator experience is a routed application:

- `/` Home
- `/operator/games`
- `/operator/players`
- `/operator/household`
- `/operator/content`
- `/operator/settings`
- `/operator/diagnostics`
- `/operator/setup`

`/screen`, `/host`, and `/play` are unchanged. Desktop uses a persistent sidebar. Smaller displays use a menu. Direct URLs, refresh, and browser history work through the existing SPA fallback.

## Home and setup

Home focuses on starting a games night: launch, session status, player count, friendly network readiness, television display status, playable games, and shortcuts. Technical bind addresses and socket identifiers stay off the home page.

The optional setup wizard covers television launch, network readiness, content preferences, host pairing, and player joining. It does not claim physical television or phone verification.

## Management pages

Games, players, household, content, settings, and diagnostics keep the previous operator capabilities in dedicated pages. Destructive actions use confirmation dialogs. Copied diagnostics redact pairing credentials.

## Known limitations

- Physical iPhone, iPad, HDMI, and LAN checks remain outstanding.
- Coming-soon games remain unplayable.
- HTTPS, motion controls, and additional games are still out of scope.
