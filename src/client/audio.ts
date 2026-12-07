// 100% procedural Web Audio API sound effects and warm ambient loop

const PENTATONIC_RATIOS = [
  1,
  9 / 8,
  5 / 4,
  3 / 2,
  5 / 3,
  2,
  9 / 4,
  5 / 2,
  3,
  10 / 3,
  4,
];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private muted = false;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicPlaying = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, now, 0.03);
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.08;
      this.musicGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.musicPlaying) {
      this.startAmbientLoop();
    }
  }

  private startAmbientLoop(): void {
    if (this.musicPlaying || !this.ctx) return;
    this.musicPlaying = true;
    // Warm cozy felt-marimba chord progression (Fmaj7 - Dm9 - Bbmaj7 - C6)
    const chords = [
      [174.61, 220.0, 261.63, 329.63],
      [146.83, 220.0, 261.63, 329.63],
      [233.08, 293.66, 349.23, 440.0],
      [196.0, 261.63, 329.63, 440.0],
    ];

    const playNextBeat = () => {
      if (!this.musicPlaying) return;
      if (this.ctx && this.musicGain && !this.muted && this.ctx.state === 'running') {
        const now = this.ctx.currentTime;
        const chordIdx = Math.floor(this.musicStep / 4) % chords.length;
        const noteInChord = this.musicStep % 4;
        const freq = chords[chordIdx][noteInChord];

        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const env = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(680, now);

        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.22, now + 0.08);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);

        osc.connect(filter);
        filter.connect(env);
        env.connect(this.musicGain);

        osc.start(now);
        osc.stop(now + 1.5);
      }
      this.musicStep++;
      this.musicTimer = window.setTimeout(playNextBeat, 780);
    };

    this.musicTimer = window.setTimeout(playNextBeat, 350);
  }

  public stopAmbientLoop(): void {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public playTileConnect(chainLength: number, totalTiles: number): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume();

    const now = this.ctx.currentTime;
    const progress = Math.min(1, Math.max(0, (chainLength - 1) / Math.max(1, totalTiles - 1)));
    const scaleIdx = Math.min(
      PENTATONIC_RATIOS.length - 1,
      Math.floor(progress * PENTATONIC_RATIOS.length),
    );
    const baseFreq = 392 * PENTATONIC_RATIOS[scaleIdx]; // Starts at G4, rises warmly

    // Wooden marimba body (fundamental sine + gentle 4x harmonic attack)
    const osc = this.ctx.createOscillator();
    const harm = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const harmEnv = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);

    harm.type = 'triangle';
    harm.frequency.setValueAtTime(baseFreq * 3.98, now);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.18, now + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    harmEnv.gain.setValueAtTime(0.001, now);
    harmEnv.gain.linearRampToValueAtTime(0.06, now + 0.003);
    harmEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

    osc.connect(env);
    harm.connect(harmEnv);
    env.connect(this.masterGain);
    harmEnv.connect(this.masterGain);

    osc.start(now);
    harm.start(now);
    osc.stop(now + 0.18);
    harm.stop(now + 0.06);
  }

  public playUndo(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(250, now + 0.075);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.11, now + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playCheckpoint(order: number): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const base = 523.25 * Math.pow(1.06, Math.min(order, 8)); // C5 rising gently

    [1, 1.5].forEach((ratio, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.045;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * ratio, t);

      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(idx === 0 ? 0.18 : 0.12, t + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);

      osc.connect(env);
      env.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  public playWallBump(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.09);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, now);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.22, now + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playVictory(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66]; // C5 E5 G5 B5 D6 (warm maj9)

    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.075;
      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const env = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 2, t);

      const overGain = this.ctx.createGain();
      overGain.gain.value = 0.25;

      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.16, t + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);

      osc.connect(env);
      overtone.connect(overGain);
      overGain.connect(env);
      env.connect(this.masterGain);

      osc.start(t);
      overtone.start(t);
      osc.stop(t + 1.0);
      overtone.stop(t + 1.0);
    });
  }

  public playUiClick(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.03);
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.08, now + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }
}
