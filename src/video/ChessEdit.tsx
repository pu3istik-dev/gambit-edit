import React, {useMemo} from 'react';
import {AbsoluteFill, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import type {BadgeKind, GameConfig, Theme} from '../core/types';
import {DEFAULT_THEME, FORMAT_DIMS} from '../core/types';
import {resolveGame} from '../core/engine';
import {buildTimeline, pieceStateAt, squareXY, type TimedMove} from '../core/timeline';

const FONT = '"Inter Variable", Inter, system-ui, sans-serif';
const PIECE_FONT = '"DejaVu Sans", "Segoe UI Symbol", "Noto Sans Symbols 2", sans-serif';
const GLYPH: Record<string, string> = {k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟'};
const FILES = 'abcdefgh';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const prog = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const easeOut = (v: number) => 1 - Math.pow(1 - v, 3);
const easeIn = (v: number) => v * v;
const easeInOut = (v: number) => (v < 0.5 ? 2 * v * v : 1 - Math.pow(-2 * v + 2, 2) / 2);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
// Deterministic pseudo-random for sparkles/particles (pure function of seed).
const rand = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const badgeColor = (kind: BadgeKind, theme: Theme): string => {
  switch (kind) {
    case 'book':
      return '#FF9F2E';
    case '!!':
      return theme.brilliant;
    case '!':
      return '#3B82F6';
    case '?':
      return '#F59E0B';
    case '??':
      return theme.blunder;
    default:
      return '#37D67A';
  }
};

const Badge: React.FC<{
  kind: BadgeKind;
  x: number;
  y: number;
  sq: number;
  boardW: number;
  showAt: number;
  frame: number;
  fps: number;
  theme: Theme;
}> = ({kind, x, y, sq, boardW, showAt, frame, fps, theme}) => {
  const pop = spring({frame: frame - showAt * fps, fps, config: {damping: 9, stiffness: 230, mass: 0.7}});
  if (pop <= 0.01) return null;
  const color = badgeColor(kind, theme);
  const size = sq * 0.46;
  return (
    <div
      style={{
        position: 'absolute',
        left: Math.min((x + 0.68) * sq, boardW - size - 6),
        top: Math.max((y - 0.02) * sq - size * 0.55, 6),
        width: size,
        height: size,
        borderRadius: '50%',
        background: color,
        boxShadow: `0 0 ${sq * 0.2}px ${color}, 0 6px 18px rgba(0,0,0,0.45)`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transform: `scale(${pop}) rotate(${(1 - pop) * -18}deg)`,
        zIndex: 40,
      }}
    >
      {kind === 'book' ? (
        <svg width={size * 0.66} height={size * 0.66} viewBox="0 0 24 24" fill="none">
          <path d="M11 6.2C9.4 4.7 7 4.1 4 4.3v13.4c3-.2 5.4.4 7 1.9V6.2Z" fill="#fff" />
          <path d="M13 6.2c1.6-1.5 4-2.1 7-1.9v13.4c-3-.2-5.4.4-7 1.9V6.2Z" fill="#fff" opacity="0.82" />
        </svg>
      ) : kind === 'best' ? (
        <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24">
          <path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8Z" fill="#fff" />
        </svg>
      ) : (
        <span
          style={{
            fontFamily: FONT,
            fontWeight: 900,
            fontSize: kind.length > 1 ? size * 0.48 : size * 0.58,
            color: '#fff',
            lineHeight: 1,
          }}
        >
          {kind === 'excellent' ? '✓' : kind}
        </span>
      )}
    </div>
  );
};

const Arrow: React.FC<{
  from: string;
  to: string;
  start: number;
  end: number;
  color: string;
  dashed?: boolean;
  t: number;
  sq: number;
  orientation: 'white' | 'black';
}> = ({from, to, start, end, color, dashed, t, sq, orientation}) => {
  if (t < start || t > end) return null;
  const draw = easeOut(prog(t, start, start + 0.45));
  const fade = 1 - easeIn(prog(t, end - 0.3, end));
  const a = squareXY(from, orientation);
  const b = squareXY(to, orientation);
  const ax = (a.x + 0.5) * sq;
  const ay = (a.y + 0.5) * sq;
  const dx = (b.x - a.x) * sq;
  const dy = (b.y - a.y) * sq;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const tipX = ax + dx * draw;
  const tipY = ay + dy * draw;
  const head = sq * 0.26;
  const px = -uy;
  const py = ux;
  return (
    <g opacity={fade * 0.92}>
      <line
        x1={ax}
        y1={ay}
        x2={tipX - ux * head * 0.55}
        y2={tipY - uy * head * 0.55}
        stroke={color}
        strokeWidth={sq * 0.13}
        strokeLinecap="round"
        strokeDasharray={dashed ? `${sq * 0.2} ${sq * 0.15}` : undefined}
      />
      <polygon
        points={`${tipX},${tipY} ${tipX - ux * head + px * head * 0.55},${tipY - uy * head + py * head * 0.55} ${tipX - ux * head - px * head * 0.55},${tipY - uy * head - py * head * 0.55}`}
        fill={color}
      />
    </g>
  );
};

const Burst: React.FC<{x: number; y: number; at: number; t: number; color: string; sq: number; n?: number}> = ({
  x,
  y,
  at,
  t,
  color,
  sq,
  n = 15,
}) => {
  const k = (t - at) / 0.65;
  if (k < 0 || k > 1) return null;
  const cx = (x + 0.5) * sq;
  const cy = (y + 0.5) * sq;
  return (
    <>
      {Array.from({length: n}, (_, i) => {
        const ang = rand(i * 7 + at * 13) * Math.PI * 2;
        const dist = (0.35 + rand(i * 3 + at) * 0.75) * sq * easeOut(k);
        const s = sq * (0.05 + rand(i + at) * 0.07);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: cx + Math.cos(ang) * dist - s / 2,
              top: cy + Math.sin(ang) * dist - s / 2,
              width: s,
              height: s,
              borderRadius: i % 3 ? '50%' : 2,
              background: i % 4 ? color : '#fff',
              opacity: 1 - k,
              transform: `rotate(${k * 160 + i * 40}deg)`,
              zIndex: 35,
            }}
          />
        );
      })}
    </>
  );
};

type CamKey = {t: number; scale: number; fx: number; fy: number; blur: number};

export const ChessEdit: React.FC<{config: GameConfig}> = ({config}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const t = frame / fps;
  const theme: Theme = {...DEFAULT_THEME, ...config.theme};
  const orientation = config.orientation ?? 'white';
  const {game, timeline} = useMemo(() => {
    const g = resolveGame(config);
    return {game: g, timeline: buildTimeline(config, g)};
  }, [config]);

  const boardW = width;
  const sq = boardW / 8;
  const boardY = Math.round((height - boardW) / 2);

  // Camera: wide for the opening, push in on key moves, blur behind cards.
  const camKeys = useMemo<CamKey[]>(() => {
    const keys: CamKey[] = [
      {t: 0, scale: 1.18, fx: 4, fy: 4, blur: 5},
      {t: timeline.intro.end - 0.3, scale: 1.18, fx: 4, fy: 4, blur: 5},
      {t: timeline.intro.end + 0.5, scale: 1.02, fx: 4, fy: 4, blur: 0},
    ];
    for (const m of timeline.moves) {
      if (!m.key) continue;
      const to = squareXY(m.to, orientation);
      keys.push({t: Math.max(m.at - 0.55, timeline.intro.end + 0.5), scale: 1.3, fx: to.x + 0.5, fy: to.y + 0.5, blur: 0});
      keys.push({t: m.at + m.dur + 0.75, scale: 1.34, fx: to.x + 0.5, fy: to.y + 0.5, blur: 0});
    }
    // Hold the wide opening shot until shortly before the trap card or the
    // first key move. Without a hold key, interpolation to the next camera
    // key starts minutes early and the opening slowly zooms and blurs.
    const firstPush = Math.min(
      timeline.trapCard?.start ?? Infinity,
      timeline.moves.find((m) => m.key)?.at ?? Infinity,
    );
    if (Number.isFinite(firstPush)) {
      keys.push({t: Math.max(firstPush - 0.7, timeline.intro.end + 0.6), scale: 1.06, fx: 4, fy: 4, blur: 0});
    }
    if (timeline.trapCard) {
      keys.push({t: timeline.trapCard.start + 0.2, scale: 1.32, fx: 4, fy: 3.6, blur: 9});
      keys.push({t: timeline.trapCard.end - 0.2, scale: 1.32, fx: 4, fy: 3.6, blur: 9});
    }
    if (timeline.mate) {
      keys.push({t: timeline.mate.start, scale: 1.14, fx: 4, fy: 3.6, blur: 0});
      keys.push({t: timeline.mate.end, scale: 1.06, fx: 4, fy: 4, blur: 0});
    }
    keys.push({t: timeline.endCard.start + 0.3, scale: 1.3, fx: 4, fy: 3.6, blur: 10});
    keys.push({t: timeline.duration, scale: 1.36, fx: 4, fy: 3.6, blur: 12});
    return keys.sort((a, b) => a.t - b.t);
  }, [timeline, orientation]);

  const cam = useMemo(() => {
    let i = 0;
    while (i < camKeys.length - 2 && t > camKeys[i + 1].t) i++;
    const a = camKeys[i];
    const b = camKeys[i + 1];
    const k = easeInOut(prog(t, a.t, b.t));
    return {
      scale: lerp(a.scale, b.scale, k),
      fx: lerp(a.fx, b.fx, k),
      fy: lerp(a.fy, b.fy, k),
      blur: lerp(a.blur, b.blur, k),
    };
  }, [camKeys, t]);

  // Clamp the camera so the board always covers the frame when zoomed in.
  // Without this, focusing a corner square (d1, a8) slides the board halfway
  // out of the picture and leaves a black slab behind the notation pill.
  const clampRange = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
  const tx = clampRange(width / 2 - cam.scale * cam.fx * sq, width - cam.scale * boardW, 0);
  const ty = clampRange(
    height / 2 - cam.scale * cam.fy * sq - boardY,
    height - boardY - cam.scale * boardW,
    -boardY,
  );

  const current: TimedMove | undefined = [...timeline.moves].reverse().find((m) => t >= m.at - 0.05);
  const introOut = easeIn(prog(t, timeline.intro.end - 0.35, timeline.intro.end + 0.25));
  const trapIn = timeline.trapCard
    ? spring({frame: frame - timeline.trapCard.start * fps, fps, config: {damping: 13, stiffness: 150, mass: 0.9}})
    : 0;
  const trapOut = timeline.trapCard ? easeIn(prog(t, timeline.trapCard.end - 0.3, timeline.trapCard.end + 0.2)) : 1;
  const mateIn = timeline.mate
    ? spring({frame: frame - timeline.mate.start * fps, fps, config: {damping: 10, stiffness: 190, mass: 0.8}})
    : 0;
  const mateOut = timeline.mate ? easeIn(prog(t, timeline.mate.end - 0.3, timeline.mate.end + 0.2)) : 1;
  const endIn = spring({
    frame: frame - (timeline.endCard.start + 0.2) * fps,
    fps,
    config: {damping: 14, stiffness: 140, mass: 0.9},
  });
  const chrome =
    clamp01(easeOut(prog(t, timeline.intro.end - 0.1, timeline.intro.end + 0.5))) *
    (1 - clamp01(trapIn) * (1 - trapOut)) *
    (1 - clamp01(endIn));

  const titleWords = config.title.split(' ');
  const titleAccent = titleWords.length > 1 ? titleWords[titleWords.length - 1] : '';
  const titleMain = titleWords.slice(0, -1).join(' ') || config.title;
  const endLine =
    config.endCard?.line ??
    timeline.moves
      .slice(-5)
      .map((m) => m.displaySan)
      .join('  ');

  const highlights: {sq: string; color: string; opacity: number}[] = [];
  if (current && !(timeline.trapCard && t > timeline.trapCard.start && t < timeline.trapCard.end)) {
    highlights.push({sq: current.from, color: '#FF9F2E', opacity: 0.42});
    highlights.push({
      sq: current.to,
      color: current.badge === '!!' || current.badge === '#' ? theme.brilliant : '#FF9F2E',
      opacity: 0.55,
    });
    for (const h of current.spec.highlight ?? []) {
      highlights.push({sq: h, color: theme.blunder, opacity: 0.38 + Math.sin(t * 7) * 0.14});
    }
  }
  if (timeline.mate && t > timeline.mate.start) {
    const kingSq = game.pieces.find((p) => p.type === 'k' && p.color !== game.winner);
    if (kingSq) {
      // Find the king's final square from its last leg (or start square).
      let finalSq = kingSq.startSquare;
      for (const m of timeline.moves) for (const leg of m.legs) if (leg.pieceId === kingSq.id) finalSq = leg.to;
      highlights.push({sq: finalSq, color: theme.blunder, opacity: 0.7});
    }
  }

  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: FONT, overflow: 'hidden'}}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 80% 60% at 50% 46%, ${theme.accent}${mateIn > 0.5 ? '22' : '14'} 0%, rgba(0,0,0,0) 70%)`,
        }}
      />

      {/* board */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: boardY,
          width: boardW,
          height: boardW,
          transform: `translate(${tx}px, ${ty}px) scale(${cam.scale})`,
          transformOrigin: '0 0',
          filter: cam.blur > 0.2 ? `blur(${Math.min(cam.blur, 7)}px) brightness(0.82)` : undefined,
          boxShadow: '0 40px 120px rgba(0,0,0,0.8)',
        }}
      >
        {Array.from({length: 64}, (_, i) => {
          const x = i % 8;
          const y = Math.floor(i / 8);
          const light = (x + y) % 2 === 0;
          const fileLabel = orientation === 'white' ? FILES[x] : FILES[7 - x];
          const rankLabel = orientation === 'white' ? 8 - y : y + 1;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: x * sq,
                top: y * sq,
                width: sq,
                height: sq,
                background: light ? theme.lightSquare : theme.darkSquare,
              }}
            >
              {x === 0 && (
                <span
                  style={{
                    position: 'absolute',
                    left: sq * 0.05,
                    top: sq * 0.03,
                    fontSize: sq * 0.18,
                    fontWeight: 700,
                    color: light ? theme.darkSquare : theme.lightSquare,
                  }}
                >
                  {rankLabel}
                </span>
              )}
              {y === 7 && (
                <span
                  style={{
                    position: 'absolute',
                    right: sq * 0.06,
                    bottom: sq * 0.02,
                    fontSize: sq * 0.18,
                    fontWeight: 700,
                    color: light ? theme.darkSquare : theme.lightSquare,
                  }}
                >
                  {fileLabel}
                </span>
              )}
            </div>
          );
        })}
        {highlights.map((h, i) => {
          const {x, y} = squareXY(h.sq, orientation);
          return (
            <div
              key={i}
              style={{position: 'absolute', left: x * sq, top: y * sq, width: sq, height: sq, background: h.color, opacity: h.opacity, zIndex: 2}}
            />
          );
        })}

        <svg width={boardW} height={boardW} style={{position: 'absolute', inset: 0, zIndex: 20, pointerEvents: 'none'}}>
          {timeline.moves
            .filter((m) => m.spec.arrow)
            .map((m) => (
              <Arrow
                key={m.index}
                from={m.spec.arrow!.from}
                to={m.spec.arrow!.to}
                start={m.at - 0.35}
                end={m.at + m.dur + 0.85}
                color={m.spec.arrow!.color ?? theme.accent}
                dashed={m.spec.arrow!.dashed}
                t={t}
                sq={sq}
                orientation={orientation}
              />
            ))}
        </svg>

        {game.pieces.map((piece) => {
          const s = pieceStateAt(piece, timeline.moves, t, orientation);
          if (s.dead) return null;
          const isWhite = piece.color === 'w';
          return (
            <div
              key={piece.id}
              style={{
                position: 'absolute',
                left: s.x * sq,
                top: s.y * sq,
                width: sq,
                height: sq,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: PIECE_FONT,
                fontSize: s.type === 'p' ? sq * 0.71 : sq * 0.83,
                lineHeight: 1,
                color: isWhite ? '#FAFAFC' : '#1B1B21',
                WebkitTextStroke: isWhite ? '3px #26262E' : '2.5px rgba(240,240,245,0.85)',
                textShadow: `0 ${5 + s.lift * 18}px ${8 + s.lift * 20}px rgba(0,0,0,${0.38 + s.lift * 0.2})`,
                opacity: s.opacity,
                transform: `translateY(${-s.lift * sq * 0.12}px) scale(${s.scale})`,
                zIndex: 10 + Math.round(s.lift * 10) + (s.type === 'k' ? 2 : 0),
              }}
            >
              {GLYPH[s.type]}
            </div>
          );
        })}

        {timeline.moves
          .filter((m) => m.isCapture)
          .map((m) => {
            const {x, y} = squareXY(m.to, orientation);
            return (
              <Burst
                key={m.index}
                x={x}
                y={y}
                at={m.at + m.dur * 0.8}
                t={t}
                color={m.badge === '??' ? theme.blunder : m.badge === '!!' ? theme.brilliant : '#FF9F2E'}
                sq={sq}
                n={m.badge === '??' ? 24 : 15}
              />
            );
          })}

        {timeline.moves.map((m, i) => {
          const show = m.at + m.dur * 0.85;
          const next = timeline.moves[i + 1];
          // A badge leaves when the next move's badge arrives; otherwise two
          // badges from consecutive moves end up on screen at once.
          const until =
            m.badge === '#'
              ? timeline.duration
              : Math.min(show + (m.key ? 1.6 : 1.05), next ? next.at + next.dur * 0.45 : timeline.duration);
          if (t >= until) return null;
          const {x, y} = squareXY(m.to, orientation);
          return (
            <Badge key={m.index} kind={m.badge} x={x} y={y} sq={sq} boardW={boardW} showAt={show} frame={frame} fps={fps} theme={theme} />
          );
        })}
      </div>

      {/* sparkles */}
      {Array.from({length: 42}, (_, i) => {
        const x = rand(i * 3.1) * width;
        const y = (rand(i * 7.7) * height + t * (14 + rand(i) * 22)) % height;
        return (
          <div
            key={i}
            style={{position: 'absolute', left: x, top: y, width: 4, height: 4, borderRadius: '50%', background: '#fff', opacity: 0.1 + rand(i * 5) * 0.22}}
          />
        );
      })}

      {/* title chip + notation pill */}
      <div style={{position: 'absolute', top: height * 0.022, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: chrome}}>
        <span
          style={{
            fontSize: width * 0.035,
            fontWeight: 900,
            letterSpacing: '0.32em',
            color: '#fff',
            background: 'rgba(14,14,20,0.82)',
            padding: '12px 30px 12px 42px',
            borderRadius: 999,
            border: '1.5px solid rgba(255,255,255,0.2)',
            boxShadow: '0 14px 40px rgba(0,0,0,0.55)',
            whiteSpace: 'nowrap',
          }}
        >
          {titleMain} {titleAccent && <span style={{color: theme.accent}}>{titleAccent}</span>}
        </span>
      </div>
      {current && (
        <div style={{position: 'absolute', bottom: height * 0.025, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: chrome}}>
          <div
            style={{
              padding: '14px 42px',
              borderRadius: 999,
              background:
                current.badge === '!!' || current.badge === '#'
                  ? 'rgba(10,60,54,0.92)'
                  : current.badge === '??'
                    ? 'rgba(80,14,12,0.92)'
                    : 'rgba(18,18,24,0.88)',
              border: `2px solid ${current.badge === '!!' || current.badge === '#' ? theme.brilliant : current.badge === '??' ? theme.blunder : 'rgba(255,255,255,0.22)'}`,
              boxShadow: '0 16px 44px rgba(0,0,0,0.6)',
              transform: `scale(${0.92 + 0.08 * spring({frame: frame - current.at * fps, fps, config: {damping: 11, stiffness: 220, mass: 0.7}})})`,
              whiteSpace: 'nowrap',
            }}
          >
            <span style={{fontSize: width * 0.048, fontWeight: 900, color: '#fff'}}>{current.displaySan}</span>
            <span
              style={{
                fontSize: width * 0.037,
                fontWeight: 800,
                marginLeft: 22,
                color: badgeColor(current.badge, theme) === '#37D67A' ? '#37D67A' : badgeColor(current.badge, theme),
              }}
            >
              {current.label}
            </span>
          </div>
        </div>
      )}

      {/* intro card */}
      {introOut < 1 && (
        <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', opacity: 1 - introOut, transform: `scale(${1 + introOut * 0.12})`}}>
          <div
            style={{
              textAlign: 'center',
              padding: '0 60px',
              transform: `translateY(${(1 - spring({frame: frame - 0.05 * fps, fps, config: {damping: 13, stiffness: 130, mass: 0.9}})) * 60}px)`,
            }}
          >
            <div style={{fontFamily: PIECE_FONT, fontSize: width * 0.14, lineHeight: 0.9, color: '#37D67A', textShadow: '0 0 44px rgba(55,214,122,0.65)'}}>♟</div>
            <div style={{fontSize: width * 0.096, fontWeight: 900, color: '#fff', lineHeight: 1.02, textShadow: '0 8px 40px rgba(0,0,0,0.8)'}}>
              {config.title}
            </div>
            {config.hook && (
              <div style={{marginTop: 26, fontSize: width * 0.043, fontWeight: 900, letterSpacing: '0.06em', color: theme.accent, textShadow: `0 0 30px ${theme.accent}88`}}>
                {config.hook}
              </div>
            )}
          </div>
        </AbsoluteFill>
      )}

      {/* trap card */}
      {config.trapCard && trapIn > 0.01 && trapOut < 1 && (
        <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', opacity: clamp01(trapIn * 1.6) * (1 - trapOut)}}>
          <div style={{textAlign: 'center', padding: '0 50px', transform: `scale(${0.86 + trapIn * 0.14}) translateY(${(1 - trapIn) * 50}px)`}}>
            <div style={{display: 'flex', justifyContent: 'center', alignItems: 'flex-end', fontFamily: PIECE_FONT, lineHeight: 0.85}}>
              <span style={{fontSize: width * 0.3, color: theme.gold, transform: 'rotate(-9deg)', textShadow: `0 24px 60px rgba(0,0,0,0.75), 0 0 60px ${theme.gold}73`}}>♞</span>
              <span style={{fontSize: width * 0.35, color: '#D8DEE9', transform: 'rotate(13deg) translateY(26px)', marginLeft: -70, textShadow: '0 24px 60px rgba(0,0,0,0.8)'}}>♚</span>
            </div>
            {config.trapCard.subtitle && (
              <div style={{marginTop: 54, fontSize: width * 0.039, fontWeight: 800, letterSpacing: '0.3em', color: '#fff'}}>{config.trapCard.subtitle}</div>
            )}
            <div style={{marginTop: 12, fontSize: width * 0.085, fontWeight: 900, color: '#FF5040', textShadow: '0 0 44px rgba(255,59,48,0.75), 0 8px 30px rgba(0,0,0,0.8)'}}>
              {config.trapCard.title}
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* checkmate banner */}
      {mateIn > 0.01 && mateOut < 1 && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: height * 0.11,
            textAlign: 'center',
            opacity: clamp01(mateIn * 1.7) * (1 - mateOut),
            transform: `scale(${0.7 + mateIn * 0.3}) rotate(${(1 - mateIn) * -3}deg)`,
          }}
        >
          <span
            style={{
              fontSize: width * 0.118,
              fontWeight: 900,
              color: '#fff',
              textShadow: '0 0 50px #37D67A, 0 10px 36px rgba(0,0,0,0.85)',
              WebkitTextStroke: '3px rgba(10,60,34,0.9)',
            }}
          >
            CHECKMATE
          </span>
        </div>
      )}

      {/* end card */}
      {endIn > 0.01 && (
        <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', opacity: clamp01(endIn * 1.6)}}>
          <div style={{textAlign: 'center', padding: '0 70px', transform: `translateY(${(1 - endIn) * 56}px) scale(${0.94 + endIn * 0.06})`}}>
            <div style={{fontFamily: PIECE_FONT, fontSize: width * 0.157, lineHeight: 0.9, color: theme.gold, textShadow: `0 0 54px ${theme.gold}8c`}}>♞</div>
            <div style={{fontSize: width * 0.089, fontWeight: 900, color: '#fff', lineHeight: 1.04, textShadow: '0 8px 40px rgba(0,0,0,0.85)'}}>
              {config.endCard?.title ?? (game.isCheckmate ? 'CHECKMATE' : config.title)}
            </div>
            <div style={{marginTop: 30, fontSize: width * 0.043, fontWeight: 800, color: theme.accent, lineHeight: 1.35, whiteSpace: 'pre-line'}}>{endLine}</div>
            <div style={{marginTop: 34, fontSize: width * 0.035, fontWeight: 800, letterSpacing: '0.28em', color: 'rgba(255,255,255,0.85)'}}>{config.title}</div>
          </div>
        </AbsoluteFill>
      )}

      <AbsoluteFill style={{background: 'radial-gradient(ellipse 88% 88% at 50% 50%, rgba(0,0,0,0) 58%, rgba(0,0,0,0.5) 100%)', pointerEvents: 'none'}} />
    </AbsoluteFill>
  );
};

export const dimsFor = (config: GameConfig) => FORMAT_DIMS[config.format ?? '4:5'];
export const durationFor = (config: GameConfig) => buildTimeline(config, resolveGame(config)).duration;
