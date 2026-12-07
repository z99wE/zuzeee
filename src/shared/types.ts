export type GridSize = 5 | 6 | 7;
export type GameMode = 'daily' | 'endless';
export type ThemeId =
  | 'morning-brew'
  | 'desk-chaos'
  | 'commute-bag'
  | 'kitchen-counter'
  | 'cozy-evening';

export interface Point {
  r: number;
  c: number;
}

export interface WallEdge {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
  key: string;
}

export interface ThemeObjectDef {
  key: string;
  label: string;
}

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  subtitle: string;
  dailyTagline: string;
  victoryLine: string;
  accent: string;
  accentDark: string;
  accentSoft: string;
  tileFilled: string;
  pathColor: string;
  badgeBg: string;
  badgeText: string;
  emoji: string;
  tileEmoji: string;
  objects: ThemeObjectDef[];
}

export interface Checkpoint {
  order: number;
  r: number;
  c: number;
  objectKey: string;
  objectLabel: string;
}

export interface PuzzleData {
  seedStr: string;
  puzzleKey: string;
  size: GridSize;
  mode: GameMode;
  dateKey: string;
  theme: ThemeConfig;
  solution: Point[];
  checkpoints: Checkpoint[];
  checkpointMap: Map<string, Checkpoint>;
  walls: Set<string>;
  wallList: WallEdge[];
}

export interface DailyRecord {
  timeSec: number;
  moves: number;
  gridSize: GridSize;
  themeId: ThemeId;
}

export interface ActiveRunSave {
  puzzleKey: string;
  mode: GameMode;
  size: GridSize;
  seedStr: string;
  path: Point[];
  elapsedSec: number;
  moves: number;
  hintsUsed: number;
}

export interface SaveState {
  schemaVersion: number;
  soundEnabled: boolean;
  dailyStreak: number;
  lastDailySolvedDate: string | null;
  dailyHistory: Record<string, DailyRecord>;
  endlessSolved: number;
  activeRun: ActiveRunSave | null;
}

export type ScreenState = 'title' | 'playing' | 'gameover';

export interface GameHandle {
  state: {
    screen: ScreenState;
    score: number;
    lives: number;
    player: {
      r: number;
      c: number;
      pathLength: number;
      totalTiles: number;
      nextCheckpoint: number;
    };
    mode: GameMode;
    size: GridSize;
    theme: string;
    elapsedSec: number;
    moves: number;
    streak: number;
    solved: boolean;
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  solveOneStep(): boolean;
  /** Attempt one raw step to a tile (used by the demo recorder for human-like mistakes). */
  stepTo(r: number, c: number): boolean;
  getSolution(): Point[];
}

// Zuzeee runs inside a Reddit Devvit webview; no platform-specific globals needed.
