// Devvit platform layer: player state is stored server-side in Redis keyed
// by Reddit user id, and daily solves are verified by the server before a
// streak is awarded.

import {
  ActiveRunSave,
  DailyRecord,
  GridSize,
  Point,
  SaveState,
  ThemeId,
} from '../shared/types';

const DEFAULT_SAVE: SaveState = {
  schemaVersion: 1,
  soundEnabled: true,
  dailyStreak: 0,
  lastDailySolvedDate: null,
  dailyHistory: {},
  endlessSolved: 0,
  activeRun: null,
};

function hydrateSave(raw: unknown): SaveState {
  if (!raw || typeof raw !== 'object') {
    return structuredClone(DEFAULT_SAVE);
  }
  const obj = raw as Record<string, unknown>;
  const historyRaw =
    obj.dailyHistory && typeof obj.dailyHistory === 'object'
      ? (obj.dailyHistory as Record<string, unknown>)
      : {};

  const dailyHistory: Record<string, DailyRecord> = {};
  for (const [k, v] of Object.entries(historyRaw)) {
    if (v && typeof v === 'object') {
      const rec = v as Record<string, unknown>;
      const timeSec = Number.isFinite(rec.timeSec) ? Math.max(0, Number(rec.timeSec)) : 0;
      const moves = Number.isFinite(rec.moves) ? Math.max(0, Number(rec.moves)) : 0;
      const gridSize =
        rec.gridSize === 5 || rec.gridSize === 6 || rec.gridSize === 7
          ? (rec.gridSize as GridSize)
          : 6;
      const themeId =
        typeof rec.themeId === 'string' ? (rec.themeId as ThemeId) : 'morning-brew';
      dailyHistory[k] = { timeSec, moves, gridSize, themeId };
    }
  }

  let activeRun: ActiveRunSave | null = null;
  if (obj.activeRun && typeof obj.activeRun === 'object') {
    const ar = obj.activeRun as Record<string, unknown>;
    if (
      typeof ar.puzzleKey === 'string' &&
      typeof ar.seedStr === 'string' &&
      Array.isArray(ar.path) &&
      (ar.size === 5 || ar.size === 6 || ar.size === 7)
    ) {
      activeRun = {
        puzzleKey: ar.puzzleKey,
        mode: ar.mode === 'endless' ? ('endless' as const) : ('daily' as const),
        size: ar.size as GridSize,
        seedStr: ar.seedStr,
        path: ar.path.filter(
          (p): p is { r: number; c: number } =>
            Boolean(p) &&
            typeof p === 'object' &&
            Number.isFinite((p as { r: unknown }).r) &&
            Number.isFinite((p as { c: unknown }).c),
        ),
        elapsedSec: Number.isFinite(ar.elapsedSec) ? Math.max(0, Number(ar.elapsedSec)) : 0,
        moves: Number.isFinite(ar.moves) ? Math.max(0, Number(ar.moves)) : 0,
        hintsUsed: Number.isFinite(ar.hintsUsed) ? Math.max(0, Number(ar.hintsUsed)) : 0,
      };
    }
  }

  return {
    schemaVersion: 1,
    soundEnabled: typeof obj.soundEnabled === 'boolean' ? obj.soundEnabled : true,
    dailyStreak: Number.isFinite(obj.dailyStreak) ? Math.max(0, Number(obj.dailyStreak)) : 0,
    lastDailySolvedDate:
      typeof obj.lastDailySolvedDate === 'string' ? obj.lastDailySolvedDate : null,
    dailyHistory,
    endlessSolved: Number.isFinite(obj.endlessSolved)
      ? Math.max(0, Number(obj.endlessSolved))
      : 0,
    activeRun,
  };
}

async function fetchJson(url: string, init?: RequestInit): Promise<unknown> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** Load the signed-in Redditor's save state from the app server (Redis-backed). */
export async function loadSaveState(): Promise<SaveState> {
  const data = await fetchJson('/api/state');
  const save = data && typeof data === 'object'
    ? hydrateSave((data as { save?: unknown }).save)
    : null;
  return save ?? structuredClone(DEFAULT_SAVE);
}

let lastPersisted = '';
let persistInFlight = false;

/** Mirror the local save state to the server. Debounced, best-effort. */
export async function persistSaveState(save: SaveState): Promise<void> {
  try {
    const serialized = JSON.stringify(save);
    if (serialized === lastPersisted || persistInFlight) return;
    persistInFlight = true;
    const res = await fetch('/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: serialized,
    });
    if (res.ok) {
      lastPersisted = serialized;
    }
  } catch {
    // Ignore transient network errors; auto-save will retry.
  } finally {
    persistInFlight = false;
  }
}

/**
 * Register a periodic auto-save, mirroring the original platform's
 * onAutoSave(interval 10s) behavior.
 */
export function registerAutoSave(getSave: () => SaveState): () => void {
  const timer = window.setInterval(() => {
    void persistSaveState(getSave());
  }, 10000);
  return () => window.clearInterval(timer);
}

export interface DailySolvePayload {
  dateKey: string;
  timeSec: number;
  moves: number;
  gridSize: GridSize;
  themeId: ThemeId;
  /** The completed path, verified server-side before the streak counts. */
  path: Point[];
}

/**
 * Submit a completed daily puzzle. The server re-generates the puzzle from
 * the date key, validates the path against walls/checkpoints, and updates
 * the streak atomically. Returns the authoritative save state (or null on
 * failure, in which case the local update stands).
 */
export async function solveDailyOnServer(payload: DailySolvePayload): Promise<SaveState | null> {
  const data = await fetchJson('/api/solve-daily', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (data && typeof data === 'object' && (data as { save?: unknown }).save) {
    lastPersisted = JSON.stringify((data as { save: SaveState }).save);
    return hydrateSave((data as { save: unknown }).save);
  }
  return null;
}

export interface PostMeta {
  postId: string;
  subreddit: string;
  permalink: string | null;
}

/** Info about the post this webview is running inside (for share links). */
export async function loadPostMeta(): Promise<PostMeta | null> {
  const data = await fetchJson('/api/meta');
  if (data && typeof data === 'object' && typeof (data as { postId?: unknown }).postId === 'string') {
    const meta = data as { postId: string; subreddit?: string; permalink?: string | null };
    return {
      postId: meta.postId,
      subreddit: typeof meta.subreddit === 'string' ? meta.subreddit : '',
      permalink: typeof meta.permalink === 'string' ? meta.permalink : null,
    };
  }
  return null;
}
