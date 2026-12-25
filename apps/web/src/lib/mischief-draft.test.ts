import { describe, expect, it } from 'vitest';
import { canvasDraftIds, draftText, readingOrder, reflowCanvas, resolveDraftTile } from './mischief-draft';

const tiles = [{ id: 'tile-1', value: 'toast', category: 'noun' }];

describe('Word Mischief draft tiles', () => {
  it('shows reusable connectors as the word, not the internal id', () => {
    expect(resolveDraftTile('connector:a', tiles)).toEqual({ id: 'connector:a', value: 'a', category: 'connector' });
    expect(draftText(['connector:a', 'tile-1'], tiles)).toBe('a toast');
  });

  it('reads canvas tiles from top to bottom, then left to right', () => {
    expect(
      readingOrder([
        { id: 'b', x: 90, y: 10 },
        { id: 'c', x: 12, y: 60 },
        { id: 'a', x: 8, y: 12 },
      ]).map((tile) => tile.id),
    ).toEqual(['a', 'b', 'c']);
  });

  it('rebuilds a draft from canvas positions after a refresh', () => {
    const placed = reflowCanvas(['connector:a', 'tile-1', '!'], 220);
    expect(canvasDraftIds(placed)).toEqual(['connector:a', 'tile-1', '!']);
  });
});
