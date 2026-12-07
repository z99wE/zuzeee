import { SoundEngine } from './audio';
import {
  loadPostMeta,
  loadSaveState,
  persistSaveState,
  registerAutoSave,
  solveDailyOnServer,
} from './devvitApi';
import { generatePuzzle, getSmartHint, makeWallKey, pointKey } from '../shared/generator';
import { renderObjectSvg } from '../shared/illustrations';
import { getPreviousUtcDateKey, getUtcDateKey } from '../shared/prng';
import {
  GameMode,
  GridSize,
  Point,
  PuzzleData,
  SaveState,
  ScreenState,
  ThemeConfig,
} from '../shared/types';
import { navigateTo, showShareSheet } from '@devvit/web/client';
import { installRecorder } from './recorder';
import { GameHandle } from '../shared/types';

declare global {
  interface Window {
    game?: GameHandle;
  }
}

class ZuzeeeGame {
  private sound = new SoundEngine();
  private save: SaveState = {
    schemaVersion: 1,
    soundEnabled: true,
    dailyStreak: 0,
    lastDailySolvedDate: null,
    dailyHistory: {},
    endlessSolved: 0,
    activeRun: null,
  };

  private mode: GameMode = 'daily';
  private endlessSize: GridSize = 6;
  private puzzle!: PuzzleData;
  private path: Point[] = [];
  private pathIndexMap = new Map<string, number>();

  private screen: ScreenState = 'title';
  private paused = false;
  private elapsedSec = 0;
  private timerAccum = 0;
  private moves = 0;
  private hintsUsed = 0;
  private endlessCounter = 0;
  private solved = false;
  private victoryDelayRemaining = 0;

  // Interaction state
  private isDragging = false;
  private activePointerId: number | null = null;
  private hintTarget: { r: number; c: number; isBacktrack: boolean } | null = null;
  private toastTimeout: number | null = null;
  private lastRafTime = 0;

  // DOM refs
  private boardStage = document.getElementById('board-stage') as HTMLElement;
  private boardFrame = document.getElementById('board-frame') as HTMLElement;
  private boardGrid = document.getElementById('board-grid') as HTMLElement;
  private pathSvg = document.getElementById('path-svg') as unknown as SVGSVGElement;
  private wallsSvg = document.getElementById('walls-svg') as unknown as SVGSVGElement;
  private toastBanner = document.getElementById('toast-banner') as HTMLElement;

  private themeBadgeDot = document.getElementById('theme-badge-dot') as HTMLElement;
  private themeBadgeName = document.getElementById('theme-badge-name') as HTMLElement;
  private themeStrip = document.getElementById('theme-strip') as HTMLElement;
  private themeStripIcon = document.getElementById('theme-strip-icon') as HTMLElement;
  private themeStripLabel = document.getElementById('theme-strip-label') as HTMLElement;
  private themeStripTagline = document.getElementById('theme-strip-tagline') as HTMLElement;
  private btnModeDaily = document.getElementById('btn-mode-daily') as HTMLButtonElement;
  private btnModeEndless = document.getElementById('btn-mode-endless') as HTMLButtonElement;
  private sizeSelector = document.getElementById('size-selector') as HTMLElement;
  private sizeBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.size-btn'));
  private btnSound = document.getElementById('btn-sound') as HTMLButtonElement;
  private btnRules = document.getElementById('btn-rules') as HTMLButtonElement;

  private statTimer = document.getElementById('stat-timer') as HTMLElement;
  private statMoves = document.getElementById('stat-moves') as HTMLElement;
  private statStreak = document.getElementById('stat-streak') as HTMLElement;
  private statProgress = document.getElementById('stat-progress') as HTMLElement;

  private btnUndo = document.getElementById('btn-undo') as HTMLButtonElement;
  private btnHint = document.getElementById('btn-hint') as HTMLButtonElement;
  private btnRestart = document.getElementById('btn-restart') as HTMLButtonElement;

  private titleOverlay = document.getElementById('title-overlay') as HTMLElement;
  private titleArt = document.getElementById('title-art') as HTMLElement;
  private titleDateBadge = document.getElementById('title-date-badge') as HTMLElement;
  private titleHeading = document.getElementById('title-heading') as HTMLElement;
  private titleThemeTagline = document.getElementById('title-theme-tagline') as HTMLElement;
  private btnStart = document.getElementById('btn-start') as HTMLButtonElement;
  private btnTitleRules = document.getElementById('btn-title-rules') as HTMLButtonElement;

  private victoryOverlay = document.getElementById('victory-overlay') as HTMLElement;
  private victoryArt = document.getElementById('victory-art') as HTMLElement;
  private victoryModeTag = document.getElementById('victory-mode-tag') as HTMLElement;
  private victoryHeading = document.getElementById('victory-heading') as HTMLElement;
  private victoryTagline = document.getElementById('victory-tagline') as HTMLElement;
  private vTime = document.getElementById('v-time') as HTMLElement;
  private vMoves = document.getElementById('v-moves') as HTMLElement;
  private vStreak = document.getElementById('v-streak') as HTMLElement;
  private emojiCardHeader = document.getElementById('emoji-card-header') as HTMLElement;
  private emojiCardSub = document.getElementById('emoji-card-sub') as HTMLElement;
  private emojiPreview = document.getElementById('emoji-preview') as HTMLElement;
  private btnCopy = document.getElementById('btn-copy') as HTMLButtonElement;
  private btnShare = document.getElementById('btn-share') as HTMLButtonElement;
  private btnDiscuss = document.getElementById('btn-discuss') as HTMLButtonElement;
  private btnNextPuzzle = document.getElementById('btn-next-puzzle') as HTMLButtonElement;
  private btnCloseVictory = document.getElementById('btn-close-victory') as HTMLButtonElement;

  private rulesOverlay = document.getElementById('rules-overlay') as HTMLElement;
  private btnCloseRules = document.getElementById('btn-close-rules') as HTMLButtonElement;

  private tileEls: HTMLElement[][] = [];

  public async init(): Promise<void> {
    this.save = await loadSaveState();
    this.sound.setMuted(!this.save.soundEnabled);
    this.updateSoundButton();

    registerAutoSave(() => this.buildSaveSnapshot());

    this.loadDailyPuzzle(true);
    this.setupListeners();
    this.setupResizeObserver();
    this.exposeWindowHandle();

    this.lastRafTime = performance.now();
    requestAnimationFrame((ts) => this.loop(ts));

    (window as unknown as { __ready?: boolean }).__ready = true;
    installRecorder(() => window.game);
  }

  private buildSaveSnapshot(): SaveState {
    if (!this.solved && this.puzzle && this.path.length > 0) {
      this.save.activeRun = {
        puzzleKey: this.puzzle.puzzleKey,
        mode: this.mode,
        size: this.puzzle.size,
        seedStr: this.puzzle.seedStr,
        path: this.path.map((p) => ({ r: p.r, c: p.c })),
        elapsedSec: Math.floor(this.elapsedSec),
        moves: this.moves,
        hintsUsed: this.hintsUsed,
      };
    }
    return this.save;
  }

  private loadDailyPuzzle(restoreIfSaved: boolean): void {
    this.mode = 'daily';
    const dateKey = getUtcDateKey();
    this.puzzle = generatePuzzle({ mode: 'daily', size: 6, dateKey });

    this.resetRunState();

    // Restore active run or solved state for today's daily if available
    if (restoreIfSaved) {
      const dailyRec = this.save.dailyHistory[dateKey];
      if (dailyRec) {
        this.path = this.puzzle.solution.map((p) => ({ r: p.r, c: p.c }));
        this.elapsedSec = dailyRec.timeSec;
        this.moves = dailyRec.moves;
        this.solved = true;
      } else if (
        this.save.activeRun &&
        this.save.activeRun.puzzleKey === this.puzzle.puzzleKey &&
        this.save.activeRun.path.length > 0
      ) {
        this.path = this.save.activeRun.path.map((p) => ({ r: p.r, c: p.c }));
        this.elapsedSec = this.save.activeRun.elapsedSec;
        this.moves = this.save.activeRun.moves;
        this.hintsUsed = this.save.activeRun.hintsUsed;
      }
    }

    this.applyTheme(this.puzzle.theme);
    this.renderBoard();
    this.syncPathVisuals();
    this.updateModeControls();
    this.updateStatsDisplay();
    this.updateTitleCard();
  }

  private loadEndlessPuzzle(size: GridSize): void {
    this.mode = 'endless';
    this.endlessSize = size;
    this.endlessCounter++;
    const randomSeed = `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9)}-${this.endlessCounter}`;
    this.puzzle = generatePuzzle({
      mode: 'endless',
      size,
      dateKey: getUtcDateKey(),
      endlessSeed: randomSeed,
    });

    this.resetRunState();
    this.applyTheme(this.puzzle.theme);
    this.renderBoard();
    this.syncPathVisuals();
    this.updateModeControls();
    this.updateStatsDisplay();
  }

  private resetRunState(): void {
    const startCp = this.puzzle.checkpoints[0];
    this.path = [{ r: startCp.r, c: startCp.c }];
    this.elapsedSec = 0;
    this.timerAccum = 0;
    this.moves = 0;
    this.hintsUsed = 0;
    this.solved = false;
    this.victoryDelayRemaining = 0;
    this.hintTarget = null;
    this.isDragging = false;
    this.activePointerId = null;
    this.victoryOverlay.classList.add('hidden');
  }

  private applyTheme(theme: ThemeConfig): void {
    const root = document.documentElement.style;
    root.setProperty('--theme-accent', theme.accent);
    root.setProperty('--theme-accent-dark', theme.accentDark);
    root.setProperty('--theme-soft', theme.accentSoft);
    root.setProperty('--theme-tile-filled', theme.tileFilled);
    root.setProperty('--theme-path', theme.pathColor);
    root.setProperty('--theme-badge-bg', theme.badgeBg);
    root.setProperty('--theme-badge-text', theme.badgeText);

    this.themeBadgeDot.style.background = theme.accent;
    this.themeBadgeName.textContent = theme.name;

    const leadObj = this.puzzle.checkpoints[0]?.objectKey ?? theme.objects[0].key;
    this.themeStripIcon.innerHTML = renderObjectSvg(leadObj);
    const modePrefix = this.mode === 'daily' ? 'Daily' : 'Endless';
    this.themeStripLabel.textContent = `${modePrefix} • ${theme.name}`;
    this.themeStripTagline.textContent = theme.subtitle;
    this.themeStrip.title = theme.dailyTagline;
  }

  private updateTitleCard(): void {
    const { theme, dateKey, size, checkpoints } = this.puzzle;
    const sampleKeys = checkpoints.slice(0, 3).map((cp) => cp.objectKey);
    const artKeys = sampleKeys.length >= 3 ? sampleKeys : theme.objects.slice(0, 3).map((o) => o.key);
    this.titleArt.innerHTML = artKeys.map((key) => renderObjectSvg(key)).join('');
    this.titleDateBadge.textContent = `${theme.emoji} Daily • ${dateKey} • ${size}×${size}`;
    this.titleHeading.textContent = theme.name;
    this.titleThemeTagline.textContent = theme.dailyTagline;
    this.btnStart.textContent = this.solved ? 'View Solved Zuzeee' : "Play Today's Zuzeee";
  }

  private updateModeControls(): void {
    this.btnModeDaily.classList.toggle('active', this.mode === 'daily');
    this.btnModeEndless.classList.toggle('active', this.mode === 'endless');
    this.sizeSelector.classList.toggle('hidden', this.mode !== 'endless');
    for (const btn of this.sizeBtns) {
      const s = Number(btn.dataset.size) as GridSize;
      btn.classList.toggle('active', s === this.endlessSize);
    }
  }

  private renderBoard(): void {
    const { size, checkpointMap, wallList } = this.puzzle;
    this.boardGrid.innerHTML = '';
    this.boardGrid.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    this.boardGrid.style.gridTemplateRows = `repeat(${size}, 1fr)`;
    this.tileEls = [];

    for (let r = 0; r < size; r++) {
      const rowEls: HTMLElement[] = [];
      for (let c = 0; c < size; c++) {
        const tile = document.createElement('div');
        tile.className = 'tile';
        tile.dataset.r = String(r);
        tile.dataset.c = String(c);

        if (c === size - 1) tile.style.borderRight = 'none';
        if (r === size - 1) tile.style.borderBottom = 'none';

        const bg = document.createElement('div');
        bg.className = 'tile-bg';
        tile.appendChild(bg);

        const cp = checkpointMap.get(pointKey(r, c));
        if (cp) {
          tile.classList.add('is-checkpoint');
          const badge = document.createElement('span');
          badge.className = 'cp-badge tabular';
          badge.textContent = String(cp.order);
          tile.appendChild(badge);

          const content = document.createElement('div');
          content.className = 'tile-content';
          content.innerHTML = renderObjectSvg(cp.objectKey, 'cp-illust');
          content.setAttribute('aria-label', `${cp.order}: ${cp.objectLabel}`);
          tile.appendChild(content);
        }

        this.boardGrid.appendChild(tile);
        rowEls.push(tile);
      }
      this.tileEls.push(rowEls);
    }

    const vb = size * 100;
    this.pathSvg.setAttribute('viewBox', `0 0 ${vb} ${vb}`);
    this.wallsSvg.setAttribute('viewBox', `0 0 ${vb} ${vb}`);

    // Render thick rounded dark-ink walls
    const wallMarkup = wallList
      .map((w) => {
        if (w.r1 === w.r2) {
          // Vertical wall between (r, c) and (r, c+1)
          const x = Math.max(w.c1, w.c2) * 100;
          const y1 = w.r1 * 100 + 3;
          const y2 = (w.r1 + 1) * 100 - 3;
          return `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="#1F2421" stroke-width="11" stroke-linecap="round" />`;
        } else {
          // Horizontal wall between (r, c) and (r+1, c)
          const y = Math.max(w.r1, w.r2) * 100;
          const x1 = w.c1 * 100 + 3;
          const x2 = (w.c1 + 1) * 100 - 3;
          return `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#1F2421" stroke-width="11" stroke-linecap="round" />`;
        }
      })
      .join('');
    this.wallsSvg.innerHTML = wallMarkup;
  }

  private syncPathVisuals(newlyAddedKey?: string, reachedCpKey?: string): void {
    this.pathIndexMap.clear();
    for (let i = 0; i < this.path.length; i++) {
      this.pathIndexMap.set(pointKey(this.path[i].r, this.path[i].c), i);
    }

    const head = this.path.length > 0 ? this.path[this.path.length - 1] : null;
    const headKey = head ? pointKey(head.r, head.c) : '';
    const hintKey = this.hintTarget ? pointKey(this.hintTarget.r, this.hintTarget.c) : '';

    for (let r = 0; r < this.puzzle.size; r++) {
      for (let c = 0; c < this.puzzle.size; c++) {
        const k = pointKey(r, c);
        const tile = this.tileEls[r][c];
        const idx = this.pathIndexMap.get(k);
        const isFilled = idx !== undefined;

        tile.classList.toggle('is-filled', isFilled);
        tile.classList.toggle('is-head', k === headKey && !this.solved);
        tile.classList.toggle('is-hint', k === hintKey && !this.hintTarget?.isBacktrack);
        tile.classList.toggle(
          'is-hint-backtrack',
          k === hintKey && Boolean(this.hintTarget?.isBacktrack),
        );

        if (newlyAddedKey && k === newlyAddedKey) {
          tile.classList.remove('tile-pop');
          void tile.offsetWidth;
          tile.classList.add('tile-pop');
        }
        if (reachedCpKey && k === reachedCpKey) {
          tile.classList.remove('cp-ring');
          void tile.offsetWidth;
          tile.classList.add('cp-ring');
        }
      }
    }

    // Render smooth rounded SVG ribbon path
    if (this.path.length === 0) {
      this.pathSvg.innerHTML = '';
    } else if (this.path.length === 1) {
      const p = this.path[0];
      const cx = p.c * 100 + 50;
      const cy = p.r * 100 + 50;
      this.pathSvg.innerHTML = `
        <circle cx="${cx}" cy="${cy}" r="18" fill="var(--theme-path)" />
        <circle cx="${cx}" cy="${cy}" r="7" fill="#FFFDF9" opacity="0.5" />
      `;
    } else {
      const pts = this.path.map((p) => `${p.c * 100 + 50} ${p.r * 100 + 50}`);
      const d = `M ${pts.join(' L ')}`;
      const last = this.path[this.path.length - 1];
      const hx = last.c * 100 + 50;
      const hy = last.r * 100 + 50;
      this.pathSvg.innerHTML = `
        <path d="${d}" fill="none" stroke="var(--theme-path)" stroke-width="36" stroke-linecap="round" stroke-linejoin="round" />
        <path d="${d}" fill="none" stroke="#FFFDF9" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" opacity="0.32" />
        ${!this.solved ? `<circle cx="${hx}" cy="${hy}" r="10" fill="var(--theme-accent-dark)" stroke="#FFFDF9" stroke-width="3" />` : ''}
      `;
    }

    this.btnUndo.disabled = this.path.length <= 1 || this.solved;
    this.btnHint.disabled = this.solved;
    this.updateStatsDisplay();
  }

  private getNextExpectedCheckpointOrder(): number {
    let highest = 0;
    for (const p of this.path) {
      const cp = this.puzzle.checkpointMap.get(pointKey(p.r, p.c));
      if (cp && cp.order > highest) {
        highest = cp.order;
      }
    }
    return highest + 1;
  }

  private tryStepTo(targetR: number, targetC: number, showFeedback = true): boolean {
    if (this.solved) return false;
    if (
      targetR < 0 ||
      targetR >= this.puzzle.size ||
      targetC < 0 ||
      targetC >= this.puzzle.size
    ) {
      return false;
    }

    if (this.path.length === 0) {
      const cp1 = this.puzzle.checkpoints[0];
      if (targetR === cp1.r && targetC === cp1.c) {
        this.path.push({ r: targetR, c: targetC });
        this.syncPathVisuals(pointKey(targetR, targetC), pointKey(targetR, targetC));
        return true;
      }
      return false;
    }

    const head = this.path[this.path.length - 1];
    if (head.r === targetR && head.c === targetC) return false;

    const dr = Math.abs(head.r - targetR);
    const dc = Math.abs(head.c - targetC);

    // Must be orthogonal neighbor
    if (dr + dc !== 1) return false;

    // Check if dragging backward onto immediately preceding tile -> smooth undo
    if (this.path.length >= 2) {
      const prev = this.path[this.path.length - 2];
      if (prev.r === targetR && prev.c === targetC) {
        this.path.pop();
        this.moves++;
        this.hintTarget = null;
        this.sound.playUndo();
        this.syncPathVisuals();
        return true;
      }
    }

    // Check if target is already in path (cannot cross own line)
    const targetKey = pointKey(targetR, targetC);
    if (this.pathIndexMap.has(targetKey)) {
      if (showFeedback) {
        this.triggerMicroShake();
        this.sound.playWallBump();
      }
      return false;
    }

    // Check wall barrier
    const wallKey = makeWallKey(head.r, head.c, targetR, targetC);
    if (this.puzzle.walls.has(wallKey)) {
      if (showFeedback) {
        this.triggerMicroShake('Blocked by wall');
        this.sound.playWallBump();
      }
      return false;
    }

    // Check checkpoint ascending order & final tile constraint
    const totalTiles = this.puzzle.size * this.puzzle.size;
    const totalCps = this.puzzle.checkpoints.length;
    const expectedOrder = this.getNextExpectedCheckpointOrder();
    const targetCp = this.puzzle.checkpointMap.get(targetKey);

    if (targetCp) {
      if (targetCp.order !== expectedOrder) {
        if (showFeedback) {
          this.triggerMicroShake(`Visit ${expectedOrder} next`);
          this.sound.playWallBump();
        }
        return false;
      }
      if (targetCp.order === totalCps && this.path.length < totalTiles - 1) {
        if (showFeedback) {
          this.triggerMicroShake('Cover all tiles first');
          this.sound.playWallBump();
        }
        return false;
      }
    }

    // Valid step!
    this.path.push({ r: targetR, c: targetC });
    this.moves++;
    this.hintTarget = null;

    if (targetCp) {
      this.sound.playCheckpoint(targetCp.order);
    } else {
      this.sound.playTileConnect(this.path.length, totalTiles);
    }

    this.syncPathVisuals(targetKey, targetCp ? targetKey : undefined);

    // Check victory (100% of grid covered and ended on final checkpoint)
    if (this.path.length === totalTiles) {
      const lastCp = this.puzzle.checkpointMap.get(targetKey);
      if (lastCp && lastCp.order === totalCps) {
        this.handleVictory();
      }
    }
    return true;
  }

  private trySmartDragTo(targetR: number, targetC: number): void {
    if (this.path.length === 0 || this.solved) return;
    const head = this.path[this.path.length - 1];
    const dr = targetR - head.r;
    const dc = targetC - head.c;
    const dist = Math.abs(dr) + Math.abs(dc);

    if (dist === 0) return;
    if (dist === 1) {
      this.tryStepTo(targetR, targetC, true);
      return;
    }

    // Fast straight line skip across 1 intermediate tile
    if (dist === 2 && (dr === 0 || dc === 0)) {
      const midR = head.r + Math.sign(dr);
      const midC = head.c + Math.sign(dc);
      if (this.tryStepTo(midR, midC, false)) {
        this.tryStepTo(targetR, targetC, true);
      }
      return;
    }

    // Fast 1-step diagonal corner: bridge only if strictly one corner path is valid
    if (Math.abs(dr) === 1 && Math.abs(dc) === 1) {
      const optA = { r: head.r + dr, c: head.c };
      const optB = { r: head.r, c: head.c + dc };
      const validA = this.canBridgeCorner(head, optA, { r: targetR, c: targetC });
      const validB = this.canBridgeCorner(head, optB, { r: targetR, c: targetC });
      if (validA && !validB) {
        if (this.tryStepTo(optA.r, optA.c, false)) {
          this.tryStepTo(targetR, targetC, true);
        }
      } else if (validB && !validA) {
        if (this.tryStepTo(optB.r, optB.c, false)) {
          this.tryStepTo(targetR, targetC, true);
        }
      }
    }
  }

  private canBridgeCorner(from: Point, mid: Point, to: Point): boolean {
    if (this.puzzle.walls.has(makeWallKey(from.r, from.c, mid.r, mid.c))) return false;
    if (this.puzzle.walls.has(makeWallKey(mid.r, mid.c, to.r, to.c))) return false;
    const midKey = pointKey(mid.r, mid.c);
    if (this.pathIndexMap.has(midKey)) return false;

    const totalTiles = this.puzzle.size * this.puzzle.size;
    const totalCps = this.puzzle.checkpoints.length;
    let expected = this.getNextExpectedCheckpointOrder();

    const midCp = this.puzzle.checkpointMap.get(midKey);
    if (midCp) {
      if (midCp.order !== expected) return false;
      if (midCp.order === totalCps && this.path.length < totalTiles - 1) return false;
      expected++;
    }

    const toKey = pointKey(to.r, to.c);
    if (this.pathIndexMap.has(toKey)) return false;
    const toCp = this.puzzle.checkpointMap.get(toKey);
    if (toCp) {
      if (toCp.order !== expected) return false;
      if (toCp.order === totalCps && this.path.length + 1 < totalTiles - 1) return false;
    }
    return true;
  }

  private handleVictory(): void {
    this.solved = true;
    this.isDragging = false;
    this.activePointerId = null;
    this.sound.playVictory();

    // Trigger celebratory ripple wave across the path
    for (let i = 0; i < this.path.length; i++) {
      const p = this.path[i];
      const tile = this.tileEls[p.r][p.c];
      tile.style.setProperty('--wave-delay', `${i * 18}ms`);
      tile.classList.remove('tile-wave');
      void tile.offsetWidth;
      tile.classList.add('tile-wave');
    }

    // Persist stats & streak
    if (this.mode === 'daily') {
      const today = this.puzzle.dateKey;
      const alreadySolved = Boolean(this.save.dailyHistory[today]);
      if (!alreadySolved) {
        const yesterday = getPreviousUtcDateKey(today);
        if (this.save.lastDailySolvedDate === yesterday) {
          this.save.dailyStreak += 1;
        } else if (this.save.lastDailySolvedDate !== today) {
          this.save.dailyStreak = 1;
        }
        this.save.lastDailySolvedDate = today;
        this.save.dailyHistory[today] = {
          timeSec: Math.round(this.elapsedSec),
          moves: this.moves,
          gridSize: this.puzzle.size,
          themeId: this.puzzle.theme.id,
        };

        // Server verifies the path against the generated puzzle and awards
        // the streak authoritatively (per-Reddit-user, stored in Redis).
        void solveDailyOnServer({
          dateKey: today,
          timeSec: Math.round(this.elapsedSec),
          moves: this.moves,
          gridSize: this.puzzle.size,
          themeId: this.puzzle.theme.id,
          path: this.path.map((p) => ({ r: p.r, c: p.c })),
        }).then((authoritative) => {
          if (authoritative) {
            this.save = authoritative;
            this.updateStatsDisplay();
            this.vStreak.textContent = String(this.save.dailyStreak);
            if ([3, 7, 14, 21, 30, 50, 75, 100, 200, 365].includes(authoritative.dailyStreak)) {
              this.showToast(`🎉 ${authoritative.dailyStreak}-day streak milestone!`);
            }
          }
        });
      }
    } else {
      this.save.endlessSolved += 1;
    }

    this.save.activeRun = null;
    void persistSaveState(this.save);
    this.updateStatsDisplay();

    // Show victory modal after brief ripple celebration
    this.victoryDelayRemaining = 0.65;
  }

  private showVictoryModal(): void {
    this.screen = 'gameover';
    const { theme, size, mode, dateKey, checkpoints } = this.puzzle;
    this.victoryArt.innerHTML = checkpoints
      .map(
        (cp) => `
          <div class="victory-trail-item" title="${cp.order}. ${cp.objectLabel}">
            <span class="victory-trail-num tabular">${cp.order}</span>
            ${renderObjectSvg(cp.objectKey)}
          </div>
        `,
      )
      .join('');
    this.victoryModeTag.textContent =
      mode === 'daily'
        ? `${theme.emoji} Daily • ${dateKey}`
        : `${theme.emoji} Endless • ${size}×${size}`;
    this.victoryHeading.textContent = theme.name;
    this.victoryTagline.textContent = theme.victoryLine;
    this.vTime.textContent = this.formatTime(this.elapsedSec);
    this.vMoves.textContent = String(this.moves);
    this.vStreak.textContent = String(this.save.dailyStreak);

    this.emojiCardHeader.textContent =
      mode === 'daily'
        ? `${theme.emoji} Zuzeee • Daily • ${theme.name}`
        : `${theme.emoji} Zuzeee • Endless • ${theme.name}`;
    this.emojiCardSub.textContent =
      mode === 'daily'
        ? `${dateKey} • ${theme.subtitle}`
        : `${size}×${size} • ${theme.subtitle}`;
    this.emojiPreview.textContent = this.buildEmojiGrid();
    this.btnCopy.textContent = 'Copy result';
    this.btnNextPuzzle.textContent = mode === 'daily' ? 'Play Endless' : 'Next Puzzle';
    this.victoryOverlay.classList.remove('hidden');
  }

  private buildEmojiGrid(): string {
    const { size, checkpointMap, theme } = this.puzzle;
    const numEmoji = ['0️⃣', '1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣'];
    const fillSq = theme.tileEmoji || '🟨';

    const rows: string[] = [];
    for (let r = 0; r < size; r++) {
      let row = '';
      for (let c = 0; c < size; c++) {
        const cp = checkpointMap.get(pointKey(r, c));
        if (cp && cp.order <= 7) {
          row += numEmoji[cp.order];
        } else {
          row += fillSq;
        }
      }
      rows.push(row);
    }
    return rows.join('\n');
  }

  private buildShareText(): string {
    const { mode, dateKey, size, theme } = this.puzzle;
    const timeStr = this.formatTime(this.elapsedSec);
    if (mode === 'daily') {
      return [
        `${theme.emoji} Zuzeee • Daily • ${theme.name}`,
        `${dateKey} • ${theme.subtitle}`,
        `⏱ ${timeStr} • ${this.moves} moves • 🔥 ${this.save.dailyStreak}`,
        '',
        this.buildEmojiGrid(),
        '',
        theme.victoryLine,
      ].join('\n');
    }
    return [
      `${theme.emoji} Zuzeee • Endless • ${theme.name} (${size}×${size})`,
      theme.subtitle,
      `⏱ ${timeStr} • ${this.moves} moves`,
      '',
      this.buildEmojiGrid(),
    ].join('\n');
  }

  private async copyResultToClipboard(): Promise<void> {
    const text = this.buildShareText();
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        copied = await Promise.race([
          navigator.clipboard.writeText(text).then(() => true),
          new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 40)),
        ]);
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
      document.body.removeChild(ta);
    }

    this.btnCopy.textContent = copied ? 'Copied!' : 'Ready to share';
    this.showToast(copied ? 'Result copied to clipboard' : 'Result formatted');
    setTimeout(() => {
      this.btnCopy.textContent = 'Copy result';
    }, 1800);
  }

  /** Open the native share sheet with the spoiler-free result (falls back to clipboard). */
  private async shareResult(): Promise<void> {
    const text = this.buildShareText();
    try {
      await showShareSheet({
        title: 'Zuzeee',
        text,
        data: text,
      });
    } catch {
      await this.copyResultToClipboard();
    }
  }

  /** Deep-link to this post's comment thread so players can share results. */
  private async openDiscussion(): Promise<void> {
    const meta = await loadPostMeta();
    let url = meta?.permalink ?? null;
    if (!url && meta?.postId) {
      url = `https://www.reddit.com/comments/${meta.postId.replace(/^t3_/, '')}`;
    }
    if (url && url.startsWith('/')) {
      url = `https://www.reddit.com${url}`;
    }
    if (url) {
      try {
        navigateTo(url);
      } catch {
        window.open(url, '_blank');
      }
    } else {
      this.showToast('Comments open in the Reddit app');
    }
  }

  private triggerMicroShake(message?: string): void {
    this.boardFrame.classList.remove('shake');
    void this.boardFrame.offsetWidth;
    this.boardFrame.classList.add('shake');
    if (message) {
      this.showToast(message);
    }
  }

  private showToast(message: string): void {
    this.toastBanner.textContent = message;
    this.toastBanner.classList.add('visible');
    if (this.toastTimeout !== null) clearTimeout(this.toastTimeout);
    this.toastTimeout = window.setTimeout(() => {
      this.toastBanner.classList.remove('visible');
    }, 1600);
  }

  private undoStep(): void {
    if (this.solved || this.path.length <= 1) return;
    this.path.pop();
    this.moves++;
    this.hintTarget = null;
    this.sound.playUndo();
    this.syncPathVisuals();
  }

  private restartBoard(): void {
    this.sound.playUiClick();
    this.resetRunState();
    this.screen = 'playing';
    this.renderBoard();
    this.syncPathVisuals();
    this.updateStatsDisplay();
  }

  private triggerHint(): void {
    if (this.solved) return;
    this.sound.playUiClick();
    const suggestion = getSmartHint(this.puzzle, this.path);
    this.hintsUsed++;
    if (suggestion.type === 'step') {
      this.hintTarget = {
        r: suggestion.target.r,
        c: suggestion.target.c,
        isBacktrack: false,
      };
      this.showToast('Next step highlighted');
    } else {
      this.hintTarget = {
        r: suggestion.target.r,
        c: suggestion.target.c,
        isBacktrack: true,
      };
      this.showToast('Tap highlighted tile to backtrack');
    }
    this.syncPathVisuals();
  }

  private getTileFromClientPoint(clientX: number, clientY: number): Point | null {
    const rect = this.boardGrid.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return null;
    }
    const size = this.puzzle.size;
    const c = Math.min(size - 1, Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * size)));
    const r = Math.min(size - 1, Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * size)));
    return { r, c };
  }

  private setupListeners(): void {
    // Pointer interactions on the puzzle board
    this.boardGrid.addEventListener('pointerdown', (e) => {
      if (this.screen !== 'playing' || this.solved) return;
      this.sound.unlock();
      const pt = this.getTileFromClientPoint(e.clientX, e.clientY);
      if (!pt) return;

      this.isDragging = true;
      this.activePointerId = e.pointerId;
      try {
        this.boardGrid.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if unsupported
      }

      const key = pointKey(pt.r, pt.c);
      const existingIdx = this.pathIndexMap.get(key);

      if (existingIdx !== undefined) {
        if (existingIdx < this.path.length - 1) {
          // Clicking/tapping an earlier tile trims the path back to it
          this.path = this.path.slice(0, existingIdx + 1);
          this.moves++;
          this.hintTarget = null;
          this.sound.playUndo();
          this.syncPathVisuals();
        }
      } else {
        // If clicked adjacent to head, step straight into it
        this.tryStepTo(pt.r, pt.c, true);
      }
    });

    this.boardGrid.addEventListener('pointermove', (e) => {
      if (!this.isDragging || this.activePointerId !== e.pointerId) return;
      if (this.screen !== 'playing' || this.solved) return;
      const pt = this.getTileFromClientPoint(e.clientX, e.clientY);
      if (!pt) return;
      this.trySmartDragTo(pt.r, pt.c);
    });

    const endDrag = (e: PointerEvent) => {
      if (this.activePointerId === e.pointerId) {
        this.isDragging = false;
        this.activePointerId = null;
      }
    };
    this.boardGrid.addEventListener('pointerup', endDrag);
    this.boardGrid.addEventListener('pointercancel', endDrag);

    // Keyboard controls (Arrows / WASD / Undo / Hint / Restart)
    window.addEventListener('keydown', (e) => {
      if (this.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.startPlay();
        return;
      }
      if (!this.rulesOverlay.classList.contains('hidden')) {
        if (e.key === 'Escape') this.rulesOverlay.classList.add('hidden');
        return;
      }
      if (this.screen !== 'playing' || this.solved) return;

      this.sound.unlock();
      const head = this.path[this.path.length - 1];
      if (!head) return;

      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        this.tryStepTo(head.r - 1, head.c, true);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        this.tryStepTo(head.r + 1, head.c, true);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        this.tryStepTo(head.r, head.c - 1, true);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        this.tryStepTo(head.r, head.c + 1, true);
      } else if (e.key === 'Backspace' || e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        this.undoStep();
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        this.triggerHint();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        this.restartBoard();
      }
    });

    // Top bar & bottom bar buttons
    this.btnStart.addEventListener('click', () => this.startPlay());
    this.btnTitleRules.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.rulesOverlay.classList.remove('hidden');
    });

    this.btnModeDaily.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.titleOverlay.classList.add('hidden');
      this.screen = 'playing';
      this.loadDailyPuzzle(true);
      if (this.solved) {
        this.showVictoryModal();
      }
    });

    this.btnModeEndless.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.titleOverlay.classList.add('hidden');
      this.screen = 'playing';
      this.loadEndlessPuzzle(this.endlessSize);
    });

    for (const btn of this.sizeBtns) {
      btn.addEventListener('click', () => {
        this.sound.unlock();
        this.sound.playUiClick();
        const size = Number(btn.dataset.size) as GridSize;
        this.titleOverlay.classList.add('hidden');
        this.screen = 'playing';
        this.loadEndlessPuzzle(size);
      });
    }

    this.btnSound.addEventListener('click', () => {
      this.sound.unlock();
      this.save.soundEnabled = !this.save.soundEnabled;
      this.sound.setMuted(!this.save.soundEnabled);
      this.updateSoundButton();
      if (this.save.soundEnabled) this.sound.playUiClick();
      void persistSaveState(this.save);
    });

    this.btnRules.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.rulesOverlay.classList.remove('hidden');
    });

    this.btnCloseRules.addEventListener('click', () => {
      this.sound.playUiClick();
      this.rulesOverlay.classList.add('hidden');
    });

    this.rulesOverlay.addEventListener('click', (e) => {
      if (e.target === this.rulesOverlay) {
        this.rulesOverlay.classList.add('hidden');
      }
    });

    this.btnUndo.addEventListener('click', () => {
      this.sound.unlock();
      this.undoStep();
    });

    this.btnHint.addEventListener('click', () => {
      this.sound.unlock();
      this.triggerHint();
    });

    this.btnRestart.addEventListener('click', () => {
      this.sound.unlock();
      this.restartBoard();
    });

    this.btnCopy.addEventListener('click', () => {
      this.sound.playUiClick();
      void this.copyResultToClipboard();
    });

    this.btnShare.addEventListener('click', () => {
      this.sound.playUiClick();
      void this.shareResult();
    });

    this.btnDiscuss.addEventListener('click', () => {
      this.sound.playUiClick();
      void this.openDiscussion();
    });

    this.btnNextPuzzle.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.victoryOverlay.classList.add('hidden');
      this.screen = 'playing';
      this.loadEndlessPuzzle(this.endlessSize);
    });

    this.btnCloseVictory.addEventListener('click', () => {
      this.sound.playUiClick();
      this.victoryOverlay.classList.add('hidden');
      this.screen = 'playing';
    });

    this.victoryOverlay.addEventListener('click', (e) => {
      if (e.target === this.victoryOverlay) {
        this.victoryOverlay.classList.add('hidden');
        this.screen = 'playing';
      }
    });
  }

  private startPlay(): void {
    this.sound.unlock();
    this.sound.playUiClick();
    this.titleOverlay.classList.add('hidden');
    if (this.solved) {
      this.showVictoryModal();
    } else {
      this.screen = 'playing';
    }
  }

  private updateSoundButton(): void {
    if (this.save.soundEnabled) {
      this.btnSound.innerHTML = `
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M11 5L6 9H3v6h3l5 4V5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
          <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </svg>
      `;
    } else {
      this.btnSound.innerHTML = `
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M11 5L6 9H3v6h3l5 4V5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
          <path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </svg>
      `;
    }
  }

  private setupResizeObserver(): void {
    const updateBoardDimensions = () => {
      const w = this.boardStage.clientWidth;
      const h = this.boardStage.clientHeight;
      if (w <= 0 || h <= 0) return;
      const side = Math.max(210, Math.floor(Math.min(w - 6, h - 6, 500)));
      this.boardFrame.style.width = `${side}px`;
      this.boardFrame.style.height = `${side}px`;
    };

    updateBoardDimensions();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => updateBoardDimensions());
      ro.observe(this.boardStage);
    }
    window.addEventListener('resize', updateBoardDimensions);
  }

  private formatTime(sec: number): string {
    const s = Math.max(0, Math.floor(sec));
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    return `${mins}:${String(rem).padStart(2, '0')}`;
  }

  private updateStatsDisplay(): void {
    const total = this.puzzle.size * this.puzzle.size;
    this.statTimer.textContent = this.formatTime(this.elapsedSec);
    this.statMoves.textContent = `${this.moves} ${this.moves === 1 ? 'move' : 'moves'}`;
    this.statStreak.textContent = String(this.save.dailyStreak);
    this.statProgress.textContent = `${this.path.length} / ${total}`;
  }

  private stepSimulation(dt: number): void {
    if (this.paused) return;

    if (this.victoryDelayRemaining > 0) {
      this.victoryDelayRemaining -= dt;
      if (this.victoryDelayRemaining <= 0) {
        this.victoryDelayRemaining = 0;
        this.showVictoryModal();
      }
    }

    if (
      this.screen === 'playing' &&
      !this.solved &&
      this.rulesOverlay.classList.contains('hidden')
    ) {
      this.elapsedSec += dt;
      this.timerAccum += dt;
      if (this.timerAccum >= 0.25) {
        this.timerAccum = 0;
        this.statTimer.textContent = this.formatTime(this.elapsedSec);
      }
    }
  }

  private loop(ts: number): void {
    const dt = Math.min(0.1, Math.max(0, (ts - this.lastRafTime) / 1000));
    this.lastRafTime = ts;
    this.stepSimulation(dt);
    requestAnimationFrame((nextTs) => this.loop(nextTs));
  }

  private exposeWindowHandle(): void {
    const self = this;
    window.game = {
      get state() {
        const head = self.path[self.path.length - 1] ?? { r: 0, c: 0 };
        const totalTiles = self.puzzle.size * self.puzzle.size;
        return {
          screen: self.screen,
          score: self.solved ? 100 : Math.round((self.path.length / totalTiles) * 100),
          lives: 1,
          player: {
            r: head.r,
            c: head.c,
            pathLength: self.path.length,
            totalTiles,
            nextCheckpoint: self.getNextExpectedCheckpointOrder(),
          },
          mode: self.mode,
          size: self.puzzle.size,
          theme: self.puzzle.theme.name,
          elapsedSec: Math.floor(self.elapsedSec),
          moves: self.moves,
          streak: self.save.dailyStreak,
          solved: self.solved,
        };
      },
      sim(seconds: number) {
        const steps = Math.max(1, Math.ceil(seconds / 0.05));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          self.stepSimulation(dt);
        }
      },
      pause() {
        self.paused = true;
      },
      resume() {
        self.paused = false;
      },
      solveOneStep() {
        if (self.solved || self.screen !== 'playing') return false;
        const hint = getSmartHint(self.puzzle, self.path);
        if (hint.type === 'step') {
          return self.tryStepTo(hint.target.r, hint.target.c, true);
        }
        self.path = self.path.slice(0, hint.trimIndex + 1);
        self.syncPathVisuals();
        return true;
      },
      stepTo(r: number, c: number) {
        return self.tryStepTo(r, c, true);
      },
      getSolution() {
        return self.puzzle.solution.map((p) => ({ r: p.r, c: p.c }));
      },
    };
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const app = new ZuzeeeGame();
  void app.init();
});
