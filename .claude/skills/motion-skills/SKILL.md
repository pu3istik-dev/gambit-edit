---
name: motion-skills
description: The motion-graphics skills and repos this project was built with, and when to use each one. Use before changing any animation, timing, render setting or visual effect in gambit-edit, and before rendering at anything other than 60 fps.
---

# The motion skills behind this repo

This project did not come out of thin air. The maintainer builds video with a fixed set of agent skills and open-source repos, and the chess edit style — badge pops, piece slides, the slow zoom into the mate — was made with them. If you are an agent working in this repo, use the same toolbox instead of improvising animation code from scratch. Each entry below says what it is, where it lives, and what it is for here.

None of this code is copied into gambit-edit. These are references and installable skills; follow each project's own license.

## 1. remotion-dev/skills — the official Remotion skills

https://github.com/remotion-dev/skills

Fourteen skills from the Remotion team: best practices, markup, multimedia, captions, maps, rendering, Studio, upgrading, licensing. This is the first place to look for anything Remotion-shaped.

Use here for:
- composition setup, `useVideoConfig`, springs and interpolation (`remotion-markup`, `remotion-best-practices`);
- rendering questions — chunked renders, `--frames`, scale, concurrency (`remotion-render`);
- audio and video embedding, including mixing the user's music (`remotion-multimedia`);
- checking what the Remotion license allows before any commercial use (`remotion-license`).

Install into your agent the way that repo describes, then let the skills load when you touch `src/video/` or `scripts/cli.ts`.

## 2. haidrrrry/claude-remotion-skill — remotion-motion-graphics

https://github.com/haidrrrry/claude-remotion-skill

A motion-graphics skill for Remotion: easing choices, staggered entrances, kinetic type, the small timing decisions that separate an edit from a slideshow.

Use here for:
- badge pop timing and spring stiffness/damping choices;
- the trap card entrance and the CHECKMATE banner;
- any new visual effect — check its patterns before inventing your own easing curve.

## 3. whaleyxbt/claude-motion

https://github.com/whaleyxbt/claude-motion

Motion design patterns for agents: foundations (timing, easing, choreography), patterns and advanced techniques. MIT licensed.

Use here for:
- pacing decisions — how long an opening move should take versus a key move;
- choreography when several things move at once (piece slide + badge + camera zoom);
- reviewing an edit that feels "off" but where no single frame is wrong. Usually it is the timing, and this is the reference for fixing it.

## 4. motion-canvas

https://github.com/motion-canvas/motion-canvas

A TypeScript animation library built for explanatory videos. gambit-edit renders with Remotion, not Motion Canvas, so this is a reference, not a dependency.

Use here for:
- ideas about sequencing and scene structure when designing a new card or transition;
- nothing at runtime. Do not add it as a dependency to fix an animation problem Remotion can already solve.

## 5. ECCV2022-RIFE

https://github.com/megvii-research/ECCV2022-RIFE

Frame interpolation research code. Again a reference, not a dependency.

Use here for:
- understanding why 60 fps matters for sliding pieces — interpolation exists because low frame rates look steppy;
- rescuing footage that only exists at a lower frame rate. The renders from this repo are native 60 fps and need no interpolation. See `.claude/skills/chess-edit-60fps/SKILL.md` for that rule.

## How this fits together

- Changing animation code: remotion-dev/skills first, remotion-motion-graphics for the feel, claude-motion for the timing.
- Rendering: remotion-render for the mechanics, chess-edit-60fps for the non-negotiable frame rate.
- New visual ideas: motion-canvas for structure, then implement in Remotion.
- Never copy code from these repos into gambit-edit without checking the license and crediting it. Referencing a skill is fine. Quietly vendoring someone's work is not.
