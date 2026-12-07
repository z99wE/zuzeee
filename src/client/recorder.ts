// Demo recorder: drives a human-paced playthrough when the page is loaded
// with ?record=1. Used only by the frame-capture tooling to produce the demo
// video — the game itself is unchanged in normal play.

import { GameHandle } from '../shared/types';

interface WindowWithRecorder extends Window {
  __recording?: boolean;
  __recordFrame?: (t: number) => void;
  __ready?: boolean;
}

export function installRecorder(getGame: () => GameHandle | undefined): void {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('record')) return;

  const win = window as WindowWithRecorder;
  win.__recording = true;

  let started = false;
  let nextAt = 0;
  let stepCount = 0;
  let lastCheckpoint = 1;
  let didMistake = false;
  let didHint = false;

  win.__recordFrame = (t: number) => {
    const game = getGame();
    if (!game) return;
    const st = game.state;

    // Hold on the title card for a beat, then press start like a player would.
    if (!started) {
      if (t >= 1.6) {
        started = true;
        nextAt = t + 1.1;
        document.getElementById('btn-start')?.click();
      }
      return;
    }

    if (st.solved || st.screen !== 'playing') return; // hold the victory card
    if (t < nextAt) return;

    // Pause to "look at the board" each time a new checkpoint becomes next.
    if (st.player.nextCheckpoint !== lastCheckpoint) {
      lastCheckpoint = st.player.nextCheckpoint;
      nextAt = t + 0.9 + Math.random() * 0.9;
      return;
    }

    // One deliberate wrong move early on: a wall bump / wrong-order shake,
    // followed by a backtrack — the most human thing a player does.
    if (!didMistake && stepCount === 4) {
      didMistake = true;
      const sol = game.getSolution();
      const next = sol[Math.min(stepCount + 1, sol.length - 1)];
      const head = st.player;
      const candidates = [
        { r: head.r + 1, c: head.c },
        { r: head.r - 1, c: head.c },
        { r: head.r, c: head.c + 1 },
        { r: head.r, c: head.c - 1 },
      ].filter((o) => !(o.r === next.r && o.c === next.c));
      const wrong = candidates[Math.floor(Math.random() * candidates.length)];
      game.stepTo(wrong.r, wrong.c);
      nextAt = t + 0.5 + Math.random() * 0.35;
      return;
    }

    game.solveOneStep();
    stepCount++;

    // Once mid-run, use the hint button like a real player would.
    if (!didHint && stepCount === 14) {
      didHint = true;
      document.getElementById('btn-hint')?.click();
      nextAt = t + 1.2 + Math.random() * 0.5; // read the highlight before moving
      return;
    }

    // Human step cadence: mostly quick, occasional hesitation.
    const roll = Math.random();
    nextAt = t + (roll < 0.12 ? 0.85 + Math.random() * 0.8 : 0.22 + Math.random() * 0.32);
  };
}
