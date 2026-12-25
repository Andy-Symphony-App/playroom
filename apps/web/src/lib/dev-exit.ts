export const DEV_EXIT_SHORTCUT = 'Control+Shift+E or Command+Shift+E';

export function isDevExitShortcut(event: {
  key: string;
  code?: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  repeat?: boolean;
}): boolean {
  if (event.repeat || event.altKey || !event.shiftKey) {
    return false;
  }
  if (!event.ctrlKey && !event.metaKey) {
    return false;
  }
  return event.key.toLowerCase() === 'e' || event.code === 'KeyE';
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}
