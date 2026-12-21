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
  /** Keep the whole board in frame most of the game; zoom only on key
   *  attacks and the final piece, so viewers can analyse the position. */
  wideBoard?: boolean;
  /** Noticeable zoom on key moves/attacks even with wideBoard, returning
   *  to the wide board between them so the position stays readable. */
  activeZoom?: boolean;
  /** Bigger, higher-contrast move badges that hold longer. */
  bigBadges?: boolean;
  /** Final banner/end card keep the board (and the mated king) in frame:
   *  no blur pull-away, banner up top, end card as a bottom strip. */
  keepFinalBoard?: boolean;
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
  /** Black-and-white phonk interlude on the mating piece, inserted right
   *  before the final mating move: hard zoom, CHECKMATE text wall, clock
   *  ring, floating mini boards, glitch and flash, then back to colour
   *  for the mate itself. Only fires when the line ends in checkmate.
   *  `true` uses the default 6.5s; pass `{duration}` to retime it. */
  mateEdit?:
    | boolean
    | {
        duration?: number;
        minimal?: boolean;
        livingHead?: boolean;
        /** Brighter minimal scene: glow, orbits, particles, floating glyphs. */
        bright?: boolean;
        /** Final-move glyph orbits around the hero head in the scene. */
        orbitPiece?: boolean;
        /** Brilliant-move "!!" marks flying around the hero in the scene. */
        brilliantMarks?: boolean;
        /** Scene cuts in hard on its first frame (land it on a lyric onset). */
        sharpEntry?: boolean;
        /** Scene eases in over ~0.85s with a continuing dolly instead of
         *  a hard cut (start it just before the lyric onset). */
        smoothEntry?: boolean;
        /** Suspense build-up before the scene: vignette closes in,
         *  pulse rings and a teaser line while the board holds. */
        suspense?: boolean;
        /** Lead-in before the scene: pull back to the whole board, hold it
         *  still so viewers can analyse, then push in on the final piece
         *  so the scene lands exactly on the lyric onset. Seconds each. */
        preScene?: {pullback: number; hold: number; push: number};
        subtitles?: string[];
        /** Index into `moves`: insert the interlude right before this
         *  move even when the line does not end in checkmate (e.g. a
         *  resignation finish). Defaults to the mating move. */
        atMove?: number;
      };
  /** Intro card headline when it differs from the title chip, e.g.
   *  "ПОСЛЕДНЯЯ ПАРТИЯ" over the hero photo. */
  introTitle?: string;
  /** Banner after the final move for a non-mate finish, e.g. "1-0"
   *  when Black resigns. Without it only checkmate gets a banner. */
  resultBanner?: string;
  /** CSS aspect-ratio of the cut-out heroImage, e.g. "740 / 807".
   *  Defaults to the witty-alien head proportions. */
  heroAspect?: string;
  /** Eyelid placement for the living-head blink, in % of the hero box.
   *  Defaults to the witty-alien eyes; set `false` to disable. */
  heroBlink?: false | {eyes: number[]; top: number; width: number; height: number; color: string};
  /** Hero width as a fraction of frame width in the intro / minimal
   *  scene, and the scene translateX % (face off-centre in the crop). */
  heroIntroWidth?: number;
  heroSceneWidth?: number;
  heroSceneShift?: number;
  /** Optional hero image (path to a local file, inlined by the CLI):
   *  shown round in the intro and flashing inside the mateEdit montage. */
  heroImage?: string;
  /** Optional antennae layer (transparent PNG aligned with a cut-out
   *  heroImage head): springs with a phase lag in the living-head scene. */
  heroAntennaeImage?: string;
  /** Beat (BPM) the hero image sways to inside mateEdit, witty-alien
   *  style: head tilts side to side on the beat over a space backdrop
   *  (stars, Earth, a passing UFO, bracket subtitles). */
  heroBeatBpm?: number;
  /** Seconds from scene start to the first musical beat onset, so the
   *  head sway locks to the track even when the scene cuts in early. */
  heroBeatOffset?: number;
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
