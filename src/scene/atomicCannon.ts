import * as THREE from 'three';

export type CannonPhase = 'ready' | 'charging' | 'firing' | 'cooling';

export interface CannonUpdateState {
  phase: CannonPhase;
  irisSpread: number;      // 0 = normal standby, 1 = wide-open firing aperture!
  coreGlowBoost: number;   // boosts MOSS crimson core emissive during charge/fire
  maglevSurge: number;     // feeds reactor surge through the 3 ice-blue maglev rings
  shakeIntensity: number;
  flashStrength: number;
}

/**
 * 100% Pure-Code Procedural Central Red-Core Atomic Cannon (mounted directly inside
 * the Navigator Station's central MOSS 550W crimson optical iris aperture!).
 *
 * Sequence:
 * - Phase 1 (0.0–1.8s): 12 mechanical iris blades retract wide open; 160 swirling crimson/white
 *   plasma filaments implode into the central red core; reactor maglev rings surge.
 * - Phase 2 (1.8–4.6s): Colossal relativistic atomic particle beam (blinding plasma-white core +
 *   roaring crimson-amber & ionized-cyan helical containment sheath + 4 expanding muzzle shockwave rings)
 *   blasts forward along the station's main +Z axis across deep space!
 * - Phase 3 (4.6–7.0s): Residual ionized afterglow fades, superheated crimson core vents & cools,
 *   and the 12 mechanical iris blades glide smoothly back to standby.
 * - Includes 100% procedural Web Audio API sound synthesis (ZERO external audio files!).
 */
export class ProceduralAtomicCannon {
  /** Attach directly inside `forwardCommand` at local (0, 0, 4.18) — exact center of the red MOSS iris! */
  public readonly muzzleGroup = new THREE.Group();

  private readonly chargeCoreMesh: THREE.Mesh;
  private readonly chargeCoreMat: THREE.ShaderMaterial;
  private readonly chargeHaloMesh: THREE.Mesh;
  private readonly chargeHaloMat: THREE.ShaderMaterial;
  private readonly chargeParticles: THREE.Points;
  private readonly chargeParticleSeeds: Float32Array;
  private readonly chargeParticlePos: Float32Array;
  private readonly muzzleLight: THREE.PointLight;

  private readonly beamGroup = new THREE.Group();
  private readonly beamCoreMesh: THREE.Mesh;
  private readonly beamInnerSheath: THREE.Mesh;
  private readonly beamOuterSheath: THREE.Mesh;
  private readonly beamCoreMat: THREE.ShaderMaterial;
  private readonly beamInnerMat: THREE.ShaderMaterial;
  private readonly beamOuterMat: THREE.ShaderMaterial;
  private readonly shockRings: Array<{ mesh: THREE.Mesh; mat: THREE.ShaderMaterial }> = [];

  private phase: CannonPhase = 'ready';
  private seqTime = 0;
  private readonly chargeDur = 1.8;
  private readonly fireEnd = 4.6;
  private readonly coolEnd = 7.0;
  private readonly beamLength = 340;

  constructor() {
    // --- 1. Imploding Super-Critical Atomic Core Sphere inside the Central Red Iris ---
    this.chargeCoreMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPower: { value: 0 },
        uHeat: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormal = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uPower;
        uniform float uHeat;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float ndv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0001, 1.0);
          float core = pow(ndv, 1.25);
          float pulse = 0.86 + 0.14 * sin(uTime * 44.0);
          // Deep atomic crimson-orange rim -> blinding incandescent white-gold thermonuclear heart!
          vec3 rimCol = mix(vec3(1.0, 0.14, 0.10), vec3(1.0, 0.45, 0.16), uHeat);
          vec3 col = mix(rimCol, vec3(1.0, 0.96, 0.90), pow(ndv, 2.0));
          gl_FragColor = vec4(col * (4.2 * uPower * pulse), clamp(core * uPower, 0.0, 1.0));
        }
      `,
    });
    this.chargeCoreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.95, 24, 20), this.chargeCoreMat);
    this.chargeCoreMesh.visible = false;
    this.muzzleGroup.add(this.chargeCoreMesh);

    // Focusing Energy Aperture Ring right in front of the red iris
    this.chargeHaloMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uPower: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uPower;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 1.0) discard;
          float ang = atan(p.y, p.x);
          float ring1 = exp(-pow((r - 0.46) / 0.075, 2.0));
          float ring2 = exp(-pow((r - 0.78) / 0.045, 2.0));
          float flare = exp(-r * r * 6.5);
          float spokes = 0.72 + 0.28 * sin(ang * 12.0 - uTime * 14.0);
          vec3 col = mix(vec3(1.0, 0.20, 0.12), vec3(1.0, 0.92, 0.80), flare) * 2.8;
          col += vec3(0.42, 0.86, 1.0) * ring2 * 1.6;
          float a = clamp((flare * 0.9 + ring1 * spokes * 0.85 + ring2 * 0.65) * uPower, 0.0, 1.0);
          gl_FragColor = vec4(col, a);
        }
      `,
    });
    this.chargeHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), this.chargeHaloMat);
    this.chargeHaloMesh.position.z = 0.35;
    this.chargeHaloMesh.visible = false;
    this.muzzleGroup.add(this.chargeHaloMesh);

    // 160 Swirling Plasma Filaments & Sparks Vortexing into the Central Red Core
    const pCount = 160;
    this.chargeParticleSeeds = new Float32Array(pCount * 4);
    this.chargeParticlePos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      this.chargeParticleSeeds[i * 4] = Math.random() * Math.PI * 2; // angle
      this.chargeParticleSeeds[i * 4 + 1] = 2.2 + Math.random() * 5.2; // start radius
      this.chargeParticleSeeds[i * 4 + 2] = 0.4 + Math.random() * 4.8; // start +Z ahead of iris
      this.chargeParticleSeeds[i * 4 + 3] = Math.random(); // cycle phase
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.chargeParticlePos, 3));
    const pMat = new THREE.PointsMaterial({
      color: '#ff7048',
      size: 0.22,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.chargeParticles = new THREE.Points(pGeo, pMat);
    this.chargeParticles.visible = false;
    this.muzzleGroup.add(this.chargeParticles);

    this.muzzleLight = new THREE.PointLight('#ff3b24', 0, 56, 1.4);
    this.muzzleLight.position.set(0, 0, 1.8);
    this.muzzleGroup.add(this.muzzleLight);

    // --- 2. Colossal Multi-Layer Relativistic Atomic Beam firing straight along +Z! ---
    // Build cylinders rotated along +Z from z = 0 .. beamLength!
    const mkAxialCyl = (rNear: number, rFar: number, segs: number) => {
      const geo = new THREE.CylinderGeometry(rFar, rNear, this.beamLength, segs, 1, true);
      geo.rotateX(Math.PI / 2);
      geo.translate(0, 0, this.beamLength * 0.5);
      return geo;
    };

    // Layer A: Blinding Incandescent Pure-White Atomic Core
    this.beamCoreMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uReach: { value: 1 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormal = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uIntensity;
        uniform float uReach;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          // vUv.y = 0 at muzzle, 1 at far tip (CylinderGeometry rotated +90 deg X maps bottom=0 to z=0, top=1 to z=L)
          if (vUv.y > uReach) discard;
          float edge = pow(max(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0001), 0.65);
          float pulse = 0.88 + 0.12 * sin(vUv.y * 110.0 - uTime * 68.0);
          float tipSoft = smoothstep(uReach, max(0.0, uReach - 0.05), vUv.y);
          float farFade = smoothstep(1.0, 0.72, vUv.y);
          vec3 col = mix(vec3(1.0, 0.45, 0.25), vec3(1.0, 0.98, 0.95), pow(edge, 0.9));
          gl_FragColor = vec4(col * 4.5 * uIntensity * pulse, clamp(edge * uIntensity * tipSoft * farFade, 0.0, 1.0));
        }
      `,
    });

    // Layer B: Seething Crimson-Orange Atomic Thermal Plasma Mantle
    this.beamInnerMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uReach: { value: 1 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormal = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uIntensity;
        uniform float uReach;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          if (vUv.y > uReach) discard;
          float edge = pow(max(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0001), 1.45);
          float helix1 = 0.5 + 0.5 * sin(vUv.x * 18.85 + vUv.y * 130.0 - uTime * 48.0);
          float helix2 = 0.5 + 0.5 * sin(-vUv.x * 12.56 + vUv.y * 84.0 - uTime * 72.0);
          float mach = pow(max(sin(vUv.y * 46.0 - uTime * 38.0), 0.0001), 5.0);
          float tipSoft = smoothstep(uReach, max(0.0, uReach - 0.06), vUv.y);
          float farFade = smoothstep(1.0, 0.65, vUv.y);
          vec3 col = mix(vec3(1.0, 0.14, 0.06), vec3(1.0, 0.56, 0.18), helix1 * 0.65 + mach * 0.75);
          float a = edge * uIntensity * tipSoft * farFade * (0.58 + 0.52 * helix1 * helix2 + 0.68 * mach);
          gl_FragColor = vec4(col * 3.2, clamp(a, 0.0, 1.0));
        }
      `,
    });

    // Layer C: Outer Ionized Electric-Cyan Cherenkov Containment Vortex Sheath
    this.beamOuterMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uReach: { value: 1 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormal = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uIntensity;
        uniform float uReach;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          if (vUv.y > uReach) discard;
          float edge = pow(max(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0001), 2.1);
          float spiral = pow(max(0.5 + 0.5 * sin(vUv.x * 12.56 - vUv.y * 92.0 - uTime * 36.0), 0.0001), 3.0);
          float tipSoft = smoothstep(uReach, max(0.0, uReach - 0.07), vUv.y);
          float farFade = smoothstep(1.0, 0.58, vUv.y);
          vec3 col = mix(vec3(0.24, 0.72, 1.0), vec3(1.0, 0.36, 0.18), 0.35 + 0.35 * sin(vUv.y * 24.0 - uTime * 20.0));
          float a = edge * uIntensity * tipSoft * farFade * (0.18 + 0.55 * spiral);
          gl_FragColor = vec4(col * 1.9, clamp(a, 0.0, 1.0));
        }
      `,
    });

    this.beamCoreMesh = new THREE.Mesh(mkAxialCyl(0.32, 0.70, 18), this.beamCoreMat);
    this.beamInnerSheath = new THREE.Mesh(mkAxialCyl(0.95, 2.25, 22), this.beamInnerMat);
    this.beamOuterSheath = new THREE.Mesh(mkAxialCyl(1.62, 4.10, 24), this.beamOuterMat);
    this.beamGroup.add(this.beamCoreMesh, this.beamInnerSheath, this.beamOuterSheath);

    // 4 Soft Volumetric GLSL Plasma Shockwave Rings (ZERO hard-edged flat donuts!)
    const shockGeo = new THREE.PlaneGeometry(3.2, 3.2);
    for (let i = 0; i < 4; i++) {
      const isWarm = i % 2 === 0;
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uAlpha: { value: 0 },
          uColorA: { value: new THREE.Color(isWarm ? '#ff461e' : '#26a8ff') },
          uColorB: { value: new THREE.Color(isWarm ? '#ffdcb0' : '#dcf6ff') },
          uSeed: { value: i * 2.7 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uAlpha;
          uniform vec3 uColorA;
          uniform vec3 uColorB;
          uniform float uSeed;
          varying vec2 vUv;
          void main() {
            vec2 p = (vUv - 0.5) * 2.0;
            float r = length(p);
            if (r > 1.0) discard;
            float ang = atan(p.y, p.x);
            // Soft feathered Gaussian plasma ring with turbulent angular filaments!
            float wisp = 0.74 + 0.26 * sin(ang * 9.0 + uTime * 8.0 + uSeed) * cos(ang * 5.0 - uTime * 5.0);
            float coreRing = exp(-pow((r - 0.72) / 0.042, 2.0));
            float outerMist = exp(-pow((r - 0.72) / 0.14, 2.0));
            float innerTrail = smoothstep(0.32, 0.72, r) * exp(-pow((r - 0.68) / 0.18, 2.0)) * 0.35;
            vec3 col = mix(uColorA, uColorB, coreRing * 0.82) * (1.8 + coreRing * 1.6);
            float a = clamp((coreRing * 0.9 + outerMist * 0.45 + innerTrail) * wisp * uAlpha, 0.0, 1.0);
            gl_FragColor = vec4(col, a);
          }
        `,
      });
      const ring = new THREE.Mesh(shockGeo, mat);
      this.beamGroup.add(ring);
      this.shockRings.push({ mesh: ring, mat });
    }

    this.beamGroup.visible = false;
    this.muzzleGroup.add(this.beamGroup);
  }

  public getPhase(): CannonPhase {
    return this.phase;
  }

  public isBusy(): boolean {
    return this.phase !== 'ready';
  }

  public fire(): boolean {
    if (this.phase !== 'ready') return false;
    this.phase = 'charging';
    this.seqTime = 0;
    return true;
  }

  public update(elapsed: number, dt: number): CannonUpdateState {
    if (this.phase === 'ready') {
      this.chargeCoreMesh.visible = false;
      this.chargeHaloMesh.visible = false;
      this.chargeParticles.visible = false;
      this.beamGroup.visible = false;
      this.muzzleLight.intensity = 0;
      return {
        phase: 'ready',
        irisSpread: 0,
        coreGlowBoost: 0,
        maglevSurge: 0,
        shakeIntensity: 0,
        flashStrength: 0,
      };
    }

    this.seqTime += dt;
    let irisSpread = 0;
    let coreGlowBoost = 0;
    let maglevSurge = 0;
    let shakeIntensity = 0;
    let flashStrength = 0;

    // --- PHASE 1: CHARGING INSIDE CENTRAL RED MOSS CORE (0.0 -> 1.8s) ---
    if (this.seqTime < this.chargeDur) {
      this.phase = 'charging';
      const u = this.seqTime / this.chargeDur;
      const ease = u * u;
      irisSpread = Math.min(1, u * 1.45);
      coreGlowBoost = ease * 4.5;
      maglevSurge = ease * 1.9;
      shakeIntensity = ease * 0.065;

      // Imploding atomic energy orb right at the center of the crimson iris
      this.chargeCoreMesh.visible = true;
      const s = 0.25 + ease * 1.35 + Math.sin(elapsed * 46) * 0.07;
      this.chargeCoreMesh.scale.setScalar(s);
      this.chargeCoreMat.uniforms.uTime.value = elapsed;
      this.chargeCoreMat.uniforms.uPower.value = 0.35 + ease * 1.65;
      this.chargeCoreMat.uniforms.uHeat.value = ease;

      // Rotating electromagnetic focusing aperture rings
      this.chargeHaloMesh.visible = true;
      const hs = 1.45 - ease * 0.55;
      this.chargeHaloMesh.scale.setScalar(hs);
      this.chargeHaloMat.uniforms.uTime.value = elapsed;
      this.chargeHaloMat.uniforms.uPower.value = 0.25 + ease * 1.3;

      // 160 Swirling energy particles spiraling furiously into the central red core!
      this.chargeParticles.visible = true;
      const pCount = this.chargeParticleSeeds.length / 4;
      for (let i = 0; i < pCount; i++) {
        const baseAng = this.chargeParticleSeeds[i * 4];
        const maxR = this.chargeParticleSeeds[i * 4 + 1];
        const maxZ = this.chargeParticleSeeds[i * 4 + 2];
        const seedPhase = this.chargeParticleSeeds[i * 4 + 3];
        const cyc = (u * 2.4 + seedPhase) % 1;
        const inv = 1.0 - cyc;
        const ang = baseAng + cyc * 5.2;
        const r = maxR * inv * inv;
        this.chargeParticlePos[i * 3] = Math.cos(ang) * r;
        this.chargeParticlePos[i * 3 + 1] = Math.sin(ang) * r;
        this.chargeParticlePos[i * 3 + 2] = maxZ * inv;
      }
      (this.chargeParticles.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

      this.muzzleLight.color.set('#ff3820').lerp(new THREE.Color('#ffaa66'), ease * 0.65);
      this.muzzleLight.intensity = 4.0 + ease * 26.0;
      this.beamGroup.visible = false;
    }
    // --- PHASE 2: COLOSSAL RELATIVISTIC ATOMIC BEAM FIRING (1.8 -> 4.6s) ---
    else if (this.seqTime < this.fireEnd) {
      this.phase = 'firing';
      const fTime = this.seqTime - this.chargeDur;
      const fDur = this.fireEnd - this.chargeDur;
      const fNorm = fTime / fDur;

      const reach = THREE.MathUtils.clamp(fTime / 0.16, 0.04, 1.0);
      const env =
        fNorm < 0.05
          ? fNorm / 0.05
          : fNorm > 0.80
            ? Math.max(0, (1 - fNorm) / 0.20)
            : 1.0;

      irisSpread = 1.0;
      coreGlowBoost = 5.5 * env;
      maglevSurge = 2.2 * env;
      shakeIntensity = (fTime < 0.35 ? 0.36 : 0.16) * env;
      flashStrength = fTime < 0.2 ? (1 - fTime / 0.2) * 0.34 : 0;

      // Blinding white-crimson muzzle detonation core
      this.chargeCoreMesh.visible = true;
      this.chargeCoreMesh.scale.setScalar(1.55 * env + 0.18 * Math.sin(elapsed * 64));
      this.chargeCoreMat.uniforms.uTime.value = elapsed;
      this.chargeCoreMat.uniforms.uPower.value = 2.2 * env;
      this.chargeCoreMat.uniforms.uHeat.value = 1.0;

      this.chargeHaloMesh.visible = true;
      this.chargeHaloMesh.scale.setScalar(1.35 + 0.18 * Math.sin(elapsed * 48));
      this.chargeHaloMat.uniforms.uTime.value = elapsed;
      this.chargeHaloMat.uniforms.uPower.value = 1.65 * env;
      this.chargeParticles.visible = false;

      this.muzzleLight.color.set('#ffd2a8');
      this.muzzleLight.intensity = 42.0 * env;

      // Multi-layer relativistic axial atomic beam tearing forward along +Z!
      this.beamGroup.visible = true;
      const radPulse = 0.92 + 0.14 * Math.sin(elapsed * 58);
      this.beamCoreMesh.scale.set(radPulse * env, radPulse * env, 1);
      this.beamInnerSheath.scale.set((1.05 + 0.15 * (1 - env)) * radPulse, (1.05 + 0.15 * (1 - env)) * radPulse, 1);
      this.beamOuterSheath.scale.set(radPulse, radPulse, 1);

      this.beamCoreMat.uniforms.uTime.value = elapsed;
      this.beamCoreMat.uniforms.uIntensity.value = env;
      this.beamCoreMat.uniforms.uReach.value = reach;

      this.beamInnerMat.uniforms.uTime.value = elapsed;
      this.beamInnerMat.uniforms.uIntensity.value = env;
      this.beamInnerMat.uniforms.uReach.value = reach;

      this.beamOuterMat.uniforms.uTime.value = elapsed;
      this.beamOuterMat.uniforms.uIntensity.value = env;
      this.beamOuterMat.uniforms.uReach.value = reach;

      // 4 Soft volumetric GLSL plasma shockwave halos racing forward along the beam!
      this.shockRings.forEach((ring, idx) => {
        const rp = (fTime * 2.2 + idx * 0.25) % 1;
        ring.mesh.position.z = 1.4 + rp * 28.0;
        const s = 0.85 + rp * 4.4;
        ring.mesh.scale.setScalar(s);
        ring.mat.uniforms.uTime.value = elapsed;
        ring.mat.uniforms.uAlpha.value = Math.sin(rp * Math.PI) * 0.88 * env;
      });
    }
    // --- PHASE 3: SUPERHEATED CORE COOLING & IRIS RECOVERY (4.6 -> 7.0s) ---
    else if (this.seqTime < this.coolEnd) {
      this.phase = 'cooling';
      const cNorm = (this.seqTime - this.fireEnd) / (this.coolEnd - this.fireEnd);
      const fade = Math.max(0, 1 - cNorm);

      irisSpread = fade * fade;
      coreGlowBoost = fade * fade * 2.4;
      maglevSurge = fade * 0.4;

      this.beamGroup.visible = false;
      this.chargeParticles.visible = false;
      this.chargeHaloMesh.visible = fade > 0.08;
      this.chargeHaloMesh.scale.setScalar(0.85 + fade * 0.4);
      this.chargeHaloMat.uniforms.uTime.value = elapsed;
      this.chargeHaloMat.uniforms.uPower.value = fade * fade * 0.55;

      this.chargeCoreMesh.visible = fade > 0.06;
      this.chargeCoreMesh.scale.setScalar(0.45 + fade * 0.65);
      this.chargeCoreMat.uniforms.uTime.value = elapsed;
      this.chargeCoreMat.uniforms.uPower.value = fade * fade * 0.9;
      this.chargeCoreMat.uniforms.uHeat.value = 0.2;

      this.muzzleLight.color.set('#ff361c');
      this.muzzleLight.intensity = fade * fade * 10.0;
    } else {
      this.phase = 'ready';
      this.seqTime = 0;
      this.chargeCoreMesh.visible = false;
      this.chargeHaloMesh.visible = false;
      this.chargeParticles.visible = false;
      this.beamGroup.visible = false;
      this.muzzleLight.intensity = 0;
    }

    return {
      phase: this.phase,
      irisSpread,
      coreGlowBoost,
      maglevSurge,
      shakeIntensity,
      flashStrength,
    };
  }
}
