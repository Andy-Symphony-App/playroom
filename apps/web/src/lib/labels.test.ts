import { describe, expect, it } from 'vitest';
import { connectionLabel, screenLabel, televisionStatusLabel } from './labels';

describe('operator labels', () => {
  it('uses friendly television screen names', () => {
    expect(screenLabel('game-config')).toBe('Game setup');
    expect(screenLabel('main-menu')).toBe('Main menu');
  });

  it('uses friendly connection names', () => {
    expect(connectionLabel('connected')).toBe('Connected');
    expect(connectionLabel('reconnecting')).toBe('Reconnecting');
  });

  it('describes television browser connections without claiming HDMI', () => {
    expect(televisionStatusLabel(0)).toBe('No television display connected');
    expect(televisionStatusLabel(1)).toBe('Television display connected');
    expect(televisionStatusLabel(2)).toBe('2 television displays connected');
  });
});
