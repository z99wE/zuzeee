import { createSeededRng, SeededRng } from './prng';
import { getThemeForDailyDate, THEMES } from './themes';
import {
  Checkpoint,
  GameMode,
  GridSize,
  Point,
  PuzzleData,
  ThemeConfig,
  WallEdge,
} from './types';

const DIRS: readonly Point[] = [
  { r: -1, c: 0 },
  { r: 1, c: 0 },
  { r: 0, c: -1 },
  { r: 0, c: 1 },
];

export function pointKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function makeWallKey(r1: number, c1: number, r2: number, c2: number): string {
  if (r1 < r2 || (r1 === r2 && c1 < c2)) {
    return `${r1},${c1}|${r2},${c2}`;
  }
  return `${r2},${c2}|${r1},${c1}`;
}

function countTurns(path: number[], size: number): number {
  let turns = 0;
  for (let i = 1; i < path.length - 1; i++) {
    const r0 = Math.floor(path[i - 1] / size);
    const c0 = path[i - 1] % size;
    const r1 = Math.floor(path[i] / size);
    const c1 = path[i] % size;
    const r2 = Math.floor(path[i + 1] / size);
    const c2 = path[i + 1] % size;
    if (r1 - r0 !== r2 - r1 || c1 - c0 !== c2 - c1) {
      turns++;
    }
  }
  return turns;
}

function generateHamiltonianPath(size: number, rng: SeededRng): Point[] {
  const total = size * size;
  const minTurns = Math.floor(total * 0.36);

  // Build valid starting cells (for odd grid sizes, parity 0 is required)
  const validStarts: number[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (size % 2 === 1 && (r + c) % 2 !== 0) continue;
      validStarts.push(r * size + c);
    }
  }

  let bestPath: number[] | null = null;
  let bestTurns = -1;

  // Try up to 10 randomized attempts to get a winding, engaging path
  for (let attempt = 0; attempt < 10; attempt++) {
    const startIdx = rng.pick(validStarts);
    const visited = new Uint8Array(total);
    const path = new Array<number>(total);
    let ops = 0;
    const MAX_OPS = 6000;

    const getNeighbors = (idx: number): number[] => {
      const r = Math.floor(idx / size);
      const c = idx % size;
      const res: number[] = [];
      for (let d = 0; d < 4; d++) {
        const nr = r + DIRS[d].r;
        const nc = c + DIRS[d].c;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
          const nIdx = nr * size + nc;
          if (!visited[nIdx]) res.push(nIdx);
        }
      }
      return res;
    };

    const degree = (idx: number): number => {
      const r = Math.floor(idx / size);
      const c = idx % size;
      let deg = 0;
      for (let d = 0; d < 4; d++) {
        const nr = r + DIRS[d].r;
        const nc = c + DIRS[d].c;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
          if (!visited[nr * size + nc]) deg++;
        }
      }
      return deg;
    };

    const dfs = (depth: number, curr: number): boolean => {
      if (++ops > MAX_OPS) return false;
      visited[curr] = 1;
      path[depth] = curr;
      if (depth === total - 1) return true;

      const nbs = getNeighbors(curr);
      if (nbs.length === 0) {
        visited[curr] = 0;
        return false;
      }

      // Compute onward degree + tie-break noise
      const scored = nbs.map((nIdx) => ({
        idx: nIdx,
        deg: degree(nIdx),
        tie: rng.next(),
      }));

      // If more than one neighbor has degree 0 (and not the final step), prune
      if (depth < total - 2) {
        let zeroDeg = 0;
        for (const s of scored) {
          if (s.deg === 0) zeroDeg++;
        }
        if (zeroDeg > 1) {
          visited[curr] = 0;
          return false;
        }
      }

      scored.sort((a, b) => (a.deg !== b.deg ? a.deg - b.deg : a.tie - b.tie));

      for (const s of scored) {
        if (dfs(depth + 1, s.idx)) return true;
      }

      visited[curr] = 0;
      return false;
    };

    if (dfs(0, startIdx)) {
      const turns = countTurns(path, size);
      if (turns > bestTurns) {
        bestTurns = turns;
        bestPath = path.slice();
      }
      if (turns >= minTurns) break;
    }
  }

  // Fallback deterministic snake if somehow exhausted (practically unreachable for 5..7)
  if (!bestPath) {
    bestPath = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const cc = r % 2 === 0 ? c : size - 1 - c;
        bestPath.push(r * size + cc);
      }
    }
  }

  return bestPath.map((idx) => ({
    r: Math.floor(idx / size),
    c: idx % size,
  }));
}

export function generatePuzzle(options: {
  mode: GameMode;
  size: GridSize;
  dateKey: string;
  endlessSeed?: string;
}): PuzzleData {
  const { mode, size, dateKey, endlessSeed } = options;
  const seedStr =
    mode === 'daily'
      ? `zuzeee-daily-${dateKey}-${size}`
      : `zuzeee-endless-${size}-${endlessSeed ?? 'default'}`;

  const rng = createSeededRng(seedStr);

  // Select cohesive theme
  let theme: ThemeConfig;
  if (mode === 'daily') {
    theme = getThemeForDailyDate(dateKey);
  } else {
    theme = rng.pick(THEMES);
  }

  const solution = generateHamiltonianPath(size, rng);
  const total = solution.length;

  // Checkpoint count: 5 to 7
  let checkpointCount = 5;
  if (size === 5) checkpointCount = 5;
  else if (size === 6) checkpointCount = 6;
  else checkpointCount = rng.int(6, 7);

  // Place checkpoints cleanly along the path (always index 0 and total - 1)
  const cpIndices: number[] = [0];
  const segments = checkpointCount - 1;
  for (let i = 1; i < segments; i++) {
    const ideal = Math.round((i * (total - 1)) / segments);
    const minIdx = cpIndices[i - 1] + 3;
    const maxIdx = total - 1 - (segments - i) * 3;
    const jitterMin = Math.max(minIdx, ideal - 2);
    const jitterMax = Math.min(maxIdx, ideal + 2);
    const chosen =
      jitterMin <= jitterMax ? rng.int(jitterMin, jitterMax) : Math.min(maxIdx, minIdx);
    cpIndices.push(chosen);
  }
  cpIndices.push(total - 1);

  const shuffledObjects = rng.shuffle([...theme.objects]);
  const checkpoints: Checkpoint[] = cpIndices.map((pathIdx, i) => {
    const pt = solution[pathIdx];
    const obj = shuffledObjects[i % shuffledObjects.length];
    return {
      order: i + 1,
      r: pt.r,
      c: pt.c,
      objectKey: obj.key,
      objectLabel: obj.label,
    };
  });

  const checkpointMap = new Map<string, Checkpoint>();
  for (const cp of checkpoints) {
    checkpointMap.set(pointKey(cp.r, cp.c), cp);
  }

  // Build path index lookup
  const pathIndexGrid = new Int16Array(total);
  for (let i = 0; i < total; i++) {
    pathIndexGrid[solution[i].r * size + solution[i].c] = i;
  }

  // Collect all non-path adjacent edges
  interface CandidateWall extends WallEdge {
    score: number;
  }
  const candidates: CandidateWall[] = [];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const idxA = pathIndexGrid[r * size + c];
      if (c + 1 < size) {
        const idxB = pathIndexGrid[r * size + (c + 1)];
        if (Math.abs(idxA - idxB) !== 1) {
          const nearCp =
            checkpointMap.has(pointKey(r, c)) || checkpointMap.has(pointKey(r, c + 1))
              ? 1.5
              : 0;
          const jump = Math.min(8, Math.abs(idxA - idxB)) * 0.25;
          candidates.push({
            r1: r,
            c1: c,
            r2: r,
            c2: c + 1,
            key: makeWallKey(r, c, r, c + 1),
            score: nearCp + jump + rng.next() * 2.2,
          });
        }
      }
      if (r + 1 < size) {
        const idxB = pathIndexGrid[(r + 1) * size + c];
        if (Math.abs(idxA - idxB) !== 1) {
          const nearCp =
            checkpointMap.has(pointKey(r, c)) || checkpointMap.has(pointKey(r + 1, c))
              ? 1.5
              : 0;
          const jump = Math.min(8, Math.abs(idxA - idxB)) * 0.25;
          candidates.push({
            r1: r,
            c1: c,
            r2: r + 1,
            c2: c,
            key: makeWallKey(r, c, r + 1, c),
            score: nearCp + jump + rng.next() * 2.2,
          });
        }
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  const wallTarget =
    size === 5 ? rng.int(4, 6) : size === 6 ? rng.int(5, 7) : rng.int(6, 8);
  const walls = new Set<string>();
  const wallList: WallEdge[] = [];

  for (const cand of candidates) {
    if (wallList.length >= wallTarget) break;
    walls.add(cand.key);
    wallList.push({
      r1: cand.r1,
      c1: cand.c1,
      r2: cand.r2,
      c2: cand.c2,
      key: cand.key,
    });
  }

  return {
    seedStr,
    puzzleKey: mode === 'daily' ? `daily-${dateKey}` : seedStr,
    size,
    mode,
    dateKey,
    theme,
    solution,
    checkpoints,
    checkpointMap,
    walls,
    wallList,
  };
}

export type HintSuggestion =
  | { type: 'step'; target: Point }
  | { type: 'backtrack'; target: Point; trimIndex: number };

function solveFromPrefix(puzzle: PuzzleData, prefix: Point[], maxNodes = 3500): Point[] | null {
  const { size, walls, checkpointMap, checkpoints } = puzzle;
  const total = size * size;
  const totalCps = checkpoints.length;

  if (prefix.length === 0) return puzzle.solution;
  if (prefix.length === total) return prefix;

  const visited = new Uint8Array(total);
  let nextCp = 1;
  for (let i = 0; i < prefix.length; i++) {
    const pt = prefix[i];
    const idx = pt.r * size + pt.c;
    if (visited[idx]) return null;
    visited[idx] = 1;
    const cp = checkpointMap.get(pointKey(pt.r, pt.c));
    if (cp) {
      if (cp.order !== nextCp) return null;
      nextCp++;
    }
  }

  const working = prefix.slice();
  let ops = 0;

  const dfs = (curr: Point, depth: number, expectedCp: number): boolean => {
    if (++ops > maxNodes) return false;
    if (depth === total) {
      return expectedCp === totalCps + 1;
    }

    const candidates: Array<{ pt: Point; deg: number }> = [];
    for (const d of DIRS) {
      const nr = curr.r + d.r;
      const nc = curr.c + d.c;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      if (visited[nr * size + nc]) continue;
      if (walls.has(makeWallKey(curr.r, curr.c, nr, nc))) continue;

      const cp = checkpointMap.get(pointKey(nr, nc));
      if (cp) {
        if (cp.order !== expectedCp) continue;
        if (cp.order === totalCps && depth !== total - 1) continue;
      }

      // Onward degree for Warnsdorff ordering
      let deg = 0;
      for (const d2 of DIRS) {
        const rr = nr + d2.r;
        const cc = nc + d2.c;
        if (
          rr >= 0 &&
          rr < size &&
          cc >= 0 &&
          cc < size &&
          !visited[rr * size + cc] &&
          !walls.has(makeWallKey(nr, nc, rr, cc))
        ) {
          deg++;
        }
      }
      candidates.push({ pt: { r: nr, c: nc }, deg });
    }

    candidates.sort((a, b) => a.deg - b.deg);

    for (const c of candidates) {
      const cp = checkpointMap.get(pointKey(c.pt.r, c.pt.c));
      const nextExpected = cp ? expectedCp + 1 : expectedCp;
      visited[c.pt.r * size + c.pt.c] = 1;
      working.push(c.pt);

      if (dfs(c.pt, depth + 1, nextExpected)) return true;

      working.pop();
      visited[c.pt.r * size + c.pt.c] = 0;
    }
    return false;
  };

  if (dfs(prefix[prefix.length - 1], prefix.length, nextCp)) {
    return working;
  }
  return null;
}

export function getSmartHint(puzzle: PuzzleData, currentPath: Point[]): HintSuggestion {
  if (currentPath.length === 0) {
    return { type: 'step', target: puzzle.solution[0] };
  }

  // 1. Exact match with generated solution prefix
  let matchesSolution = true;
  for (let i = 0; i < currentPath.length; i++) {
    if (
      currentPath[i].r !== puzzle.solution[i].r ||
      currentPath[i].c !== puzzle.solution[i].c
    ) {
      matchesSolution = false;
      break;
    }
  }
  if (matchesSolution && currentPath.length < puzzle.solution.length) {
    return { type: 'step', target: puzzle.solution[currentPath.length] };
  }

  // 2. Check if player's current divergent path is still solvable
  const solvedFromHere = solveFromPrefix(puzzle, currentPath, 3500);
  if (solvedFromHere && solvedFromHere.length > currentPath.length) {
    return { type: 'step', target: solvedFromHere[currentPath.length] };
  }

  // 3. Otherwise find the longest valid solvable prefix to backtrack to
  let commonLen = 0;
  for (let i = 0; i < currentPath.length && i < puzzle.solution.length; i++) {
    if (
      currentPath[i].r === puzzle.solution[i].r &&
      currentPath[i].c === puzzle.solution[i].c
    ) {
      commonLen = i + 1;
    } else {
      break;
    }
  }

  const trimIdx = Math.max(0, commonLen - 1);
  return {
    type: 'backtrack',
    target: currentPath[trimIdx],
    trimIndex: trimIdx,
  };
}
