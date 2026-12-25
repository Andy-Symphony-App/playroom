export const DRAWING_WIDTH = 800;
export const DRAWING_HEIGHT = 600;
export const DRAWING_SCHEMA_VERSION = 1;
export const MAX_DRAWING_ACTIONS = 500;
export const MAX_DRAWING_POINTS = 20_000;
export const MAX_DRAWING_BYTES = 1_000_000;
export const DRAWING_COLOURS = ['#222222', '#F04747', '#2572E5', '#289C61', '#B87400', '#9856CB'] as const;
export const DRAWING_WIDTHS = [2, 5, 9] as const;
export const PAPER_COLOUR = '#FFFCF5';

export type DrawingColour = (typeof DRAWING_COLOURS)[number];
export type DrawingWidth = (typeof DRAWING_WIDTHS)[number];
export type DrawingTool = 'pen' | 'eraser';
export type DrawingShape = 'rectangle' | 'ellipse' | 'triangle';

export interface DrawingPoint {
  x: number;
  y: number;
  t: number;
}

export interface StrokeAction {
  kind: 'stroke';
  id: string;
  tool: DrawingTool;
  color: string;
  width: number;
  points: DrawingPoint[];
}

export interface ShapeAction {
  kind: 'shape';
  id: string;
  shape: DrawingShape;
  color: string;
  width: number;
  start: DrawingPoint;
  end: DrawingPoint;
}

export interface ClearAction {
  kind: 'clear';
  id: string;
}

export type DrawAction = StrokeAction | ShapeAction | ClearAction;

export interface Artwork {
  schemaVersion: 1;
  width: 800;
  height: 600;
  actions: DrawAction[];
}

export interface DrawingTools {
  pen: boolean;
  eraser: boolean;
  shapes: boolean;
  colours: readonly string[];
  widths: readonly number[];
  oneStroke: boolean;
}

export const STANDARD_TOOLS: DrawingTools = {
  pen: true,
  eraser: true,
  shapes: true,
  colours: DRAWING_COLOURS,
  widths: DRAWING_WIDTHS,
  oneStroke: false,
};

export function emptyArtwork(): Artwork {
  return {
    schemaVersion: 1,
    width: DRAWING_WIDTH,
    height: DRAWING_HEIGHT,
    actions: [],
  };
}

export function isBlankArtwork(artwork: Artwork | null | undefined): boolean {
  if (!artwork) return true;
  return artwork.actions.every((action) => action.kind === 'clear');
}
