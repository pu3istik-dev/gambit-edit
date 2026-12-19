import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {basename, dirname, resolve} from 'node:path';
import type {GameConfig} from '../src/core/types';
import {resolveGame} from '../src/core/engine';
import {buildTimeline} from '../src/core/timeline';
import {renderSfxWav} from './sfx';

const args = process.argv.slice(2);
const command = args[0];

const flag = (name: string): string | undefined => {
  const eq = args.find((a) => a.startsWith(`--${name}=`));
  if (eq) return eq.slice(name.length + 3);
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const positional = () => args.slice(1).filter((a) => !a.startsWith('--') && !args[args.indexOf(a) - 1]?.startsWith('--'));

const loadConfig = (path: string): GameConfig => {
  const config = JSON.parse(readFileSync(path, 'utf8')) as GameConfig;
  for (const key of ['heroImage', 'heroAntennaeImage'] as const) {
    const value = config[key];
    if (value && !value.startsWith('data:')) {
      const imgPath = existsSync(value) ? value : resolve(dirname(path), value);
      if (!existsSync(imgPath)) throw new Error(`${key} not found: ${value}`);
      const ext = imgPath.split('.').pop()?.toLowerCase();
      const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
      config[key] = `data:${mime};base64,${readFileSync(imgPath).toString('base64')}`;
    }
  }
  if (!config.title || !Array.isArray(config.moves) || config.moves.length === 0) {
    throw new Error(`${path}: config needs a "title" and a non-empty "moves" array`);
  }
  return config;
};

const hasFfmpeg = () => spawnSync('ffmpeg', ['-version'], {stdio: 'ignore'}).status === 0;

const remotion = (remotionArgs: string[]) => {
  const bin = resolve('node_modules/.bin/remotion');
  execFileSync(bin, remotionArgs, {stdio: 'inherit'});
};

const check = (path: string) => {
  const config = loadConfig(path);
  const game = resolveGame(config);
  const timeline = buildTimeline(config, game);
  console.log(`${config.title} — ${game.moves.length} plies, video ≈ ${timeline.duration.toFixed(1)}s`);
  for (const m of timeline.moves) {
    console.log(
      `  ${m.displaySan.padEnd(14)} ${m.from}→${m.to}${m.isCapture ? ` captures ${m.captured}` : ''}  [${m.label}]  at ${m.at.toFixed(2)}s`,
    );
  }
  console.log(`Final FEN: ${game.finalFen}`);
  console.log(
    game.isCheckmate
      ? `Result: checkmate, ${game.winner === 'w' ? 'White' : 'Black'} wins ✓`
      : game.isDraw
        ? 'Result: draw'
        : 'Result: game not finished (no mate) — fine for an opening edit, but check this is intended',
  );
};

const render = () => {
  const gamePath = flag('game') ?? positional()[0];
  if (!gamePath) throw new Error('Usage: npm run render -- --game examples/northern-gambit.json --out out/northern.mp4');
  const out = flag('out') ?? `out/${basename(gamePath, '.json')}.mp4`;
  const scale = flag('scale');
  const config = loadConfig(gamePath);
  const game = resolveGame(config); // validate before spending render time
  const timeline = buildTimeline(config, game);
  mkdirSync(dirname(resolve(out)), {recursive: true});
  mkdirSync('out', {recursive: true});
  const propsPath = resolve('out/.props.json');
  writeFileSync(propsPath, JSON.stringify({config}));
  const silent = resolve('out/.silent.mp4');
  const remotionArgs = ['render', 'src/index.ts', 'ChessEdit', silent, `--props=${propsPath}`];
  if (scale) remotionArgs.push(`--scale=${scale}`);
  remotion(remotionArgs);

  if (!hasFfmpeg()) {
    execFileSync('cp', [silent, resolve(out)]);
    console.warn('ffmpeg not found: wrote silent video. Install ffmpeg for move sounds/music mixing.');
    console.log(`Done: ${out} (${timeline.duration.toFixed(1)}s, silent)`);
    return;
  }
  const sfxPath = resolve('out/.sfx.wav');
  renderSfxWav(timeline, sfxPath);
  const musicPath = config.music ? resolve(config.music) : undefined;
  if (musicPath && !existsSync(musicPath)) throw new Error(`Music file not found: ${config.music}`);
  const ffArgs = musicPath
    ? [
        '-y', '-i', silent, '-i', sfxPath, '-stream_loop', '-1', '-i', musicPath,
        '-filter_complex', '[2:a]volume=0.32[music];[1:a][music]amix=inputs=2:duration=first:dropout_transition=0[a]',
        '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
        '-movflags', '+faststart', '-shortest', resolve(out),
      ]
    : [
        '-y', '-i', silent, '-i', sfxPath,
        '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
        '-movflags', '+faststart', '-shortest', resolve(out),
      ];
  execFileSync('ffmpeg', ['-loglevel', 'error', ...ffArgs], {stdio: 'inherit'});
  console.log(`Done: ${out} (${timeline.duration.toFixed(1)}s${musicPath ? ', with music' : ', procedural move sounds'})`);
};

const still = () => {
  const gamePath = flag('game') ?? positional()[0];
  if (!gamePath) throw new Error('Usage: npm run still -- --game examples/northern-gambit.json --out out/cover.png [--at 1.2]');
  const out = flag('out') ?? `out/${basename(gamePath, '.json')}-cover.png`;
  const config = loadConfig(gamePath);
  resolveGame(config);
  const fps = config.fps ?? 60;
  const at = Number(flag('at') ?? '1.2');
  mkdirSync(dirname(resolve(out)), {recursive: true});
  mkdirSync('out', {recursive: true});
  const propsPath = resolve('out/.props.json');
  writeFileSync(propsPath, JSON.stringify({config}));
  remotion(['still', 'src/index.ts', 'ChessEdit', resolve(out), `--props=${propsPath}`, `--frame=${Math.round(at * fps)}`]);
  console.log(`Done: ${out} (frame at ${at}s)`);
};

try {
  if (command === 'check') {
    const path = flag('game') ?? positional()[0];
    if (!path) throw new Error('Usage: npm run check -- examples/northern-gambit.json');
    check(path);
  } else if (command === 'render') render();
  else if (command === 'still') still();
  else throw new Error(`Unknown command "${command}". Use: check | render | still`);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
