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
  big?: boolean;
}> = ({kind, x, y, sq, boardW, showAt, frame, fps, theme, big}) => {
  const pop = spring({frame: frame - showAt * fps, fps, config: {damping: 7.5, stiffness: 320, mass: 0.6}});
  if (pop <= 0.01) return null;
  const color = badgeColor(kind, theme);
  const size = sq * (big ? 0.64 : 0.46);
  return (
    <div
      style={{
        position: 'absolute',
        left: Math.min((x + (big ? 0.58 : 0.68)) * sq, boardW - size - 6),
        top: Math.max((y - 0.02) * sq - size * 0.55, 6),
        width: size,
        height: size,
        borderRadius: '50%',
        background: color,
        border: big ? `${Math.max(3, sq * 0.035)}px solid #fff` : undefined,
        boxShadow: `0 0 ${sq * (big ? 0.34 : 0.2)}px ${color}, 0 6px 18px rgba(0,0,0,0.55)`,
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

/**
 * Landing impact: a flash on the destination square plus an expanding ring.
 * Strength 1 = quiet move, 2 = capture, 3 = brilliant/mate.
 */
const Impact: React.FC<{x: number; y: number; at: number; t: number; color: string; sq: number; strength: number}> = ({
  x,
  y,
  at,
  t,
  color,
  sq,
  strength,
}) => {
  const k = (t - at) / (0.34 + strength * 0.09);
  if (k < 0 || k > 1) return null;
  const ring = sq * (0.6 + easeOut(k) * (0.95 + strength * 0.6));
  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: x * sq,
          top: y * sq,
          width: sq,
          height: sq,
          background: color,
          opacity: (1 - k) * (0.3 + strength * 0.2),
          zIndex: 3,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: (x + 0.5) * sq - ring / 2,
          top: (y + 0.5) * sq - ring / 2,
          width: ring,
          height: ring,
          borderRadius: '50%',
          border: `${Math.max(3, sq * 0.035 * strength)}px solid ${color}`,
          boxShadow: `0 0 ${sq * 0.22}px ${color}`,
          opacity: (1 - k) * 0.95,
          zIndex: 34,
        }}
      />
      {strength >= 3 && (
        <div
          style={{
            position: 'absolute',
            left: (x + 0.5) * sq - ring * 0.32,
            top: (y + 0.5) * sq - ring * 0.32,
            width: ring * 0.64,
            height: ring * 0.64,
            borderRadius: '50%',
            border: `${Math.max(2, sq * 0.025)}px solid #fff`,
            opacity: (1 - k) * 0.9,
            zIndex: 34,
          }}
        />
      )}
    </>
  );
};

type CamKey = {t: number; scale: number; fx: number; fy: number; blur: number; rot: number};

// Full-square highlight color by badge, reference-edit style: the whole
// destination square lights up bright, not a soft tint.
const squareColor = (kind: BadgeKind): string => {
  switch (kind) {
    case '!!':
    case '#':
    case 'excellent':
    case 'best':
      return '#1FD65F';
    case '??':
    case '?':
      return '#FF2E2E';
    case '!':
      return '#1E9BFF';
    default:
      return '#FF9F2E';
  }
};

const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

/**
 * Mate edit interlude: the mating piece gets a black-and-white phonk
 * moment one move before mate. The camera dollies continuously onto the
 * piece on the board and the scene grows around it — the board dissolves
 * into a CHECKMATE text wall, giant clock ring, floating mini boards and
 * a perspective chess floor, no frame simply appearing. Inside, the edit
 * cuts on every beat (~0.46s at 130 BPM): hero shot, inverted black-on-
 * white, offset queen, clock extreme close-up, floor shot, queen cropped
 * huge — something changes constantly, and every shot keeps moving.
 * The exit pulls back the same way it came in: the scene recedes, colour
 * returns, and the board piece is exactly where the hero glyph was, so
 * the slow-mo mate continues the same shot. Style reference is the
 * user's B/W edit; scenes are drawn, not copied.
 */
const MateEditOverlay: React.FC<{
  t: number;
  start: number;
  end: number;
  width: number;
  height: number;
  glyph: string;
  notation: string;
  darkPiece: boolean;
  heroImage?: string;
  heroAntennaeImage?: string;
  heroBeatBpm?: number;
  heroBeatOffset?: number;
  minimal?: boolean;
  livingHead?: boolean;
  bright?: boolean;
  orbitPiece?: boolean;
  brilliantMarks?: boolean;
  sharpEntry?: boolean;
  smoothEntry?: boolean;
  subtitles?: string[];
  accent?: string;
  heroAspect?: string;
  heroBlink?: false | {eyes: number[]; top: number; width: number; height: number; color: string};
  heroSceneWidth?: number;
  heroSceneShift?: number;
}> = ({t, start, end, width, height, glyph, notation, darkPiece, heroImage, heroAntennaeImage, heroBeatBpm, heroBeatOffset, minimal, livingHead, bright, orbitPiece, brilliantMarks, sharpEntry, smoothEntry, subtitles, accent = '#39FF6A', heroAspect, heroBlink, heroSceneWidth, heroSceneShift}) => {
  const dur = end - start;
  const local = t - start;
  if (local < -0.05 || local > dur + 0.05) return null;

  // Phases: continuous dolly-in, beat-cut montage, pull-back out.
  const entry = Math.min(1.4, dur * 0.22);
  const shotDur = heroBeatBpm ? 60 / heroBeatBpm : 0.4615; // one beat
  const nShots = Math.max(4, Math.round((dur - entry - 1.0) / shotDur));
  const exitStart = entry + nShots * shotDur;
  const inEntry = local < entry;
  const inExit = local >= exitStart;
  const shot = inEntry ? -1 : Math.min(nShots - 1, Math.floor((local - entry) / shotDur));
  const sp = inEntry || inExit ? 0 : ((local - entry) / shotDur) % 1; // progress inside the shot
  const mode = inEntry || inExit ? 0 : shot % 6;

  const entryK = easeInOut(prog(local, 0, entry));
  const exitK = easeInOut(prog(local, exitStart, dur));
  // Scene cover: grows around the piece during the dolly, recedes on exit.
  const cover = entryK * (1 - exitK);
  if (cover <= 0.005 && !inEntry) return null;

  const beatLocal = local - (heroBeatOffset ?? 0);
  const beat = ((beatLocal / shotDur) % 1 + 1) % 1;
  if (minimal) {
    // Minimal witty-alien scene: dark space, swaying hero head, almost
    // nothing else. No wall, no clock, no floor, no glitch cuts.
    const fadeIn = smoothEntry ? easeInOut(prog(local, 0, 0.85)) : prog(local, 0, sharpEntry ? 0.06 : 0.7);
    const fadeOut = 1 - prog(local, dur - 0.6, dur);
    const op = Math.min(fadeIn, fadeOut);
    const sway = Math.sin(beatLocal * (Math.PI * 2 / shotDur));
    const subs = subtitles?.length ? subtitles : ['[witty is alien]', '[la-dum, ga-dum]', '[mate on g6]'];
    const sub = subs[Math.max(0, Math.min(subs.length - 1, Math.floor(beatLocal / (shotDur * 4))))];
    return (
      <AbsoluteFill style={{background: bright ? `radial-gradient(circle at 50% 34%, rgba(38,92,52,${op}) 0%, rgba(10,28,34,${op}) 42%, rgba(3,8,12,${op}) 78%)` : `rgba(2,6,4,${op * 0.97})`, overflow: 'hidden', zIndex: 60}}>
        <div style={{position: 'absolute', inset: 0, opacity: op, transform: smoothEntry ? `scale(${lerp(1.07, 1, easeInOut(prog(local, 0, 0.85)))}) translateY(${lerp(34, 0, easeInOut(prog(local, 0, 0.85)))}px)` : undefined}}>
          {Array.from({length: 70}, (_, i) => (
            <div key={i} style={{position: 'absolute', left: rand(i * 3.3) * width, top: rand(i * 7.1) * height * 0.9, width: 2 + rand(i * 5) * 3, height: 2 + rand(i * 5) * 3, borderRadius: '50%', background: '#fff', opacity: 0.25 + 0.55 * Math.abs(Math.sin(local * 1.6 + i))}} />
          ))}
          {bright && (<>
            <div style={{position: 'absolute', left: width * 0.02, top: height * 0.04, width: width * 0.72, height: width * 0.72, borderRadius: '50%', background: `radial-gradient(circle, ${accent}55 0%, ${accent}18 38%, transparent 68%)`, filter: 'blur(6px)', transform: `scale(${1 + Math.exp(-beat * 3) * 0.07})`}} />
            <div style={{position: 'absolute', right: -width * 0.18, top: height * 0.3, width: width * 0.66, height: width * 0.66, borderRadius: '50%', background: 'radial-gradient(circle, rgba(64,160,255,0.34) 0%, rgba(64,160,255,0.1) 42%, transparent 70%)', filter: 'blur(8px)'}} />
            <div style={{position: 'absolute', left: -width * 0.12, bottom: height * 0.02, width: width * 0.58, height: width * 0.58, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,92,180,0.22) 0%, transparent 66%)', filter: 'blur(10px)'}} />
            {[0.44, 0.56, 0.68].map((r, i) => (
              <div key={r} style={{position: 'absolute', left: width * (0.52 - r / 2), top: height * 0.36 - width * r * 0.21, width: width * r, height: width * r * 0.42, borderRadius: '50%', border: `${2 + i}px ${i === 1 ? 'dashed' : 'solid'} ${i === 1 ? 'rgba(120,220,255,0.5)' : accent + '66'}`, transform: `rotate(${-8 + i * 5 + Math.sin(local * 0.7 + i) * 2}deg)`, boxShadow: `0 0 24px ${accent}33, inset 0 0 24px ${accent}22`}} />
            ))}
            {Array.from({length: 90}, (_, i) => {
              const px = (rand(i * 13.7) * width + local * (14 + rand(i * 3) * 34)) % width;
              const py = (rand(i * 7.9) * height * 0.92 + Math.sin(local * 1.4 + i) * 16 + height) % height;
              const sz = 2 + rand(i * 5.1) * 5;
              return <div key={'p' + i} style={{position: 'absolute', left: px, top: py, width: sz, height: sz, borderRadius: '50%', background: i % 5 === 0 ? '#8fdcff' : i % 7 === 0 ? '#ffb3d9' : '#fff', opacity: 0.35 + 0.6 * Math.abs(Math.sin(local * 2.2 + i * 1.7)), boxShadow: `0 0 ${8 + sz * 2}px ${accent}`}} />;
            })}
            {['♞', '♟', '♜', '♝', '♛', '♟'].map((g, i) => (
              <div key={'g' + i} style={{position: 'absolute', left: width * (0.06 + i * 0.16), top: height * (0.08 + (i % 3) * 0.24) + Math.sin(local * 1.5 + i * 2.1) * 18, fontFamily: PIECE_FONT, fontSize: width * (0.07 + (i % 3) * 0.018), color: i % 2 ? '#dff6ff' : accent, opacity: 0.5, textShadow: `0 0 26px ${accent}, 0 10px 24px rgba(0,0,0,0.7)`, transform: `rotate(${Math.sin(local * 1.1 + i) * 14}deg)`}}>{g}</div>
            ))}
            <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: height * 0.16, background: `linear-gradient(to top, ${accent}30, transparent)`, opacity: 0.8}} />
          </>)}
          <div style={{position: 'absolute', right: width * 0.07, top: height * 0.08, width: width * 0.17, height: width * 0.17, borderRadius: '50%', background: 'radial-gradient(circle at 35% 32%, #9fd8ff 0%, #2f7fe0 38%, #123a7a 72%, #061a3d 100%)', boxShadow: '0 0 50px rgba(80,160,255,0.55), inset -14px -10px 30px rgba(0,0,0,0.75)', transform: `translateY(${Math.sin(local * 0.8) * 8}px)`, opacity: 0.9}} />
          {heroImage && livingHead ? (() => {
            // Living head: cut-out head (no round photo), non-rigid motion.
            // Tilt pivots at the neck, squash-stretch pulses on the beat,
            // an SVG displacement field bends the surface, antennae spring
            // with a phase lag, eyelids blink. Nothing rotates as a photo.
            const phase = beatLocal * (Math.PI / shotDur); // tilt period: 2 beats, phase-locked to track onsets
            const tilt = Math.sin(phase) * 8;
            const lag = Math.sin(phase - 0.85);
            const pulse = Math.exp(-beat * 4);
            const bob = -Math.abs(Math.sin(phase)) * height * 0.008;
            const wobble = 5 + 8 * (0.5 + 0.5 * Math.sin(phase * 2 - 0.6));
            const blinkCycle = local % 2.34;
            const blink = blinkCycle < 0.15 ? Math.sin((blinkCycle / 0.15) * Math.PI) : 0;
            const neckFade = 'linear-gradient(to bottom, black 87%, transparent 99%)';
            return (
              <div style={{position: 'absolute', left: '50%', top: height * 0.115, width: width * (heroSceneWidth ?? 0.63), aspectRatio: heroAspect ?? '640 / 995', transformOrigin: '50% 94%', transform: `translateX(${heroSceneShift ?? -50}%) translateY(${bob}px) rotate(${tilt}deg) skewX(${lag * 1.9}deg) scale(${1 + pulse * 0.026}, ${1 - pulse * 0.032})`}}>
                <svg width="0" height="0" style={{position: 'absolute'}}>
                  <defs>
                    <filter id="heroWobble" x="-8%" y="-8%" width="116%" height="116%">
                      <feTurbulence type="fractalNoise" baseFrequency="0.011 0.019" numOctaves="2" seed="7" result="n" />
                      <feDisplacementMap in="SourceGraphic" in2="n" scale={wobble} />
                    </filter>
                  </defs>
                </svg>
                <img src={heroImage} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', filter: 'url(#heroWobble) drop-shadow(0 18px 34px rgba(0,0,0,0.85)) drop-shadow(0 0 46px ${accent}59)', WebkitMaskImage: neckFade, maskImage: neckFade}} />
                {heroAntennaeImage && (
                  <img src={heroAntennaeImage} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', transformOrigin: '50% 23%', transform: `rotate(${lag * 4.6}deg) scaleY(${1 + Math.sin(phase * 2 - 1.2) * 0.022})`, filter: 'drop-shadow(0 0 12px rgba(57,255,106,0.45))'}} />
                )}
                {blink > 0.02 && heroBlink !== false && (heroBlink?.eyes ?? [31.6, 51.9]).map((eyeLeft) => (
                  <div key={eyeLeft} style={{position: 'absolute', left: `${eyeLeft}%`, top: `${heroBlink?.top ?? 40.4}%`, width: `${heroBlink?.width ?? 13.4}%`, height: `${heroBlink?.height ?? 3.6}%`, borderRadius: '50%', background: heroBlink?.color ?? 'radial-gradient(ellipse at 50% 35%, #46a86b 0%, #2c7a4a 70%, #1f5c37 100%)', opacity: blink * 0.94, transform: `scaleY(${0.2 + blink * 0.8})`}} />
                ))}
              </div>
            );
          })() : heroImage && (
            <img src={heroImage} style={{position: 'absolute', left: width * 0.22, top: height * 0.24, width: width * 0.56, height: width * 0.56, borderRadius: '50%', objectFit: 'cover', border: `${Math.max(4, width * 0.006)}px solid #39FF6A`, boxShadow: '0 0 90px rgba(57,255,106,0.7), 0 24px 60px rgba(0,0,0,0.9)', transformOrigin: '50% 88%', transform: `rotate(${sway * 9}deg) translateY(${Math.abs(Math.sin(local * (Math.PI / shotDur))) * -14}px) scale(${1 + Math.exp(-beat * 5) * 0.04})`}} />
          )}
          {brilliantMarks && Array.from({length: 16}, (_, i) => {
            const ang = local * (0.55 + (i % 4) * 0.16) + i * (Math.PI * 2 / 16);
            const rad = width * (0.3 + (i % 3) * 0.09);
            const mx = width * 0.52 + Math.cos(ang) * rad;
            const my = height * 0.36 + Math.sin(ang) * rad * 0.62 + Math.sin(local * 2.4 + i * 1.9) * 14;
            const depth = 0.55 + 0.45 * Math.sin(ang);
            return (
              <div key={'bm' + i} style={{position: 'absolute', left: mx, top: my, transform: `translate(-50%,-50%) rotate(${Math.sin(local * 1.7 + i) * 22}deg) scale(${0.7 + depth * 0.65})`, fontFamily: FONT, fontWeight: 900, fontSize: width * (0.055 + (i % 3) * 0.016), color: i % 3 === 0 ? '#8fdcff' : accent, opacity: 0.35 + depth * 0.6, textShadow: `0 0 22px ${accent}, 0 0 44px ${accent}88, 0 8px 20px rgba(0,0,0,0.8)`, zIndex: 4}}>!!</div>
            );
          })}
          {orbitPiece && Array.from({length: 9}, (_, k) => {
            const lag = k * 0.055;
            const ang = (local - lag) * (Math.PI * 2 / (shotDur * 4)) - Math.PI / 2;
            const depth = 0.5 + 0.5 * Math.sin(ang);
            const ox = width * 0.52 + Math.cos(ang) * width * 0.37;
            const oy = height * 0.36 + Math.sin(ang) * height * 0.145;
            const os = (0.62 + depth * 0.62) * (1 - k * 0.055);
            return (
              <div key={'orbit' + k} style={{position: 'absolute', left: ox, top: oy, transform: `translate(-50%,-50%) rotate(${Math.cos(ang) * 16}deg) scale(${os})`, fontFamily: PIECE_FONT, fontSize: width * 0.17, lineHeight: 1, color: '#FAFAFC', WebkitTextStroke: `${Math.max(2, width * 0.003)}px #0A0A0A`, textShadow: `0 0 ${k === 0 ? 54 : 26}px ${accent}, 0 14px 30px rgba(0,0,0,0.75)`, opacity: k === 0 ? 1 : 0.34 * (1 - k / 9), zIndex: 5}}>{glyph}</div>
            );
          })}
          {!orbitPiece && (
          <div style={{position: 'absolute', left: 0, right: 0, top: height * (livingHead ? 0.665 : 0.62), textAlign: 'center', fontFamily: PIECE_FONT, fontSize: width * 0.2, lineHeight: 1, color: darkPiece ? '#050505' : '#FAFAFC', WebkitTextStroke: `${Math.max(2, width * 0.003)}px ${darkPiece ? '#FFFFFF' : '#0A0A0A'}`, textShadow: `0 0 40px ${accent}8c`, opacity: 0.95, transform: `translateY(${Math.sin(local * 2.2) * 8}px)`}}>{glyph}</div>)}
          <div style={{position: 'absolute', left: 0, right: 0, bottom: height * 0.09, textAlign: 'center'}}>
            <span style={{fontFamily: FONT, fontSize: width * 0.04, fontWeight: 800, color: accent, background: 'rgba(0,0,0,0.72)', padding: '8px 20px', letterSpacing: '0.03em'}}>{sub}</span>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // Glitch only as an accent on the montage cuts, never on entry/exit.
  const glitch = inEntry || inExit ? 0 : clamp01(1 - sp / 0.16) * 0.9;
  const seed = Math.floor(t * 18);
  const jitterX = glitch * (rand(seed * 3.7) - 0.5) * width * 0.04;
  const jitterY = glitch * (rand(seed * 9.1) - 0.5) * height * 0.01;
  const flash = !inEntry && !inExit && shot % 3 === 0 ? clamp01(1 - sp / 0.12) * 0.32 : 0;
  const invert = mode === 1;

  // Per-shot layout. Every shot also zooms/pans inside itself, so no
  // frame sits still even between cuts.
  const zoomIn = shot % 2 === 0;
  const shotZoom = inEntry || inExit ? 1 : lerp(zoomIn ? 0.9 : 1.14, zoomIn ? 1.14 : 0.9, easeInOut(sp));
  const layouts = [
    {queen: 1.12, qx: 0, qy: 0, clock: 1.0, clockO: 1, wall: 1, wallO: 1, floor: 0.42, boards: 1, word: 1},
    {queen: 1.3, qx: 0, qy: -0.02, clock: 0.85, clockO: 0.8, wall: 1.25, wallO: 1.2, floor: 0.3, boards: 0.8, word: 1.15},
    {queen: 0.95, qx: -0.23, qy: 0.03, clock: 1.25, clockO: 0.9, wall: 1.5, wallO: 1.35, floor: 0.36, boards: 1.25, word: 1.3},
    {queen: 0.78, qx: 0, qy: 0.06, clock: 1.9, clockO: 1, wall: 0.8, wallO: 0.6, floor: 0.24, boards: 0.65, word: 0.9},
    {queen: 1.02, qx: 0.14, qy: -0.07, clock: 0.7, clockO: 0.55, wall: 1.1, wallO: 0.9, floor: 0.62, boards: 1.7, word: 1.05},
    {queen: 1.95, qx: 0.1, qy: 0.1, clock: 1.45, clockO: 0.85, wall: 1.7, wallO: 1.2, floor: 0.3, boards: 0.9, word: 1.55},
  ];
  const L = layouts[mode];
  const words = ['ONE MOVE', 'NO ESCAPE', 'CHECKMATE', notation.replace('#', ''), 'NO ESCAPE', 'CHECKMATE'];
  const word = inEntry ? 'ONE MOVE' : words[shot % words.length];

  // Hero glyph: crossfades with the board piece at matched size on entry
  // (camera dolly ends at ~3.3x, board glyph ~0.53 of overlay font), grows
  // into the scene, shrinks back to board size on exit.
  const heroIn = prog(local, entry * 0.55, entry);
  const heroOut = 1 - prog(local, dur - 0.55, dur - 0.05);
  const queenScale = inEntry
    ? lerp(0.53, layouts[0].queen, easeInOut(heroIn))
    : inExit
      ? lerp(layouts[0].queen, 0.49, exitK)
      : L.queen * shotZoom * (1 + Math.exp(-beat * 5) * 0.035);
  const queenX = (inEntry || inExit ? 0 : L.qx * width + (zoomIn ? 1 : -1) * (sp - 0.5) * width * 0.03) + jitterX;
  // The board camera clamp keeps the piece below centre until the dolly
  // is deep; the hero glyph rides the same offset so the crossfade lands
  // on the board piece, not beside it.
  const queenY =
    (inEntry
      ? (1 - easeInOut(heroIn)) * height * 0.075
      : inExit
        ? exitK * height * 0.023
        : L.qy * height) +
    Math.sin(local * 2.4) * height * 0.007 +
    jitterY;
  const queenRot = Math.sin(local * 1.9) * 2.4 + glitch * (rand(seed * 5.3) - 0.5) * 6;
  const queenOpacity = Math.min(heroIn, heroOut);

  const cx = width / 2;
  const cy = height * 0.42;
  const clockSize = width * 0.94 * (inEntry ? lerp(0.55, 1, entryK) : inExit ? lerp(1, 0.6, exitK) : L.clock * lerp(0.96, 1.05, sp));
  const checker = 'repeating-conic-gradient(#EDEDED 0% 25%, #0B0B0B 0% 50%)';
  const miniBoards = [
    {x: 0.04, y: 0.13, s: 0.17, r: -13, ph: 0},
    {x: 0.8, y: 0.1, s: 0.14, r: 11, ph: 1.7},
    {x: 0.03, y: 0.62, s: 0.15, r: 8, ph: 3.1},
    {x: 0.79, y: 0.6, s: 0.19, r: -9, ph: 4.4},
  ];
  const boardShift = inEntry || inExit ? 0 : (shot % 3 - 1) * 0.05;
  const sceneScale = inExit ? 1 - exitK * 0.22 : 1;
  const showStamp = !inEntry && !inExit && shot % 3 === 2;

  return (
    <AbsoluteFill style={{background: `rgba(0,0,0,${cover * 0.96})`, overflow: 'hidden', zIndex: 60}}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          opacity: cover,
          // Black backdrop inverts to a true white flash shot.
          background: invert ? '#000' : 'transparent',
          transform: `translate(${jitterX}px, ${jitterY}px) scale(${sceneScale})`,
          filter: invert ? 'invert(1)' : undefined,
        }}
      >
        {/* CHECKMATE text wall, scrolling fast, size/tilt swap per shot */}
        <div style={{position: 'absolute', inset: '-6% -10%', transform: `rotate(${mode % 2 ? -2.2 : 1.4}deg)`}}>
          {Array.from({length: 22}, (_, i) => {
            const dir = i % 2 ? -1 : 1;
            const off = (((i * 149 + dir * local * 130) % 300) + 300) % 300 - 300;
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  top: (i * height) / 22 - height * 0.012,
                  left: off,
                  whiteSpace: 'nowrap',
                  fontFamily: FONT,
                  fontSize: width * 0.054 * (inEntry || inExit ? 1 : L.wall),
                  fontWeight: 900,
                  letterSpacing: '0.14em',
                  color: `rgba(255,255,255,${(i % 3 === 0 ? 0.34 : 0.15) * (inEntry || inExit ? 1 : L.wallO)})`,
                }}
              >
                {'CHECKMATE '.repeat(5)}
              </div>
            );
          })}
        </div>

        {/* perspective chess floor, rushing toward camera */}
        <div
          style={{
            position: 'absolute',
            left: '-35%',
            bottom: -height * 0.02,
            width: '170%',
            height: height * (inEntry || inExit ? 0.42 : L.floor),
            backgroundImage: checker,
            backgroundSize: `${width * 0.14}px ${width * 0.14}px`,
            backgroundPosition: `0 ${(local * width * 0.35) % (width * 0.28)}px`,
            transform: 'perspective(620px) rotateX(64deg)',
            transformOrigin: '50% 100%',
            opacity: 0.92,
            WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 30%)',
            maskImage: 'linear-gradient(to bottom, transparent 0%, black 30%)',
          }}
        />

        {/* floating mini boards, repositioned every shot */}
        {miniBoards.map((b, i) => {
          const s = b.s * (inEntry || inExit ? 1 : L.boards);
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: (b.x + boardShift * (i % 2 ? -1 : 1)) * width,
                top: b.y * height + Math.sin(local * 2.6 + b.ph) * height * 0.016,
                width: s * width,
                height: s * width,
                backgroundImage: checker,
                backgroundSize: `${(s * width) / 4}px ${(s * width) / 4}px`,
                border: '3px solid rgba(255,255,255,0.85)',
                boxShadow: '0 24px 60px rgba(0,0,0,0.85)',
                transform: `rotate(${b.r + Math.sin(local * 1.9 + b.ph) * 6 + (inEntry || inExit ? 0 : (sp - 0.5) * 10)}deg)`,
                opacity: 0.9,
              }}
            />
          );
        })}

        {/* giant clock ring */}
        <div
          style={{
            position: 'absolute',
            left: cx - clockSize / 2,
            top: cy - clockSize / 2,
            width: clockSize,
            height: clockSize,
            borderRadius: '50%',
            border: `${Math.max(6, width * 0.009)}px solid rgba(255,255,255,0.8)`,
            boxShadow: '0 0 90px rgba(255,255,255,0.22), inset 0 0 90px rgba(0,0,0,0.9)',
            background: 'radial-gradient(circle, rgba(20,20,20,0.55) 0%, rgba(0,0,0,0.88) 78%)',
            opacity: inEntry || inExit ? 1 : L.clockO,
            transform: `rotate(${Math.sin(local * 0.9) * 2.5 + (inEntry || inExit ? 0 : (sp - 0.5) * 6)}deg)`,
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: clockSize * 0.055,
              borderRadius: '50%',
              border: '2px solid rgba(255,255,255,0.35)',
            }}
          />
          {ROMAN.map((r, i) => {
            const ang = (i / 12) * Math.PI * 2;
            const rad = clockSize * 0.415;
            return (
              <span
                key={r}
                style={{
                  position: 'absolute',
                  left: clockSize / 2 + Math.sin(ang) * rad,
                  top: clockSize / 2 - Math.cos(ang) * rad,
                  transform: 'translate(-50%, -50%)',
                  fontFamily: 'Georgia, "Times New Roman", serif',
                  fontSize: width * 0.045 * (clockSize / (width * 0.94)),
                  fontWeight: 700,
                  color: 'rgba(255,255,255,0.92)',
                  textShadow: '0 2px 14px rgba(0,0,0,0.9)',
                }}
              >
                {r}
              </span>
            );
          })}
          {/* hands sweeping fast */}
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: width * 0.008,
              height: clockSize * 0.36,
              background: 'rgba(255,255,255,0.9)',
              transformOrigin: '50% 0%',
              transform: `translateX(-50%) rotate(${180 + local * 420}deg)`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: width * 0.013,
              height: clockSize * 0.25,
              background: 'rgba(255,255,255,0.75)',
              transformOrigin: '50% 0%',
              transform: `translateX(-50%) rotate(${180 + local * 74}deg)`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: width * 0.032,
              height: width * 0.032,
              borderRadius: '50%',
              background: '#fff',
              transform: 'translate(-50%, -50%)',
            }}
          />
        </div>

        {/* hero piece, glitch ghosts either side */}
        {[-1, 0, 1].map((side) => (
          <div
            key={side}
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: cy - width * 0.34,
              textAlign: 'center',
              fontFamily: PIECE_FONT,
              fontSize: width * 0.68,
              lineHeight: 1,
              color: side === 0 ? (darkPiece ? '#050505' : '#FAFAFC') : 'rgba(255,255,255,0.4)',
              WebkitTextStroke:
                side === 0
                  ? `${Math.max(3, width * 0.004)}px ${darkPiece ? '#FFFFFF' : '#0A0A0A'}`
                  : '2px rgba(255,255,255,0.5)',
              textShadow:
                side === 0
                  ? '0 30px 80px rgba(0,0,0,0.95), 0 0 70px rgba(255,255,255,0.5), 0 0 26px rgba(255,255,255,0.75)'
                  : 'none',
              opacity: queenOpacity * (side === 0 ? 1 : 0.18 + glitch * 0.6),
              transform: `translate(${queenX + side * (width * 0.012 + glitch * width * 0.035)}px, ${queenY}px) rotate(${queenRot}deg) scale(${queenScale})`,
              transformOrigin: '50% 55%',
            }}
          >
            {glyph}
          </div>
        ))}

        {/* word, swapping on every cut */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: height * 0.055,
            textAlign: 'center',
            opacity: inEntry ? prog(local, entry * 0.7, entry) : inExit ? 1 - exitK : 1,
          }}
        >
          <span
            style={{
              fontFamily: FONT,
              fontSize: width * 0.082 * (inEntry || inExit ? 1 : L.word * lerp(0.94, 1.08, sp)),
              fontWeight: 900,
              letterSpacing: '0.18em',
              color: 'transparent',
              WebkitTextStroke: `${Math.max(2, width * 0.0028)}px rgba(255,255,255,0.92)`,
              textShadow: '0 0 34px rgba(255,255,255,0.35)',
              transform: `translateX(${jitterX * 1.6}px) rotate(${inEntry || inExit ? 0 : (shot % 2 ? -1.6 : 1.6)}deg)`,
              display: 'inline-block',
              whiteSpace: 'nowrap',
            }}
          >
            {word}
          </span>
        </div>

        {/* notation stamp, slamming in on some cuts */}
        {showStamp && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: height * 0.115,
              display: 'flex',
              justifyContent: 'center',
            }}
          >
            <span
              style={{
                fontFamily: FONT,
                fontSize: width * 0.075,
                fontWeight: 900,
                letterSpacing: '0.04em',
                color: '#000',
                background: '#fff',
                padding: `${height * 0.008}px ${width * 0.045}px`,
                transform: `rotate(${shot % 2 ? 2.5 : -2.5}deg) scale(${lerp(1.35, 1, easeOut(prog(sp, 0, 0.35)))})`,
                boxShadow: '0 18px 50px rgba(0,0,0,0.85)',
                whiteSpace: 'nowrap',
              }}
            >
              {notation}
            </span>
          </div>
        )}

        {/* witty-alien space layer: stars, Earth, UFO, small alien and
            the hero head swaying side to side on the beat */}
        {heroImage && heroBeatBpm && !inEntry && !inExit && (
          <>
            {Array.from({length: 90}, (_, i) => (
              <div key={i} style={{position:'absolute', left: rand(i*3.3)*width, top: rand(i*7.1)*height*0.85, width: 2+rand(i*5)*4, height: 2+rand(i*5)*4, borderRadius:'50%', background:'#fff', opacity: 0.35+0.65*Math.abs(Math.sin(local*2+i))}} />
            ))}
            {/* Earth */}
            <div style={{position:'absolute', right: width*0.05, top: height*0.09, width: width*0.24, height: width*0.24, borderRadius:'50%', background:'radial-gradient(circle at 35% 32%, #9fd8ff 0%, #2f7fe0 38%, #123a7a 72%, #061a3d 100%)', boxShadow:'0 0 70px rgba(80,160,255,0.75), inset -18px -14px 40px rgba(0,0,0,0.75)', transform:`translateY(${Math.sin(local*0.9)*10}px)`}}>
              <div style={{position:'absolute', left:'18%', top:'30%', width:'34%', height:'22%', borderRadius:'50%', background:'rgba(70,200,120,0.85)', transform:'rotate(-18deg)'}} />
              <div style={{position:'absolute', left:'52%', top:'58%', width:'28%', height:'18%', borderRadius:'50%', background:'rgba(70,200,120,0.8)', transform:'rotate(14deg)'}} />
            </div>
            {/* UFO drifting across */}
            <div style={{position:'absolute', left: width*(((local*0.14)%1.3)-0.15), top: height*0.2+Math.sin(local*2.2)*14, width: width*0.3, height: width*0.1, transform:`rotate(${Math.sin(local*2.2)*7}deg)`}}>
              <div style={{position:'absolute', left:'30%', top:0, width:'40%', height:'55%', borderRadius:'50% 50% 0 0', background:'rgba(170,255,200,0.9)', boxShadow:'0 0 34px rgba(57,255,106,0.9)'}} />
              <div style={{position:'absolute', left:0, bottom:0, width:'100%', height:'48%', borderRadius:'50%', background:'linear-gradient(180deg,#d8dee8,#5a6474)', boxShadow:'0 10px 34px rgba(0,0,0,0.8)'}} />
              {[0.18,0.42,0.66].map((x,i)=>(<div key={i} style={{position:'absolute', left:`${x*100}%`, bottom:'12%', width:12, height:12, borderRadius:'50%', background: Math.floor(local*4+i)%2?'#39FF6A':'#FFE14D', boxShadow:'0 0 18px #39FF6A'}} />))}
            </div>
            {/* small alien */}
            <div style={{position:'absolute', left: width*0.05, bottom: height*0.17, width: width*0.2, height: width*0.26, transform:`translateY(${Math.sin(local*(Math.PI*2/shotDur))*8}px) rotate(${Math.sin(local*(Math.PI*2/shotDur))*5}deg)`}}>
              <div style={{position:'absolute', left:'8%', top:0, width:'84%', height:'72%', borderRadius:'50% 50% 46% 46%', background:'radial-gradient(circle at 38% 30%, #c9ffd2, #57c96e 60%, #1e6b34)', boxShadow:'0 0 44px rgba(57,255,106,0.65)'}} />
              <div style={{position:'absolute', left:'16%', top:'34%', width:'24%', height:'13%', borderRadius:'50%', background:'#06130a', transform:'rotate(24deg)'}} />
              <div style={{position:'absolute', right:'16%', top:'34%', width:'24%', height:'13%', borderRadius:'50%', background:'#06130a', transform:'rotate(-24deg)'}} />
              <div style={{position:'absolute', left:'32%', bottom:0, width:'36%', height:'34%', borderRadius:'40% 40% 0 0', background:'#123d22'}} />
            </div>
            {/* hero head swaying on the beat, witty-alien style */}
            <img src={heroImage} style={{position:'absolute', left: width*0.3, top: height*0.3, width: width*0.52, height: width*0.52, borderRadius:'50%', objectFit:'cover', border:`${Math.max(4,width*0.006)}px solid #39FF6A`, boxShadow:'0 0 90px rgba(57,255,106,0.85), 0 24px 60px rgba(0,0,0,0.9)', transformOrigin:'50% 88%', transform:`rotate(${Math.sin(local*(Math.PI*2/shotDur))*9}deg) translateY(${Math.abs(Math.sin(local*(Math.PI/shotDur)))*-14}px) scale(${1+Math.exp(-beat*5)*0.045})`, opacity:0.97}} />
            {/* bracket subtitle, own words */}
            <div style={{position:'absolute', left:0, right:0, bottom: height*0.055, textAlign:'center'}}>
              <span style={{fontFamily:FONT, fontSize: width*0.04, fontWeight:800, color:'#39FF6A', background:'rgba(0,0,0,0.72)', padding:'8px 20px', letterSpacing:'0.03em'}}>
                {['[witty is alien]','[and he sacs on f7]','[coming from the universe]','[mate on g6]'][shot%4]}
              </span>
            </div>
          </>
        )}

        {/* glitch slices on cuts */}
        {glitch > 0.04 &&
          Array.from({length: 8}, (_, i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: (rand(seed + i * 13.7) - 0.5) * width * 0.3,
                top: rand(seed * 1.3 + i * 7.9) * height,
                width: width * (0.5 + rand(seed + i * 3.1) * 0.6),
                height: 3 + rand(seed + i * 5.7) * height * 0.014,
                background: i % 2 ? '#fff' : '#000',
                opacity: glitch * 0.75,
                mixBlendMode: 'difference',
              }}
            />
          ))}
      </div>
      {flash > 0.01 && <AbsoluteFill style={{background: '#fff', opacity: flash}} />}
      <AbsoluteFill
        style={{
          background: 'radial-gradient(ellipse 92% 92% at 50% 50%, rgba(0,0,0,0) 42%, rgba(0,0,0,0.8) 100%)',
          pointerEvents: 'none',
          opacity: cover,
        }}
      />
    </AbsoluteFill>
  );
};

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

  // Camera: follows the moving piece. Focus is the move's midpoint biased
  // toward the destination, pulled toward board centre so edge squares
  // (d8, f2) never sit at the frame edge. No tilt on moves — alternating
  // tilt sign per key move read as jerking; a soft tilt stays on the trap
  // card only. One key per move, arriving at landing, so velocity is
  // continuous with smootherstep interpolation.
  const camKeys = useMemo<CamKey[]>(() => {
    const keys: CamKey[] = [
      {t: 0, scale: config.wideBoard ? 1.06 : 1.18, fx: 4, fy: 4, blur: 5, rot: 0},
      {t: timeline.intro.end - 0.3, scale: config.wideBoard ? 1.06 : 1.18, fx: 4, fy: 4, blur: 5, rot: 0},
      {t: timeline.intro.end + 0.5, scale: config.wideBoard ? 1.03 : 1.14, fx: 4, fy: 4, blur: 0, rot: 0},
    ];
    for (const m of timeline.moves) {
      const from = squareXY(m.from, orientation);
      const to = squareXY(m.to, orientation);
      const pull = config.activeZoom
        ? m.slowMo ? 0.05 : m.key ? 0.3 : m.isCapture ? 0.42 : 0.6
        : config.wideBoard ? (m.slowMo ? 0.05 : m.key ? 0.45 : 0.78) : (m.slowMo ? 0.16 : m.key ? 0.3 : 0.52);
      const fx = lerp(lerp(from.x, to.x, 0.72) + 0.5, 4, pull);
      const fy = lerp(lerp(from.y, to.y, 0.72) + 0.5, 4, pull);
      keys.push({
        t: m.at + m.dur * 0.92,
        scale: config.keepFinalBoard && m.slowMo
          ? 1.3
          : config.activeZoom
            ? m.slowMo ? 1.6 : m.key ? 1.46 : m.isCapture ? 1.32 : 1.15
            : config.wideBoard ? (m.slowMo ? 1.95 : m.key ? 1.22 : 1.03) : (m.slowMo ? 1.64 : m.key ? 1.44 : 1.22),
        fx: config.keepFinalBoard && m.slowMo ? 5.7 : fx,
        fy: config.keepFinalBoard && m.slowMo ? 3.6 : fy,
        blur: 0,
        rot: 0,
      });
    }
    if (timeline.mateEdit) {
      // Continuous dolly onto the mating piece: pan to it, push in over
      // the interlude's entry while the B/W scene grows around it, hold
      // the close-up behind the montage, ease back a touch on exit, then
      // the slow-mo mate key pulls back as the piece flies. No jump cuts.
      const mateMove = timeline.moves[timeline.mateEdit.atMove];
      const from = squareXY(mateMove.from, orientation);
      const dur = timeline.mateEdit.end - timeline.mateEdit.start;
      const entry = Math.min(1.4, dur * 0.22);
      const pre = timeline.mateEdit.preScene;
      if (pre) {
        // Pull back to the whole board, hold it dead still for analysis,
        // then a smooth 1s push onto the final piece so the scene cuts
        // in exactly on the lyric onset.
        keys.push({t: pre.start + pre.pullback, scale: 1.03, fx: 4, fy: 4, blur: 0, rot: 0});
        keys.push({t: pre.start + pre.pullback + pre.hold, scale: 1.03, fx: 4, fy: 4, blur: 0, rot: 0});
        keys.push({t: timeline.mateEdit.start, scale: typeof config.mateEdit === 'object' && config.mateEdit.smoothEntry ? 1.55 : 1.95, fx: from.x + 0.5, fy: from.y + 0.5, blur: 0, rot: 0});
      } else {
        keys.push({t: timeline.mateEdit.start, scale: 1.6, fx: from.x + 0.5, fy: from.y + 0.5, blur: 0, rot: 0});
      }
      keys.push({t: timeline.mateEdit.start + entry, scale: typeof config.mateEdit === 'object' && config.mateEdit.smoothEntry ? 2.25 : 3.3, fx: from.x + 0.5, fy: from.y + 0.5, blur: 0, rot: 0});
      keys.push({t: timeline.mateEdit.end - 1.0, scale: 3.25, fx: from.x + 0.5, fy: from.y + 0.5, blur: 0, rot: 0});
      keys.push({t: timeline.mateEdit.end, scale: 3.0, fx: from.x + 0.5, fy: from.y + 0.5, blur: 0, rot: 0});
    }
    if (timeline.trapCard) {
      // Glide to centre behind the card, gentle tilt, then the next move
      // key (Nxe4!!) takes over smoothly from here.
      keys.push({t: timeline.trapCard.start + 0.35, scale: 1.3, fx: 4, fy: 3.8, blur: 9, rot: -1.2});
      keys.push({t: timeline.trapCard.end - 0.35, scale: 1.3, fx: 4, fy: 3.8, blur: 9, rot: 0.8});
    }
    if (timeline.mate) {
      if (config.keepFinalBoard) {
        // Stay on the board: black king (h-file) and the rook both framed.
        keys.push({t: timeline.mate.start + 0.4, scale: 1.22, fx: 5.5, fy: 3.7, blur: 0, rot: 0});
        keys.push({t: timeline.mate.end, scale: 1.18, fx: 5.4, fy: 3.8, blur: 0, rot: 0});
      } else {
        keys.push({t: timeline.mate.start + 0.4, scale: 1.26, fx: 4, fy: 3.9, blur: 0, rot: 0});
        keys.push({t: timeline.mate.end, scale: 1.18, fx: 4, fy: 4, blur: 0, rot: 0});
      }
    }
    if (config.keepFinalBoard) {
      keys.push({t: timeline.endCard.start + 0.3, scale: 1.18, fx: 5.4, fy: 3.8, blur: 0, rot: 0});
      keys.push({t: timeline.duration, scale: 1.2, fx: 5.4, fy: 3.8, blur: 0, rot: 0});
    } else {
      keys.push({t: timeline.endCard.start + 0.3, scale: 1.32, fx: 4, fy: 3.8, blur: 10, rot: 0});
      keys.push({t: timeline.duration, scale: 1.38, fx: 4, fy: 3.8, blur: 12, rot: 0});
    }
    return keys.sort((a, b) => a.t - b.t);
  }, [timeline, orientation, config.wideBoard, config.activeZoom, config.keepFinalBoard, config.mateEdit]);

  const cam = useMemo(() => {
    let i = 0;
    while (i < camKeys.length - 2 && t > camKeys[i + 1].t) i++;
    const a = camKeys[i];
    const b = camKeys[i + 1];
    const p = prog(t, a.t, b.t);
    const k = p * p * p * (p * (p * 6 - 15) + 10); // smootherstep: zero velocity at keys
    return {
      scale: lerp(a.scale, b.scale, k),
      fx: lerp(a.fx, b.fx, k),
      fy: lerp(a.fy, b.fy, k),
      blur: lerp(a.blur, b.blur, k),
      rot: lerp(a.rot, b.rot, k),
    };
  }, [camKeys, t]);

  // Clamp the camera so the board always covers the frame when zoomed in.
  // Without this, focusing a corner square (d1, a8) slides the board halfway
  // out of the picture and leaves a black slab behind the notation pill.
  const clampRange = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
  // Impact shake + camera punch on landings: small on captures, biggest on
  // brilliant/mate. Ordinary moves stay calm.
  let shakeX = 0;
  let shakeY = 0;
  let punch = 0;
  for (const m of timeline.moves) {
    const land = m.at + m.dur * 0.92;
    const dt = t - land;
    const strength = m.slowMo ? 4.6 : m.badge === '!!' || m.badge === '#' ? 3 : m.isCapture ? 2 : m.key ? 2 : 0;
    if (!strength || dt < 0 || dt > (m.slowMo ? 0.58 : 0.42)) continue;
    const decay = Math.exp(-dt * 11) * strength;
    shakeX += Math.sin(dt * 95 + m.index) * decay * 2.6;
    shakeY += Math.cos(dt * 83 + m.index * 2) * decay * 2.2;
    punch += Math.sin(Math.min(dt / 0.42, 1) * Math.PI) * 0.022 * strength;
  }

  // transformOrigin is the focus point, so the focus lands at
  // (fx*sq + tx, boardY + fy*sq + ty). Centre it exactly, then clamp so
  // the scaled board never leaves a gap at the frame's left/right edge
  // (vertically the board is shorter than 9:16, so allow travel but keep
  // the board overlapping the middle band).
  const effScale = cam.scale + punch;
  const txLo = width - effScale * boardW + cam.fx * sq * (effScale - 1);
  const txHi = cam.fx * sq * (effScale - 1);
  const tx = clampRange(width / 2 - cam.fx * sq, Math.min(txLo, txHi), Math.max(txLo, txHi)) + shakeX;
  const tyDesired = height / 2 - boardY - cam.fy * sq;
  const tyLo = height - boardY - effScale * boardW + cam.fy * sq * (effScale - 1) - height * 0.16;
  const tyHi = -boardY + cam.fy * sq * (effScale - 1) + height * 0.16;
  const ty = clampRange(tyDesired, Math.min(tyLo, tyHi), Math.max(tyLo, tyHi)) + shakeY;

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
  // Board drains to black-and-white as the mate edit interlude hits and
  // colour slams back for the mating move itself.
  const mateEditCover = timeline.mateEdit
    ? easeInOut(
        prog(
          t,
          timeline.mateEdit.start,
          timeline.mateEdit.start + Math.min(1.4, (timeline.mateEdit.end - timeline.mateEdit.start) * 0.22),
        ),
      ) *
      (1 -
        easeInOut(
          prog(
            t,
            timeline.mateEdit.start +
              Math.min(1.4, (timeline.mateEdit.end - timeline.mateEdit.start) * 0.22) +
              Math.max(
                4,
                Math.round(
                  (timeline.mateEdit.end -
                    timeline.mateEdit.start -
                    Math.min(1.4, (timeline.mateEdit.end - timeline.mateEdit.start) * 0.22) -
                    1.0) /
                    0.4615,
                ),
              ) *
                0.4615,
            timeline.mateEdit.end,
          ),
        ))
    : 0;
  const chrome =
    clamp01(easeOut(prog(t, timeline.intro.end - 0.1, timeline.intro.end + 0.5))) *
    (1 - clamp01(trapIn) * (1 - trapOut)) *
    (1 - clamp01(endIn)) *
    (1 - mateEditCover);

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
    // Reference style: whole squares lit bright — teal where the piece came
    // from, badge color where it landed, pulsing while the move is current.
    const pulse = 0.78 + Math.sin(t * 6) * 0.1;
    highlights.push({sq: current.from, color: '#12B5C9', opacity: 0.62});
    highlights.push({sq: current.to, color: squareColor(current.badge), opacity: pulse});
    for (const h of current.spec.highlight ?? []) {
      highlights.push({sq: h, color: '#FF2E2E', opacity: 0.55 + Math.sin(t * 7) * 0.18});
    }
  }
  if (timeline.mate && t > timeline.mate.start) {
    const kingSq = game.pieces.find((p) => p.type === 'k' && p.color !== game.winner);
    if (kingSq) {
      // Find the king's final square from its last leg (or start square).
      let finalSq = kingSq.startSquare;
      for (const m of timeline.moves) for (const leg of m.legs) if (leg.pieceId === kingSq.id) finalSq = leg.to;
      highlights.push({sq: finalSq, color: '#FF2E2E', opacity: 0.88});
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
          transform: `translate(${tx}px, ${ty}px) scale(${cam.scale + punch}) rotate(${cam.rot}deg)`,
          transformOrigin: `${cam.fx * sq}px ${cam.fy * sq}px`,
          filter:
            cam.blur > 0.2 || mateEditCover > 0.01
              ? `blur(${Math.min(cam.blur, 7)}px) brightness(${0.82 + mateEditCover * 0.1}) grayscale(${mateEditCover}) contrast(${1 + mateEditCover * 0.25})`
              : undefined,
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
          // Reference piece edit: the moving piece grows past its square
          // while it travels, lands with a hard squash pop and a thick
          // badge-coloured glow outline, hero-sized on !!/#.
          let popX = 1;
          let popY = 1;
          let glow = 0;
          let hero = 1;
          let glowColor = '#1FD65F';
          let wobble = 0;
          for (const m of timeline.moves) {
            if (!m.legs.some((leg) => leg.pieceId === piece.id)) continue;
            const big = m.badge === '!!' || m.badge === '#';
            // Grow during the move itself. Slow-mo mate: the piece keeps
            // swelling through the freeze, biggest right before impact.
            const travel = prog(t, m.at, m.at + m.dur * 0.92);
            if (t >= m.at && t <= m.at + m.dur * 0.92) {
              hero = Math.max(
                hero,
                1 + (m.slowMo ? Math.pow(travel, 1.4) * 0.85 : Math.sin(travel * Math.PI) * (big ? 0.55 : m.key ? 0.38 : 0.2)),
              );
              glow = Math.max(glow, (m.slowMo ? 0.4 + travel * 1.7 : Math.sin(travel * Math.PI) * (big ? 1.3 : 0.7)));
              glowColor = squareColor(m.badge);
            }
            const dt = t - (m.at + m.dur * 0.92);
            if (dt < 0 || dt > (big ? 1.5 : 0.45)) continue;
            const amp = (m.slowMo ? 0.85 : big ? 0.6 : m.isCapture ? 0.42 : 0.24) * Math.exp(-dt * 8);
            const wob = Math.sin(dt * 36) * amp;
            popY = 1 + wob;
            popX = 1 - wob * 0.7;
            hero = Math.max(hero, 1 + (m.slowMo ? 0.68 : big ? 0.48 : m.key ? 0.3 : 0.12) * Math.exp(-dt * 3.2));
            glow = Math.max(glow, Math.exp(-dt * (big ? 2.0 : 6)) * (m.slowMo ? 2.2 : big ? 1.6 : 0.9));
            glowColor = squareColor(m.badge);
            wobble = Math.sin(dt * 30) * (big ? 5 : 2.5) * Math.exp(-dt * 7);
          }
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
                fontSize: s.type === 'p' ? sq * 0.74 : sq * 0.88,
                lineHeight: 1,
                color: isWhite ? '#FAFAFC' : '#141419',
                WebkitTextStroke: isWhite
                  ? `${3 + glow * 3}px ${glow > 0.25 ? glowColor : '#26262E'}`
                  : `${2.5 + glow * 3}px ${glow > 0.25 ? glowColor : 'rgba(240,240,245,0.9)'}`,
                textShadow: `0 ${5 + s.lift * 18}px ${8 + s.lift * 20}px rgba(0,0,0,${0.38 + s.lift * 0.2})${
                  glow > 0.03
                    ? `, 0 0 ${sq * 0.55 * glow}px ${glowColor}, 0 0 ${sq * 0.26 * glow}px ${glowColor}, 0 0 ${sq * 0.1 * glow}px #fff`
                    : ''
                }`,
                opacity: s.opacity,
                transform: `translateY(${-s.lift * sq * 0.12}px) rotate(${s.rotate + wobble}deg) scale(${s.scale * hero * popX}, ${s.scale * hero * popY})`,
                transformOrigin: '50% 82%',
                zIndex: 10 + Math.round(s.lift * 10) + (s.type === 'k' ? 2 : 0),
              }}
            >
              {GLYPH[s.type]}
            </div>
          );
        })}

        {timeline.moves.map((m) => {
          const {x, y} = squareXY(m.to, orientation);
          const strength = m.slowMo ? 4.2 : m.badge === '!!' || m.badge === '#' ? 3 : m.isCapture || m.key ? 2 : 1;
          return (
            <Impact
              key={`impact-${m.index}`}
              x={x}
              y={y}
              at={m.at + m.dur * 0.92}
              t={t}
              color={squareColor(m.badge)}
              sq={sq}
              strength={strength}
            />
          );
        })}

        {timeline.moves
          .filter((m) => m.isCapture || m.slowMo)
          .map((m) => {
            const {x, y} = squareXY(m.to, orientation);
            return (
              <Burst
                key={m.index}
                x={x}
                y={y}
                at={m.at + m.dur * 0.92}
                t={t}
                color={m.badge === '??' ? theme.blunder : m.badge === '!!' ? theme.brilliant : '#FF9F2E'}
                sq={sq}
                n={m.slowMo ? 64 : m.badge === '!!' || m.badge === '#' ? 46 : m.badge === '??' ? 34 : 24}
              />
            );
          })}

        {timeline.moves.map((m, i) => {
          const show = m.at + m.dur * 0.92; // badge pops exactly on landing impact
          const next = timeline.moves[i + 1];
          // A badge leaves when the next move's badge arrives; otherwise two
          // badges from consecutive moves end up on screen at once.
          const until =
            m.badge === '#'
              ? timeline.duration
              : Math.min(
                  show + (config.bigBadges ? (m.key ? 2.1 : 1.45) : m.key ? 1.6 : 1.05),
                  next ? next.at + next.dur * (config.bigBadges ? 0.92 : 0.45) : timeline.duration,
                );
          if (t >= until) return null;
          const {x, y} = squareXY(m.to, orientation);
          return (
            <Badge key={m.index} kind={m.badge} x={x} y={y} sq={sq} boardW={boardW} showAt={show} frame={frame} fps={fps} theme={theme} big={config.bigBadges} />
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
            <span style={{fontSize: width * (config.bigBadges ? 0.058 : 0.048), fontWeight: 900, color: '#fff'}}>{current.displaySan}</span>
            <span
              style={{
                fontSize: width * (config.bigBadges ? 0.045 : 0.037),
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

      {/* suspense build-up: the closer the edit, the tighter the frame */}
      {timeline.mateEdit && typeof config.mateEdit === 'object' && config.mateEdit.suspense && (() => {
        const sceneStart = timeline.mateEdit.start;
        const buildStart = (timeline.mateEdit.preScene?.start ?? sceneStart) - 7;
        if (t < buildStart || t >= sceneStart) return null;
        const k = prog(t, buildStart, sceneStart);
        const kk = k * k;
        const beatPulse = Math.exp(-(((t - sceneStart - (config.heroBeatOffset ?? 0)) / (60 / (config.heroBeatBpm ?? 108))) % 1) * 3.5);
        const line = k < 0.42 ? 'something is coming…' : k < 0.78 ? 'watch the rook…' : 'here it comes…';
        return (
          <AbsoluteFill style={{pointerEvents: 'none', zIndex: 55}}>
            <AbsoluteFill style={{background: `radial-gradient(ellipse 78% 68% at 50% 50%, rgba(0,0,0,0) ${58 - kk * 30}%, rgba(0,0,0,${0.25 + kk * 0.62}) 100%)`}} />
            <AbsoluteFill style={{boxShadow: `inset 0 0 ${90 + kk * 160}px rgba(0,0,0,${0.35 + kk * 0.5}), inset 0 0 0 ${2 + kk * 3}px ${theme.accent}${Math.round((0.12 + kk * 0.5) * 255).toString(16).padStart(2, '0')}`}} />
            {[0, 1].map((r) => {
              const rp = ((t - buildStart) * 0.55 + r * 0.5) % 1;
              return <div key={r} style={{position: 'absolute', left: '50%', top: '50%', width: width * (0.3 + rp * 0.95), height: width * (0.3 + rp * 0.95), borderRadius: '50%', border: `3px solid ${theme.accent}`, opacity: (1 - rp) * kk * 0.5, transform: 'translate(-50%,-50%)'}} />;
            })}
            <div style={{position: 'absolute', left: 0, right: 0, bottom: height * 0.115, textAlign: 'center', opacity: Math.min(1, k * 3)}}>
              <span style={{display: 'inline-block', fontFamily: FONT, fontSize: width * (0.04 + kk * 0.016), fontWeight: 900, letterSpacing: '0.14em', color: '#fff', background: 'rgba(0,0,0,0.66)', border: `2px solid ${theme.accent}`, borderRadius: 999, padding: '12px 34px', textShadow: `0 0 26px ${theme.accent}`, transform: `scale(${1 + beatPulse * 0.045 * kk})`}}>{line}</span>
            </div>
          </AbsoluteFill>
        );
      })()}

      {/* mate edit interlude: B/W hero shot of the mating piece */}
      {timeline.mateEdit &&
        (() => {
          const mateMove = timeline.moves[timeline.mateEdit.atMove];
          return (
            <MateEditOverlay
              t={t}
              start={timeline.mateEdit.start}
              end={timeline.mateEdit.end}
              width={width}
              height={height}
              glyph={GLYPH[mateMove.piece]}
              notation={mateMove.displaySan}
              darkPiece={mateMove.color === 'b'}
              heroImage={config.heroImage}
              heroAntennaeImage={config.heroAntennaeImage}
              heroBeatBpm={config.heroBeatBpm}
              heroBeatOffset={config.heroBeatOffset}
              minimal={typeof config.mateEdit === 'object' ? config.mateEdit.minimal : undefined}
              livingHead={typeof config.mateEdit === 'object' ? config.mateEdit.livingHead : undefined}
              bright={typeof config.mateEdit === 'object' ? config.mateEdit.bright : undefined}
              orbitPiece={typeof config.mateEdit === 'object' ? config.mateEdit.orbitPiece : undefined}
              brilliantMarks={typeof config.mateEdit === 'object' ? config.mateEdit.brilliantMarks : undefined}
              sharpEntry={typeof config.mateEdit === 'object' ? config.mateEdit.sharpEntry : undefined}
              smoothEntry={typeof config.mateEdit === 'object' ? config.mateEdit.smoothEntry : undefined}
              subtitles={typeof config.mateEdit === 'object' ? config.mateEdit.subtitles : undefined}
              accent={theme.accent}
              heroAspect={config.heroAspect}
              heroBlink={config.heroBlink}
              heroSceneWidth={config.heroSceneWidth}
              heroSceneShift={config.heroSceneShift}
            />
          );
        })()}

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
            {config.heroImage && typeof config.mateEdit === 'object' && config.mateEdit.livingHead ? (
              <div style={{position: 'relative', width: width * (config.heroIntroWidth ?? 0.3), aspectRatio: config.heroAspect ?? '640 / 995', margin: '0 auto 10px'}}>
                <img src={config.heroImage} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', filter: `drop-shadow(0 0 44px ${theme.accent}88)`, WebkitMaskImage: 'linear-gradient(to bottom, black 87%, transparent 99%)', maskImage: 'linear-gradient(to bottom, black 87%, transparent 99%)'}} />
                {config.heroAntennaeImage && <img src={config.heroAntennaeImage} style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} />}
              </div>
            ) : config.heroImage ? (
              <img
                src={config.heroImage}
                style={{
                  width: width * 0.34,
                  height: width * 0.34,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  border: `${Math.max(4, width * 0.006)}px solid ${theme.accent}`,
                  boxShadow: `0 0 80px ${theme.accent}aa, 0 24px 60px rgba(0,0,0,0.85)`,
                  marginBottom: 34,
                }}
              />
            ) : (
              <div style={{fontFamily: PIECE_FONT, fontSize: width * 0.14, lineHeight: 0.9, color: '#37D67A', textShadow: '0 0 44px rgba(55,214,122,0.65)'}}>♟</div>
            )}
            <div style={{fontSize: width * 0.096, fontWeight: 900, color: '#fff', lineHeight: 1.02, textShadow: '0 8px 40px rgba(0,0,0,0.8)'}}>
              {config.introTitle ?? config.title}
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
            bottom: height * (config.keepFinalBoard ? 0.83 : 0.15),
            textAlign: 'center',
            opacity: clamp01(mateIn * 1.7) * (1 - mateOut),
            transform: `scale(${0.7 + mateIn * 0.3}) rotate(${(1 - mateIn) * -3}deg)`,
          }}
        >
          <span
            style={{
              fontSize: width * ((config.resultBanner ?? 'CHECKMATE').length > 4 ? 0.118 : 0.17),
              fontWeight: 900,
              color: '#fff',
              textShadow: '0 0 50px #37D67A, 0 10px 36px rgba(0,0,0,0.85)',
              WebkitTextStroke: '3px rgba(10,60,34,0.9)',
            }}
          >
            {config.resultBanner ?? 'CHECKMATE'}
          </span>
        </div>
      )}

      {/* end card */}
      {endIn > 0.01 && (
        <AbsoluteFill
          style={{
            alignItems: 'center',
            justifyContent: config.keepFinalBoard ? 'flex-end' : 'center',
            opacity: clamp01(endIn * 1.6),
            background: config.keepFinalBoard ? 'linear-gradient(to top, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.35) 22%, rgba(0,0,0,0) 42%)' : undefined,
            paddingBottom: config.keepFinalBoard ? height * 0.045 : undefined,
          }}
        >
          <div style={{textAlign: 'center', padding: '0 70px', transform: `translateY(${(1 - endIn) * 56}px) scale(${0.94 + endIn * 0.06})`}}>
            {!config.keepFinalBoard && <div style={{fontFamily: PIECE_FONT, fontSize: width * 0.157, lineHeight: 0.9, color: theme.gold, textShadow: `0 0 54px ${theme.gold}8c`}}>♞</div>}
            <div style={{fontSize: width * (config.keepFinalBoard ? 0.062 : 0.089), fontWeight: 900, color: '#fff', lineHeight: 1.04, textShadow: '0 8px 40px rgba(0,0,0,0.85)'}}>
              {config.endCard?.title ?? (game.isCheckmate ? 'CHECKMATE' : config.title)}
            </div>
            <div style={{marginTop: 30, fontSize: width * 0.043, fontWeight: 800, color: theme.accent, lineHeight: 1.35, whiteSpace: 'pre-line'}}>{endLine}</div>
            <div style={{marginTop: 34, fontSize: width * 0.035, fontWeight: 800, letterSpacing: '0.28em', color: 'rgba(255,255,255,0.85)'}}>{config.title}</div>
          </div>
        </AbsoluteFill>
      )}

      <AbsoluteFill style={{background: 'radial-gradient(ellipse 92% 92% at 50% 50%, rgba(0,0,0,0) 46%, rgba(0,0,0,0.72) 100%)', pointerEvents: 'none'}} />
    </AbsoluteFill>
  );
};

export const dimsFor = (config: GameConfig) => FORMAT_DIMS[config.format ?? '4:5'];
export const durationFor = (config: GameConfig) => buildTimeline(config, resolveGame(config)).duration;
