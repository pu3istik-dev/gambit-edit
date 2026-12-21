# gambit-edit

[![CI](https://github.com/pu3istik-dev/gambit-edit/actions/workflows/ci.yml/badge.svg)](https://github.com/pu3istik-dev/gambit-edit/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE) [![Latest release](https://img.shields.io/github/v/release/pu3istik-dev/gambit-edit)](https://github.com/pu3istik-dev/gambit-edit/releases)

Turn a chess trap into a short vertical video: grey board, a badge on every move, a title card before the trap springs, and a slow finish when the brilliant moves land.

The repo is built to be handed to a coding agent. You give Claude Code or Codex this folder and say "make an edit about the Stafford Gambit". The agent reads [AGENTS.md](AGENTS.md), writes a small JSON file with the line, checks that every move is legal, renders the video, looks at the frames, and fixes what looks wrong. You can also do all of that by hand. The JSON is the whole input either way.

![Intro card](docs/intro.jpg)
![Opening moves with book badges](docs/opening.jpg)

Frames above are from the Northern Gambit edit this project grew out of: 19 moves, 32.5 seconds, 1080×1350 at 60 fps. The line ends in the Légal mate, which is why there are two `!!` badges in a row near the end.

The edits are not made for the repo shelf. Ten of them are up on TikTok now, posted one by one as the tool grew, and people do watch this format. The Alien Gambit edit ([watch it](https://www.tiktok.com/t/ZT5byxwga/)) reached 5,112 views in its first eight and a half hours, more than the previous six videos in the series had picked up between them the morning before. A second cut of the same trap, with a different track and the alien's head moving on the beat ([watch it](https://www.tiktok.com/t/ZPFy1PP6C/)), picked up 3,761 views in its first twelve hours. The Caro-Kann Alien edit ([watch it](https://www.tiktok.com/t/ZT5sQK23q/)) did better still: 5,978 views, 214 likes and 75 saves in its first 23 hours, checked on 21 December 2026, which took the first nine videos of the series to 19,007 views between them. The tenth is a 70-second breakdown of GothamChess's last chess.com bullet game of 20 December 2026 ([watch it](https://www.tiktok.com/t/ZPF5dXGsF/)), and most of the newer options below exist because that video needed them. Chess traps cut to about twenty seconds, with a badge on every move and the mate slowed down, are a thing people actually stop for — which is the whole reason the pacing rules in this repo look the way they do.

## Quick start

You need Node 20 or newer. ffmpeg is optional but recommended: without it you get a silent video, with it you get move sounds and music mixing.

```bash
git clone <this-repo>
cd gambit-edit
npm install
```

Check that an example line is legal and see how the video will be timed:

```bash
npm run check -- examples/northern-gambit.json
```

That prints every move with its badge and the second it appears on screen, then the final FEN and whether the game really ends in checkmate. If a move is illegal, the command stops and tells you which ply broke and what the position was. Nothing renders until the line passes this check. That rule exists because agents (and people) happily invent chess moves that look right and are not.

Render the video:

```bash
npm run render -- --game examples/northern-gambit.json --out out/northern.mp4
```

First render takes a while because Remotion downloads a headless browser once. After that, a 20-second edit at full size renders in a few minutes on a normal laptop. Add `--scale=0.5` for a draft at half resolution, which is what you want while you are still changing badges and labels:

```bash
npm run render -- --game examples/northern-gambit.json --out out/northern-draft.mp4 --scale=0.5
```

Grab a cover frame:

```bash
npm run still -- --game examples/northern-gambit.json --out out/cover.png --at 1.2
```

`--at` is seconds into the video. 1.2 lands on the intro card, which usually works as a cover. For a mid-game cover, run the check command first, find the second where the brilliant move lands, and use that plus half a second.

There is also a live preview if you want to scrub through the timeline:

```bash
npm run studio
```

## Handing it to an agent

This is the main use case, so here is the whole flow. Open the repo in Claude Code or Codex and paste something like:

> Make a chess edit about the Englund Gambit trap. The line ends with ...Qc1#. Vertical 4:5, badge every move, trap card before the queen sacrifice. Render a draft, check the frames, then render the final video and give me a title and description for posting.

What the agent is supposed to do with that is written down in [AGENTS.md](AGENTS.md). Short version: find the line, verify it with `npm run check` instead of trusting memory, write `examples/<name>.json` (or a new file wherever you keep your games), render a draft at `--scale=0.5`, extract frames including the very first one, look at them, fix problems, render final under a new filename. The first-frame check is in there because our first Northern Gambit render had a knight standing on c3 before the game even started. The piece moved twice in the line, and the animation code applied the second move's start square from frame zero. A test now covers exactly that case, but looking at frame one is still cheap insurance.

If the agent skips the legality check or hands you a video it never looked at, point it at AGENTS.md again. That file is the contract.

## The game file

One JSON file per edit. Here is the Northern Gambit one, trimmed:

```json
{
  "title": "NORTHERN GAMBIT",
  "hook": "MATE WITH 2 BRILLIANT MOVES",
  "format": "4:5",
  "trapCard": {"title": "THE LÉGAL MATE", "subtitle": "NORTHERN GAMBIT", "atMove": 14},
  "moves": [
    {"san": "e4", "badge": "book"},
    {"san": "e5", "badge": "book"},
    {"san": "d4", "badge": "book"},
    {"san": "exd4", "badge": "book"},
    {"san": "c3", "badge": "book"},
    {"san": "dxc3", "badge": "excellent"},
    {"san": "Nxc3", "badge": "book"},
    {"san": "Nc6", "badge": "book"},
    {"san": "Nf3", "badge": "book"},
    {"san": "d6", "badge": "excellent"},
    {"san": "Bc4", "badge": "book", "arrow": {"from": "c4", "to": "f7", "color": "#FF9F2E"}, "highlight": ["f7"]},
    {"san": "Bg4", "badge": "excellent", "arrow": {"from": "g4", "to": "d1", "color": "#FF3B30", "dashed": true}, "highlight": ["d1"]},
    {"san": "O-O", "badge": "best"},
    {"san": "Ne5?", "label": "Mistake"},
    {"san": "Nxe5!!", "arrow": {"from": "f3", "to": "e5", "color": "#12D6C3"}},
    {"san": "Bxd1??"},
    {"san": "Bxf7+!!", "arrow": {"from": "c4", "to": "f7", "color": "#12D6C3"}},
    {"san": "Ke7", "badge": "!"},
    {"san": "Nd5#", "arrow": {"from": "c3", "to": "d5", "color": "#37D67A"}}
  ]
}
```

Moves are SAN, the notation you already know from lichess or chess.com. Annotation suffixes work: `"Nxe5!!"` sets the brilliant badge and shows `8. Nxe5!!` in the caption pill. Move numbers are computed for you, including when the line starts from a custom position.

Fields, in the order you will probably touch them:

`title` shows on the intro card, the chip at the top of the board, and the end card. Keep it short. Two or three words fit well at 1080 wide; a long title will shrink into the padding and look cramped.

`hook` is the line under the title on the intro card. This is the sentence that has to stop a thumb, so write it like one: "MATE WITH 2 BRILLIANT MOVES", "THE QUEEN IS BAIT". Optional, but every example has one for a reason.

`format` is `"4:5"` (1080×1350, the default), `"9:16"` (1080×1920), or `"1:1"` (1080×1080). 4:5 takes up more feed space than 1:1 and does not get cropped the way 9:16 sometimes does in previews, which is why the examples use it. For TikTok and Shorts, use 9:16.

`orientation` is `"white"` (default) or `"black"` if the trap belongs to Black and you want Black's pieces at the bottom. The Englund and Stafford examples keep White at the bottom even though Black mates, because the viewer is following White walking into it. Your call.

`trapCard.atMove` is an index into the moves array, counting from 0. The card appears right before that move, the board blurs behind it, and every move from there on plays at the slow key-move pace with the camera pushed in. In the Northern example, `atMove: 14` puts the card before `8. Nxe5!!`, which is move index 14. Count carefully. An off-by-one here puts the card before the mistake instead of before the punishment, and the whole edit reads wrong. Run `npm run check` and count the lines it prints; they are in order, starting at the top.

`endCard.line` is the notation shown on the final card. If you leave it out, the last five plies are used. Writing it by hand lets you break it into two lines with `\n`, which reads better.

`music` is a path to your own audio file, relative to the repo root. The file gets looped or trimmed to the video length and mixed under the move sounds at low volume. There is no music in this repo and there never will be: use a track you have the rights to. If you skip music, the render still has procedural move sounds, generated in code, no assets involved. Captures knock deeper than quiet moves, brilliant moves get a little two-note sting, checkmate gets three notes. It is simple on purpose. Real edits usually put music over the top anyway.

`startFen` starts the line from a custom position instead of the initial one. Useful for endgame traps or a middlegame combination. Piece tracking, move numbers and badges all work from the FEN. One thing to know: if your FEN has Black to move, the first caption reads like `23... Nf3`, which is correct and looks fine.

`theme` overrides colors: `bg`, `lightSquare`, `darkSquare`, `accent`, `brilliant`, `blunder`, `gold`. The defaults are the grey board from the Northern edit. A brown lichess-style board is `"lightSquare": "#F0D9B5", "darkSquare": "#B58863"` if that is more your taste.

`timing` overrides pacing in seconds: `intro`, `openingStep` (time between opening moves), `openingMoveDur` (how long a piece takes to slide), `keyStep`, `keyMoveDur`, `trapCard`, `mateHold`, `endCard`. The defaults give roughly 0.62s per opening move and 1.45s per key move. If your line is long, say 30 plies, either trim the line or drop `openingStep` to 0.45. Videos past about 35 seconds lose people unless the position is genuinely gripping.

`fps` defaults to 60, and 60 is the rule here, drafts included. The badge pops and piece slides were timed for it; at 30 the edit feels like it is running through syrup. If a render is slow, drop the resolution with `--scale=0.5`, not the frame rate. There is a skill for agents about exactly this: `.claude/skills/chess-edit-60fps/SKILL.md`. After rendering, check the file itself with ffprobe — `r_frame_rate` should read `60/1`.

Per-move fields:

`badge` is one of `book`, `excellent`, `best`, `!`, `?`, `!!`, `??`, `#`. Every move gets a badge on screen, no exceptions. That was a hard rule from the original edit: a move without a badge looks like a rendering bug next to moves that have one. If you do not set a badge, one is picked for you: book for the early moves, excellent for captures and checks later on, best for castling, `#` for mate. The automatic picker never awards `!!`. Brilliance is an editorial claim about a sacrifice, and the code has no business making it. Set it yourself, and be honest: if every third move is brilliant, none of them are.

`label` is the word next to the notation in the bottom pill. Defaults come from the badge (Book, Excellent, Best, Only move, Mistake, Brilliant, Blunder, Checkmate). Override it when the opening has a name worth showing, like `"label": "Petrov Defense"` on `1... Nf6` in the Stafford example, or `"label": "Stafford Gambit"` when the gambit actually appears on the board. That second one matters: name the opening at the move where it becomes that opening, not at move one.

`key: true` forces slow pacing and a camera push-in for a move that does not carry a `!!`, `??` or `#` badge. Use it for a quiet move the whole trap hangs on. Do not use it everywhere; if everything is slow, nothing is.

`mateEdit: true` gives the mating piece a black-and-white phonk interlude one move before mate: the camera dollies continuously onto the piece while the board dissolves around it into a CHECKMATE text wall, a giant clock ring, floating mini boards and a perspective chess floor; inside, the edit cuts on every beat — hero shot, inverted black-on-white, offset piece, clock close-up, floor shot, piece cropped huge — and the exit pulls back the same way, colour returning as the board piece reappears exactly where the hero glyph was. It only fires when the line really ends in checkmate. Default length is 6.5 seconds — this is a scene, not a sting — and `mateEdit: {"duration": 5}` retimes it. Pair it with `slowMo` on the mate and the finish carries the whole video; the Siberian Trap edit is built exactly that way. Music under the interlude is your job in the mix: muffle it, duck it, let it breathe, then let the mate land.

`heroImage` is an optional path to your own picture (relative to the config file): it shows round in the intro and flashes inside the mateEdit montage. `heroBeatBpm` sets the beat the hero image sways to in there, head tilting side to side over a space backdrop with stars, Earth, a passing UFO and bracket subtitles. Both are bring-your-own: no picture ships with the examples, and the edit works without one — the Alien Gambit config below keeps the beat and leaves the picture to you. `mateEdit: {"minimal": true}` swaps the montage for a quiet space scene — stars, a small Earth, the hero swaying on the beat, bracket subtitles, nothing else. Add `"livingHead": true` and point `heroImage` at a transparent cut-out of a head (plus an aligned antennae layer in `heroAntennaeImage` if it has them): the head itself moves, not a round photo — it tilts from the neck, squash-stretches on the beat, bends through a displacement field, the antennae spring behind with a phase lag, and the eyelids blink.

The minimal scene has its own knobs, all optional. `mateEdit.subtitles` replaces the bracket lines. `bright` adds glow, orbit rings and particles; `orbitPiece` sends the final-move piece around the hero's head; `brilliantMarks` flies `!!` signs around them. `sharpEntry` cuts the scene in hard on its first frame, which is what you want when the scene has to land exactly on a lyric onset; `smoothEntry` does the opposite and eases in over about 0.85 seconds, so start it just before the onset and let the vocal hit land inside the scene. `preScene: {"pullback": 0.8, "hold": 2, "push": 1}` leads into the scene by pulling back to the whole board, holding it still so viewers can read the position, then pushing in on the final piece. `suspense` builds tension over the last seconds before the scene: the vignette closes in, a frame pulses on the beat and teaser lines appear. `heroBeatOffset` shifts the head sway so it locks to the track's beat onsets instead of the scene start, and `heroBlink: false` turns the eyelid blink off, which reads better on a real person's photo than on a cartoon head. `heroAspect`, `heroIntroWidth`, `heroSceneWidth` and `heroSceneShift` size and place a cut-out hero picture whose proportions differ from the default.

Four top-level options came out of cutting a full game instead of a trap. `wideBoard` keeps the whole board in frame for most moves so viewers can follow the position; `activeZoom` still pushes in noticeably on captures and key attacks, then returns to the wide board. `bigBadges` makes the move badges larger, higher-contrast and longer-lived, readable on a phone. `keepFinalBoard` keeps the board and the king in frame under the final banner instead of blurring away from them. Two more cover finishes that are not checkmate: `mateEdit.atMove` puts the interlude before a chosen move even when the line ends in resignation, and `resultBanner` sets the text shown after the last move. `introTitle` overrides the intro headline when it differs from the title chip.

`slowMo: true` is for the mating move. The piece flies about 2.7 times longer than a key move, freezes in the air just before the landing square, then slams down with a bigger glow, impact ring and camera punch. The Budapest example ends this way: the knight hangs over d3 for a beat before the smothered mate lands. One move per video, maybe. Two slow-mo moves in a row would feel like the player is buffering.

`arrow` draws an arrow while the move plays, starting slightly before the piece moves so the eye arrives first. Threat arrows work best dashed and red, the move you are about to play solid. `highlight` tints squares under the same timing; the f7 square in the Northern example glows while the bishop aims at it, two moves before the sacrifice. That kind of foreshadowing is most of what makes these edits watchable, so spend a minute on arrows and highlights instead of leaving them empty.

## Examples in the repo

Eight lines ship with the project, all verified by the test suite to be legal. Seven end in actual checkmate; the eighth is a full-game breakdown that ends in resignation, and it says so below.

Northern Gambit into the Légal mate, 19 plies. The original edit, and the reference for how badges, arrows and the trap card are supposed to feel.

Stafford Gambit, 16 plies, Black mates with `8... Bg4#`. The queen grab on d8 is the blunder the whole opening is fishing for. This is the current reference edit: 9:16, slower pacing, the landing square lit up in full color (green for strong moves, red for mistakes), the moving piece grown with a badge-colored outline and glow, impact rings on landing, captured pieces flying off, and a camera that follows the piece without jerking. Render the JSON yourself for full 1080×1920.

Englund Gambit, 16 plies, Black mates with `8... Qc1#`. A good example of naming the opening on the move where it appears and of a check (`5... Qb4+`) marked as a key move without a brilliant badge. The edit made from this line passed 700 views on TikTok overnight ([watch it](https://www.tiktok.com/t/ZPFMLrLvu/)), which is why the newer examples are cut to about 21 seconds: the 33-second Stafford edit from the same night did far worse.

Légal Trap, 13 plies, mate with `7. Nd5#`. The short version of the Northern idea. If you want to see the minimum viable config, read this one.

Blackburne Shilling Gambit, 14 plies, Black mates with `7... Nf3#`. White grabs the pawn on e5, then the rook on f7, and the knight that looked like it was hanging delivers mate. This one is set up as a 9:16 edit from Black's side of the board (`"orientation": "black"`), with no trap card in the middle: the title chip and the badges carry the story. Watch the finished video: [examples/videos/blackburne-shilling-gambit.mp4](examples/videos/blackburne-shilling-gambit.mp4) (720×1280 preview at 60 fps). The track in that video is CHASHKAKEFIRA — "MONTAGEM FAVELA", provided by NoCopyrightSounds (https://ncs.io/montagemfavela, @nocopyrightsounds #ncs).

Budapest Gambit, 16 plies, Black mates with `8... Nd3#`. The Kieninger trap: White grabs the bishop on b4 and the knight mates a king boxed in by its own pieces. This is the `slowMo` reference — 9:16 from Black's side, no trap card, and the mating knight freezes in the air before it lands. Watch the finished video: [examples/videos/budapest-gambit.mp4](examples/videos/budapest-gambit.mp4) (720×1280 preview at 60 fps). The track in that video is Emin Nilsen & Kamran747 — "BANDIDO FUNK", provided by NoCopyrightSounds (https://ncs.io/bandidofunk, @nocopyrightsounds #ncs).

Alien Gambit, 23 plies, White mates with `12. Bg6#`. A Caro-Kann trap: `5... h6` kicks the knight and the knight answers `6. Nxf7!!`; Black grabs the queen on d1 and the bishop mates on g6. This is the `mateEdit` reference — 9:16 from White's side, a seven-second black-and-white scene on the bishop before the mate, `slowMo` on `Bg6#`, green accent. Watch the finished video: [examples/videos/alien-gambit.mp4](examples/videos/alien-gambit.mp4) (720×1280 preview at 60 fps). Honest note on that preview's track: it is a phonk cut the author brought himself and we do not know its artist or licence, unlike the NoCopyrightSounds credits above — bring your own track for your render, and do not repost that preview's audio as if it were cleared. A second cut of the same line is here too: [examples/videos/alien-gambit-forget.mp4](examples/videos/alien-gambit-forget.mp4) (720×1280 preview at 60 fps) — the minimal `mateEdit` scene instead of the montage: the cut-out alien head itself swaying on the beat in space, then the mate. Honest note on that track too: Pogo — "Forget", taken from a screen recording the author made; the licence is not ours and the preview is not cleared for reposting — bring your own music.

GothamChess's last game, 63 plies, White wins after `32. Rh1` when Black resigns. This is not a trap and there is no mate on the board: it is a breakdown of a real chess.com bullet game (GothamChess 2939 vs only_strong_moves 2931, 20 December 2026), and the reference for the full-game options — `wideBoard` with `activeZoom`, `bigBadges`, `keepFinalBoard`, a `preScene` hold before a bright minimal scene with `orbitPiece`, `brilliantMarks`, `suspense` and `smoothEntry`. The `resultBanner` in the config reads CHECKMATE because the author of the posted edit wanted that banner; the game itself ended 1-0 by resignation, so change it to `"1-0"` if you would rather the video say what happened. The hero picture is bring-your-own via `heroImage` and does not ship here. Watch the finished video: [examples/videos/gothamchess-last-game.mp4](examples/videos/gothamchess-last-game.mp4) (720×1280 preview at 60 fps). Honest note on that preview's track: Pogo — "Forget", taken from a screen recording the author made; the licence is not ours and the preview is not cleared for reposting — bring your own music.

Render any of them the same way:

```bash
npm run render -- --game examples/stafford-gambit.json --out out/stafford.mp4
npm run render -- --game examples/englund-gambit.json --out out/englund.mp4
npm run render -- --game examples/legal-trap.json --out out/legal.mp4
npm run render -- --game examples/blackburne-shilling-gambit.json --out out/blackburne.mp4
npm run render -- --game examples/budapest-gambit.json --out out/budapest.mp4
npm run render -- --game examples/alien-gambit.json --out out/alien.mp4
npm run render -- --game examples/gothamchess-last-game.json --out out/gothamchess.mp4
```

## Adding your own gambit

Copy the closest example and edit the moves. Then check before you render:

```bash
cp examples/legal-trap.json examples/my-trap.json
npm run check -- examples/my-trap.json
```

The check output is your timing sheet. Use it to place the trap card and to see total length before spending minutes on a render. If the check says the game is not finished, that is allowed (an opening edit does not need a mate), but make sure it is a decision and not a line you remembered wrong.

Badge the moves like a commentator who has to defend every claim. Book while it is theory. Excellent for moves that improve the position in a way a viewer can see. `?` for the move that walks into the trap, `??` for the greedy grab, `!!` only for the sacrifice that makes the mate work. If you are not sure whether a move deserves `!!`, it does not.

Render a draft, pull frames, look at them:

```bash
npm run render -- --game examples/my-trap.json --out out/my-trap-v1.mp4 --scale=0.5
ffmpeg -i out/my-trap-v1.mp4 -vf fps=1 out/frames-%02d.jpg
```

Look at the first frame first. Then the trap card, the brilliant move, and the mate. Things that go wrong in practice: a badge covering the piece it belongs to, an arrow pointing at a square the piece left two moves ago, the notation pill disagreeing with the board, a title too long for the chip. All of those are config fixes, not code fixes.

Got a trap of your own? Open an issue with the line in notation and where the mate lands — there is a [new-example template](.github/ISSUE_TEMPLATE/new-example.yml) for exactly that. Lines that check out as legal and end in a real mate get added as examples with credit. Bug reports from real renders are just as welcome; attach the config JSON and the frame that looks wrong.

When you re-render after a fix, change the filename: `my-trap-v2.mp4`, not the same name again. Players and chat apps cache video by name, and "I fixed it" followed by the old cached file wastes everyone's time. We learned that one the annoying way.

## How it works, briefly

`src/core/engine.ts` feeds your SAN list to chess.js and resolves each move to squares, captures, castling rook movement, en passant, promotion, check and mate. Pieces keep an identity based on their starting square, so animation follows the same knight across the whole line. `src/core/timeline.ts` turns the resolved game into seconds: intro, fast opening, trap card, slow key moves, mate banner, end card. It also answers "where is this piece at time t", with the rule that a move only affects a piece after the move starts. `src/video/ChessEdit.tsx` draws everything with Remotion: board, glyphs, badges, arrows, camera zooms, cards. `scripts/cli.ts` ties it together and `scripts/sfx.ts` synthesizes the move sounds.

The split matters if you want to change behavior. Pacing questions go to the timeline. "Is this move legal" questions go to the engine. Anything visual goes to the video component. Tests live in `tests/` and run with `npm test`; they cover the seven example lines, castling, en passant, promotion, captured-piece fade-out, and the first-frame regression.

## Troubleshooting

"Illegal move at ply N" means the line is wrong, full stop. The message includes the FEN of the position where it broke. Paste that FEN into lichess analysis and see what you misremembered. Usually it is a capture that is not actually possible because a piece is pinned, or a move order swap.

Render runs out of memory on a long video or a small machine. Render at `--scale=0.5` to confirm the edit works, then render the final in chunks with Remotion's `--frames` flag and join the pieces with ffmpeg, or close other heavy apps and try again. 1080×1350 at 60 fps is a lot of frames; a 35-second video is 2100 of them.

Pieces look like boxes or missing glyphs. The board uses Unicode chess glyphs, and some minimal Linux installs lack a font that has them. Install DejaVu Sans or Noto Sans Symbols 2. On macOS and Windows this has not been a problem.

The video is silent. ffmpeg is not installed, or not on PATH. The render command prints a warning when this happens and still writes the video. Install ffmpeg and re-render.

Music is too loud or too quiet. The mix level is fixed at 0.32 in `scripts/cli.ts`. Tracks vary a lot in loudness, so if yours fights the move sounds, adjust that number or normalize the track first. There is no loudness measurement in the pipeline; listen to the result before posting.

The trap card appears at the wrong moment. `atMove` counts from 0. The check command prints moves in order; count from the top starting at zero, or count from one and subtract one. Everyone gets this wrong once.

## Limits, honestly

This makes one kind of video: a single line, played forward, with badges. No variations, no engine eval bar, no arrows showing what happens if the opponent declines. If your trap needs a sideline to make sense, pick a different trap or accept that the video shows the main line only.

Badges are your opinion, not engine output. There is no Stockfish in here. A `!!` in the config means you claim the move is brilliant; the tool will not argue. Viewers will, in the comments, if you overclaim.

The camera work is simple: push in on key moves, blur behind cards, pull back for mate. It will not do the whip pans and shakes of a hand-edited viral clip. What it does do is produce the same clean edit every time, from a JSON file an agent can write in one pass.

Long lines get long videos. Past about 24 plies you are either speeding the opening up until it is hard to follow or accepting a 40-second video. Traps that mate by move 10 are the sweet spot, which is convenient, because those are the ones people watch.

## License

MIT. See [LICENSE](LICENSE). Chess rules and SAN parsing come from chess.js, also MIT. Rendering is Remotion; check their license terms if you use this commercially, since Remotion is not MIT for every use case.
