# Agent guide: making a chess edit with gambit-edit

You are probably here because someone gave you this repo and asked for a video about a gambit, a trap, or an opening. This file tells you how to do that job properly. Read it fully before you write anything. The README explains the config format in detail; this file is about the workflow and the mistakes to avoid.

## The job, in one paragraph

Find the line. Prove every move is legal with the checker, not with your memory. Write one JSON config. Render a draft. Extract frames and actually look at them, starting with frame one. Fix what is wrong. Render the final video under a fresh filename. Hand back the video plus a title, a description, and a pinned comment the user can post.

Two skills ship with this repo in `.claude/skills/`. Read both before rendering: `chess-edit-60fps` (every render at exactly 60 fps, proven from the finished file) and `motion-skills` (the Remotion and motion-graphics skills this project was built with — remotion-dev/skills, remotion-motion-graphics, claude-motion, plus motion-canvas and RIFE as references — and when to use each).

## Step 1: get the line, then verify it

Chess lines from memory are wrong more often than anyone expects. A move order swap, a capture that is illegal because the piece is pinned, a mate that is actually check with an escape square. The viewer who spots it will say so in the comments, and they will be right.

So: write the candidate line into a config file first, then run the checker before you do anything else.

```bash
npm run check -- examples/<name>.json
```

If it prints "Illegal move at ply N", the line is wrong. The error includes the FEN where it broke. Work out what the correct move is from that position, or ask the user, or pick the documented main line of the opening. Do not bend the config to force an illegal move through. There is no flag for that, on purpose.

If the checker says the game is not finished, decide whether that is intended. An opening edit can end without mate. A trap edit that stops one move before mate because you misremembered the finish cannot. If the user asked for a trap or a mate, the check output should say checkmate, and the last badge should be `#`.

Also confirm the mate is the mate from the story. Some traps have two different mating finishes depending on move order, and posting the wrong one under the right name is still wrong.

## Step 2: write the config

Copy the closest example in `examples/` and edit it. The eight examples are the style reference: Northern Gambit for the full treatment, Légal Trap for the minimum, Stafford and Englund for Black mating, Blackburne Shilling for a 9:16 edit from Black's side of the board, Budapest for a slow-motion mating move (`"slowMo": true` on the mate — the piece freezes just before landing; use it once per video, on the mate), Alien Gambit for the full `mateEdit` treatment with `heroBeatBpm`, GothamChess last game for a full-game breakdown (`wideBoard`/`activeZoom`, `bigBadges`, `keepFinalBoard`, `preScene`, `suspense`, `smoothEntry`, `bright`/`orbitPiece`/`brilliantMarks`, custom `mateEdit.subtitles`, `heroBlink: false`, `heroBeatOffset`; the hero picture is bring-your-own via `heroImage`; no picture ships in the repo). `"mateEdit": true` adds a 6.5-second black-and-white interlude on the mating piece right before the mate (continuous dolly onto the piece, CHECKMATE wall, clock ring, floating boards, a cut on every beat, pull-back out); it only fires on a real checkmate unless `mateEdit.atMove` places it before a chosen move (for a resignation finish, with `resultBanner` for the closing text), and the video gets that much longer, so use it when the finish is the point. `sharpEntry` lands the scene hard on a lyric onset; `smoothEntry` eases in, so start it just before the onset. `"mateEdit": {"minimal": true}` swaps the montage for a quiet space scene with the hero swaying on the beat; add `"livingHead": true` with a transparent cut-out head in `heroImage` (and an aligned antennae layer in `heroAntennaeImage`) and the head itself moves — neck-pivot tilt, beat squash, displacement bend, springy antennae, blinking — instead of a round photo rotating. Hero pictures are bring-your-own; never commit the author's picture. Short edits around 21 seconds travel better than 33-second ones; the Englund edit passed 700 TikTok views overnight while a longer Stafford cut from the same night stalled.

Title and hook first. Title is two or three words, uppercase, the name of the opening or trap. The hook is one short line that gives a viewer a reason to stay: what is at stake, how fast the mate is, what gets sacrificed. "MATE IN 8 MOVES" works. "AN INTERESTING OPENING" does not. Do not promise a mate in N if the line mates in N+2. Count the moves.

Badge every move. No move goes on screen without a badge; a missing badge reads as a bug. Use the scale honestly:

- `book` while the moves are known theory.
- `excellent` for a move that visibly improves the position, a strong capture, a check that drives the king somewhere bad.
- `best` for the move you would teach, castling out of danger, the only move that keeps the trap alive when `!` feels too strong.
- `?` for the move that walks into the trap.
- `??` for the greedy move that loses on the spot, usually grabbing the queen or the rook.
- `!!` only for a real sacrifice that the mate depends on. If you badge three moves brilliant in a 16-ply line, you are lying and the comments will know.
- `#` is automatic on checkmate. You do not need to set it, and you cannot fake it: the checker knows.

Labels: default label comes from the badge. Override it to name the opening on the exact move where it becomes that opening ("Stafford Gambit" on `3... Nc6`, not on move one), or to name a defense the viewer might recognize. Keep labels short; the pill at the bottom has room for the notation plus about two words.

Arrows and highlights are where the edit earns its watch time. Put a dashed red arrow on the threat before it lands: the bishop aiming at f7, the queen eyeing b2. Highlight the weak square while the attacker lines up, a move or two early. Put a solid arrow on the brilliant move itself. Do not arrow every move; three to five arrows in a video is plenty, and an arrow on a book move is noise.

Trap card placement: `atMove` is a zero-based index into the moves array. The card goes right before the move that springs the trap, which is usually the first `!!`. Count from the checker output. Getting this off by one puts the card before the blunder instead of before the punishment, and the story reads backwards. After you set it, re-run the checker and confirm the card's move index matches the SAN you intended.

Format: default `4:5`. Use `9:16` when the user says TikTok, Shorts, or Reels. Use `1:1` only if asked. Orientation: keep White at the bottom unless the user wants the winner's perspective or the trap is Black's and they ask for Black at the bottom.

Music: only use a file the user gave you or pointed you to. Never download a track on your own and never guess that a song is free to use. If there is no music file, the procedural move sounds carry the video fine.

## Step 3: render a draft and look at it

```bash
npm run render -- --game examples/<name>.json --out out/<name>-v1.mp4 --scale=0.5
```

Then extract frames. One frame per second is a good start, plus specific frames at the moments that matter:

```bash
ffmpeg -i out/<name>-v1.mp4 -vf fps=1 out/frames-%02d.jpg
```

Use the checker output to find the seconds where the trap card, the brilliant move, and the mate happen, and extract those frames too if the one-per-second pass missed them.

Now look at the frames. Actually look, with your image viewing tool, not by assuming the render worked. Check these things in this order:

1. Frame one. The board must show the clean starting position (or the FEN position), every piece on its home square. Our first Northern Gambit render failed exactly here: a knight that moved twice in the line stood on its second square from the first frame. There is a regression test for that bug now, but frame one is still the cheapest check you will ever run. If a piece is out of place in frame one, stop and fix the config or report the bug; do not render around it.
2. The intro card. Title fits, hook fits, nothing clipped at the edges.
3. A mid-opening frame. Badges sit next to the piece that just moved, the notation pill matches the board, the title chip is readable.
4. The trap card. It appears before the right move, text fits, board is blurred behind it.
5. The brilliant move. Arrow points where the piece actually goes, badge does not cover the piece, caption shows the `!!`.
6. The mate. CHECKMATE banner, king highlighted, final position matches the checker FEN.
7. The end card. The line shown is the line that was played, spelled the same way.

Also sanity-check the whole video length against the checker estimate, and listen to the audio if you have a way to. Move sounds should land when pieces land. If music is present, it should sit under the move sounds, not fight them.

If something is wrong, fix the config and re-render the draft. Badge covering a piece: it is placed relative to the destination square, so check whether an arrow or highlight is crowding the same corner. Notation disagreeing with the board: you probably edited moves after writing labels or the end card line by hand. Re-run the checker and compare.

## Step 4: final render

```bash
npm run render -- --game examples/<name>.json --out out/<name>-v2.mp4
```

Full resolution, no `--scale`, and always 60 fps — drafts included. Never lower the frame rate to make a render faster; lower the resolution instead. The full rule, including how to prove 60 fps from the finished file with ffprobe, is in `.claude/skills/chess-edit-60fps/SKILL.md`. Read it before rendering. Every version gets a new filename. Never overwrite the file you already showed the user: chat apps and video players cache by name, and the user will watch the old cached version and tell you nothing changed. This has happened. Version the name, every time.

If the render runs out of memory, render at `--scale=0.5` to prove the edit is correct, then render the final in chunks using Remotion's `--frames` option and join with ffmpeg. Tell the user what you did. A half-resolution video delivered honestly beats a full-resolution promise that crashed.

Cover frame, if the user wants one or the platform needs one:

```bash
npm run still -- --game examples/<name>.json --out out/<name>-cover.png --at 1.2
```

## Step 5: hand it back with posting text

Deliver the video file, then give the user text they can paste:

- A title. Name the trap and the payoff. "Stafford Gambit: He Took the Queen and Got Mated" beats "Chess Trap #47". Keep the mate count honest.
- A description with the full line in notation, so viewers can replay it, and the opening name spelled the way people search for it.
- A pinned comment that asks a question with a real answer: "Would you have taken the queen on d8?" works because people genuinely split on it. "Like and subscribe" does not.

Mention the video length, the format, and anything you changed from what they asked. If you could not verify part of the line or the render, say that plainly instead of hoping they will not notice.

## Rules that do not bend

Never render an unverified line. The checker run is part of the job, not a formality. If the checker fails, the video does not get made until the line is fixed.

Never invent a brilliant move. `!!` means a sacrifice the mate depends on. If the trap wins material instead of mating, badge it excellent and say so in the hook.

Never use music, images, or fonts the user did not provide or that are not already in the repo. The repo ships no music on purpose.

Never overwrite a delivered file. New version, new filename.

Never claim you checked frames you did not look at. If your environment cannot view images, say so, deliver the draft and the extracted frames, and ask the user to look. That is a worse outcome than checking yourself, but a much better one than lying about it.

## Working on the code itself

If the user asks you to change the tool rather than make a video: engine questions (legality, captures, castling, en passant, promotion) live in `src/core/engine.ts`. Pacing lives in `src/core/timeline.ts`. Anything visual lives in `src/video/ChessEdit.tsx`. The CLI and sound synthesis are in `scripts/`. Run `npm run typecheck` and `npm test` before and after your change. If you touch piece tracking or the timeline, add a test for the case you fixed; the first-frame knight bug survived because nobody had written that test yet.

Keep the config format backwards compatible. Example files in `examples/` are documentation people copy; if your change breaks them, the tests will tell you, and the fix is yours to make in the same change.
