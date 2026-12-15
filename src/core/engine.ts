import {Chess} from 'chess.js';
import type {BadgeKind, GameConfig, MoveSpec} from './types';
import {BADGE_LABELS} from './types';

export type PieceDef = {
  id: string;
  type: string; // p n b r q k (changes on promotion)
  color: 'w' | 'b';
  startSquare: string;
};

export type Leg = {pieceId: string; from: string; to: string; promotionTo?: string};

export type ResolvedMove = {
  index: number;
  /** Clean SAN from chess.js, e.g. "Bxf7+" */
  san: string;
  /** Display notation with move number and annotation, e.g. "9. Bxf7+!!" */
  displaySan: string;
  color: 'w' | 'b';
  from: string;
  to: string;
  piece: string;
  captured?: string;
  capturedPieceId?: string;
  isCapture: boolean;
  isCheck: boolean;
  isCheckmate: boolean;
  isCastle: boolean;
  isEnPassant: boolean;
  promotion?: string;
  legs: Leg[];
  badge: BadgeKind;
  label: string;
  key: boolean;
  spec: MoveSpec;
  fenAfter: string;
};

export type ResolvedGame = {
  pieces: PieceDef[];
  moves: ResolvedMove[];
  finalFen: string;
  isCheckmate: boolean;
  isDraw: boolean;
  winner?: 'w' | 'b';
};

const ANNOTATION = /(\!\!|\?\?|\!|\?)$/;

export const splitAnnotation = (san: string): {clean: string; badge?: BadgeKind} => {
  const m = san.trim().match(ANNOTATION);
  if (!m) return {clean: san.trim()};
  return {clean: san.trim().slice(0, -m[1].length), badge: m[1] as BadgeKind};
};

/** Default badge when the config does not specify one. Never invents "!!":
 *  brilliance is an editorial call, so it must come from the config. */
export const autoBadge = (args: {
  index: number;
  isCheckmate: boolean;
  isCapture: boolean;
  isCheck: boolean;
  isCastle: boolean;
}): BadgeKind => {
  if (args.isCheckmate) return '#';
  if (args.isCastle) return 'best';
  if (args.index < 12 && !args.isCheck) return 'book';
  if (args.isCapture || args.isCheck) return 'excellent';
  return 'best';
};

const displaySan = (moveNumber: number, color: 'w' | 'b', san: string, badge: BadgeKind): string => {
  const suffix = badge === '!' || badge === '?' || badge === '!!' || badge === '??' ? badge : '';
  const num = color === 'w' ? `${moveNumber}.` : `${moveNumber}...`;
  return `${num} ${san}${suffix}`;
};

/**
 * Validate a game config against the real rules of chess and resolve every
 * move to concrete squares and piece identities.
 *
 * Pieces are tracked by their starting square, so a piece that moves twice
 * keeps one identity for animation. Throws with the offending SAN and ply
 * when a move is illegal — never render an unverified line.
 */
export const resolveGame = (config: GameConfig): ResolvedGame => {
  const chess = new Chess(config.startFen);
  const pieces: PieceDef[] = [];
  const atSquare = new Map<string, string>(); // square -> pieceId
  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell) continue;
      const id = `${cell.color}${cell.type}@${cell.square}`;
      pieces.push({id, type: cell.type, color: cell.color, startSquare: cell.square});
      atSquare.set(cell.square, id);
    }
  }

  const moves: ResolvedMove[] = [];
  config.moves.forEach((spec, index) => {
    const {clean, badge: annotated} = splitAnnotation(spec.san);
    const moveNumber = chess.moveNumber();
    let mv;
    try {
      mv = chess.move(clean);
    } catch {
      throw new Error(
        `Illegal move at ply ${index + 1}: "${spec.san}" is not legal in position ${chess.fen()}`,
      );
    }
    const flags = mv.flags;
    const isEnPassant = flags.includes('e');
    const isCastle = flags.includes('k') || flags.includes('q');
    const pieceId = atSquare.get(mv.from);
    if (!pieceId) throw new Error(`Internal: no tracked piece on ${mv.from}`);

    let capturedPieceId: string | undefined;
    if (mv.captured) {
      const capturedSquare = isEnPassant ? `${mv.to[0]}${mv.from[1]}` : mv.to;
      capturedPieceId = atSquare.get(capturedSquare);
      atSquare.delete(capturedSquare);
    }
    atSquare.delete(mv.from);
    atSquare.set(mv.to, pieceId);

    const legs: Leg[] = [{pieceId, from: mv.from, to: mv.to, promotionTo: mv.promotion}];
    if (isCastle) {
      const rank = mv.color === 'w' ? '1' : '8';
      const rookFrom = flags.includes('k') ? `h${rank}` : `a${rank}`;
      const rookTo = flags.includes('k') ? `f${rank}` : `d${rank}`;
      const rookId = atSquare.get(rookFrom);
      if (rookId) {
        legs.push({pieceId: rookId, from: rookFrom, to: rookTo});
        atSquare.delete(rookFrom);
        atSquare.set(rookTo, rookId);
      }
    }

    const isCheckmate = chess.isCheckmate();
    const badge =
      spec.badge ??
      (isCheckmate
        ? '#'
        : annotated ??
          autoBadge({
            index,
            isCheckmate,
            isCapture: Boolean(mv.captured),
            isCheck: chess.inCheck(),
            isCastle,
          }));
    moves.push({
      index,
      san: mv.san,
      displaySan: displaySan(moveNumber, mv.color, mv.san, badge),
      color: mv.color,
      from: mv.from,
      to: mv.to,
      piece: mv.piece,
      captured: mv.captured,
      capturedPieceId,
      isCapture: Boolean(mv.captured),
      isCheck: chess.inCheck(),
      isCheckmate,
      isCastle,
      isEnPassant,
      promotion: mv.promotion,
      legs,
      badge,
      label: spec.label ?? BADGE_LABELS[badge],
      key: spec.key ?? (badge === '!!' || badge === '??' || badge === '#'),
      spec,
      fenAfter: chess.fen(),
    });
  });

  const last = moves[moves.length - 1];
  return {
    pieces,
    moves,
    finalFen: chess.fen(),
    isCheckmate: chess.isCheckmate(),
    isDraw: chess.isDraw(),
    winner: chess.isCheckmate() && last ? last.color : undefined,
  };
};
