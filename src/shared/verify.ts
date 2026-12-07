// Shared, isomorphic validation of a completed daily path against the
// date-seeded puzzle. Used by the server to award streaks; could also be
// used by the client for instant local feedback.

import { makeWallKey, pointKey } from './generator';
import { Checkpoint, Point, PuzzleData } from './types';

/**
 * Validate a completed path against a generated puzzle:
 * - covers every tile exactly once, in bounds
 * - starts on checkpoint 1 and ends on the final checkpoint
 * - orthogonal steps only, never crossing a wall
 * - checkpoints visited in ascending order
 */
export function verifyDailySolution(puzzle: PuzzleData, path: Point[]): boolean {
  const size = puzzle.size;
  const total = size * size;
  if (!Array.isArray(path) || path.length !== total) return false;

  const seen = new Set<string>();
  for (const p of path) {
    if (
      !p ||
      !Number.isInteger(p.r) ||
      !Number.isInteger(p.c) ||
      p.r < 0 ||
      p.r >= size ||
      p.c < 0 ||
      p.c >= size
    ) {
      return false;
    }
    const k = pointKey(p.r, p.c);
    if (seen.has(k)) return false;
    seen.add(k);
  }

  const first = path[0];
  const last = path[total - 1];
  const firstCp: Checkpoint = puzzle.checkpoints[0];
  const lastCp: Checkpoint = puzzle.checkpoints[puzzle.checkpoints.length - 1];
  if (pointKey(first.r, first.c) !== pointKey(firstCp.r, firstCp.c)) return false;
  if (pointKey(last.r, last.c) !== pointKey(lastCp.r, lastCp.c)) return false;

  for (let i = 1; i < total; i++) {
    const a = path[i - 1];
    const b = path[i];
    if (Math.abs(a.r - b.r) + Math.abs(a.c - b.c) !== 1) return false;
    if (puzzle.walls.has(makeWallKey(a.r, a.c, b.r, b.c))) return false;
  }

  let expected = 1;
  for (const p of path) {
    const cp = puzzle.checkpointMap.get(pointKey(p.r, p.c));
    if (cp) {
      if (cp.order !== expected) return false;
      expected++;
    }
  }
  return true;
}
