import { describe, expect, it } from 'vitest';
import { emptyArtwork } from './types.js';
import { downsampleStroke, parseArtwork } from './validate.js';

describe('drawing validation', () => {
  it('accepts a canonical blank artwork', () => {
    expect(parseArtwork(emptyArtwork()).actions).toEqual([]);
  });

  it('rejects oversized, malformed, and script-like payloads', () => {
    expect(() => parseArtwork({ schemaVersion: 1, width: 800, height: 600, actions: [{ kind: 'stroke', id: '<svg>', tool: 'pen', color: '#222222', width: 5, points: [{ x: 1, y: 1, t: 0 }] }] })).toThrow();
    expect(() => parseArtwork({ schemaVersion: 1, width: 800, height: 600, actions: [{ kind: 'stroke', id: 'a1', tool: 'pen', color: '#ffffff', width: 5, points: [{ x: 1, y: 1, t: 0 }] }] })).toThrow();
    expect(() => parseArtwork({ schemaVersion: 1, width: 400, height: 600, actions: [] })).toThrow();
  });

  it('downsamples long strokes without dropping the endpoints', () => {
    const points = Array.from({ length: 40 }, (_, index) => ({ x: index, y: index, t: index }));
    const reduced = downsampleStroke(points, 4);
    expect(reduced[0]).toEqual(points[0]);
    expect(reduced.at(-1)).toEqual(points.at(-1));
    expect(reduced.length).toBeLessThan(points.length);
  });
});
