import { createHash } from 'node:crypto';

export function createDedupeHash(parts: Array<string | null | undefined>): string {
  return createHash('sha256')
    .update(parts.map((part) => (part ?? '').trim().toLowerCase()).join('|'))
    .digest('hex');
}
