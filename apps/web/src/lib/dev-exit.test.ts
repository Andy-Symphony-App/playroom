import { describe, expect, it } from 'vitest';
import { isDevExitShortcut } from './dev-exit';

describe('development exit shortcut', () => {
  it('accepts Control+Shift+E and Command+Shift+E', () => {
    expect(isDevExitShortcut({ key: 'e', ctrlKey: true, metaKey: false, shiftKey: true, altKey: false })).toBe(true);
    expect(isDevExitShortcut({ key: 'E', ctrlKey: false, metaKey: true, shiftKey: true, altKey: false })).toBe(true);
  });

  it('ignores plain keys and other modifier combinations', () => {
    expect(isDevExitShortcut({ key: 'e', ctrlKey: false, metaKey: false, shiftKey: true, altKey: false })).toBe(false);
    expect(isDevExitShortcut({ key: 'e', ctrlKey: true, metaKey: false, shiftKey: false, altKey: false })).toBe(false);
    expect(isDevExitShortcut({ key: 'e', ctrlKey: true, metaKey: false, shiftKey: true, altKey: true })).toBe(false);
    expect(isDevExitShortcut({ key: 'e', ctrlKey: true, metaKey: false, shiftKey: true, altKey: false, repeat: true })).toBe(false);
  });
});
