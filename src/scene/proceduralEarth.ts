import * as THREE from 'three';
import type { QualityLevel } from '../data/archiveData';
import type { ProceduralMaterialSuite } from './proceduralMaterials';

/**
 * 100% Pure-Code Procedural Frozen Wandering Earth & Heavy-Fusion Planetary Engines (§09).
 * ZERO external images, models, or textures:
 * - Multi-octave 3D Simplex + Ridged FBM glaciated snowball-Earth crust (fractured frozen oceans,
 *   snow-blanketed continents, dark exposed alpine mountain spines, drifting cirrus clouds)
 * - Night-side subterranean city thermal glow & micro-engine clusters strictly on continental shields
 * - 14 High-Tech Hexagonal Stepped Armored Planetary Engine Complexes with:
 *   (1) Grounded stepped titanium/gunmetal caldera megastructure bases (zero floating)
 *   (2) Atmospheric cloud-scattering ionization halos hugging Earth's surface
 *   (3) Twin-layer volumetric GLSL collimated Mach-diamond heavy-fusion plasma pillars
 * - Crisp electric-blue Rayleigh upper-atmosphere scattering shell synced in real time to uSunDir
 */
export class ProceduralWanderingEarth {
  public readonly group = new THREE.Group();
  public readonly earthGroup = new THREE.Group();
  public readonly earthRadius = 16.5;

  private earthMat!: THREE.ShaderMaterial;
  private atmosphereMat!: THREE.ShaderMaterial;
  private plumeCoreMat!: THREE.ShaderMaterial;
  private plumeSheathMat!: THREE.ShaderMaterial;
  private baseGlowMat!: THREE.ShaderMaterial;

  constructor(private readonly mats: ProceduralMaterialSuite) {
    this.buildProceduralEarthSurface();
    this.buildAtmosphereShell();
    this.buildPlanetaryEngines();

    // Positioned cleanly in the upper-left dark cosmic void of Full Overview (02) opposite colossal Jupiter,
    // maintaining >190 units clearance from Jupiter and >230 units clearance from Navigator Station!
    this.earthGroup.position.set(-222.5, -18.0, -112.9);
    // Subtle axial tilt so the northern Eurasian/equatorial Planetary Engine arc gleams clearly!
    this.earthGroup.rotation.set(0.18, 0.52, -0.24);
    this.group.add(this.earthGroup);
  }

  public getWorldCenter(out = new THREE.Vector3()): THREE.Vector3 {
    return this.earthGroup.getWorldPosition(out);
  }

  public setQuality(q: QualityLevel): void {
    this.earthMat.uniforms.uOctaves.value = q === 'high' ? 5.0 : q === 'medium' ? 4.0 : 3.0;
  }

  public setSunDirection(dir: THREE.Vector3): void {
    const n = dir.clone().normalize();
    this.earthMat.uniforms.uSunDir.value.copy(n);
    this.atmosphereMat.uniforms.uSunDir.value.copy(n);
  }

  private buildProceduralEarthSurface(): void {
    const geo = new THREE.SphereGeometry(this.earthRadius, 96, 72);

    this.earthMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.95, 0.24, 0.16).normalize() },
        uOctaves: { value: 5.0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vObjPos;
        varying vec3 vWorldNormal;
        varying vec3 vViewDir;
        void main() {
          vObjPos = normalize(position);
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform float uOctaves;

        varying vec3 vObjPos;
        varying vec3 vWorldNormal;
        varying vec3 vViewDir;

        // --- Seamless 3D Simplex Noise ---
        vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
        vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

        float snoise(vec3 v) {
          const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
          const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
          vec3 i = floor(v + dot(v, C.yyy));
          vec3 x0 = v - i + dot(i, C.xxx);
          vec3 g = step(x0.yzx, x0.xyz);
          vec3 l = 1.0 - g;
          vec3 i1 = min(g.xyz, l.zxy);
          vec3 i2 = max(g.xyz, l.zxy);
          vec3 x1 = x0 - i1 + C.xxx;
          vec3 x2 = x0 - i2 + C.yyy;
          vec3 x3 = x0 - D.yyy;
          i = mod(i, 289.0);
          vec4 p = permute(permute(permute(
                    i.z + vec4(0.0, i1.z, i2.z, 1.0))
                  + i.y + vec4(0.0, i1.y, i2.y, 1.0))
                  + i.x + vec4(0.0, i1.x, i2.x, 1.0));
          float n_ = 1.0 / 7.0;
          vec3 ns = n_ * D.wyz - D.xzx;
          vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
          vec4 x_ = floor(j * ns.z);
          vec4 y_ = floor(j - 7.0 * x_);
          vec4 x = x_ * ns.x + ns.yyyy;
          vec4 y = y_ * ns.x + ns.yyyy;
          vec4 h = 1.0 - abs(x) - abs(y);
          vec4 b0 = vec4(x.xy, y.xy);
          vec4 b1 = vec4(x.zw, y.zw);
          vec4 s0 = floor(b0) * 2.0 + 1.0;
          vec4 s1 = floor(b1) * 2.0 + 1.0;
          vec4 sh = -step(h, vec4(0.0));
          vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
          vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
          vec3 p0 = vec3(a0.xy, h.x);
          vec3 p1 = vec3(a0.zw, h.y);
          vec3 p2 = vec3(a1.xy, h.z);
          vec3 p3 = vec3(a1.zw, h.w);
          vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
          p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
          vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
          m = m * m;
          return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
        }

        float fbm(vec3 p, float octs) {
          float sum = 0.0;
          float amp = 0.5;
          float freq = 1.0;
          for (int i = 0; i < 6; i++) {
            if (float(i) >= octs) break;
            sum += amp * snoise(p * freq);
            freq *= 2.06;
            amp *= 0.48;
          }
          return sum;
        }

        float ridgedFbm(vec3 p, float octs) {
          float sum = 0.0;
          float amp = 0.52;
          float freq = 1.0;
          for (int i = 0; i < 5; i++) {
            if (float(i) >= octs) break;
            float n = 1.0 - abs(snoise(p * freq));
            sum += amp * n * n;
            freq *= 2.14;
            amp *= 0.47;
          }
          return sum;
        }

        vec3 rotY(vec3 p, float a) {
          float c = cos(a), s = sin(a);
          return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
        }

        void main() {
          vec3 p = normalize(vObjPos);
          vec3 N = normalize(vWorldNormal);
          vec3 L = normalize(uSunDir);
          vec3 V = normalize(vViewDir);

          // 1. Continental Tectonics & Snowball-Earth Glaciated Topography
          float contRaw = fbm(p * 1.95 + vec3(1.4, -0.6, 2.2), min(uOctaves, 5.0));
          float coastDetail = fbm(p * 6.8 + vec3(4.1, 2.3, -1.7), min(uOctaves, 4.0));
          float landElev = contRaw + coastDetail * 0.22;
          float landMask = smoothstep(0.02, 0.14, landElev);

          // Frozen oceanic sea-ice pack with pressure ridges & refrozen dark cyan-slate ice leads
          float iceCrack = ridgedFbm(p * 11.5 + vec3(0.0, 2.7, 0.0), min(uOctaves, 3.0));
          float iceLead = smoothstep(0.76, 0.93, iceCrack);
          float seaIceVar = fbm(p * 5.2, min(uOctaves, 3.0));
          vec3 cFrozenOceanDeep = vec3(0.16, 0.28, 0.42); // Deep frozen arctic ocean slate
          vec3 cFrozenOceanIce  = vec3(0.56, 0.69, 0.80); // Glaciated pale-cyan sea ice crust
          vec3 cIceRidge        = vec3(0.84, 0.91, 0.96); // Bright pressure-ridge snow crust
          vec3 oceanCol = mix(cFrozenOceanDeep, cFrozenOceanIce, smoothstep(-0.35, 0.45, seaIceVar));
          oceanCol = mix(oceanCol, cIceRidge, iceLead * 0.58);

          // Glaciated Continents: snowy plateaus, frozen grey-tan basins & exposed dark basalt alpine spines!
          float mtnRidge = ridgedFbm(p * 7.8 + vec3(-2.3, 1.1, 3.5), min(uOctaves, 4.0));
          float mtnMask = smoothstep(0.52, 0.84, mtnRidge) * smoothstep(0.12, 0.34, landElev);
          float polarIce = smoothstep(0.42, 0.78, abs(p.y) + seaIceVar * 0.14);

          vec3 cFrozenBasin   = vec3(0.48, 0.52, 0.56); // Wind-scoured frozen tundra/basin
          vec3 cGlacierSnow   = vec3(0.82, 0.87, 0.92); // Crisp glacial snow blanket
          vec3 cAlpineBasalt  = vec3(0.20, 0.23, 0.28); // Exposed jagged dark alpine rock ridges
          vec3 landCol = mix(cFrozenBasin, cGlacierSnow, smoothstep(-0.15, 0.48, coastDetail + polarIce * 0.55));
          landCol = mix(landCol, cAlpineBasalt, mtnMask * 0.76);
          // Snow-dusted high mountain peaks
          landCol = mix(landCol, vec3(0.92, 0.95, 0.98), smoothstep(0.78, 0.94, mtnRidge) * mtnMask * 0.55);

          vec3 surfaceCol = mix(oceanCol, landCol, landMask);

          // Subtle coastline pressure-ice shelf highlight
          float coastBand = exp(-pow((landElev - 0.08) / 0.045, 2.0));
          surfaceCol = mix(surfaceCol, cIceRidge, coastBand * 0.28);

          // 2. Drifting High-Altitude Frozen Cirrus & Cyclone Cloud Layer
          vec3 cP = rotY(p, uTime * 0.008);
          float swirl = fbm(cP * 3.2, 3.0);
          float cloudRaw = fbm(cP * 5.6 + vec3(swirl * 1.15, swirl * 0.65, -swirl * 0.95), min(uOctaves, 4.0));
          float cloudMask = smoothstep(0.14, 0.58, cloudRaw) * 0.66;

          // Subtle cloud shadow offset slightly opposite sun direction
          float cloudShadow = smoothstep(0.18, 0.60, fbm((cP - L * 0.014) * 5.6 + vec3(swirl * 1.15, swirl * 0.65, -swirl * 0.95), 3.0));
          surfaceCol *= (1.0 - cloudShadow * 0.24 * (1.0 - cloudMask));

          vec3 col = mix(surfaceCol, vec3(0.94, 0.97, 1.0), cloudMask);

          // 3. Physically Calibrated Solar Illumination, Icy Ocean Specular & Rayleigh Scattering
          float ndl = dot(N, L);
          float viewDot = clamp(dot(N, V), 0.0001, 1.0);
          float reliefLift = (mtnMask * 0.065 + cloudMask * 0.04);
          float diffuse = smoothstep(-0.08, 0.78, ndl + reliefLift) * smoothstep(-0.14, 0.04, ndl);
          float limbDark = pow(viewDot, 0.30);

          // Subtle grazing specular ice-sheet glint on frozen sea-ice plains (not matte mountains/clouds)
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 42.0) * (1.0 - landMask) * (1.0 - cloudMask) * diffuse * 0.42;

          // Crisp amber-copper twilight terminator band
          float termBand = exp(-pow((ndl + 0.015) / 0.075, 2.0));
          vec3 twilight = vec3(0.62, 0.32, 0.16) * termBand * 0.16;

          // Vivid ice-blue Rayleigh atmospheric scattering along sunlit limb
          float fresnel = pow(max(1.0 - viewDot, 0.0001), 3.4);
          float litLimb = smoothstep(-0.15, 0.45, ndl);
          vec3 limbScatter = mix(vec3(0.32, 0.70, 1.0), vec3(0.74, 0.94, 1.0), pow(max(1.0 - viewDot, 0.0001), 1.5)) * fresnel * litLimb * 1.55;

          // 4. Night-Side Underground Cities & 10,000-Engine Micro Thermal Clusters (strictly on continental night side!)
          float nightMask = smoothstep(0.05, -0.22, ndl);
          float cityNoiseA = snoise(p * 26.0);
          float cityNoiseB = snoise(p * 64.0 + vec3(3.1, -2.4, 5.7));
          float cluster = smoothstep(0.36, 0.74, cityNoiseA) * smoothstep(0.46, 0.86, cityNoiseB);
          float nightPts = cluster * landMask * (1.0 - cloudMask * 0.72) * nightMask;
          // Subtle blend of underground-city warm amber thermal vents & tiny blue-white planetary engine beacons
          vec3 cityCol = mix(vec3(1.0, 0.62, 0.24), vec3(0.45, 0.86, 1.0), smoothstep(0.55, 0.82, snoise(p * 42.0)));
          vec3 nightEmissive = cityCol * nightPts * 1.55;

          vec3 finalCol = col * (0.004 + diffuse * limbDark * 1.28)
                        + vec3(0.84, 0.94, 1.0) * spec
                        + twilight
                        + limbScatter
                        + nightEmissive;

          gl_FragColor = vec4(finalCol, 1.0);
        }
      `,
    });

    const earthMesh = new THREE.Mesh(geo, this.earthMat);
    this.earthGroup.add(earthMesh);
  }

  private buildAtmosphereShell(): void {
    // Razor-thin physically hugged orbital atmosphere shell (1.024*R, strictly lit on sunlit hemisphere -> ZERO detached dark-side outline!)
    const atmoGeo = new THREE.SphereGeometry(this.earthRadius * 1.024, 72, 54);
    this.atmosphereMat = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.95, 0.24, 0.16).normalize() },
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
        uniform vec3 uSunDir;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewDir);
          float rimBase = clamp(0.64 - dot(N, V), 0.0001, 1.0);
          float rim = pow(rimBase, 4.8);
          float sunDot = dot(N, normalize(uSunDir));
          float sunSide = smoothstep(-0.12, 0.48, sunDot);
          vec3 col = mix(vec3(0.22, 0.62, 1.0), vec3(0.74, 0.94, 1.0), smoothstep(-0.02, 0.55, sunDot));
          float alpha = clamp(rim * 1.15 * sunSide, 0.0, 0.80);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.earthGroup.add(new THREE.Mesh(atmoGeo, this.atmosphereMat));
  }

  /**
   * High-Tech Film-Grade Heavy-Fusion Planetary Engines (流浪地球行星发动机集群):
   * - Tight, coherent Eurasian / Northern-Hemisphere propulsion cluster + restrained equatorial torque array
   *   (pushes along a unified propulsion hemisphere — ZERO spiky sea-urchin look!)
   * - Monumental-scale multi-tiered dark-titanium hexagonal citadel calderas grounded cleanly in Earth's crust
   * - Soft azure-cyan atmospheric cloud ionization halos lighting the surrounding frozen cloud deck
   * - Slender, high-tech electric-blue-to-white collimated Mach-diamond plasma jets (realistic orbital proportion!)
   */
  private buildPlanetaryEngines(): void {
    // Shared Layer A: Razor-Slender Incandescent White-to-Azure Collimated Core Jet
    this.plumeCoreMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 } },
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
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float along = clamp(vUv.y, 0.0, 1.0);
          float edge = pow(max(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0001), 1.35);
          float axial = pow(max(1.0 - along, 0.0001), 1.85) * smoothstep(0.0, 0.04, along);
          float mach = pow(max(sin(along * 48.0 - uTime * 24.0), 0.0001), 5.0) * (1.0 - along);
          float shimmer = 0.90 + 0.10 * sin(along * 72.0 - uTime * 36.0);
          // Rich high-tech electric azure-cyan outer plasma -> crisp pure-white core!
          vec3 col = mix(vec3(0.14, 0.62, 1.0), vec3(0.95, 0.99, 1.0), pow(max(1.0 - along, 0.0001), 1.45) * 0.78 + mach * 0.48);
          float alpha = clamp(edge * axial * shimmer * (1.15 + mach * 0.55), 0.0, 0.95);
          gl_FragColor = vec4(col * 2.15, alpha);
        }
      `,
    });

    // Shared Layer B: Feathered Electric-Blue Cherenkov Ionization Sheath
    this.plumeSheathMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 } },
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
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float along = clamp(vUv.y, 0.0, 1.0);
          float edge = pow(max(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0001), 2.3);
          float axial = pow(max(1.0 - along, 0.0001), 2.1) * smoothstep(0.0, 0.05, along);
          float wave = 0.86 + 0.14 * sin(along * 30.0 - uTime * 18.0);
          vec3 col = mix(vec3(0.08, 0.44, 1.0), vec3(0.42, 0.84, 1.0), pow(max(1.0 - along, 0.0001), 1.5));
          float alpha = clamp(edge * axial * wave * 0.58, 0.0, 0.76);
          gl_FragColor = vec4(col * 1.45, alpha);
        }
      `,
    });

    // Shared Layer C: Soft Surface Atmospheric Ionization & Cloud-Scatter Halo around each Engine Citadel
    this.baseGlowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 1.0) discard;
          float pulse = 0.94 + 0.06 * sin(uTime * 5.5);
          float innerHot = exp(-r * r * 18.0);
          float atmoSpread = exp(-r * r * 4.2);
          // Vivid azure-cyan atmospheric cloud scatter + subtle molten amber thermal foundation glow
          vec3 col = vec3(0.14, 0.62, 1.0) * atmoSpread * 1.05
                   + vec3(0.92, 0.98, 1.0) * innerHot * 1.75
                   + vec3(1.0, 0.48, 0.16) * exp(-pow((r - 0.22) / 0.08, 2.0)) * 0.30;
          float alpha = clamp((atmoSpread * 0.48 + innerHot * 0.82) * pulse, 0.0, 0.88);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    // Precision Multi-Tiered Dark-Titanium Planetary Engine Citadel Geometries (realistic planetary proportion!)
    const basePlinthGeo = new THREE.CylinderGeometry(0.46, 0.78, 0.22, 6);
    const midDeckGeo = new THREE.CylinderGeometry(0.32, 0.48, 0.20, 12);
    const upperNozzleGeo = new THREE.CylinderGeometry(0.22, 0.30, 0.20, 12);
    const crownRingGeo = new THREE.TorusGeometry(0.24, 0.038, 8, 12);
    crownRingGeo.rotateX(Math.PI / 2);
    const outerCollarGeo = new THREE.TorusGeometry(0.46, 0.032, 8, 6);
    outerCollarGeo.rotateX(Math.PI / 2);
    const pitGeo = new THREE.CircleGeometry(0.20, 14);
    pitGeo.rotateX(-Math.PI / 2);
    const pitMat = new THREE.MeshBasicMaterial({ color: '#d8f8ff' });
    const baseHaloGeo = new THREE.PlaneGeometry(3.2, 3.2);
    baseHaloGeo.rotateX(-Math.PI / 2);

    // Sleek, realistic atmospheric-piercing collimated heavy-fusion plasma jets (length ~5.2-7.2 vs 16.5 Earth radius!)
    const corePillarGeo = new THREE.CylinderGeometry(0.028, 0.092, 5.8, 12, 1, true);
    corePillarGeo.translate(0, 2.9, 0);
    const sheathPillarGeo = new THREE.CylinderGeometry(0.115, 0.21, 7.2, 14, 1, true);
    sheathPillarGeo.translate(0, 3.6, 0);

    // 22 Coherent Planetary Engine Citadels clustered along Earth's Northern/Eurasian Thrust Hemisphere
    // (produces the iconic unified directional crown of slender blue-white plasma jets from The Wandering Earth!)
    const engineSpecs: Array<{ latDeg: number; lonDeg: number; scale: number; plumeMult: number }> = [
      // Core Northern / Eurasian Heavy Propulsion Cluster (coherent directional arc!)
      { latDeg: 58, lonDeg: 52, scale: 0.44, plumeMult: 1.18 },
      { latDeg: 54, lonDeg: 32, scale: 0.42, plumeMult: 1.12 },
      { latDeg: 52, lonDeg: 74, scale: 0.43, plumeMult: 1.15 },
      { latDeg: 47, lonDeg: 44, scale: 0.45, plumeMult: 1.22 },
      { latDeg: 46, lonDeg: 62, scale: 0.44, plumeMult: 1.18 },
      { latDeg: 44, lonDeg: 18, scale: 0.40, plumeMult: 1.04 },
      { latDeg: 42, lonDeg: 86, scale: 0.42, plumeMult: 1.10 },
      { latDeg: 38, lonDeg: 52, scale: 0.46, plumeMult: 1.24 },
      { latDeg: 36, lonDeg: 34, scale: 0.41, plumeMult: 1.06 },
      { latDeg: 35, lonDeg: 70, scale: 0.43, plumeMult: 1.12 },
      { latDeg: 32, lonDeg: 98, scale: 0.40, plumeMult: 1.02 },
      { latDeg: 30, lonDeg: 14, scale: 0.39, plumeMult: 0.96 },
      { latDeg: 27, lonDeg: 48, scale: 0.42, plumeMult: 1.08 },
      { latDeg: 25, lonDeg: 64, scale: 0.41, plumeMult: 1.04 },
      { latDeg: 24, lonDeg: 82, scale: 0.40, plumeMult: 1.00 },
      { latDeg: 64, lonDeg: 64, scale: 0.38, plumeMult: 0.96 },
      { latDeg: 62, lonDeg: 40, scale: 0.38, plumeMult: 0.94 },
      { latDeg: 40, lonDeg: -4, scale: 0.38, plumeMult: 0.92 },
      // Equatorial Steering Torque Engines (restrained stabilization arc along lower-right & terminator)
      { latDeg: 14, lonDeg: 56, scale: 0.37, plumeMult: 0.88 },
      { latDeg: 12, lonDeg: 30, scale: 0.36, plumeMult: 0.86 },
      { latDeg: 10, lonDeg: 88, scale: 0.36, plumeMult: 0.85 },
      { latDeg: 18, lonDeg: 108, scale: 0.37, plumeMult: 0.88 },
    ];

    const upVec = new THREE.Vector3(0, 1, 0);

    engineSpecs.forEach((es) => {
      const lat = THREE.MathUtils.degToRad(es.latDeg);
      const lon = THREE.MathUtils.degToRad(es.lonDeg);
      const normal = new THREE.Vector3(
        Math.cos(lat) * Math.cos(lon),
        Math.sin(lat),
        Math.cos(lat) * Math.sin(lon),
      ).normalize();

      const site = new THREE.Group();
      // Embedded cleanly (-0.05) into Earth's crust so every citadel base sits 100% grounded!
      site.position.copy(normal).multiplyScalar(this.earthRadius - 0.05);
      site.quaternion.setFromUnitVectors(upVec, normal);

      // 1. Multi-Tiered Dark-Titanium Planetary Engine Citadel
      const mountGrp = new THREE.Group();
      mountGrp.scale.setScalar(es.scale);

      const plinth = new THREE.Mesh(basePlinthGeo, this.mats.darkStructuralSteel);
      plinth.position.y = 0.09;
      mountGrp.add(plinth);

      const outerCollar = new THREE.Mesh(outerCollarGeo, this.mats.gunmetalMachined);
      outerCollar.position.y = 0.20;
      mountGrp.add(outerCollar);

      const midDeck = new THREE.Mesh(midDeckGeo, this.mats.gunmetalMachined);
      midDeck.position.y = 0.28;
      mountGrp.add(midDeck);

      const upperNozzle = new THREE.Mesh(upperNozzleGeo, this.mats.titaniumHull);
      upperNozzle.position.y = 0.44;
      mountGrp.add(upperNozzle);

      const crown = new THREE.Mesh(crownRingGeo, this.mats.titaniumLight);
      crown.position.y = 0.54;
      mountGrp.add(crown);

      // 6 radial armored buttress fins grounding the fortress symmetrically 360° into the frozen crust
      for (let b = 0; b < 6; b++) {
        const ba = (b / 6) * Math.PI * 2;
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.28, 0.42), this.mats.darkStructuralSteel);
        fin.position.set(Math.sin(ba) * 0.54, 0.12, Math.cos(ba) * 0.54);
        fin.rotation.order = 'YXZ';
        fin.rotation.y = ba;
        fin.rotation.x = 0.46;
        mountGrp.add(fin);
      }

      // Incandescent blue-white heavy-fusion caldera throat
      const pit = new THREE.Mesh(pitGeo, pitMat);
      pit.position.y = 0.545;
      mountGrp.add(pit);
      site.add(mountGrp);

      // 2. Surface Atmospheric Ionization Halo lighting up Earth's cloud deck around the nozzle
      const halo = new THREE.Mesh(baseHaloGeo, this.baseGlowMat);
      halo.position.y = 0.22;
      halo.scale.setScalar(es.scale * 1.45);
      site.add(halo);

      // 3. Twin-Layer Volumetric GLSL Collimated Heavy-Fusion Plasma Jet
      const corePlume = new THREE.Mesh(corePillarGeo, this.plumeCoreMat);
      corePlume.position.y = 0.52 * es.scale;
      corePlume.scale.set(es.scale * 1.55, es.plumeMult, es.scale * 1.55);
      site.add(corePlume);

      const sheathPlume = new THREE.Mesh(sheathPillarGeo, this.plumeSheathMat);
      sheathPlume.position.y = 0.46 * es.scale;
      sheathPlume.scale.set(es.scale * 1.65, es.plumeMult, es.scale * 1.65);
      site.add(sheathPlume);

      this.earthGroup.add(site);
    });
  }

  public update(elapsed: number, dt: number): void {
    // Very slow majestic Wandering Earth drift (Earth stopped its rapid 24h spin via the equatorial torque engines!)
    this.earthGroup.rotation.y += dt * 0.0045;
    this.earthMat.uniforms.uTime.value = elapsed;
    this.plumeCoreMat.uniforms.uTime.value = elapsed;
    this.plumeSheathMat.uniforms.uTime.value = elapsed;
    this.baseGlowMat.uniforms.uTime.value = elapsed;
  }
}
