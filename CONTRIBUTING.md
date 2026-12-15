# Contributing

The most useful contribution is a new example line. A trap that mates, verified, with badges and arrows thought through, teaches the next person more than a paragraph of documentation. Copy the closest file in `examples/`, change the moves, and run the checker:

```bash
npm run check -- examples/your-trap.json
```

The checker has to pass. If the line ends in mate, it should say so. If it does not end in mate, say why in the pull request: some openings are worth an edit without a mate, but the reviewer should not have to guess whether you noticed.

Badge honestly. A pull request where half the moves are `!!` will get comments, and not the kind you want. Book while it is theory, `?` for the step into the trap, `??` for the grab that loses, `!!` for the sacrifice the mate actually depends on.

For code changes: run the checks before you push.

```bash
npm run typecheck
npm test
```

If you fix a bug in piece tracking, the timeline, or badge logic, add a test that fails without your fix. The first-frame knight bug is the cautionary tale here: a piece that moved twice stood on the wrong square from frame one, it shipped in a real video, and the only reason it cannot come back is a test with its name on it.

Keep the config format backwards compatible. People copy the example files and hand the repo to agents; a config that worked last month should still render. If a breaking change is genuinely needed, update every example in the same pull request and say so in the description.

Render a draft of at least one example before submitting a visual change, and look at the frames. Frame one, trap card, brilliant move, mate. Attach a frame or two to the pull request if the change is visual; reviewers should not have to render your branch to see what you did.

No music files, no stock images, no fonts with unclear licenses. The repo generates its sounds in code and draws everything else. Keep it that way.
