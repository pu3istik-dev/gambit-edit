export type BadgeKind =
  | 'book' // 📖 opening theory
  | 'excellent' // ✓
  | 'best' // ★
  | '!' // only move
  | '?' // mistake
  | '!!' // brilliant
  | '??' // blunder
  | '#'; // checkmate

export type ArrowSpec = {
  from: string;
  to: string;
  color?: string;
  dashed?: boolean;
};

export type MoveSpec = {
  /** SAN, e.g. "Nxe5". Annotation suffixes (!, ?, !!, ??) are stripped and
   *  turned into a badge when `badge` is not given explicitly. */
  san: string;
  badge?: BadgeKind;
  label?: string;
  /** Force slow "key move" pacing + camera zoom for this move. */
  key?: boolean;
  /** Dramatic slow-motion flight (~2.7x a key move) with a freeze just
   *  before landing, a bigger hero piece and a harder camera push.
   *  Meant for the mating move. Implies key pacing. */
  slowMo?: boolean;
  arrow?: ArrowSpec;
  /** Extra squares to highlight while this move is on screen. */
  highlight?: string[];
};

export type Theme = {
  bg: string;
  lightSquare: string;
  darkSquare: string;
  accent: string;
  brilliant: string;
  blunder: string;
  gold: string;
};

export type Timing = {
  intro: number;
  openingStep: number;
  openingMoveDur: number;
  keyStep: number;
  keyMoveDur: number;
  trapCard: number;
  mateHold: number;
  endCard: number;
};

export type Format = '4:5' | '9:16' | '1:1';

export type GameConfig = {
  title: string;
  hook?: string;
  orientation?: 'white' | 'black';
  format?: Format;
  fps?: number;
  /** Start from a custom position instead of the initial one. */
  startFen?: string;
  trapCard?: {
    title: string;
    subtitle?: string;
    /** Index into `moves`: the card is shown right before this move. */
    atMove: number;
  };
  endCard?: {
    title?: string;
    /** Defaults to the last few plies of the line. */
    line?: string;
  };
  moves: MoveSpec[];
  theme?: Partial<Theme>;
  timing?: Partial<Timing>;
  /** Path to your own music file, relative to the repo root. Optional. */
  music?: string;
};

export const DEFAULT_THEME: Theme = {
  bg: '#101014',
  lightSquare: '#E9E9EC',
  darkSquare: '#83838C',
  accent: '#2ED9FF',
  brilliant: '#12D6C3',
  blunder: '#FF3B30',
  gold: '#FFC93C',
};

export const DEFAULT_TIMING: Timing = {
  intro: 2.6,
  openingStep: 0.62,
  openingMoveDur: 0.42,
  keyStep: 1.45,
  keyMoveDur: 0.75,
  trapCard: 2.3,
  mateHold: 1.7,
  endCard: 2.6,
};

export const FORMAT_DIMS: Record<Format, {width: number; height: number}> = {
  '4:5': {width: 1080, height: 1350},
  '9:16': {width: 1080, height: 1920},
  '1:1': {width: 1080, height: 1080},
};

export const BADGE_LABELS: Record<BadgeKind, string> = {
  book: 'Book',
  excellent: 'Excellent',
  best: 'Best',
  '!': 'Only move',
  '?': 'Mistake',
  '!!': 'Brilliant',
  '??': 'Blunder',
  '#': 'Checkmate',
};
