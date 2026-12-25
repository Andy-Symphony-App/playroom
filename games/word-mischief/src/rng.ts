export function hashSeed(seed: string): number {
  let hash = 2166136261;
  for (const char of seed) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createRng(seed: string): () => number {
  let state = hashSeed(seed) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

export function shuffleInPlace<T>(items: T[], random: () => number): T[] {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    const current = items[index]!;
    items[index] = items[swap]!;
    items[swap] = current;
  }
  return items;
}

export function pickMany<T>(items: T[], count: number, random: () => number): T[] {
  if (items.length === 0 || count <= 0) {
    return [];
  }
  const pool = [...items];
  const picked: T[] = [];
  while (picked.length < count) {
    if (pool.length === 0) {
      pool.push(...items);
    }
    const index = Math.floor(random() * pool.length);
    picked.push(pool.splice(index, 1)[0]!);
  }
  return picked;
}
