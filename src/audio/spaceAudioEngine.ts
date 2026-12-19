/**
 * 100% Pure-Code Procedural Deep-Space Cinema & Atomic Cannon Web Audio Synthesizer (§09).
 * ZERO external MP3/WAV audio assets — every pad, reactor hum, mechanical iris servo,
 * detonation transient, and plasma beam roar is synthesized live via Web Audio API.
 */
export class SpaceAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private reactorGain: GainNode | null = null;
  private padFilter: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private initialized = false;
  private enabled = true;
  private unlocked = false;
  private onStateChange?: (active: boolean) => void;

  public setStateListener(fn: (active: boolean) => void): void {
    this.onStateChange = fn;
  }

  public getAudioStream(): MediaStream | null {
    if (!this.ctx || !this.compressor) return null;
    if (!this.streamDest) {
      this.streamDest = this.ctx.createMediaStreamDestination();
      this.compressor.connect(this.streamDest);
    }
    return this.streamDest.stream;
  }

  public isAudioActive(): boolean {
    return this.enabled && this.unlocked;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * Unlocks and starts the Web Audio graph on the first user gesture (pointer/click/key).
   * Safe to call repeatedly; awaits ctx.resume() cleanly so scheduled sounds never drop.
   */
  public async ensureUnlocked(): Promise<boolean> {
    if (!this.enabled) return false;
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return false;

      if (!this.ctx) {
        this.ctx = new AudioCtor();
        this.buildAudioGraph(this.ctx);
      }

      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }

      const wasUnlocked = this.unlocked;
      this.unlocked = this.ctx.state === 'running';
      if (this.unlocked && !wasUnlocked) {
        this.applyMasterGain();
        this.onStateChange?.(this.isAudioActive());
      }
      return this.unlocked;
    } catch {
      return false;
    }
  }

  public async toggleSound(): Promise<boolean> {
    if (!this.unlocked) {
      this.enabled = true;
      const ok = await this.ensureUnlocked();
      if (ok) {
        this.applyMasterGain();
        this.playUiClick('confirm');
      }
      this.onStateChange?.(this.isAudioActive());
      return this.isAudioActive();
    }

    this.enabled = !this.enabled;
    this.applyMasterGain();
    if (this.enabled) {
      this.playUiClick('confirm');
    }
    this.onStateChange?.(this.isAudioActive());
    return this.isAudioActive();
  }

  private applyMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = this.enabled && this.unlocked ? 0.78 : 0.0001;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.08);
  }

  private buildAudioGraph(ctx: AudioContext): void {
    if (this.initialized) return;
    this.initialized = true;

    // Master dynamics compressor prevents clipping even when Atomic Cannon blasts over ambient score!
    const comp = ctx.createDynamicsCompressor();
    this.compressor = comp;
    comp.threshold.setValueAtTime(-12, ctx.currentTime);
    comp.knee.setValueAtTime(16, ctx.currentTime);
    comp.ratio.setValueAtTime(6, ctx.currentTime);
    comp.attack.setValueAtTime(0.004, ctx.currentTime);
    comp.release.setValueAtTime(0.22, ctx.currentTime);
    comp.connect(ctx.destination);

    this.masterGain = ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.masterGain.connect(comp);

    // Pre-generate 4-second stereo pink-ish noise buffer shared by ambient reactor & Atomic Cannon
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * 4.0);
    this.noiseBuffer = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const out = this.noiseBuffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
    }

    // --- Layer 1: Solemn Deep-Space Orchestral Pad (D2-A2-D3-E3-A3 Interstellar-inspired harmonic drone) ---
    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.setValueAtTime(0.24, ctx.currentTime);

    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.setValueAtTime(340, ctx.currentTime);
    this.padFilter.Q.setValueAtTime(1.4, ctx.currentTime);

    // Slow breathing filter LFO (0.055 Hz -> solemn 18-second cosmic swell)
    const padLfo = ctx.createOscillator();
    const padLfoGain = ctx.createGain();
    padLfo.type = 'sine';
    padLfo.frequency.setValueAtTime(0.055, ctx.currentTime);
    padLfoGain.gain.setValueAtTime(120, ctx.currentTime);
    padLfo.connect(padLfoGain);
    padLfoGain.connect(this.padFilter.frequency);
    padLfo.start();

    this.padFilter.connect(this.ambientGain);
    this.ambientGain.connect(this.masterGain);

    // Audible cleanly on BOTH laptop speakers (73 Hz–440 Hz) and headphones!
    const padVoices: Array<{ freq: number; detune: number; type: OscillatorType; gain: number }> = [
      { freq: 73.42, detune: -4, type: 'triangle', gain: 0.30 }, // D2 solemn foundation
      { freq: 73.42, detune: 5, type: 'sawtooth', gain: 0.10 },  // warm analog brass harmonics
      { freq: 110.0, detune: -3, type: 'sine', gain: 0.22 },     // A2 fifth
      { freq: 146.83, detune: 4, type: 'triangle', gain: 0.18 }, // D3 core
      { freq: 164.81, detune: -6, type: 'sine', gain: 0.09 },    // E3 lonely suspended 2nd
      { freq: 220.0, detune: 6, type: 'sine', gain: 0.08 },      // A3 airy cosmic shimmer
    ];

    padVoices.forEach((v) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = v.type;
      osc.frequency.setValueAtTime(v.freq, ctx.currentTime);
      osc.detune.setValueAtTime(v.detune, ctx.currentTime);
      g.gain.setValueAtTime(v.gain, ctx.currentTime);
      osc.connect(g);
      g.connect(this.padFilter!);
      osc.start();
    });

    // --- Layer 2: Station Proximity Fusion Reactor & Maglev Bearing Thrum ---
    this.reactorGain = ctx.createGain();
    this.reactorGain.gain.setValueAtTime(0.16, ctx.currentTime);
    this.reactorGain.connect(this.masterGain);

    const reactorNoise = ctx.createBufferSource();
    reactorNoise.buffer = this.noiseBuffer;
    reactorNoise.loop = true;
    const reactorBp = ctx.createBiquadFilter();
    reactorBp.type = 'bandpass';
    reactorBp.frequency.setValueAtTime(175, ctx.currentTime);
    reactorBp.Q.setValueAtTime(1.1, ctx.currentTime);
    reactorNoise.connect(reactorBp);
    reactorBp.connect(this.reactorGain);
    reactorNoise.start();

    // Subtle electromagnetic maglev turbine harmonic hum
    const humOsc = ctx.createOscillator();
    const humGain = ctx.createGain();
    humOsc.type = 'sine';
    humOsc.frequency.setValueAtTime(98, ctx.currentTime);
    humGain.gain.setValueAtTime(0.18, ctx.currentTime);
    humOsc.connect(humGain);
    humGain.connect(this.reactorGain);
    humOsc.start();
  }

  /**
   * Dynamically modulates deep-space pad & reactor thrum based on camera proximity & cinema prologue act
   */
  public update(camDistanceToStation: number, prologueActive: boolean, prologueSec: number, rotationPaused: boolean): void {
    if (!this.ctx || !this.unlocked || !this.enabled || !this.ambientGain || !this.reactorGain || !this.padFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    // Closer camera -> deeper reactor/maglev mechanical hum; farther camera -> airier cosmic pad
    const prox = Math.max(0, Math.min(1, 1 - (camDistanceToStation - 12) / 72));
    const targetReactor = (0.08 + prox * 0.24) * (rotationPaused ? 0.55 : 1.0);
    this.reactorGain.gain.setTargetAtTime(targetReactor, now, 0.25);

    if (prologueActive) {
      // Swell solemn score dramatically across Acts I -> III -> V
      const swell =
        prologueSec < 6
          ? 0.16 + (prologueSec / 6) * 0.14
          : prologueSec < 25
            ? 0.30 + ((prologueSec - 6) / 19) * 0.12
            : 0.40;
      const cutoff = prologueSec < 15 ? 360 : prologueSec < 35 ? 540 : 440;
      this.ambientGain.gain.setTargetAtTime(swell, now, 0.4);
      this.padFilter.frequency.setTargetAtTime(cutoff, now, 0.5);
    } else {
      this.ambientGain.gain.setTargetAtTime(0.24, now, 0.4);
      this.padFilter.frequency.setTargetAtTime(340 + prox * 120, now, 0.4);
    }
  }

  /**
   * Subtle restrained aerospace console click / telemetry blip
   */
  public playUiClick(kind: 'nav' | 'toggle' | 'confirm' = 'nav'): void {
    if (!this.enabled) return;
    void this.ensureUnlocked().then((ok) => {
      if (!ok || !this.ctx || !this.masterGain) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const f0 = kind === 'confirm' ? 660 : kind === 'toggle' ? 520 : 780;
      const f1 = kind === 'confirm' ? 990 : kind === 'toggle' ? 640 : 620;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f1, now + 0.045);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.065);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.075);
    });
  }

  /**
   * Multi-Stage Relativistic Central Atomic Cannon Audio Synthesis (0-7.0s):
   * - 0.0–1.8s: 12-blade mechanical iris servo slide + superconducting turbine charge whine
   * - 1.8–4.6s: Laptop-audible chest-thump detonation + plasma shockwave crack + sustained roaring atomic beam
   * - 4.6–7.0s: Turbine spin-down + pressurized cryogenic vent hiss + mechanical iris close
   */
  public playAtomicCannon(chargeDur = 1.8, fireEnd = 4.6, coolEnd = 7.0): void {
    if (!this.enabled) return;
    void this.ensureUnlocked().then((ok) => {
      if (!ok || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const ctx = this.ctx;
      const now = ctx.currentTime + 0.015;
      const tFire = now + chargeDur;
      const tCool = now + fireEnd;
      const tEnd = now + coolEnd;

      const sfxBus = ctx.createGain();
      sfxBus.gain.setValueAtTime(0.95, now);
      sfxBus.connect(this.masterGain);

      // 1A. Mechanical 12-blade Iris Retraction Servo Slide (0.0 -> 0.55s)
      const servoNoise = ctx.createBufferSource();
      servoNoise.buffer = this.noiseBuffer;
      const servoBp = ctx.createBiquadFilter();
      servoBp.type = 'bandpass';
      servoBp.frequency.setValueAtTime(520, now);
      servoBp.frequency.exponentialRampToValueAtTime(1480, now + 0.45);
      servoBp.Q.setValueAtTime(3.2, now);
      const gServo = ctx.createGain();
      gServo.gain.setValueAtTime(0.001, now);
      gServo.gain.linearRampToValueAtTime(0.45, now + 0.06);
      gServo.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      servoNoise.connect(servoBp);
      servoBp.connect(gServo);
      gServo.connect(sfxBus);
      servoNoise.start(now);
      servoNoise.stop(now + 0.58);

      // 1B. Rising Superconducting Reactor Charge Whine (0.0 -> 1.8s, loud & crisp on all speakers!)
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const oscC = ctx.createOscillator();
      const chFilter = ctx.createBiquadFilter();
      const gCharge = ctx.createGain();
      oscA.type = 'sawtooth';
      oscB.type = 'triangle';
      oscC.type = 'sine';
      oscA.frequency.setValueAtTime(88, now);
      oscA.frequency.exponentialRampToValueAtTime(520, tFire);
      oscB.frequency.setValueAtTime(176, now);
      oscB.frequency.exponentialRampToValueAtTime(1040, tFire);
      oscC.frequency.setValueAtTime(264, now);
      oscC.frequency.exponentialRampToValueAtTime(1560, tFire);

      chFilter.type = 'lowpass';
      chFilter.frequency.setValueAtTime(280, now);
      chFilter.frequency.exponentialRampToValueAtTime(3800, tFire);
      chFilter.Q.setValueAtTime(3.4, now);

      gCharge.gain.setValueAtTime(0.001, now);
      gCharge.gain.exponentialRampToValueAtTime(0.55, tFire - 0.05);
      gCharge.gain.exponentialRampToValueAtTime(0.001, tFire + 0.08);

      oscA.connect(chFilter);
      oscB.connect(chFilter);
      oscC.connect(chFilter);
      chFilter.connect(gCharge);
      gCharge.connect(sfxBus);
      oscA.start(now);
      oscB.start(now);
      oscC.start(now);
      oscA.stop(tFire + 0.1);
      oscB.stop(tFire + 0.1);
      oscC.stop(tFire + 0.1);

      // 2A. Relativistic Detonation Punch (dual mid-bass + sub-bass boom audible on laptop & subwoofer!)
      const punchMid = ctx.createOscillator();
      const gPunchMid = ctx.createGain();
      punchMid.type = 'triangle';
      punchMid.frequency.setValueAtTime(240, tFire);
      punchMid.frequency.exponentialRampToValueAtTime(56, tFire + 0.75);
      gPunchMid.gain.setValueAtTime(0.001, now);
      gPunchMid.gain.setValueAtTime(0.95, tFire);
      gPunchMid.gain.exponentialRampToValueAtTime(0.001, tFire + 1.15);
      punchMid.connect(gPunchMid);
      gPunchMid.connect(sfxBus);
      punchMid.start(tFire);
      punchMid.stop(tFire + 1.2);

      const punchSub = ctx.createOscillator();
      const gPunchSub = ctx.createGain();
      punchSub.type = 'sine';
      punchSub.frequency.setValueAtTime(128, tFire);
      punchSub.frequency.exponentialRampToValueAtTime(34, tFire + 1.8);
      gPunchSub.gain.setValueAtTime(0.001, now);
      gPunchSub.gain.setValueAtTime(0.95, tFire);
      gPunchSub.gain.exponentialRampToValueAtTime(0.001, tFire + 2.3);
      punchSub.connect(gPunchSub);
      gPunchSub.connect(sfxBus);
      punchSub.start(tFire);
      punchSub.stop(tFire + 2.35);

      // 2B. Fierce High-Energy Plasma Crack Transient right at ignition (1.80 -> 2.15s)
      const crack = ctx.createBufferSource();
      crack.buffer = this.noiseBuffer;
      const crackHp = ctx.createBiquadFilter();
      crackHp.type = 'bandpass';
      crackHp.frequency.setValueAtTime(1350, tFire);
      crackHp.frequency.exponentialRampToValueAtTime(360, tFire + 0.32);
      crackHp.Q.setValueAtTime(0.7, tFire);
      const gCrack = ctx.createGain();
      gCrack.gain.setValueAtTime(0.001, now);
      gCrack.gain.setValueAtTime(1.15, tFire);
      gCrack.gain.exponentialRampToValueAtTime(0.001, tFire + 0.36);
      crack.connect(crackHp);
      crackHp.connect(gCrack);
      gCrack.connect(sfxBus);
      crack.start(tFire);
      crack.stop(tFire + 0.4);

      // 2C. Sustained Roaring Relativistic Particle Beam (1.80 -> 4.85s)
      const beamNoise = ctx.createBufferSource();
      beamNoise.buffer = this.noiseBuffer;
      beamNoise.loop = true;
      const beamBp = ctx.createBiquadFilter();
      beamBp.type = 'bandpass';
      beamBp.frequency.setValueAtTime(540, tFire);
      beamBp.frequency.linearRampToValueAtTime(380, tCool);
      beamBp.Q.setValueAtTime(0.85, tFire);
      const gBeam = ctx.createGain();
      gBeam.gain.setValueAtTime(0.001, now);
      gBeam.gain.setValueAtTime(0.001, tFire);
      gBeam.gain.linearRampToValueAtTime(0.92, tFire + 0.06);
      gBeam.gain.setValueAtTime(0.76, tCool - 0.15);
      gBeam.gain.exponentialRampToValueAtTime(0.001, tCool + 0.75);
      beamNoise.connect(beamBp);
      beamBp.connect(gBeam);
      gBeam.connect(sfxBus);
      beamNoise.start(tFire);
      beamNoise.stop(tCool + 0.8);

      // Harmonic plasma core resonance during sustained beam
      const beamOsc = ctx.createOscillator();
      const beamOscFilter = ctx.createBiquadFilter();
      const gBeamOsc = ctx.createGain();
      beamOsc.type = 'sawtooth';
      beamOsc.frequency.setValueAtTime(146.83, tFire);
      beamOsc.frequency.exponentialRampToValueAtTime(92, tCool + 0.6);
      beamOscFilter.type = 'lowpass';
      beamOscFilter.frequency.setValueAtTime(920, tFire);
      beamOscFilter.frequency.exponentialRampToValueAtTime(220, tCool + 0.6);
      gBeamOsc.gain.setValueAtTime(0.001, now);
      gBeamOsc.gain.setValueAtTime(0.36, tFire);
      gBeamOsc.gain.setValueAtTime(0.28, tCool - 0.1);
      gBeamOsc.gain.exponentialRampToValueAtTime(0.001, tCool + 0.7);
      beamOsc.connect(beamOscFilter);
      beamOscFilter.connect(gBeamOsc);
      gBeamOsc.connect(sfxBus);
      beamOsc.start(tFire);
      beamOsc.stop(tCool + 0.75);

      // 3. Cooling Cryogenic Vent Hiss & Iris Closure (4.6 -> 7.0s)
      const vent = ctx.createBufferSource();
      vent.buffer = this.noiseBuffer;
      const ventBp = ctx.createBiquadFilter();
      ventBp.type = 'bandpass';
      ventBp.frequency.setValueAtTime(1750, tCool);
      ventBp.frequency.exponentialRampToValueAtTime(480, tEnd);
      ventBp.Q.setValueAtTime(2.0, tCool);
      const gVent = ctx.createGain();
      gVent.gain.setValueAtTime(0.001, now);
      gVent.gain.setValueAtTime(0.001, tCool);
      gVent.gain.linearRampToValueAtTime(0.34, tCool + 0.15);
      gVent.gain.exponentialRampToValueAtTime(0.001, tEnd);
      vent.connect(ventBp);
      ventBp.connect(gVent);
      gVent.connect(sfxBus);
      vent.start(tCool);
      vent.stop(tEnd + 0.05);
    });
  }
}
