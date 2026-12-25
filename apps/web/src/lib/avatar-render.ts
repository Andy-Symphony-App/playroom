export interface AvatarGlyph {
  kind: 'emoji';
  value: string;
}

export function renderAvatarGlyph(avatar: string): AvatarGlyph {
  return {
    kind: 'emoji',
    value: avatar,
  };
}
