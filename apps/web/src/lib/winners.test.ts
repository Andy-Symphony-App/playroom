import { describe, expect, it } from 'vitest';
import { formatNameList, winnerHeadline } from './winners';

describe('winner presentation', () => {
  it('joins two and three names for sofa-readable ties', () => {
    expect(formatNameList(['Riley', 'Host'])).toBe('Riley and Host');
    expect(formatNameList(['Riley', 'Host', 'Morgan'])).toBe('Riley, Host and Morgan');
  });

  it('announces a shared win without listing ranks as a sentence of ands', () => {
    expect(winnerHeadline(['Riley'])).toBe('Riley');
    expect(winnerHeadline(['Riley', 'Host', 'Morgan'])).toBe('Riley, Host and Morgan share the win');
  });
});
