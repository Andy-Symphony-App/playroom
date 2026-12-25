export const PUNCTUATION = ['.', ',', '!', '?', "'"];

export interface DraftTile {
  id: string;
  value: string;
  category: string;
}

export interface CanvasTile {
  key: string;
  id: string;
  x: number;
  y: number;
}

export function moveTile(draft: string[], index: number, direction: -1 | 1): { draft: string[]; index: number } {
  const target = index + direction;
  if (index < 0 || index >= draft.length || target < 0 || target >= draft.length) return { draft, index };
  const next = [...draft];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return { draft: next, index: target };
}

/** Reading order for a freeform canvas: top-to-bottom rows, then left-to-right. */
export function readingOrder<T extends { x: number; y: number }>(tiles: T[], rowSlack = 24): T[] {
  const remaining = [...tiles].sort((left, right) => left.y - right.y || left.x - right.x);
  const ordered: T[] = [];
  while (remaining.length > 0) {
    const rowY = remaining[0]!.y;
    const row = remaining.filter((tile) => Math.abs(tile.y - rowY) <= rowSlack).sort((left, right) => left.x - right.x);
    ordered.push(...row);
    for (const tile of row) {
      remaining.splice(remaining.indexOf(tile), 1);
    }
  }
  return ordered;
}

export function canvasDraftIds(tiles: CanvasTile[]): string[] {
  return readingOrder(tiles).map((tile) => tile.id);
}

export function reflowCanvas(ids: string[], width: number, tileWidth = 78, tileHeight = 44, gap = 8): CanvasTile[] {
  const maxX = Math.max(tileWidth + 16, width);
  let x = 8;
  let y = 8;
  return ids.map((id, index) => {
    if (x > 8 && x + tileWidth > maxX - 8) {
      x = 8;
      y += tileHeight + gap;
    }
    const tile = { key: `${id}#${index}`, id, x, y };
    x += tileWidth + gap;
    return tile;
  });
}

export function nextCanvasSlot(tiles: CanvasTile[], width: number, tileWidth = 78, tileHeight = 44, gap = 8): { x: number; y: number } {
  if (tiles.length === 0) return { x: 8, y: 8 };
  const last = readingOrder(tiles).at(-1)!;
  const x = last.x + tileWidth + gap;
  if (x + tileWidth > Math.max(tileWidth + 16, width) - 8) {
    return { x: 8, y: last.y + tileHeight + gap };
  }
  return { x, y: last.y };
}

/** Resolves a draft id to the word a player should see, including reusable connectors. */
export function resolveDraftTile(id: string, tiles: DraftTile[]): DraftTile {
  if (id.startsWith('connector:')) {
    return { id, value: id.slice('connector:'.length), category: 'connector' };
  }
  if (PUNCTUATION.includes(id)) {
    return { id, value: id, category: 'punctuation' };
  }
  return tiles.find((tile) => tile.id === id) ?? { id, value: id, category: 'punctuation' };
}

/** Drops ids that are no longer in the bank, for example after a redraw. */
export function pruneDraft(draft: string[], tiles: DraftTile[]): string[] {
  const owned = new Set(tiles.map((tile) => tile.id));
  return draft.filter((id) => PUNCTUATION.includes(id) || id.startsWith('connector:') || owned.has(id));
}

export function draftText(draft: string[], tiles: DraftTile[]): string {
  const lookup = new Map(tiles.map((tile) => [tile.id, tile.value]));
  let text = '';
  for (const id of draft) {
    if (PUNCTUATION.includes(id)) {
      text = `${text.trimEnd()}${id}`;
    } else if (id.startsWith('connector:')) {
      const value = id.slice('connector:'.length);
      text = text ? `${text} ${value}` : value;
    } else {
      const value = lookup.get(id);
      if (value) text = text ? `${text} ${value}` : value;
    }
  }
  return text.trim();
}

/** Stable paper style for a tile, so it looks the same after shuffling or reconnecting. */
export function tileStyle(id: string, variants = 6): number {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % variants;
}
