import { randomBytes, timingSafeEqual } from 'node:crypto';

export function createToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export function tokensEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }
  return timingSafeEqual(leftBuffer, rightBuffer);
}
