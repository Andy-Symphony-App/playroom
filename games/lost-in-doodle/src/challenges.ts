export const DOODLE_CHALLENGES = [
  'one-stroke',
  'disappearing-ink',
  'shape-shifter',
  'speed-sketch',
  'one-colour',
  'plot-twist',
] as const;

export type DoodleChallengeId = (typeof DOODLE_CHALLENGES)[number];

export const CHALLENGE_LABELS: Record<DoodleChallengeId, string> = {
  'one-stroke': 'One Stroke',
  'disappearing-ink': 'Disappearing Ink',
  'shape-shifter': 'Shape Shifter',
  'speed-sketch': 'Speed Sketch',
  'one-colour': 'One Colour',
  'plot-twist': 'Plot Twist',
};

export const PLOT_TWISTS = [
  'Everything floats upwards.',
  'A tiny marching band arrives.',
  'The scene takes place underwater.',
  "The protagonist's shoes become enormous.",
  'A sudden snowstorm interrupts the plan.',
  'The furniture comes to life.',
  'The characters swap sizes.',
  'A very confused delivery driver appears.',
  'Gravity stops working.',
  'A polite goose takes charge.',
  'The lights go out except for one torch.',
  'Everyone is suddenly wearing party hats.',
] as const;

export function challengeInstruction(id: DoodleChallengeId, twist?: string): string {
  if (id === 'one-stroke') return 'Draw with one continuous stroke at a time. Undo lets you try again.';
  if (id === 'disappearing-ink') return 'Earlier lines fade on your screen. The saved drawing keeps every stroke.';
  if (id === 'shape-shifter') return 'Use rectangle, triangle and ellipse tools instead of freehand.';
  if (id === 'speed-sketch') return 'You have 15 seconds for this sketch. Everyone else keeps the usual timer.';
  if (id === 'one-colour') return 'Choose one ink colour. The palette stays locked for this drawing.';
  return twist ?? 'A plot twist has arrived. Draw the continuation with this extra surprise.';
}
