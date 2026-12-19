import * as THREE from 'three';
import { PROLOGUE_ACTS, type PrologueAct } from '../data/archiveData';

export interface ColorGradeState {
  tint: [number, number, number];
  contrast: number;
  saturation: number;
}

export interface PrologueFrameState {
  active: boolean;
  timeSec: number;
  progress: number;
  act: PrologueAct;
  exposureMultiplier: number;
  sunAzimuthOverrideDeg: number | null;
  grade: ColorGradeState;
  showFinalTitle: boolean;
  titleOpacity: number;
}

interface Keyframe {
  t: number; // seconds 0..45
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

/**
 * Real-Time 45-Second 5-Act Cinema Prologue Director (§06).
 * 100% live WebGL camera & lighting choreography with smooth Hermite/CatmullRom cinematography.
 */
export class PrologueDirector {
  public readonly duration = 45.0;
  private active = false;
  private elapsed = 0;

  private readonly keyframes: Keyframe[] = [
    // Act I (0–6s): Deep Space Awakening — macro skim over Voronoi crinkled gold Kapton MLI & bolted titanium
    { t: 0.0, pos: new THREE.Vector3(14.5, 5.6, -12.6), target: new THREE.Vector3(0.4, 0.8, -17.6), fov: 29 },
    { t: 3.5, pos: new THREE.Vector3(11.2, 4.4, -10.8), target: new THREE.Vector3(0.2, 0.4, -14.0), fov: 30 },
    { t: 6.0, pos: new THREE.Vector3(7.8, 3.4, -5.0), target: new THREE.Vector3(0.0, 0.3, 2.2), fov: 32 },

    // Act II (6–15s): Megastructure Emerges — gliding along axial truss & pulling back to reveal dual rings
    { t: 10.0, pos: new THREE.Vector3(8.2, 4.4, 4.8), target: new THREE.Vector3(0.0, 0.6, 4.5), fov: 34 },
    { t: 15.0, pos: new THREE.Vector3(21.5, 8.6, 23.0), target: new THREE.Vector3(-1.5, 0.4, 1.5), fov: 36 },

    // Act III (15–25s): Jupiter Rising — sweeping past the outer ring as colossal Jupiter & GRS fill 80% of frame
    { t: 20.0, pos: new THREE.Vector3(34.0, 3.5, 28.0), target: new THREE.Vector3(-16.0, -3.5, -18.0), fov: 37 },
    { t: 25.0, pos: new THREE.Vector3(41.0, -6.5, 22.0), target: new THREE.Vector3(-24.0, -6.5, -30.0), fov: 36 },

    // Act IV (25–35s): Monument of Engineering — skimming deep-blue solar wings, habitat decks & MOSS core
    { t: 28.5, pos: new THREE.Vector3(25.0, 12.5, -2.5), target: new THREE.Vector3(3.0, 1.8, -9.5), fov: 34 },
    { t: 32.0, pos: new THREE.Vector3(14.8, 6.2, 13.5), target: new THREE.Vector3(0.0, 1.2, 6.8), fov: 33 },
    { t: 35.0, pos: new THREE.Vector3(9.4, 3.8, 24.6), target: new THREE.Vector3(0.0, 0.4, 16.5), fov: 32 },

    // Act V (35–45s): The Lonely Navigator — solemn telephoto pull-back into iconic Cinema Poster composition
    { t: 40.0, pos: new THREE.Vector3(30.5, 10.2, 40.0), target: new THREE.Vector3(-4.5, -1.0, -1.5), fov: 32 },
    { t: 45.0, pos: new THREE.Vector3(44.0, 13.5, 52.0), target: new THREE.Vector3(-5.5, -1.6, -2.5), fov: 31 },
  ];

  public start(): void {
    this.active = true;
    this.elapsed = 0;
  }

  public stop(): void {
    this.active = false;
  }

  public isActive(): boolean {
    return this.active;
  }

  public seek(sec: number): void {
    this.elapsed = THREE.MathUtils.clamp(sec, 0, this.duration);
  }

  // A8: Per-act film color grading keyframes (smoothly interpolated across act boundaries)
  private readonly actGrades: Array<{ t: number; tint: [number, number, number]; contrast: number; saturation: number }> = [
    { t: 0.0,  tint: [0.92, 0.97, 1.06], contrast: 1.04, saturation: 0.85 }, // Act I: Cold steel-blue dark awakening
    { t: 5.2,  tint: [0.92, 0.97, 1.06], contrast: 1.04, saturation: 0.85 },
    { t: 7.2,  tint: [0.97, 0.99, 1.02], contrast: 1.02, saturation: 0.92 }, // Act II: Neutral-cool megastructure
    { t: 14.0, tint: [0.97, 0.99, 1.02], contrast: 1.02, saturation: 0.92 },
    { t: 16.5, tint: [1.06, 1.00, 0.90], contrast: 1.00, saturation: 1.00 }, // Act III: Warm Jupiter amber
    { t: 24.0, tint: [1.06, 1.00, 0.90], contrast: 1.00, saturation: 1.00 },
    { t: 26.2, tint: [1.00, 1.00, 1.00], contrast: 1.04, saturation: 0.95 }, // Act IV: Crisp engineering neutral
    { t: 34.0, tint: [1.00, 1.00, 1.00], contrast: 1.04, saturation: 0.95 },
    { t: 36.5, tint: [1.02, 0.99, 0.96], contrast: 1.12, saturation: 0.88 }, // Act V: High-contrast backlit poster
    { t: 45.0, tint: [1.02, 0.99, 0.96], contrast: 1.12, saturation: 0.88 },
  ];

  private sampleGrade(timeSec: number): ColorGradeState {
    const g = this.actGrades;
    if (timeSec <= g[0].t) {
      return { tint: [...g[0].tint], contrast: g[0].contrast, saturation: g[0].saturation };
    }
    const last = g[g.length - 1];
    if (timeSec >= last.t) {
      return { tint: [...last.tint], contrast: last.contrast, saturation: last.saturation };
    }
    let i = 0;
    while (i < g.length - 2 && timeSec > g[i + 1].t) i++;
    const a = g[i];
    const b = g[i + 1];
    const u = this.smoothstep(a.t, b.t, timeSec);
    return {
      tint: [
        THREE.MathUtils.lerp(a.tint[0], b.tint[0], u),
        THREE.MathUtils.lerp(a.tint[1], b.tint[1], u),
        THREE.MathUtils.lerp(a.tint[2], b.tint[2], u),
      ],
      contrast: THREE.MathUtils.lerp(a.contrast, b.contrast, u),
      saturation: THREE.MathUtils.lerp(a.saturation, b.saturation, u),
    };
  }

  private smoothstep(edge0: number, edge1: number, x: number): number {
    const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  private sampleTrack(timeSec: number, outPos: THREE.Vector3, outTarget: THREE.Vector3): number {
    const kf = this.keyframes;
    if (timeSec <= kf[0].t) {
      outPos.copy(kf[0].pos);
      outTarget.copy(kf[0].target);
      return kf[0].fov;
    }
    const last = kf[kf.length - 1];
    if (timeSec >= last.t) {
      outPos.copy(last.pos);
      outTarget.copy(last.target);
      return last.fov;
    }

    // Locate segment index i such that kf[i].t <= timeSec <= kf[i+1].t
    let i = 0;
    while (i < kf.length - 2 && timeSec > kf[i + 1].t) i++;

    const p0 = kf[Math.max(0, i - 1)];
    const p1 = kf[i];
    const p2 = kf[i + 1];
    const p3 = kf[Math.min(kf.length - 1, i + 2)];

    const uRaw = (timeSec - p1.t) / Math.max(0.0001, p2.t - p1.t);
    // Gentle cinema ease inside the first and final segments
    const u = i === 0 || i === kf.length - 2 ? this.smoothstep(0, 1, uRaw) : uRaw;

    // Centripetal-style Catmull-Rom interpolation for buttery zero-jerk dolly curves
    const catmull = (a: number, b: number, c: number, d: number, t: number) => {
      const t2 = t * t;
      const t3 = t2 * t;
      return (
        0.5 *
        (2 * b +
          (-a + c) * t +
          (2 * a - 5 * b + 4 * c - d) * t2 +
          (-a + 3 * b - 3 * c + d) * t3)
      );
    };

    outPos.set(
      catmull(p0.pos.x, p1.pos.x, p2.pos.x, p3.pos.x, u),
      catmull(p0.pos.y, p1.pos.y, p2.pos.y, p3.pos.y, u),
      catmull(p0.pos.z, p1.pos.z, p2.pos.z, p3.pos.z, u),
    );
    outTarget.set(
      catmull(p0.target.x, p1.target.x, p2.target.x, p3.target.x, u),
      catmull(p0.target.y, p1.target.y, p2.target.y, p3.target.y, u),
      catmull(p0.target.z, p1.target.z, p2.target.z, p3.target.z, u),
    );

    return THREE.MathUtils.lerp(p1.fov, p2.fov, this.smoothstep(0, 1, uRaw));
  }

  public update(
    dt: number,
    camera: THREE.PerspectiveCamera,
    targetOut: THREE.Vector3,
  ): PrologueFrameState {
    if (this.active) {
      this.elapsed = Math.min(this.duration, this.elapsed + dt);
    }

    const pos = new THREE.Vector3();
    const fov = this.sampleTrack(this.elapsed, pos, targetOut);

    if (this.active) {
      camera.position.copy(pos);
      if (Math.abs(camera.fov - fov) > 0.02) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(targetOut);
    }

    const act =
      PROLOGUE_ACTS.find((a) => this.elapsed >= a.startSec && this.elapsed < a.endSec) ??
      PROLOGUE_ACTS[PROLOGUE_ACTS.length - 1];

    // Act I: Dramatic emergence out of deep cosmic darkness (0..4.8s)
    const wakeFade = this.active ? 0.08 + 0.92 * this.smoothstep(0.0, 4.8, this.elapsed) : 1.0;

    // Gentle sunrise azimuth graze during Act I (0..6.5s) and dramatic backlit rim-silhouette climax in Act V!
    let sunAzimuthOverrideDeg: number | null = null;
    if (this.active && this.elapsed < 6.5) {
      sunAzimuthOverrideDeg = THREE.MathUtils.lerp(-2, -14, this.smoothstep(0, 6.5, this.elapsed));
    } else if (this.active && this.elapsed >= 35.0) {
      sunAzimuthOverrideDeg = THREE.MathUtils.lerp(-14, -28, this.smoothstep(35.0, 45.0, this.elapsed));
    } else if (this.active) {
      sunAzimuthOverrideDeg = -14;
    }

    const grade: ColorGradeState = this.active
      ? this.sampleGrade(this.elapsed)
      : { tint: [0.98, 0.99, 1.01], contrast: 1.0, saturation: 1.0 };

    const titleOpacity = this.active ? this.smoothstep(39.0, 42.2, this.elapsed) : 0;

    return {
      active: this.active,
      timeSec: this.elapsed,
      progress: this.elapsed / this.duration,
      act,
      exposureMultiplier: wakeFade,
      sunAzimuthOverrideDeg,
      grade,
      showFinalTitle: this.active && this.elapsed >= 38.8,
      titleOpacity,
    };
  }
}
