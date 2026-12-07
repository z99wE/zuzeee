# Zuzeee — Daily Path Puzzle for Reddit

Copyright (c) 2026 z99wE (Souvik Chakraborty). All rights reserved.

A daily path-tracing puzzle, built on [Reddit's Devvit platform](https://developers.reddit.com) for the Reddit Daily Game Hackathon. Font licenses: see `LICENSES.txt`.

## How to play

Draw one continuous line across **every tile** of the grid, collect the numbered objects in **ascending order**, and don't cross the thick ink **walls**.

- **Daily mode**: one 6×6 puzzle per day, identical for every player worldwide, seeded by the UTC date. Five rotating themes (Morning Brew, Desk Chaos, Commute Bag, Kitchen Counter, Cozy Evening).
- **Endless mode**: replayable 5×5 / 6×6 / 7×7 puzzles with fresh seeds.
- Streaks, hints, undo, procedural sound, and a spoiler-free emoji result to paste in the comments.

## Reddit-native design

- **Auto daily post**: the scheduler publishes a fresh puzzle post to the subreddit feed at 00:05 UTC every day (matching the UTC-seeded puzzle), deduped per subreddit per day. The first post is auto-created on app install; moderators can post on demand from the subreddit menu. Each post is tagged with the day's theme flair (when the subreddit supports it) and gets a seeded "how to play / post your result" comment.
- Player state (streak, solve history, sound preference) lives in **Redis**, keyed by Reddit user id — no accounts, no local storage.
- The **server verifies every daily solve** by regenerating the date-seeded puzzle and validating the submitted path (walls, checkpoint order, full coverage) before a streak is awarded.
- **Verified solves are announced in the post's comment thread** (app comment, deduped per player per post): `u/name solved today's Zuzeee — 🕯️ Cozy Evening in 1:23 with 41 moves • 🔥 7-day streak`, with milestone callouts at 3/7/14/30/… days.
- The victory card stays in the original two-button rhythm — **Share Result** (primary) and **Play Endless** (secondary) — with quiet text links underneath for **Copy result** and **Discuss on Reddit** (deep-links to the post's comments). All additions reuse the existing button/card/toast styles, palette, and typefaces; nothing new was bolted on visually.

## Project layout

```
devvit.json                  Devvit Web config (post entrypoint, server, menu, triggers, scheduler)
src/shared/                  Isomorphic game engine (PRNG, generator, themes, illustrations, verification)
src/client/                  The game SPA (vanilla DOM/SVG + WebAudio) + devvitApi.ts platform layer
src/server/index.ts          Express server: /api routes, menu/trigger/cron endpoints
assets/icon.png              App icon
```

## Development

```bash
npm install          # deps (devvit CLI included as devDependency)
npm run typecheck    # tsc
npm run build        # builds dist/client + dist/server (same as devvit scripts)

npx devvit login     # authenticate with your Reddit account
npx devvit init      # register the app (run inside this directory)
npx devvit playtest  # install to a test subreddit with live reload
npx devvit upload    # private upload (hackathon submissions stay unpublished)
```
