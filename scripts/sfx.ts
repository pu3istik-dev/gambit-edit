import {writeFileSync} from 'node:fs';
import type {Timeline} from '../src/core/timeline';

/**
 * Procedural move sounds — no audio assets needed.
 * A short filtered thump for a move, a deeper knock for a capture,
 * a rising two-note sting for brilliant moves and checkmate.
 */
const SR = 44100;

const addTone = (
  buf: Float32Array,
  at: number,
  freq: number,
  dur: number,
  gain: number,
  decay: number,
  sweepTo?: number,
) => {
  const start = Math.floor(at * SR);
  const n = Math.floor(dur * SR);
  let phase = 0;
  for (let i = 0; i < n && start + i < buf.length; i++) {
    const k = i / n;
    const f = sweepTo ? freq + (sweepTo - freq) * k : freq;
    phase += (2 * Math.PI * f) / SR;
    buf[start + i] += Math.sin(phase) * gain * Math.exp(-decay * k);
  }
};

const addNoise = (buf: Float32Array, at: number, dur: number, gain: number) => {
  const start = Math.floor(at * SR);
  const n = Math.floor(dur * SR);
  let seed = 22222;
  let lp = 0;
  for (let i = 0; i < n && start + i < buf.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const white = seed / 0x40000000 - 1;
    lp += 0.18 * (white - lp); // crude lowpass: wooden knock, not hiss
    buf[start + i] += lp * gain * Math.exp(-9 * (i / n));
  }
};

export const renderSfxWav = (timeline: Timeline, outPath: string) => {
  const buf = new Float32Array(Math.ceil(timeline.duration * SR));
  for (const move of timeline.moves) {
    const land = move.at + move.dur * 0.92;
    if (move.isCapture) {
      addNoise(buf, land, 0.16, 0.85);
      addTone(buf, land, 150, 0.22, 0.5, 7, 80);
    } else {
      addNoise(buf, land, 0.1, 0.55);
      addTone(buf, land, 210, 0.14, 0.32, 8, 130);
    }
    if (move.badge === '!!') {
      addTone(buf, land + 0.05, 880, 0.35, 0.16, 4);
      addTone(buf, land + 0.16, 1318, 0.45, 0.16, 4);
    }
    if (move.badge === '??') addTone(buf, land + 0.05, 220, 0.5, 0.2, 3.5, 147);
  }
  if (timeline.mate) {
    const at = timeline.mate.start + 0.05;
    addTone(buf, at, 523, 0.9, 0.22, 2.6);
    addTone(buf, at + 0.14, 659, 0.9, 0.22, 2.6);
    addTone(buf, at + 0.28, 784, 1.2, 0.26, 2.4);
    addNoise(buf, at, 0.25, 0.7);
  }
  // Soft-limit and write 16-bit PCM WAV (mono; ffmpeg will upmix on mux).
  const data = Buffer.alloc(44 + buf.length * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + buf.length * 2, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(SR, 24);
  data.writeUInt32LE(SR * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(buf.length * 2, 40);
  for (let i = 0; i < buf.length; i++) {
    const v = Math.tanh(buf[i]) * 0.92;
    data.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  writeFileSync(outPath, data);
};
