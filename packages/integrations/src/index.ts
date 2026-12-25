export type IntegrationKind =
  | 'tv-audio'
  | 'player-audio'
  | 'sacn'
  | 'art-net'
  | 'wled'
  | 'mqtt'
  | 'esp32';

export interface IntegrationDescriptor {
  kind: IntegrationKind;
  requiredForGameplay: false;
  implemented: false;
  summary: string;
}

export const plannedIntegrations: IntegrationDescriptor[] = [
  {
    kind: 'tv-audio',
    requiredForGameplay: false,
    implemented: false,
    summary: 'Shared television sound effects and stingers.',
  },
  {
    kind: 'player-audio',
    requiredForGameplay: false,
    implemented: false,
    summary: 'Private audio cues on player phones.',
  },
  {
    kind: 'sacn',
    requiredForGameplay: false,
    implemented: false,
    summary: 'Optional sACN lighting output.',
  },
  {
    kind: 'art-net',
    requiredForGameplay: false,
    implemented: false,
    summary: 'Optional Art-Net lighting output.',
  },
  {
    kind: 'wled',
    requiredForGameplay: false,
    implemented: false,
    summary: 'Optional WLED HTTP/UDP control.',
  },
  {
    kind: 'mqtt',
    requiredForGameplay: false,
    implemented: false,
    summary: 'Optional MQTT bridge for room devices.',
  },
  {
    kind: 'esp32',
    requiredForGameplay: false,
    implemented: false,
    summary: 'Optional ESP32 show-control devices.',
  },
];
