import express from 'express';
import { createServer, context, getServerPort, redis, reddit } from '@devvit/web/server';
import { generatePuzzle } from '../shared/generator';
import { getThemeForDailyDate } from '../shared/themes';
import { getUtcDateKey } from '../shared/prng';
import { verifyDailySolution } from '../shared/verify';
import { GridSize, Point, SaveState, ThemeId } from '../shared/types';

const app = express();
app.use(express.json({ limit: '256kb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.text());

const router = express.Router();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function saveKey(userId: string): string {
  return `save:${userId}`;
}

function emptySave(): SaveState {
  return {
    schemaVersion: 1,
    soundEnabled: true,
    dailyStreak: 0,
    lastDailySolvedDate: null,
    dailyHistory: {},
    endlessSolved: 0,
    activeRun: null,
  };
}

const HISTORY_LIMIT = 400;

/** Clamp untrusted client state into a safe SaveState shape. */
function sanitizeSave(raw: unknown): SaveState {
  if (!raw || typeof raw !== 'object') return emptySave();
  const o = raw as Record<string, unknown>;
  const history: SaveState['dailyHistory'] = {};
  const rawHistory =
    o.dailyHistory && typeof o.dailyHistory === 'object'
      ? (o.dailyHistory as Record<string, unknown>)
      : {};
  const entries = Object.entries(rawHistory)
    .filter(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && !!v && typeof v === 'object')
    .slice(-HISTORY_LIMIT);
  for (const [k, v] of entries) {
    const rec = v as Record<string, unknown>;
    const gridSize =
      rec.gridSize === 5 || rec.gridSize === 6 || rec.gridSize === 7
        ? (rec.gridSize as GridSize)
        : 6;
    history[k] = {
      timeSec: clampInt(rec.timeSec, 0, 86400),
      moves: clampInt(rec.moves, 0, 100000),
      gridSize,
      themeId:
        (typeof rec.themeId === 'string' ? String(rec.themeId).slice(0, 40) : 'morning-brew') as ThemeId,
    };
  }
  return {
    schemaVersion: 1,
    soundEnabled: o.soundEnabled !== false,
    dailyStreak: clampInt(o.dailyStreak, 0, 100000),
    lastDailySolvedDate:
      typeof o.lastDailySolvedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.lastDailySolvedDate)
        ? o.lastDailySolvedDate
        : null,
    dailyHistory: history,
    endlessSolved: clampInt(o.endlessSolved, 0, 1000000),
    activeRun: null,
  };
}

function clampInt(v: unknown, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.floor(n)));
}

async function loadSave(userId: string | undefined): Promise<SaveState> {
  if (!userId) return emptySave();
  try {
    const raw = await redis.get(saveKey(userId));
    if (raw) return sanitizeSave(JSON.parse(raw));
  } catch (err) {
    console.error('loadSave failed', err);
  }
  return emptySave();
}

async function storeSave(userId: string, save: SaveState): Promise<void> {
  await redis.set(saveKey(userId), JSON.stringify(save));
}

function getPreviousUtcDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Client API
// ---------------------------------------------------------------------------

router.get('/api/state', async (_req, res) => {
  try {
    const save = await loadSave(context.userId);
    res.status(200).json({ save, serverDateKey: getUtcDateKey() });
  } catch (err) {
    console.error('/api/state failed', err);
    res.status(200).json({ save: emptySave(), serverDateKey: getUtcDateKey() });
  }
});

router.post('/api/save', async (req, res) => {
  try {
    const userId = context.userId;
    if (!userId) {
      res.status(200).json({ ok: false, reason: 'anonymous' });
      return;
    }
    const save = sanitizeSave(req.body);
    // Keep server-side streak fields authoritative: never let a plain state
    // sync overwrite an awarded solve.
    const existing = await loadSave(userId);
    save.dailyStreak = existing.dailyStreak;
    save.lastDailySolvedDate = existing.lastDailySolvedDate;
    save.dailyHistory = Object.keys(existing.dailyHistory).length
      ? existing.dailyHistory
      : save.dailyHistory;
    await storeSave(userId, save);
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error('/api/save failed', err);
    res.status(500).json({ ok: false });
  }
});

router.post('/api/solve-daily', async (req, res) => {
  try {
    const userId = context.userId;
    if (!userId) {
      res.status(401).json({ ok: false, reason: 'anonymous' });
      return;
    }
    const body = req.body ?? {};
    const dateKey = String(body.dateKey ?? '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      res.status(400).json({ ok: false, reason: 'bad-date' });
      return;
    }
    const gridSize =
      body.gridSize === 5 || body.gridSize === 6 || body.gridSize === 7
        ? (body.gridSize as GridSize)
        : 6;
    const path = Array.isArray(body.path) ? (body.path as Point[]) : [];
    const timeSec = clampInt(body.timeSec, 0, 86400);
    const moves = clampInt(body.moves, 0, 100000);

    const puzzle = generatePuzzle({ mode: 'daily', size: gridSize, dateKey });
    if (!verifyDailySolution(puzzle, path)) {
      res.status(400).json({ ok: false, reason: 'invalid-path' });
      return;
    }

    const save = await loadSave(userId);
    if (save.dailyHistory[dateKey]) {
      // Already solved today — idempotent.
      res.status(200).json({ ok: true, save, alreadySolved: true });
      return;
    }

    const yesterday = getPreviousUtcDateKey(dateKey);
    if (save.lastDailySolvedDate === yesterday) {
      save.dailyStreak += 1;
    } else if (save.lastDailySolvedDate !== dateKey) {
      save.dailyStreak = 1;
    }
    save.lastDailySolvedDate = dateKey;
    save.dailyHistory[dateKey] = {
      timeSec,
      moves,
      gridSize,
      themeId: puzzle.theme.id,
    };
    await storeSave(userId, save);
    console.log(`solve-daily OK user=${userId} date=${dateKey} streak=${save.dailyStreak}`);

    // Announce the verified solve in the post's comment thread (deduped per
    // user per post) so the feed thread builds up the day's leaderboard.
    try {
      await announceSolve({
        userId,
        username: context.username ?? null,
        postId: context.postId ?? null,
        theme: puzzle.theme,
        dateKey,
        timeSec,
        moves,
        streak: save.dailyStreak,
      });
    } catch (err) {
      console.error('announceSolve failed (non-fatal)', err);
    }

    res.status(200).json({ ok: true, save });
  } catch (err) {
    console.error('/api/solve-daily failed', err);
    res.status(500).json({ ok: false });
  }
});

router.get('/api/meta', async (_req, res) => {
  try {
    const postId = context.postId ?? null;
    let permalink: string | null = null;
    if (postId) {
      try {
        const post = await reddit.getPostById(postId);
        permalink = post?.permalink ?? null;
      } catch {
        permalink = null;
      }
    }
    res.status(200).json({
      postId,
      subreddit: context.subredditName ?? null,
      permalink,
    });
  } catch (err) {
    console.error('/api/meta failed', err);
    res.status(200).json({ postId: null, subreddit: null, permalink: null });
  }
});

// ---------------------------------------------------------------------------
// Internal endpoints (menu, triggers, scheduler)
// ---------------------------------------------------------------------------

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const STREAK_MILESTONES = new Set([3, 7, 14, 21, 30, 50, 75, 100, 200, 365]);

/** Post an app comment announcing a verified daily solve on the current post. */
async function announceSolve(args: {
  userId: string;
  username: string | null;
  postId: string | null;
  theme: { emoji: string; name: string };
  dateKey: string;
  timeSec: number;
  moves: number;
  streak: number;
}): Promise<void> {
  const { userId, username, postId, theme, dateKey, timeSec, moves, streak } = args;
  if (!postId) return;
  const dedupeKey = `solved-comment:${postId}:${userId}`;
  const existing = await redis.get(dedupeKey);
  if (existing) return;

  const who = username ? `u/${username}` : 'A player';
  const milestone = STREAK_MILESTONES.has(streak)
    ? `\n\n🎉 ${streak}-day streak milestone!`
    : '';
  const text =
    `${who} solved today's Zuzeee — ${theme.emoji} ${theme.name} (${dateKey}) ` +
    `in ⏱ ${formatClock(timeSec)} with ${moves} moves • 🔥 ${streak}-day streak${milestone}`;

  await reddit.submitComment({ id: postId as never, text, runAs: 'APP' });
  await redis.set(dedupeKey, '1');
}

async function createDailyPost(dateKey?: string): Promise<void> {
  const key = getUtcDateKey();
  const date = dateKey ?? key;
  const theme = getThemeForDailyDate(date);

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const [y, m, d] = date.split('-').map(Number);
  const prettyDate = `${monthNames[m - 1]} ${d}, ${y}`;

  const subredditName = context.subredditName;
  if (!subredditName) {
    console.error('createDailyPost: no subreddit in context, skipping');
    return;
  }

  // One post per subreddit per day
  const dedupeKey = `daily-post:${subredditName}:${date}`;
  try {
    const existing = await redis.get(dedupeKey);
    if (existing) {
      console.log(`daily post for ${subredditName} ${date} already exists: ${existing}`);
      return;
    }
  } catch {
    // If the dedupe read fails, prefer creating over skipping.
  }

  const base = {
    title: `Zuzeee Daily: ${theme.name} (${prettyDate})`,
    subredditName,
    entry: 'default',
    textFallback: {
      text: `Zuzeee is a daily path puzzle. Draw one continuous line across every tile, collect the numbered objects in order, and don't cross the walls. Play it on r/${subredditName}!`,
    },
    styles: {
      backgroundColor: '#FFF8F0FF',
      backgroundColorDark: '#1F2421FF',
      heightPixels: 512,
    },
  } as const;

  // Try to tag the post with the day's theme flair; not all subs have flair
  // templates, so fall back to a plain post.
  let post;
  try {
    post = await reddit.submitCustomPost({ ...base, flairText: `${theme.emoji} ${theme.name}` });
  } catch {
    post = await reddit.submitCustomPost(base);
  }

  if (post?.id) {
    await redis.set(dedupeKey, post.id);
    console.log(`created daily post ${post.id} on r/${subredditName} for ${date}`);

    // Seed the comment thread so players have an obvious place to post results.
    try {
      await reddit.submitComment({
        id: post.id as never,
        runAs: 'APP',
        text:
          `${theme.emoji} Today's theme: **${theme.name}** — ${theme.dailyTagline}\n\n` +
          `Draw one continuous line across **every tile**, hit the numbered objects in order, and don't cross the ink walls. ` +
          `When you finish, drop your time, moves, and streak in a comment below (or use Copy Result on the win screen).`,
      });
    } catch (err) {
      console.error('seed comment failed (non-fatal)', err);
    }
  }
}

router.post('/internal/menu/new-puzzle', async (_req, res) => {
  try {
    await createDailyPost();
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error('menu new-puzzle failed', err);
    res.status(500).json({ ok: false });
  }
});

router.post('/internal/triggers/app-install', async (_req, res) => {
  try {
    // First post right after installation so the demo experience is live.
    await createDailyPost();
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error('app-install trigger failed', err);
    res.status(200).json({ ok: false });
  }
});

router.post('/internal/cron/daily-post', async (_req, res) => {
  try {
    await createDailyPost();
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error('cron daily-post failed', err);
    res.status(200).json({ ok: false });
  }
});

app.use(router);

const port = getServerPort();
const server = createServer(app);
server.on('error', (err: Error) => console.error(`server error: ${err.stack}`));
server.listen(port, () => console.log(`Zuzeee server listening on port ${port}`));
