export function formatNameList(names: string[]): string {
  const cleaned = names.map((name) => name.trim()).filter(Boolean);
  if (cleaned.length === 0) {
    return '';
  }
  if (cleaned.length === 1) {
    return cleaned[0] ?? '';
  }
  if (cleaned.length === 2) {
    return `${cleaned[0]} and ${cleaned[1]}`;
  }
  return `${cleaned.slice(0, -1).join(', ')} and ${cleaned[cleaned.length - 1]}`;
}

export function winnerHeadline(names: string[]): string {
  if (names.length === 0) {
    return 'No winner yet';
  }
  if (names.length === 1) {
    return names[0] ?? 'Winner';
  }
  return `${formatNameList(names)} share the win`;
}
