// Bulletproof Web Audio API synthesized sound engine for Patinho Voador

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted: boolean = false;

  constructor() {
    if (typeof localStorage === 'undefined') return;
    try {
      const saved =
        localStorage.getItem('patinho_voador_muted') ??
        localStorage.getItem('sapinho_voador_muted');
      if (saved === 'true') {
        this.muted = true;
      }
    } catch {
      // Ignore storage access errors
    }
  }

  private getOrCreateContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.getOrCreateContext();
    if (!ctx) return;

    if (ctx.state !== 'running') {
      ctx.resume().catch(() => {});
    }

    try {
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
    } catch {
      // Ignore unlock errors
    }
  }

  private runWithContext(playFn: (ctx: AudioContext, dest: AudioNode) => void): void {
    if (this.muted) return;
    const ctx = this.getOrCreateContext();
    if (!ctx || !this.masterGain) return;
    const dest = this.masterGain;

    if (ctx.state === 'running') {
      playFn(ctx, dest);
      return;
    }

    ctx
      .resume()
      .then(() => {
        if (!this.muted && ctx.state === 'running') {
          playFn(ctx, dest);
        }
      })
      .catch(() => {});
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('patinho_voador_muted', String(muted));
      } catch {
        // Ignore storage errors
      }
    }
    if (!muted) {
      this.unlock();
    }
  }

  public toggleMute(): boolean {
    const nextMuted = !this.muted;
    this.setMuted(nextMuted);
    if (!nextMuted) {
      this.playJump();
    }
    return nextMuted;
  }

  // Cheerful, gentle synthesized duckling "quack-flap" sound for mobile & desktop speakers
  public playJump(): void {
    this.runWithContext((ctx, dest) => {
      const now = ctx.currentTime;

      // Soft duckling vocal quack formant (bandpass-filtered sawtooth)
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.045);
      osc.frequency.exponentialRampToValueAtTime(360, now + 0.11);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1150, now);
      filter.frequency.exponentialRampToValueAtTime(1750, now + 0.05);
      filter.frequency.exponentialRampToValueAtTime(980, now + 0.11);
      filter.Q.value = 2.4;

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.13);

      // Gentle wing-whoosh lift tone so rapid taps feel snappy and light
      const lift = ctx.createOscillator();
      const liftGain = ctx.createGain();
      lift.type = 'triangle';
      lift.frequency.setValueAtTime(290, now);
      lift.frequency.exponentialRampToValueAtTime(580, now + 0.08);

      liftGain.gain.setValueAtTime(0.001, now);
      liftGain.gain.linearRampToValueAtTime(0.11, now + 0.012);
      liftGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      lift.connect(liftGain);
      liftGain.connect(dest);
      lift.start(now);
      lift.stop(now + 0.095);
    });
  }

  public playScore(): void {
    this.runWithContext((ctx, dest) => {
      const now = ctx.currentTime;
      const notes = [880, 1174.66];

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.07;

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.18, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.2);

        osc.connect(gain);
        gain.connect(dest);

        osc.start(start);
        osc.stop(start + 0.22);
      });
    });
  }

  // Triumphant brassy/bright Pathfinder fanfare for the Desbravadores Easter Egg
  public playEasterEgg(): void {
    this.runWithContext((ctx, dest) => {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.065;

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.18, start + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);

        osc.connect(gain);
        gain.connect(dest);

        osc.start(start);
        osc.stop(start + 0.3);
      });
    });
  }

  public playHit(): void {
    this.runWithContext((ctx, dest) => {
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(185, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.18);

      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.23);

      const bufferSize = Math.floor(ctx.sampleRate * 0.08);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'lowpass';
      noiseFilter.frequency.setValueAtTime(950, now);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.18, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(dest);
      noise.start(now);
    });
  }

  public playStageClear(): void {
    this.runWithContext((ctx, dest) => {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.08;

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.19, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.32);

        osc.connect(gain);
        gain.connect(dest);

        osc.start(start);
        osc.stop(start + 0.34);
      });
    });
  }

  public playNewRecord(): void {
    this.runWithContext((ctx, dest) => {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.07;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.16, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);

        osc.connect(gain);
        gain.connect(dest);

        osc.start(start);
        osc.stop(start + 0.26);
      });
    });
  }
}

export const soundEngine = new SoundEngine();
