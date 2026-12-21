import type {GameConfig, Timing} from './types';
import {DEFAULT_TIMING} from './types';
import type {PieceDef, ResolvedGame, ResolvedMove} from './engine';

export type TimedMove = ResolvedMove & {at: number; dur: number; slowMo: boolean};

export type Timeline = {
  intro: {start: number; end: number};
  moves: TimedMove[];
  trapCard?: {start: number; end: number; atMove: number};
  /** B/W interlude on the mating piece, right before the mating move. */
  mateEdit?: {
    start: number;
    end: number;
    atMove: number;
    /** Pullback/hold/push lead-in ending exactly at `start`. */
    preScene?: {start: number; pullback: number; hold: number; push: number};
  };
  mate?: {start: number; end: number};
  endCard: {start: number; end: number};
  duration: number;
};

/**
 * Lay the game out in time: intro card, fast opening, optional trap card
 * before the key move, slow key moves, mate banner, end card.
 * A move is "slow" when it is marked key, carries a !!/??/# badge, or comes
 * after the trap card.
 */
export const buildTimeline = (config: GameConfig, game: ResolvedGame): Timeline => {
  const timing: Timing = {...DEFAULT_TIMING, ...config.timing};
  const trapAt = config.trapCard?.atMove;
  // Mate edit interlude: only when the line really ends in checkmate, and
  // always glued to the mating move itself (one move before mate = the
  // blunder has just landed, the mating piece gets its moment).
  const mateEditDur = config.mateEdit
    ? Math.min(9, Math.max(2, (typeof config.mateEdit === 'object' ? config.mateEdit.duration : undefined) ?? 6.5))
    : 0;
  // Explicit atMove lets the interlude precede a resignation finish too;
  // without it the scene still only fires on a real checkmate.
  const mateEditAt =
    typeof config.mateEdit === 'object' && config.mateEdit.atMove !== undefined
      ? config.mateEdit.atMove
      : game.isCheckmate
        ? game.moves.length - 1
        : -1;
  let cursor = timing.intro;
  let trapCard: Timeline['trapCard'];
  let mateEdit: Timeline['mateEdit'];
  const moves: TimedMove[] = game.moves.map((move) => {
    if (trapAt !== undefined && move.index === trapAt) {
      trapCard = {start: cursor, end: cursor + timing.trapCard, atMove: trapAt};
      cursor += timing.trapCard;
    }
    if (mateEditDur > 0 && move.index === mateEditAt && move.index > 0) {
      const pre = typeof config.mateEdit === 'object' ? config.mateEdit.preScene : undefined;
      const preDur = pre ? pre.pullback + pre.hold + pre.push : 0;
      mateEdit = {
        start: cursor + preDur,
        end: cursor + preDur + mateEditDur,
        atMove: move.index,
        preScene: pre ? {start: cursor, ...pre} : undefined,
      };
      cursor += preDur + mateEditDur;
    }
    const slowMo = Boolean(move.spec.slowMo);
    const slow = slowMo || move.key || (trapAt !== undefined && move.index >= trapAt);
    const at = cursor;
    // Slow-mo mating flight: ~2.7x a key move in the air, then a held beat
    // on the landed piece before the mate banner takes over.
    const dur = slowMo ? timing.keyMoveDur * 2.7 : slow ? timing.keyMoveDur : timing.openingMoveDur;
    cursor += slowMo ? dur + 0.72 : slow ? timing.keyStep : timing.openingStep;
    return {...move, at, dur, slowMo};
  });
  // Trap card configured past the last move: still show it before the end card.
  if (trapAt !== undefined && !trapCard) {
    trapCard = {start: cursor, end: cursor + timing.trapCard, atMove: trapAt};
    cursor += timing.trapCard;
  }
  let mate: Timeline['mate'];
  if (game.isCheckmate || config.resultBanner) {
    mate = {start: cursor + 0.15, end: cursor + 0.15 + timing.mateHold};
    cursor = mate.end;
  }
  const endCard = {start: cursor, end: cursor + timing.endCard};
  return {
    intro: {start: 0, end: timing.intro},
    moves,
    trapCard,
    mateEdit,
    mate,
    endCard,
    duration: endCard.end,
  };
};

export const squareXY = (square: string, orientation: 'white' | 'black' = 'white') => {
  const file = square.charCodeAt(0) - 97; // a=0
  const rank = Number(square[1]) - 1; // 1=0
  return orientation === 'white' ? {x: file, y: 7 - rank} : {x: 7 - file, y: rank};
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeInOut = (v: number) => (v < 0.5 ? 2 * v * v : 1 - Math.pow(-2 * v + 2, 2) / 2);
const easeIn = (v: number) => v * v;

export type PieceState = {
  x: number;
  y: number;
  type: string;
  opacity: number;
  scale: number;
  lift: number;
  /** Degrees; non-zero while a captured piece is knocked away. */
  rotate: number;
  dead: boolean;
};

/**
 * Where a piece is at time t (square units, board coordinates).
 *
 * Critical rule: a leg only affects the piece once its move has started.
 * Applying future legs early teleports a piece that moves twice to the
 * start square of its second move in the very first frame — the classic
 * bug this function (and its test) exists to prevent.
 */
export const pieceStateAt = (
  piece: PieceDef,
  moves: TimedMove[],
  t: number,
  orientation: 'white' | 'black' = 'white',
): PieceState => {
  let {x, y} = squareXY(piece.startSquare, orientation);
  let type = piece.type;
  let opacity = 1;
  let scale = 1;
  let lift = 0;
  let rotate = 0;
  let dead = false;
  for (const move of moves) {
    for (const leg of move.legs) {
      if (leg.pieceId !== piece.id || t < move.at) continue;
      const raw = clamp01((t - move.at) / move.dur);
      // Slow-mo flight: glide to 88% of the way, freeze in the air for a
      // beat, then slam the last stretch onto the square.
      const k = move.slowMo
        ? raw < 0.72
          ? easeInOut(raw / 0.72) * 0.88
          : raw < 0.86
            ? 0.88
            : 0.88 + easeIn((raw - 0.86) / 0.14) * 0.12
        : easeInOut(raw);
      const a = squareXY(leg.from, orientation);
      const b = squareXY(leg.to, orientation);
      x = a.x + (b.x - a.x) * k;
      y = a.y + (b.y - a.y) * k;
      const moving = t >= move.at && t <= move.at + move.dur;
      lift = moving ? Math.sin(k * Math.PI) : 0;
      if (leg.promotionTo && k > 0.5) type = leg.promotionTo;
    }
    if (move.capturedPieceId === piece.id && t > move.at) {
      // Knocked away by the attacker: pop up, spin and shrink out along the
      // attack direction instead of just fading in place.
      const k = easeIn(clamp01((t - (move.at + move.dur * 0.7)) / (move.dur * 0.3 + 0.22)));
      const a = squareXY(move.from, orientation);
      const b = squareXY(move.to, orientation);
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      x += ((b.x - a.x) / len) * k * 0.55;
      y += ((b.y - a.y) / len) * k * 0.55 - Math.sin(k * Math.PI) * 0.22;
      rotate = k * 65 * (b.x >= a.x ? 1 : -1);
      opacity = 1 - k;
      scale = (1 + Math.sin(k * Math.PI) * 0.18) * (1 - k * 0.6);
      if (k >= 1) dead = true;
    }
  }
  return {x, y, type, opacity, scale: scale * (1 + lift * 0.13), lift, rotate, dead};
};
