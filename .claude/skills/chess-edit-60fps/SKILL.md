---
name: chess-edit-60fps
description: Render every gambit-edit video at exactly 60 fps and prove it from the finished file. Use whenever you render, re-render or check a chess edit from this repo, including drafts.
---

# 60 fps, no exceptions

Every video from this repo renders at **60 frames per second**. Drafts too. The badge pops, the piece slides and the slow zoom at the end were timed for 60, and at 30 the whole edit feels like it is running through syrup. Platforms accept 30 fine, that is not the point. The point is the edit looks the way it was made to look.

## The rules

1. **Never lower the frame rate to save time.** If a render is slow or runs out of memory, lower the resolution instead: `--scale=0.5` for a draft, full size for the final. Resolution is negotiable, frame rate is not.
2. **Do not set `fps` in the game JSON** unless the user explicitly asks for something other than 60. The default is already 60 (`src/Root.tsx`, `scripts/cli.ts`). A config that says `"fps": 30` is a bug, fix it back.
3. **Long video, small machine:** render in chunks with Remotion's `--frames` flag and join the pieces with ffmpeg. A 35-second edit at 60 fps is 2100 frames. Chunking is fine, dropping to 30 is not.
4. **Verify from the finished file, not from the config.** After every render, check the actual frame rate of the MP4 you are about to hand over:

```bash
ffprobe -v error -select_streams v:0 -show_entries stream=r_frame_rate,avg_frame_rate,width,height -of default=noprint_wrappers=1 out/<name>.mp4
```

`r_frame_rate` must read `60/1`. If it reads `30/1` or `30000/1001`, the render went wrong somewhere — find out where before delivering. Do not tell the user the video is 60 fps because the config says so. Tell them because the file says so.

5. **Music and sound mixing must not change the frame rate.** When you mux audio with ffmpeg, copy the video stream (`-c:v copy`) instead of re-encoding it. Re-encoding is where frame rates quietly turn into 30.
6. **New filename for every version.** `out/stafford-v1.mp4`, then `out/stafford-v2.mp4`. Same-name overwrites get cached by players and chat apps, and the user ends up watching the old file while you swear you fixed it.

## Why this skill exists

The Northern Gambit edit this project grew out of was 1080×1350 at 60 fps, 32.5 seconds. That smoothness is half of why the format works — a knight sliding in with a badge pop reads completely differently at 30. This file is here so no agent "optimises" it away to make a render finish sooner.
