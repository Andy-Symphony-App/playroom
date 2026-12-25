import { z } from 'zod';
import {
  DRAWING_COLOURS,
  DRAWING_HEIGHT,
  DRAWING_SCHEMA_VERSION,
  DRAWING_WIDTH,
  DRAWING_WIDTHS,
  MAX_DRAWING_ACTIONS,
  MAX_DRAWING_BYTES,
  MAX_DRAWING_POINTS,
  emptyArtwork,
  type Artwork,
  type DrawAction,
} from './types.js';

const finite = z.number().finite();
const pointSchema = z.object({
  x: finite.min(-20).max(DRAWING_WIDTH + 20),
  y: finite.min(-20).max(DRAWING_HEIGHT + 20),
  t: finite.min(0).max(120_000),
});

const colourSchema = z.string().refine((value) => (DRAWING_COLOURS as readonly string[]).includes(value), {
  message: 'Choose a colour from the drawing palette.',
});

const widthSchema = z.number().refine((value) => (DRAWING_WIDTHS as readonly number[]).includes(value), {
  message: 'Choose a supported brush size.',
});

const idSchema = z.string().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/);

const strokeSchema = z.object({
  kind: z.literal('stroke'),
  id: idSchema,
  tool: z.enum(['pen', 'eraser']),
  color: colourSchema,
  width: widthSchema,
  points: z.array(pointSchema).min(1).max(2_000),
});

const shapeSchema = z.object({
  kind: z.literal('shape'),
  id: idSchema,
  shape: z.enum(['rectangle', 'ellipse', 'triangle']),
  color: colourSchema,
  width: widthSchema,
  start: pointSchema,
  end: pointSchema,
});

const clearSchema = z.object({
  kind: z.literal('clear'),
  id: idSchema,
});

export const artworkSchema = z.object({
  schemaVersion: z.literal(DRAWING_SCHEMA_VERSION),
  width: z.literal(DRAWING_WIDTH),
  height: z.literal(DRAWING_HEIGHT),
  actions: z.array(z.discriminatedUnion('kind', [strokeSchema, shapeSchema, clearSchema])).max(MAX_DRAWING_ACTIONS),
});

export class DrawingError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function pointCount(actions: DrawAction[]): number {
  return actions.reduce((total, action) => {
    if (action.kind === 'stroke') return total + action.points.length;
    if (action.kind === 'shape') return total + 2;
    return total;
  }, 0);
}

export function parseArtwork(input: unknown): Artwork {
  const encoded = JSON.stringify(input ?? null);
  if (encoded.length > MAX_DRAWING_BYTES) {
    throw new DrawingError('DRAWING_TOO_LARGE', 'That drawing is too large to save.');
  }
  const parsed = artworkSchema.safeParse(input);
  if (!parsed.success) {
    throw new DrawingError('INVALID_DRAWING', 'That drawing could not be saved. Try a simpler sketch.');
  }
  if (pointCount(parsed.data.actions) > MAX_DRAWING_POINTS) {
    throw new DrawingError('DRAWING_TOO_LARGE', 'That drawing has too many points.');
  }
  return parsed.data;
}

export function sanitiseArtwork(input: unknown): Artwork {
  if (input == null) return emptyArtwork();
  return parseArtwork(input);
}

export function downsampleStroke(points: Array<{ x: number; y: number; t: number }>, minDistance = 1.6): Array<{ x: number; y: number; t: number }> {
  if (points.length <= 2) return points;
  const kept = [points[0]!];
  for (let index = 1; index < points.length - 1; index += 1) {
    const previous = kept[kept.length - 1]!;
    const current = points[index]!;
    const dx = current.x - previous.x;
    const dy = current.y - previous.y;
    if (dx * dx + dy * dy >= minDistance * minDistance) {
      kept.push(current);
    }
  }
  kept.push(points[points.length - 1]!);
  return kept;
}
