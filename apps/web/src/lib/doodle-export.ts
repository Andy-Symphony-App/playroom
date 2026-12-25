import { type Artwork } from '@playroom/drawing';
import { renderArtwork } from '@playroom/drawing/render';
import type { PublicDoodleStory } from '@playroom/shared';

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth) current = next;
    else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function exportComicStrip(story: PublicDoodleStory, includeNames: boolean): Promise<Blob> {
  const width = 1600;
  const panels = story.steps.filter((step) => step.kind === 'draw' || step.kind === 'write');
  const columns = panels.length > 4 ? 2 : 2;
  const panelWidth = 720;
  const artHeight = 420;
  const captionHeight = 120;
  const header = 180;
  const rows = Math.ceil(panels.length / columns);
  const height = header + rows * (artHeight + captionHeight + 24) + 40;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.min(height, 8000);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not draw the comic.');
  ctx.fillStyle = '#22203C';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#FFCE65';
  ctx.font = '700 54px Outfit, sans-serif';
  ctx.fillText('Lost in Doodle', 48, 72);
  ctx.fillStyle = '#FFFCF5';
  ctx.font = '28px Outfit, sans-serif';
  for (const [index, line] of wrapText(ctx, story.prompt, 1480).entries()) {
    ctx.fillText(line, 48, 118 + index * 34);
  }
  panels.forEach((panel, index) => {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const x = 48 + col * (panelWidth + 40);
    const y = header + row * (artHeight + captionHeight + 24);
    ctx.fillStyle = '#FFFCF5';
    ctx.fillRect(x, y, panelWidth, artHeight + captionHeight);
    if (panel.kind === 'draw' && panel.artwork) {
      const art = document.createElement('canvas');
      art.width = panelWidth - 24;
      art.height = artHeight - 24;
      renderArtwork(art, panel.artwork as Artwork);
      ctx.drawImage(art, x + 12, y + 12);
    } else {
      ctx.fillStyle = '#22203C';
      ctx.font = '28px Outfit, sans-serif';
      wrapText(ctx, panel.text ?? '', panelWidth - 48).forEach((line, lineIndex) => {
        ctx.fillText(line, x + 24, y + 80 + lineIndex * 36);
      });
    }
    ctx.fillStyle = '#22203C';
    ctx.font = '22px Outfit, sans-serif';
    const caption = [
      panel.label,
      includeNames && panel.authorName ? panel.authorName : null,
      panel.challengeLabel,
    ].filter(Boolean).join(' · ');
    ctx.fillText(caption, x + 16, y + artHeight + 36);
  });
  return await new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Comic export failed.'))), 'image/png');
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
