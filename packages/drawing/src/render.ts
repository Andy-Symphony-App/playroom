import { PAPER_COLOUR, type Artwork, type DrawAction, type DrawingPoint } from './types.js';

export interface RenderTarget {
  width: number;
  height: number;
  getContext(type: '2d'): CanvasRenderingContext2D | null;
}

function scaleFor(target: RenderTarget, artwork: Artwork): { sx: number; sy: number; ox: number; oy: number } {
  const scale = Math.min(target.width / artwork.width, target.height / artwork.height);
  return {
    sx: scale,
    sy: scale,
    ox: (target.width - artwork.width * scale) / 2,
    oy: (target.height - artwork.height * scale) / 2,
  };
}

function applyPoint(ctx: CanvasRenderingContext2D, point: DrawingPoint, transform: { sx: number; sy: number; ox: number; oy: number }): void {
  ctx.lineTo(transform.ox + point.x * transform.sx, transform.oy + point.y * transform.sy);
}

function drawStroke(ctx: CanvasRenderingContext2D, action: Extract<DrawAction, { kind: 'stroke' }>, transform: { sx: number; sy: number; ox: number; oy: number }, until = action.points.length): void {
  const points = action.points.slice(0, Math.max(1, until));
  if (points.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = action.width * transform.sx;
  if (action.tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = '#000';
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = action.color;
  }
  ctx.beginPath();
  ctx.moveTo(transform.ox + points[0]!.x * transform.sx, transform.oy + points[0]!.y * transform.sy);
  if (points.length === 1) {
    ctx.lineTo(transform.ox + points[0]!.x * transform.sx + 0.01, transform.oy + points[0]!.y * transform.sy);
  } else {
    for (let index = 1; index < points.length; index += 1) {
      applyPoint(ctx, points[index]!, transform);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawShape(ctx: CanvasRenderingContext2D, action: Extract<DrawAction, { kind: 'shape' }>, transform: { sx: number; sy: number; ox: number; oy: number }): void {
  const x1 = transform.ox + action.start.x * transform.sx;
  const y1 = transform.oy + action.start.y * transform.sy;
  const x2 = transform.ox + action.end.x * transform.sx;
  const y2 = transform.oy + action.end.y * transform.sy;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = action.width * transform.sx;
  ctx.strokeStyle = action.color;
  ctx.beginPath();
  if (action.shape === 'rectangle') {
    ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
  } else if (action.shape === 'ellipse') {
    ctx.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.moveTo((x1 + x2) / 2, Math.min(y1, y2));
    ctx.lineTo(Math.min(x1, x2), Math.max(y1, y2));
    ctx.lineTo(Math.max(x1, x2), Math.max(y1, y2));
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

export function renderArtwork(
  target: RenderTarget,
  artwork: Artwork,
  options: { fadeBefore?: number; paper?: string } = {},
): void {
  const ctx = target.getContext('2d');
  if (!ctx) return;
  const transform = scaleFor(target, artwork);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, target.width, target.height);
  ctx.fillStyle = options.paper ?? PAPER_COLOUR;
  ctx.fillRect(transform.ox, transform.oy, artwork.width * transform.sx, artwork.height * transform.sy);
  artwork.actions.forEach((action, index) => {
    if (options.fadeBefore !== undefined && index < options.fadeBefore) {
      ctx.globalAlpha = 0.18;
    } else {
      ctx.globalAlpha = 1;
    }
    if (action.kind === 'clear') {
      ctx.globalAlpha = 1;
      ctx.fillStyle = options.paper ?? PAPER_COLOUR;
      ctx.fillRect(transform.ox, transform.oy, artwork.width * transform.sx, artwork.height * transform.sy);
      return;
    }
    if (action.kind === 'stroke') {
      drawStroke(ctx, action, transform);
      return;
    }
    drawShape(ctx, action, transform);
  });
  ctx.restore();
}

export function replayDurationMs(artwork: Artwork, reducedMotion = false): number {
  if (reducedMotion) return 0;
  const points = artwork.actions.reduce((total, action) => total + (action.kind === 'stroke' ? action.points.length : 1), 0);
  return Math.min(8_000, Math.max(2_000, points * 12));
}

export function renderArtworkProgress(
  target: RenderTarget,
  artwork: Artwork,
  progress: number,
  options: { paper?: string } = {},
): void {
  const clamped = Math.min(1, Math.max(0, progress));
  if (clamped >= 1) {
    renderArtwork(target, artwork, options);
    return;
  }
  const total = artwork.actions.reduce((sum, action) => sum + (action.kind === 'stroke' ? Math.max(1, action.points.length) : 1), 0) || 1;
  let remaining = clamped * total;
  const partial: Artwork = { ...artwork, actions: [] };
  for (const action of artwork.actions) {
    const cost = action.kind === 'stroke' ? Math.max(1, action.points.length) : 1;
    if (remaining >= cost) {
      partial.actions.push(action);
      remaining -= cost;
      continue;
    }
    if (action.kind === 'stroke' && remaining > 0) {
      partial.actions.push({ ...action, points: action.points.slice(0, Math.max(1, Math.ceil(remaining))) });
    }
    break;
  }
  renderArtwork(target, partial, options);
}
