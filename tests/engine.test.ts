import {describe, expect, it} from 'vitest';
import {readFileSync} from 'node:fs';
import type {GameConfig} from '../src/core/types';
import {autoBadge, resolveGame, splitAnnotation} from '../src/core/engine';
import {buildTimeline, pieceStateAt, squareXY} from '../src/core/timeline';

const load = (name: string): GameConfig =>
  JSON.parse(readFileSync(new URL(`../examples/${name}`, import.meta.url), 'utf8')) as GameConfig;

const EXAMPLES = [
  'northern-gambit.json',
  'stafford-gambit.json',
  'englund-gambit.json',
  'legal-trap.json',
  'blackburne-shilling-gambit.json',
  'budapest-gambit.json',
  'alien-gambit.json',
];

describe('example lines', () => {
  for (const name of EXAMPLES) {
    it(`${name} is legal and ends in real checkmate`, () => {
      const game = resolveGame(load(name));
      expect(game.isCheckmate).toBe(true);
      expect(game.moves[game.moves.length - 1].badge).toBe('#');
      expect(game.moves.every((m) => m.badge && m.label)).toBe(true);
    });
  }

  it('northern gambit keeps the v3 badges', () => {
    const game = resolveGame(load('northern-gambit.json'));
    expect(game.moves).toHaveLength(19);
    expect(game.moves[14].displaySan).toBe('8. Nxe5!!');
    expect(game.moves[15].displaySan).toBe('8... Bxd1??');
    expect(game.moves[16].displaySan).toBe('9. Bxf7+!!');
    expect(game.moves[18].displaySan).toBe('10. Nd5#');
  });
});

describe('piece tracking', () => {
  it('a piece that moves twice stands on its start square in frame one', () => {
    // Regression test for the v1 bug: the b1 knight goes b1→c3→d5, and an
    // early build teleported it to c3 from the first frame.
    const config = load('northern-gambit.json');
    const game = resolveGame(config);
    const timeline = buildTimeline(config, game);
    const knight = game.pieces.find((p) => p.id === 'wn@b1')!;
    const atStart = pieceStateAt(knight, timeline.moves, 0);
    expect(atStart).toMatchObject(squareXY('b1'));
    // After 4.Nxc3 but before 10.Nd5# it sits on c3.
    const mid = pieceStateAt(knight, timeline.moves, timeline.moves[10].at);
    expect(mid.x).toBeCloseTo(squareXY('c3').x);
    expect(mid.y).toBeCloseTo(squareXY('c3').y);
    // At the end it is on d5.
    const end = pieceStateAt(knight, timeline.moves, timeline.duration);
    expect(end.x).toBeCloseTo(squareXY('d5').x);
    expect(end.y).toBeCloseTo(squareXY('d5').y);
  });

  it('castling moves the rook too', () => {
    const game = resolveGame({title: 'T', moves: [{san: 'e4'}, {san: 'e5'}, {san: 'Nf3'}, {san: 'Nc6'}, {san: 'Bc4'}, {san: 'Bc5'}, {san: 'O-O'}]});
    const castle = game.moves[6];
    expect(castle.isCastle).toBe(true);
    expect(castle.legs).toHaveLength(2);
    expect(castle.legs[1]).toMatchObject({from: 'h1', to: 'f1'});
  });

  it('en passant captures the pawn beside, not on the target square', () => {
    const game = resolveGame({
      title: 'T',
      moves: [{san: 'e4'}, {san: 'a6'}, {san: 'e5'}, {san: 'd5'}, {san: 'exd6'}],
    });
    const ep = game.moves[4];
    expect(ep.isEnPassant).toBe(true);
    expect(ep.capturedPieceId).toBe('bp@d7');
  });

  it('promotion changes the piece type', () => {
    const config: GameConfig = {
      title: 'T',
      moves: [
        {san: 'e4'}, {san: 'd5'}, {san: 'exd5'}, {san: 'c6'}, {san: 'dxc6'},
        {san: 'Nf6'}, {san: 'cxb7'}, {san: 'Bd7'}, {san: 'bxa8=Q'},
      ],
    };
    const game = resolveGame(config);
    const timeline = buildTimeline(config, game);
    const pawn = game.pieces.find((p) => p.id === 'wp@e2')!;
    const end = pieceStateAt(pawn, timeline.moves, timeline.duration);
    expect(end.type).toBe('q');
    expect(end).toMatchObject({x: squareXY('a8').x, y: squareXY('a8').y});
  });

  it('captured pieces fade out and die', () => {
    const config = load('northern-gambit.json');
    const game = resolveGame(config);
    const timeline = buildTimeline(config, game);
    const queen = game.pieces.find((p) => p.id === 'wq@d1')!;
    expect(pieceStateAt(queen, timeline.moves, 0).dead).toBe(false);
    expect(pieceStateAt(queen, timeline.moves, timeline.duration).dead).toBe(true);
  });
});

describe('validation and badges', () => {
  it('illegal SAN throws with ply and position', () => {
    expect(() => resolveGame({title: 'T', moves: [{san: 'e4'}, {san: 'Qh5'}]})).toThrow(/Illegal move at ply 2/);
  });

  it('annotation suffix becomes a badge', () => {
    expect(splitAnnotation('Nxe5!!')).toEqual({clean: 'Nxe5', badge: '!!'});
    expect(splitAnnotation('Bxf7+!!')).toEqual({clean: 'Bxf7+', badge: '!!'});
    expect(splitAnnotation('e4')).toEqual({clean: 'e4'});
  });

  it('auto badges never invent brilliance', () => {
    expect(autoBadge({index: 3, isCheckmate: false, isCapture: true, isCheck: false, isCastle: false})).toBe('book');
    expect(autoBadge({index: 3, isCheckmate: false, isCapture: true, isCheck: true, isCastle: false})).toBe('excellent');
    expect(autoBadge({index: 20, isCheckmate: false, isCapture: true, isCheck: false, isCastle: false})).toBe('excellent');
    expect(autoBadge({index: 20, isCheckmate: true, isCapture: false, isCheck: true, isCastle: false})).toBe('#');
  });
});

describe('timeline', () => {
  it('trap card sits right before its move and key moves run slow', () => {
    const config = load('northern-gambit.json');
    const timeline = buildTimeline(config, resolveGame(config));
    expect(timeline.trapCard).toBeDefined();
    expect(timeline.moves[14].at).toBeCloseTo(timeline.trapCard!.end);
    expect(timeline.moves[14].dur).toBeGreaterThan(timeline.moves[0].dur);
    expect(timeline.mate).toBeDefined();
    expect(timeline.duration).toBeGreaterThan(20);
    expect(timeline.duration).toBeLessThan(45);
  });

  it('slowMo mating move flies far longer and freezes before landing', () => {
    const config = {
      title: 'BUDAPEST GAMBIT',
      orientation: 'black' as const,
      moves: [
        {san: 'd4'}, {san: 'Nf6'}, {san: 'c4'}, {san: 'e5'}, {san: 'dxe5'},
        {san: 'Ng4'}, {san: 'Bf4'}, {san: 'Nc6'}, {san: 'Nf3'}, {san: 'Bb4+'},
        {san: 'Nbd2'}, {san: 'Qe7'}, {san: 'a3'}, {san: 'Ngxe5'},
        {san: 'axb4??'}, {san: 'Nd3#', slowMo: true},
      ],
    };
    const game = resolveGame(config);
    const timeline = buildTimeline(config, game);
    const mate = timeline.moves[15];
    expect(game.isCheckmate).toBe(true);
    expect(mate.slowMo).toBe(true);
    expect(mate.dur).toBeGreaterThan(timeline.moves[14].dur * 2.5);
    const knight = game.pieces.find((p) => p.id === mate.legs[0].pieceId)!;
    const frozenA = pieceStateAt(knight, timeline.moves, mate.at + mate.dur * 0.75, 'black');
    const frozenB = pieceStateAt(knight, timeline.moves, mate.at + mate.dur * 0.84, 'black');
    expect(frozenB.x).toBeCloseTo(frozenA.x);
    expect(frozenB.y).toBeCloseTo(frozenA.y);
    const landed = pieceStateAt(knight, timeline.moves, mate.at + mate.dur, 'black');
    expect(landed.x).toBeCloseTo(squareXY('d3', 'black').x);
    expect(landed.y).toBeCloseTo(squareXY('d3', 'black').y);
  });

  it('mateEdit interlude sits right before the mating move', () => {
    const base: GameConfig = {
      title: 'SIBERIAN TRAP',
      orientation: 'black',
      moves: [
        {san: 'e4'}, {san: 'c5'}, {san: 'd4'}, {san: 'cxd4'}, {san: 'c3'},
        {san: 'dxc3'}, {san: 'Nxc3'}, {san: 'Nc6'}, {san: 'Nf3'}, {san: 'e6'},
        {san: 'Bc4'}, {san: 'Qc7'}, {san: 'O-O'}, {san: 'Nf6'}, {san: 'Qe2'},
        {san: 'Ng4'}, {san: 'h3??'}, {san: 'Nd4!'}, {san: 'Nxd4??'},
        {san: 'Qh2#', slowMo: true},
      ],
    };
    const plain = buildTimeline(base, resolveGame(base));
    expect(plain.mateEdit).toBeUndefined();
    const withEdit = buildTimeline({...base, mateEdit: true}, resolveGame(base));
    expect(withEdit.mateEdit).toBeDefined();
    expect(withEdit.mateEdit!.atMove).toBe(19);
    // Interlude ends exactly where the mating move starts, and every
    // earlier move keeps its timing.
    expect(withEdit.moves[19].at).toBeCloseTo(withEdit.mateEdit!.end);
    expect(withEdit.moves[18].at).toBeCloseTo(plain.moves[18].at);
    expect(withEdit.duration - plain.duration).toBeCloseTo(6.5);
    const custom = buildTimeline({...base, mateEdit: {duration: 2}}, resolveGame(base));
    expect(custom.duration - plain.duration).toBeCloseTo(2);
    // No mate, no interlude: an opening edit must not grow one.
    const opening: GameConfig = {title: 'T', mateEdit: true, moves: [{san: 'e4'}, {san: 'e5'}]};
    expect(buildTimeline(opening, resolveGame(opening)).mateEdit).toBeUndefined();
  });

  it('mateEdit atMove + resultBanner cover a resignation finish', () => {
    const game: GameConfig = {
      title: 'GOTHAMCHESS',
      mateEdit: {duration: 6.64, minimal: true, atMove: 3},
      resultBanner: '1-0',
      moves: [{san: 'e4'}, {san: 'e5'}, {san: 'Nf3'}, {san: 'Nc6', slowMo: true}],
    };
    const timeline = buildTimeline(game, resolveGame(game));
    expect(timeline.mateEdit!.atMove).toBe(3);
    expect(timeline.moves[3].at).toBeCloseTo(timeline.mateEdit!.end);
    expect(timeline.mate).toBeDefined();
    expect(timeline.mate!.start).toBeGreaterThan(timeline.moves[3].at);
  });

  it('black orientation flips coordinates', () => {
    expect(squareXY('a1', 'white')).toEqual({x: 0, y: 7});
    expect(squareXY('a1', 'black')).toEqual({x: 7, y: 0});
  });
});
