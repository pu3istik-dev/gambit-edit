# Claude: read AGENTS.md first

Everything about making a chess edit with this repo is in [AGENTS.md](AGENTS.md): verify the line with `npm run check` before rendering, badge every move, look at the extracted frames starting with frame one, version every output filename, hand back posting text with the video.

The config format is documented in [README.md](README.md). The four files in `examples/` are the style reference.

Two rules worth repeating here because they are the ones that get skipped: never render a line the checker has not passed, and never say you checked frames you did not actually look at.
