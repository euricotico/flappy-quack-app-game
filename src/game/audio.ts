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

  // Reusable formant-synthesized duck quack for expressive multi-duck celebration choruses
  private scheduleDuckQuack(
    ctx: AudioContext,
    dest: AudioNode,
    startTime: number,
    baseFreq: number,
    peakFreq: number,
    formantFreq: number,
    duration = 0.13,
    volume = 0.22
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(peakFreq, startTime + duration * 0.36);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.92, startTime + duration);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(formantFreq * 0.85, startTime);
    filter.frequency.exponentialRampToValueAtTime(formantFreq * 1.32, startTime + duration * 0.4);
    filter.frequency.exponentialRampToValueAtTime(formantFreq * 0.72, startTime + duration);
    filter.Q.value = 2.6;

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration + 0.01);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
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

  // Joyful duck-flock celebration for collecting a Specialty Badge (extra festive chorus when newly unlocked!)
  public playSpecialtyCelebration(isNewSpecialty = true): void {
    this.runWithContext((ctx, dest) => {
      const now = ctx.currentTime;

      // Cheerful flock of ducklings quacking in ascending celebration
      const quacks = isNewSpecialty
        ? [
            { delay: 0.0, base: 330, peak: 500, formant: 1200, dur: 0.11, vol: 0.23 },
            { delay: 0.11, base: 380, peak: 575, formant: 1380, dur: 0.11, vol: 0.24 },
            { delay: 0.23, base: 430, peak: 660, formant: 1550, dur: 0.15, vol: 0.27 },
            { delay: 0.31, base: 310, peak: 470, formant: 1120, dur: 0.13, vol: 0.18 },
          ]
        : [
            { delay: 0.0, base: 350, peak: 530, formant: 1250, dur: 0.11, vol: 0.2 },
            { delay: 0.12, base: 410, peak: 620, formant: 1450, dur: 0.13, vol: 0.22 },
          ];

      for (const q of quacks) {
        this.scheduleDuckQuack(ctx, dest, now + q.delay, q.base, q.peak, q.formant, q.dur, q.vol);
      }

      // Bright celebratory sparkle arpeggio layered under the quack chorus
      const notes = isNewSpecialty
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
        : [659.25, 783.99, 1046.5];

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + 0.04 + idx * 0.075;

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.16, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);

        osc.connect(gain);
        gain.connect(dest);
        osc.start(start);
        osc.stop(start + 0.3);
      });
    });
  }

  // Grand multi-duck flock chorus + triumphant golden chord fanfare for earning Insígnia de Excelência
  public playExcellenceCelebration(): void {
    this.runWithContext((ctx, dest) => {
      const now = ctx.currentTime;

      // Full flock of 6 joyful ducks (ducklings + adult ducks) celebrating together
      const flockQuacks = [
        { delay: 0.0, base: 320, peak: 490, formant: 1180, dur: 0.11, vol: 0.22 },
        { delay: 0.1, base: 400, peak: 610, formant: 1420, dur: 0.11, vol: 0.22 },
        { delay: 0.19, base: 275, peak: 420, formant: 1020, dur: 0.13, vol: 0.2 },
        { delay: 0.3, base: 365, peak: 560, formant: 1350, dur: 0.11, vol: 0.23 },
        { delay: 0.41, base: 445, peak: 690, formant: 1620, dur: 0.16, vol: 0.26 },
        { delay: 0.48, base: 340, peak: 530, formant: 1260, dur: 0.16, vol: 0.21 },
      ];

      for (const q of flockQuacks) {
        this.scheduleDuckQuack(ctx, dest, now + q.delay, q.base, q.peak, q.formant, q.dur, q.vol);
      }

      // Heroic ascending fanfare melody
      const melody = [523.25, 659.25, 783.99, 1046.5];
      melody.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.085;

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.18, start + 0.016);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.32);

        osc.connect(gain);
        gain.connect(dest);
        osc.start(start);
        osc.stop(start + 0.34);
      });

      // Warm sustained triumphant C-major final chord shimmer
      const chordStart = now + 0.36;
      const chordFreqs = [523.25, 659.25, 783.99, 1046.5];
      for (const freq of chordFreqs) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, chordStart);

        gain.gain.setValueAtTime(0.001, chordStart);
        gain.gain.linearRampToValueAtTime(0.11, chordStart + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, chordStart + 0.62);

        osc.connect(gain);
        gain.connect(dest);
        osc.start(chordStart);
        osc.stop(chordStart + 0.65);
      }
    });
  }

  // Expressive hurt duckling "quaaaack..." with subtle pain quaver when hitting the ground
  private scheduleHurtQuack(ctx: AudioContext, dest: AudioNode, startTime: number): void {
    const quackOsc = ctx.createOscillator();
    const vibrato = ctx.createOscillator();
    const vibratoGain = ctx.createGain();
    const quackFilter = ctx.createBiquadFilter();
    const quackGain = ctx.createGain();

    quackOsc.type = 'sawtooth';
    quackOsc.frequency.setValueAtTime(510, startTime);
    quackOsc.frequency.exponentialRampToValueAtTime(390, startTime + 0.08);
    quackOsc.frequency.exponentialRampToValueAtTime(205, startTime + 0.28);

    // Subtle comical wobble/quaver for a "hurt duck" feeling
    vibrato.type = 'sine';
    vibrato.frequency.setValueAtTime(28, startTime);
    vibratoGain.gain.setValueAtTime(16, startTime);
    vibrato.connect(vibratoGain);
    vibratoGain.connect(quackOsc.frequency);

    quackFilter.type = 'bandpass';
    quackFilter.frequency.setValueAtTime(1600, startTime);
    quackFilter.frequency.exponentialRampToValueAtTime(1180, startTime + 0.09);
    quackFilter.frequency.exponentialRampToValueAtTime(560, startTime + 0.28);
    quackFilter.Q.value = 3.0;

    quackGain.gain.setValueAtTime(0.001, startTime);
    quackGain.gain.linearRampToValueAtTime(0.28, startTime + 0.02);
    quackGain.gain.setValueAtTime(0.25, startTime + 0.11);
    quackGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.3);

    quackOsc.connect(quackFilter);
    quackFilter.connect(quackGain);
    quackGain.connect(dest);

    vibrato.start(startTime);
    quackOsc.start(startTime);
    vibrato.stop(startTime + 0.31);
    quackOsc.stop(startTime + 0.31);
  }

  // Impact bonk (+ falling whistle when hitting a pipe in mid-air; ground hit immediately plays thud + hurt quack)
  public playHit(hitGroundDirectly = false): void {
    this.runWithContext((ctx, dest) => {
      const now = ctx.currentTime;

      // 1. Crisp cartoon "bonk" impact thump
      const bonkOsc = ctx.createOscillator();
      const bonkGain = ctx.createGain();
      bonkOsc.type = 'triangle';
      bonkOsc.frequency.setValueAtTime(245, now);
      bonkOsc.frequency.exponentialRampToValueAtTime(62, now + 0.13);

      bonkGain.gain.setValueAtTime(0.001, now);
      bonkGain.gain.linearRampToValueAtTime(0.3, now + 0.008);
      bonkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      bonkOsc.connect(bonkGain);
      bonkGain.connect(dest);
      bonkOsc.start(now);
      bonkOsc.stop(now + 0.16);

      // Percussive slap burst on collision
      const bufferSize = Math.floor(ctx.sampleRate * 0.085);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'lowpass';
      noiseFilter.frequency.setValueAtTime(1200, now);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.22, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(dest);
      noise.start(now);

      // 2. If knocked in mid-air: falling whistle (hurt quack plays upon hitting the ground).
      //    If hit the ground directly: immediate ground thud + hurt quack!
      if (!hitGroundDirectly) {
        const fallStart = now + 0.07;
        const fallOsc = ctx.createOscillator();
        const fallGain = ctx.createGain();

        fallOsc.type = 'sine';
        fallOsc.frequency.setValueAtTime(760, fallStart);
        fallOsc.frequency.exponentialRampToValueAtTime(195, fallStart + 0.34);

        fallGain.gain.setValueAtTime(0.001, fallStart);
        fallGain.gain.linearRampToValueAtTime(0.14, fallStart + 0.025);
        fallGain.gain.exponentialRampToValueAtTime(0.001, fallStart + 0.36);

        fallOsc.connect(fallGain);
        fallGain.connect(dest);
        fallOsc.start(fallStart);
        fallOsc.stop(fallStart + 0.38);
      } else {
        this.scheduleGroundThud(ctx, dest, now + 0.015);
        this.scheduleHurtQuack(ctx, dest, now + 0.045);
      }
    });
  }

  private scheduleGroundThud(ctx: AudioContext, dest: AudioNode, startTime: number): void {
    const thudOsc = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thudOsc.type = 'sine';
    thudOsc.frequency.setValueAtTime(145, startTime);
    thudOsc.frequency.exponentialRampToValueAtTime(42, startTime + 0.12);

    thudGain.gain.setValueAtTime(0.001, startTime);
    thudGain.gain.linearRampToValueAtTime(0.26, startTime + 0.008);
    thudGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.14);

    thudOsc.connect(thudGain);
    thudGain.connect(dest);
    thudOsc.start(startTime);
    thudOsc.stop(startTime + 0.15);

    const bufferSize = Math.floor(ctx.sampleRate * 0.07);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, startTime);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.16, startTime);
    nGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.075);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(dest);
    noise.start(startTime);
  }

  // Earthy ground landing thud followed immediately by the duckling's hurt quack
  public playGroundThud(): void {
    this.runWithContext((ctx, dest) => {
      const now = ctx.currentTime;
      this.scheduleGroundThud(ctx, dest, now);
      this.scheduleHurtQuack(ctx, dest, now + 0.03);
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
