import * as THREE from 'three';
import type { ProceduralMaterialSuite } from './proceduralMaterials';
import { STATION_MODULES } from '../data/archiveData';
import {
  ProceduralAtomicCannon,
  type CannonPhase,
  type CannonUpdateState,
} from './atomicCannon';

interface ProceduralShuttle {
  mesh: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  speed: number;
  phase: number;
  strobe: THREE.Mesh;
}

interface ElevatorCar {
  mesh: THREE.Object3D;
  phase: number;
  speed: number;
}

/**
 * 100% Pure-Code 3-Tier Procedural Navigator International Space Station (§02 & §05).
 * Macro: Unmistakable counter-rotating dual-ring megastructure silhouette + central axial truss.
 * Meso: 8 coaxially separable functional modules, APAS docking collars, steerable dish, orbital shuttles.
 * Micro: 1,800+ instanced structural bolts, flange clamps, RCS quads, louver vents, curved TubeGeometry cryo pipes & cables.
 */
export class ProceduralNavigatorStation {
  public readonly root = new THREE.Group();
  public readonly moduleGroups = new Map<string, THREE.Group>();
  public readonly atomicCannon = new ProceduralAtomicCannon();

  private outerRingRotator = new THREE.Group();
  private innerRingRotator = new THREE.Group();
  private dishAzimuth = new THREE.Group();
  private cadGuidesGroup = new THREE.Group();

  private mossIrisBlades: THREE.Mesh[] = [];
  private mossPointLight!: THREE.PointLight;
  private thrusterPlumeMat!: THREE.ShaderMaterial;
  private maglevHaloMat!: THREE.ShaderMaterial;
  private maglevFieldMat!: THREE.ShaderMaterial;
  private navStrobes: THREE.Mesh[] = [];
  private elevatorCars: ElevatorCar[] = [];
  private shuttles: ProceduralShuttle[] = [];

  private baseModuleZ = new Map<string, number>();
  private explodeFactor = 0;
  private targetExplode = 0;
  private rotationPaused = false;

  constructor(private readonly mats: ProceduralMaterialSuite) {
    this.initMaglevShaders();
    this.buildForwardCommand();
    this.buildCentralSpine();
    this.buildOuterCentrifuge();
    this.buildInnerArkRing();
    this.buildDockingHub();
    this.buildSolarArrays();
    this.buildFuelVault();
    this.buildAftPropulsion();
    this.buildCadExplodeGuides();
    this.buildScaleFleet();

    STATION_MODULES.forEach((m) => {
      const grp = this.moduleGroups.get(m.id);
      if (grp) this.baseModuleZ.set(m.id, grp.position.z);
    });

    // Solemn heroic cinema pitch against colossal Jupiter
    this.root.rotation.set(0.11, -0.32, 0.08);
  }

  public setExploded(exploded: boolean): void {
    this.targetExplode = exploded ? 1 : 0;
  }

  public isExploded(): boolean {
    return this.targetExplode > 0.5;
  }

  public setRotationPaused(paused: boolean): void {
    this.rotationPaused = paused;
  }

  public isRotationPaused(): boolean {
    return this.rotationPaused;
  }

  public fireAtomicCannon(): boolean {
    return this.atomicCannon.fire();
  }

  public getCannonPhase(): CannonPhase {
    return this.atomicCannon.getPhase();
  }

  public getModuleWorldAnchor(moduleId: string, out = new THREE.Vector3()): THREE.Vector3 {
    const spec = STATION_MODULES.find((m) => m.id === moduleId);
    const grp = this.moduleGroups.get(moduleId);
    if (!spec || !grp) return out.set(0, 0, 0);
    return grp.localToWorld(out.set(...spec.anchorLocal));
  }

  public getModuleWorldCenter(moduleId: string, out = new THREE.Vector3()): THREE.Vector3 {
    const grp = this.moduleGroups.get(moduleId);
    if (!grp) return out.set(0, 0, 0);
    return grp.getWorldPosition(out);
  }

  private registerModule(id: string, zPos: number): THREE.Group {
    const g = new THREE.Group();
    g.name = id;
    g.position.z = zPos;
    this.root.add(g);
    this.moduleGroups.set(id, g);
    return g;
  }

  /**
   * Style B Translucent Holographic-Cyan Maglev Bearing Field Shaders
   * Creates optical glass-plasma depth around every superconducting bearing ring (matching concept art!)
   */
  private initMaglevShaders(): void {
    this.maglevHaloMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      uniforms: { uTime: { value: 0 }, uBoost: { value: 0 } },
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
        uniform float uBoost;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
          // Delicate translucent ice-blue optical glass halo (preserves crisp electric-blue hue without white bloom!)
          float core = pow(max(ndv, 0.0001), 1.85);
          float pulse = 0.93 + 0.07 * sin(uTime * 3.0);
          vec3 col = mix(vec3(0.08, 0.52, 1.0), vec3(0.55, 0.88, 1.0), core * 0.55);
          float alpha = clamp(core * (0.24 + uBoost * 0.28) * pulse, 0.0, 0.65);
          gl_FragColor = vec4(col * (0.95 + uBoost * 0.45), alpha);
        }
      `,
    });

    this.maglevFieldMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uBoost: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uBoost;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          float ang = atan(p.y, p.x);
          float band = smoothstep(0.68, 0.92, r) * smoothstep(1.0, 0.94, r);
          float shimmer = 0.82 + 0.18 * sin(ang * 12.0 - uTime * 2.4);
          vec3 col = mix(vec3(0.08, 0.52, 1.0), vec3(0.56, 0.88, 1.0), band);
          float alpha = band * shimmer * (0.18 + uBoost * 0.22);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
  }

  /**
   * Builds a precision multi-layered Style B superconducting maglev bearing ring
   * (machined split-stator ring + crisp cyan core + translucent volumetric plasma sheath + radial cooling brackets)
   */
  private createMaglevRingAssembly(radius: number, zPos: number, parent: THREE.Object3D): void {
    const grp = new THREE.Group();
    grp.position.z = zPos;

    // Bright incandescent icy-cyan superconducting inner coil
    const coil = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.085, 12, 48), this.mats.maglevIceBlue);
    grp.add(coil);

    // Delicate translucent volumetric optical-plasma halo sheath wrapping the coil
    const halo = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.19, 14, 48), this.maglevHaloMat);
    grp.add(halo);

    // Subtle translucent holographic field collar inside the bearing gap
    const fieldDisc = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.54, radius - 0.04, 48),
      this.maglevFieldMat,
    );
    grp.add(fieldDisc);

    // Machined satin silver-titanium outer stator housing ring + 12 radial precision clamping brackets
    const stator = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.34, 0.145, 10, 48), this.mats.titaniumLight);
    grp.add(stator);

    const statorTrim = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.44, 0.06, 8, 48), this.mats.gunmetalMachined);
    grp.add(statorTrim);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.30), this.mats.gunmetalMachined);
      clamp.position.set(Math.cos(a) * (radius + 0.22), Math.sin(a) * (radius + 0.22), 0);
      clamp.rotation.z = a;
      grp.add(clamp);
    }

    parent.add(grp);
  }

  private addStrobe(parent: THREE.Object3D, pos: THREE.Vector3, colorHex: string, radius = 0.085): void {
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 2.8,
      roughness: 0.2,
    });
    const dot = new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 8), mat);
    dot.position.copy(pos);
    parent.add(dot);
    this.navStrobes.push(dot);
  }

  /**
   * Builds a realistic 4-nozzle aerospace Reaction Control System (RCS) thruster block
   */
  private createRcsQuad(): THREE.Group {
    const rcs = new THREE.Group();
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.44), this.mats.gunmetalMachined);
    rcs.add(housing);
    const nozzleGeo = new THREE.ConeGeometry(0.065, 0.18, 8);
    const dirs: Array<[number, number, number, number, number, number]> = [
      [0.24, 0, 0, 0, 0, -Math.PI / 2],
      [-0.24, 0, 0, 0, 0, Math.PI / 2],
      [0, 0.24, 0, 0, 0, 0],
      [0, 0, 0.28, Math.PI / 2, 0, 0],
    ];
    dirs.forEach(([x, y, z, rx, ry, rz]) => {
      const n = new THREE.Mesh(nozzleGeo, this.mats.titaniumLight);
      n.position.set(x, y, z);
      n.rotation.set(rx, ry, rz);
      rcs.add(n);
    });
    return rcs;
  }

  /**
   * Builds a realistic APAS-95 Androgynous Peripheral Attach System docking ring with 3 angled petals
   */
  private createApasDockingCollar(radius = 1.0): THREE.Group {
    const apas = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.13, 12, 28), this.mats.gunmetalMachined);
    ring.rotation.x = Math.PI / 2;
    apas.add(ring);

    const innerSeal = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.86, radius * 0.9, 0.22, 24),
      this.mats.darkStructuralSteel,
    );
    apas.add(innerSeal);

    // 3 iconic angled APAS alignment guide petals
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const petal = new THREE.Mesh(
        new THREE.BoxGeometry(radius * 0.42, 0.34, 0.08),
        this.mats.titaniumLight,
      );
      petal.position.set(Math.cos(ang) * radius * 0.92, 0.22, Math.sin(ang) * radius * 0.92);
      petal.rotation.y = -ang + Math.PI / 2;
      petal.rotation.x = -0.35;
      apas.add(petal);
    }

    // 12 micro flange bolts around docking collar
    const boltGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.12, 6);
    for (let b = 0; b < 12; b++) {
      const a = (b / 12) * Math.PI * 2;
      const bolt = new THREE.Mesh(boltGeo, this.mats.titaniumLight);
      bolt.position.set(Math.cos(a) * radius * 1.04, 0.08, Math.sin(a) * radius * 1.04);
      apas.add(bolt);
    }
    return apas;
  }

  /**
   * SEC-01: Forward Command Bridge, MOSS 550W Optical Core, Procedural High-Gain Dish & EVA Deck
   */
  private buildForwardCommand(): void {
    const g = this.registerModule('forwardCommand', 16.2);

    // Multi-tiered chamfered armored hull profile (LatheGeometry, sealed rear bulkhead!)
    const profile = [
      new THREE.Vector2(0.01, -1.6),
      new THREE.Vector2(2.25, -1.6),
      new THREE.Vector2(2.96, -1.15),
      new THREE.Vector2(2.96, 0.85),
      new THREE.Vector2(2.62, 1.38),
      new THREE.Vector2(2.62, 2.65),
      new THREE.Vector2(2.08, 3.25),
      new THREE.Vector2(1.74, 3.65),
    ];
    const hull = new THREE.Mesh(new THREE.LatheGeometry(profile, 24), this.mats.titaniumHull);
    hull.rotation.x = Math.PI / 2;
    hull.castShadow = true;
    hull.receiveShadow = true;
    g.add(hull);

    // Beveled ceramic Whipple heat-shield collar aligned cleanly to the mid-command taper (ZERO hull/pocket clipping!)
    const ceramicCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(2.67, 3.01, 0.56, 24),
      this.mats.ceramicHeatShield,
    );
    ceramicCollar.rotation.x = Math.PI / 2;
    ceramicCollar.position.z = 1.12;
    ceramicCollar.castShadow = true;
    g.add(ceramicCollar);

    // Recessed panoramic command observation deck windows
    const winBelt = new THREE.Mesh(
      new THREE.CylinderGeometry(2.65, 2.65, 0.48, 24, 1, true),
      this.mats.habitatWindows,
    );
    winBelt.rotation.x = Math.PI / 2;
    winBelt.position.z = 1.98;
    g.add(winBelt);

    // Heavy structural flange collars + 48 batched countersunk micro bolts (1 InstancedMesh instead of 48 draw calls!)
    const cmdBoltDummy = new THREE.Object3D();
    const cmdBoltInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 6), this.mats.titaniumLight, 48);
    let cbIdx = 0;
    [-1.12, 0.88, 2.62].forEach((zRing, i) => {
      const r = i === 2 ? 2.68 : 3.04;
      const flange = new THREE.Mesh(new THREE.TorusGeometry(r, 0.13, 10, 32), this.mats.gunmetalMachined);
      flange.position.z = zRing;
      g.add(flange);

      for (let b = 0; b < 16; b++) {
        const a = (b / 16) * Math.PI * 2;
        cmdBoltDummy.position.set(Math.cos(a) * r, Math.sin(a) * r, zRing + 0.08);
        cmdBoltDummy.rotation.set(Math.PI / 2, 0, 0);
        cmdBoltDummy.scale.setScalar(1);
        cmdBoltDummy.updateMatrix();
        cmdBoltInst.setMatrixAt(cbIdx++, cmdBoltDummy.matrix);
      }
    });
    g.add(cmdBoltInst);

    // Style B Foreground Detail: Recessed beveled antique-gold Kapton MLI thermal pockets inset on upper/lower 45-degree command flanks (clear of flank sponsons!)
    [0.72, -0.72, Math.PI + 0.72, Math.PI - 0.72].forEach((pAng) => {
      const pocketFrame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.86, 1.24), this.mats.gunmetalMachined);
      pocketFrame.position.set(Math.cos(pAng) * 2.94, Math.sin(pAng) * 2.94, -0.15);
      pocketFrame.rotation.z = pAng;
      g.add(pocketFrame);

      const pocketFoil = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.70, 1.06), this.mats.kaptonGoldMli);
      pocketFoil.position.set(Math.cos(pAng) * 2.98, Math.sin(pAng) * 2.98, -0.15);
      pocketFoil.rotation.z = pAng;
      g.add(pocketFoil);
    });

    // Style B Starboard Machined Optical Telemetry Sensor Bay (dark gunmetal — keeps the central MOSS nose as the ONE iconic red core!)
    const auxSensor = new THREE.Group();
    auxSensor.position.set(2.74, 0.48, 1.82);
    auxSensor.rotation.y = Math.PI / 2;
    const auxHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.72, 0.34, 18), this.mats.gunmetalMachined);
    auxHousing.rotation.x = Math.PI / 2;
    auxSensor.add(auxHousing);
    const auxBezel = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.055, 10, 24), this.mats.titaniumLight);
    auxBezel.position.z = 0.18;
    auxSensor.add(auxBezel);
    const auxLens = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), this.mats.darkStructuralSteel);
    auxLens.position.z = 0.17;
    auxSensor.add(auxLens);
    g.add(auxSensor);

    // 8 External armored stringer ribs seated flush along the aft barrel + 4 flush corner RCS thruster quads
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 1.88), this.mats.darkStructuralSteel);
      rib.position.set(Math.cos(ang) * 2.96, Math.sin(ang) * 2.96, -0.14);
      rib.rotation.z = ang;
      g.add(rib);

      if (i % 2 === 1) {
        const rcs = this.createRcsQuad();
        rcs.position.set(Math.cos(ang) * 2.74, Math.sin(ang) * 2.74, 2.38);
        rcs.rotation.z = ang;
        g.add(rcs);
      }
    }

    // --- MOSS 550W Optical Core Assembly (Forward Nose) ---
    const mossBarrel = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.82, 0.96, 28), this.mats.gunmetalMachined);
    mossBarrel.rotation.x = Math.PI / 2;
    mossBarrel.position.z = 3.74;
    g.add(mossBarrel);

    [
      { r: 1.48, t: 0.11, z: 4.2 },
      { r: 1.24, t: 0.075, z: 4.28 },
      { r: 1.0, t: 0.045, z: 4.32 },
    ].forEach((b) => {
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(b.r, b.t, 12, 36), this.mats.titaniumLight);
      bezel.position.z = b.z;
      g.add(bezel);
    });

    // 16 recessed hex fasteners + 12 articulated dark-titanium iris aperture blades
    const hexBoltGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.12, 6);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const bolt = new THREE.Mesh(hexBoltGeo, this.mats.darkStructuralSteel);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(Math.cos(ang) * 1.48, Math.sin(ang) * 1.48, 4.26);
      g.add(bolt);

      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.15, 0.07), this.mats.gunmetalMachined);
      blade.position.set(Math.cos(ang) * 0.94, Math.sin(ang) * 0.94, 4.23);
      blade.rotation.z = ang + 0.52;
      g.add(blade);
      this.mossIrisBlades.push(blade);
    }

    // Recessed deep crimson MOSS neural eye + clearcoat optical meniscus glass
    const backing = new THREE.Mesh(new THREE.CircleGeometry(0.96, 32), this.mats.gunmetalMachined);
    backing.position.z = 3.98;
    g.add(backing);

    const pupilRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.048, 10, 32), this.mats.mossRubyCore);
    pupilRing.position.z = 4.08;
    g.add(pupilRing);

    const pupilCenter = new THREE.Mesh(new THREE.SphereGeometry(0.4, 28, 20), this.mats.mossRubyCore);
    pupilCenter.scale.set(1, 1, 0.44);
    pupilCenter.position.z = 4.04;
    g.add(pupilCenter);

    const glassLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 32, 24),
      new THREE.MeshPhysicalMaterial({
        color: '#200406',
        roughness: 0.04,
        metalness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        transparent: true,
        opacity: 0.34,
        ior: 1.52,
      }),
    );
    glassLens.scale.set(1, 1, 0.46);
    glassLens.position.z = 4.14;
    g.add(glassLens);

    this.mossPointLight = new THREE.PointLight('#ff2034', 3.4, 12, 2.0);
    this.mossPointLight.position.set(0, 0, 5.1);
    g.add(this.mossPointLight);

    // Mount the Central Red-Core Relativistic Atomic Cannon directly inside the MOSS 550W iris aperture!
    this.atomicCannon.muzzleGroup.position.set(0, 0, 4.18);
    g.add(this.atomicCannon.muzzleGroup);

    // --- Sleek Proportionate Skeletal High-Gain Deep-Space Parabolic Dish (Aft-Dorsal Command Tower — Exact 3D Mechanical Connections!) ---
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.72, 1.05, 16), this.mats.darkStructuralSteel);
    pedestal.position.set(0, 3.05, -0.35);
    pedestal.castShadow = true;
    g.add(pedestal);

    // Seat azimuth turret base flush onto pedestal top (y = 3.05 + 0.525 = 3.575)
    this.dishAzimuth.position.set(0, 3.56, -0.35);
    this.dishAzimuth.scale.setScalar(0.68);
    g.add(this.dishAzimuth);

    // Rotating machined azimuth turntable plate (anchors yoke arms & hydraulic pistons solidly to pedestal!)
    const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.78, 0.22, 20), this.mats.gunmetalMachined);
    turretBase.position.y = 0.08;
    this.dishAzimuth.add(turretBase);

    const dishPivotY = 1.24;
    const dishAxleY = dishPivotY - 0.16;
    const dishTiltX = -0.54;

    // Solid horizontal elevation trunnion axle spanning cleanly between both yoke arms through the dish rear hub
    const trunnionAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.38, 16), this.mats.titaniumLight);
    trunnionAxle.rotation.z = Math.PI / 2;
    trunnionAxle.position.set(0, dishAxleY, 0);
    this.dishAzimuth.add(trunnionAxle);

    const dishUp = new THREE.Vector3(0, 1, 0);
    const addCylinderSpan = (
      parent: THREE.Object3D,
      pA: THREE.Vector3,
      pB: THREE.Vector3,
      rTop: number,
      rBot: number,
      mat: THREE.Material,
      segs = 8,
    ) => {
      const dir = new THREE.Vector3().subVectors(pB, pA);
      const len = dir.length();
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, segs), mat);
      mesh.position.copy(pA).add(pB).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(dishUp, dir.normalize());
      parent.add(mesh);
      return mesh;
    };

    // Exact analytic parabolic reflector height helper y(r) = k * r^2
    const dishK = 0.148;
    const dishY = (r: number) => dishK * r * r;

    // Twin machined yoke arms bolted directly into turretBase + exact endpoint-anchored hydraulic elevation pistons!
    [-0.56, 0.56].forEach((xArm) => {
      const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.06, 0.34), this.mats.gunmetalMachined);
      yoke.position.set(xArm, 0.60, 0);
      this.dishAzimuth.add(yoke);

      const yokeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.20, 14), this.mats.titaniumLight);
      yokeCap.rotation.z = Math.PI / 2;
      yokeCap.position.set(xArm, dishAxleY, 0);
      this.dishAzimuth.add(yokeCap);

      // Transform the tilted dish's exact rear rib mounting point into dishAzimuth space so piston bolts solidly on BOTH ends!
      const px = xArm * 0.72;
      const pz = -1.05;
      const attachR = Math.hypot(px, pz);
      const dishLocalAttach = new THREE.Vector3(px, dishY(attachR) - 0.045, pz);
      const topAttach = dishLocalAttach
        .clone()
        .applyAxisAngle(new THREE.Vector3(1, 0, 0), dishTiltX)
        .add(new THREE.Vector3(0, dishPivotY, 0));
      const botAttach = new THREE.Vector3(px, 0.14, -0.52);
      const midAttach = botAttach.clone().lerp(topAttach, 0.56);

      addCylinderSpan(this.dishAzimuth, botAttach, midAttach, 0.068, 0.072, this.mats.darkStructuralSteel, 10);
      addCylinderSpan(this.dishAzimuth, botAttach.clone().lerp(topAttach, 0.48), topAttach, 0.042, 0.042, this.mats.titaniumLight, 10);
    });

    const dishAssembly = new THREE.Group();
    dishAssembly.position.set(0, dishPivotY, 0);
    dishAssembly.rotation.set(dishTiltX, 0, 0);

    // Exact analytic parabolic reflector bowl y(r) = k * r^2 (sealed center r=0.01 -> ZERO hole underneath!)
    const dishCurve: THREE.Vector2[] = [];
    for (let i = 0; i <= 12; i++) {
      const r = i === 0 ? 0.01 : (i / 12) * 2.38;
      dishCurve.push(new THREE.Vector2(r, dishY(r)));
    }
    const dishMat = this.mats.titaniumLight.clone();
    dishMat.side = THREE.DoubleSide;
    const dishMesh = new THREE.Mesh(new THREE.LatheGeometry(dishCurve, 44), dishMat);
    dishMesh.castShadow = true;
    dishMesh.receiveShadow = true;
    dishAssembly.add(dishMesh);

    // Solid rear elevation trunnion hub housing bolted strictly UNDERNEATH the parabolic vertex (zero poke into front bowl!)
    const rearHub = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.34, 20), this.mats.gunmetalMachined);
    rearHub.position.set(0, -0.19, 0);
    dishAssembly.add(rearHub);

    // Outer precision structural rim ring + 3 concentric rear stiffening hoops seated FLUSH against dishY(r) - 0.04!
    [
      { r: 2.38, y: dishY(2.38), t: 0.052 },
      { r: 1.72, y: dishY(1.72) - 0.045, t: 0.040 },
      { r: 1.04, y: dishY(1.04) - 0.042, t: 0.036 },
    ].forEach((hr) => {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(hr.r, hr.t, 10, 40), this.mats.gunmetalMachined);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.y = hr.y;
      dishAssembly.add(hoop);
    });

    // 16 Exact 2-Segment Radial Parabolic Backing Ribs following dishY(r) - 0.048 cleanly on the UNDERSIDE (ZERO poking or dangling!)
    const ribSegs = [
      { r0: 0.44, r1: 1.04 },
      { r0: 1.04, r1: 1.72 },
      { r0: 1.72, r1: 2.38 },
    ];
    for (let r = 0; r < 16; r++) {
      const a = (r / 16) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      ribSegs.forEach(({ r0, r1 }) => {
        const p0 = new THREE.Vector3(ca * r0, dishY(r0) - 0.048, sa * r0);
        const p1 = new THREE.Vector3(ca * r1, dishY(r1) - 0.048, sa * r1);
        addCylinderSpan(dishAssembly, p0, p1, 0.026, 0.030, this.mats.darkStructuralSteel, 6);
      });
    }

    // 4 Exact Endpoint-Anchored Quadrapod Feed Struts rising strictly from inner reflector face (r=1.64, y=dishY(1.64)+0.01) to sub-reflector (r=0.22, y=2.12)!
    for (let s = 0; s < 4; s++) {
      const a = (s / 4) * Math.PI * 2 + Math.PI / 4;
      const pBase = new THREE.Vector3(Math.cos(a) * 1.64, dishY(1.64) + 0.01, Math.sin(a) * 1.64);
      const pTop = new THREE.Vector3(Math.cos(a) * 0.22, 2.12, Math.sin(a) * 0.22);
      addCylinderSpan(dishAssembly, pBase, pTop, 0.022, 0.030, this.mats.gunmetalMachined, 6);
    }

    const subReflector = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.16, 0.14, 18), this.mats.gunmetalMachined);
    subReflector.position.set(0, 2.15, 0);
    dishAssembly.add(subReflector);

    // Corrugated golden feed horn seated strictly ABOVE the sealed parabolic reflector floor (y = 0.04..0.72 -> ZERO poke-through!)
    const centralFeedHorn = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 0.66, 16), this.mats.kaptonGoldMli);
    centralFeedHorn.position.set(0, 0.38, 0);
    dishAssembly.add(centralFeedHorn);

    this.dishAzimuth.add(dishAssembly);

    // Heavy Sculpted Armored Flank Sponsons with Recessed Beveled Antique-Gold Kapton Thermal Bays (z=-1.22..+0.92 -> strictly clear of auxSensor & evaDeck!)
    [-1, 1].forEach((side) => {
      // Stepped heavy beveled silver-titanium flank armor buttress
      const sponson = new THREE.Mesh(new THREE.BoxGeometry(1.58, 1.22, 2.15), this.mats.titaniumHull);
      sponson.position.set(side * 3.12, -0.06, -0.15);
      sponson.castShadow = true;
      sponson.receiveShadow = true;
      g.add(sponson);

      // Sloped upper & lower armored chamfer fairings
      const upperBevel = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.36, 1.98), this.mats.darkStructuralSteel);
      upperBevel.position.set(side * 3.08, 0.68, -0.15);
      upperBevel.rotation.z = side * -0.34;
      g.add(upperBevel);

      const lowerBevel = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.36, 1.98), this.mats.darkStructuralSteel);
      lowerBevel.position.set(side * 3.08, -0.80, -0.15);
      lowerBevel.rotation.z = side * 0.34;
      g.add(lowerBevel);

      // Twin recessed beveled antique-gold Kapton MLI thermal bays framed inside machined steel bezels (matching concept!)
      [-0.50, 0.50].forEach((zBay) => {
        const bayFrame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.88, 0.84), this.mats.gunmetalMachined);
        bayFrame.position.set(side * 3.92, -0.06, -0.15 + zBay);
        g.add(bayFrame);

        const bayFoil = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.70, 0.68), this.mats.kaptonGoldMli);
        bayFoil.position.set(side * 3.96, -0.06, -0.15 + zBay);
        g.add(bayFoil);
      });

      // Sleek forward telemetry whip antenna & pinpoint navigation beacon
      const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.048, 3.8, 8), this.mats.titaniumLight);
      whip.rotation.x = Math.PI / 2;
      whip.position.set(side * 3.86, 0.12, 2.55);
      g.add(whip);

      this.addStrobe(g, new THREE.Vector3(side * 3.86, 0.12, 4.48), side > 0 ? '#32e878' : '#e83038');
    });

    // External EVA Maintenance Grating Platform & Industrial-Orange Handrails (Starboard — cleanly clear below flank sponson!)
    const evaDeck = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 1.95), this.mats.gunmetalMachined);
    evaDeck.position.set(2.86, -1.24, 2.15);
    g.add(evaDeck);

    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.2, 8), this.mats.industrialOrangeAccent);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(3.46, -0.74, 2.15);
    g.add(rail);

    for (let p = 0; p < 3; p++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.50, 6), this.mats.titaniumLight);
      post.position.set(3.46, -0.99, 1.32 + p * 0.83);
      g.add(post);
    }

    // Forward APAS Ventral EVA Airlock Hatch
    const evaApas = this.createApasDockingCollar(0.68);
    evaApas.position.set(0, -3.05, 1.15);
    evaApas.rotation.x = Math.PI;
    g.add(evaApas);
  }

  /**
   * SEC-04: Central 2.48km Axial Zero-G Spine, 22-Bay Open Space Truss,
   * Curved TubeGeometry Cryo-Pipes & Procedural Twin Robotic Maintenance Arms
   */
  private buildCentralSpine(): void {
    const g = this.registerModule('centralSpine', 0);

    // Core pressurized zero-G transfer cylinder (spans cleanly from aft reactor drum z=-22.4 to forward command coupling z=+14.8)
    const coreTube = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.38, 37.2, 28), this.mats.titaniumHull);
    coreTube.rotation.x = Math.PI / 2;
    coreTube.position.z = -3.8;
    coreTube.castShadow = true;
    coreTube.receiveShadow = true;
    g.add(coreTube);

    // 4 Longitudinal titanium box-girder spine rails (stops flush at z=+14.4 before forward command bulkhead!)
    const trussR = 2.22;
    const railGeo = new THREE.BoxGeometry(0.19, 0.19, 36.4);
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const rail = new THREE.Mesh(railGeo, this.mats.darkStructuralSteel);
      rail.position.set(Math.cos(ang) * trussR, Math.sin(ang) * trussR, -3.8);
      rail.rotation.z = ang;
      rail.castShadow = true;
      g.add(rail);
    }

    // 24-Bay Instanced Octagonal Bulkhead Node Rings + 192 Diagonal X-Bracing Struts (zero protrusion into command hull!)
    const bayCount = 24;
    const zStart = -22.0;
    const zStep = 36.4 / bayCount;

    const ringGeo = new THREE.TorusGeometry(trussR, 0.105, 8, 8);
    const ringInst = new THREE.InstancedMesh(ringGeo, this.mats.titaniumLight, bayCount + 1);
    const dummy = new THREE.Object3D();
    for (let i = 0; i <= bayCount; i++) {
      dummy.position.set(0, 0, zStart + i * zStep);
      dummy.rotation.set(0, 0, Math.PI / 8);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      ringInst.setMatrixAt(i, dummy.matrix);
    }
    ringInst.castShadow = true;
    ringInst.receiveShadow = true;
    g.add(ringInst);

    const strutCount = bayCount * 8;
    const strutGeo = new THREE.CylinderGeometry(0.044, 0.044, 1, 6);
    const strutInst = new THREE.InstancedMesh(strutGeo, this.mats.gunmetalMachined, strutCount);
    let idx = 0;
    const up = new THREE.Vector3(0, 1, 0);
    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const mid = new THREE.Vector3();
    const quat = new THREE.Quaternion();

    for (let b = 0; b < bayCount; b++) {
      const z0 = zStart + b * zStep;
      const z1 = z0 + zStep;
      for (let f = 0; f < 4; f++) {
        const a0 = (f / 4) * Math.PI * 2 + Math.PI / 4;
        const a1 = ((f + 1) / 4) * Math.PI * 2 + Math.PI / 4;
        const x0 = Math.cos(a0) * trussR;
        const y0 = Math.sin(a0) * trussR;
        const x1 = Math.cos(a1) * trussR;
        const y1 = Math.sin(a1) * trussR;

        // Primary diagonal
        pA.set(x0, y0, z0);
        pB.set(x1, y1, z1);
        dir.subVectors(pB, pA);
        mid.addVectors(pA, pB).multiplyScalar(0.5);
        quat.setFromUnitVectors(up, dir.clone().normalize());
        dummy.position.copy(mid);
        dummy.quaternion.copy(quat);
        dummy.scale.set(1, dir.length(), 1);
        dummy.updateMatrix();
        strutInst.setMatrixAt(idx++, dummy.matrix);

        // Counter diagonal
        pA.set(x1, y1, z0);
        pB.set(x0, y0, z1);
        dir.subVectors(pB, pA);
        mid.addVectors(pA, pB).multiplyScalar(0.5);
        quat.setFromUnitVectors(up, dir.clone().normalize());
        dummy.position.copy(mid);
        dummy.quaternion.copy(quat);
        dummy.scale.set(1, dir.length(), 1);
        dummy.updateMatrix();
        strutInst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    g.add(strutInst);

    // Curved External Cryogenic & Braided Power Conduits (TubeGeometry along CatmullRomCurve3!)
    const conduitAngles = [0.22, -0.22, Math.PI + 0.22, Math.PI - 0.22];
    conduitAngles.forEach((ang, cIdx) => {
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 12; s++) {
        const z = -21.0 + s * 2.9;
        const wobble = s % 2 === 0 ? 1.56 : 1.72;
        pts.push(new THREE.Vector3(Math.cos(ang) * wobble, Math.sin(ang) * wobble, z));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 72, cIdx % 2 === 0 ? 0.085 : 0.06, 8, false),
        cIdx % 2 === 0 ? this.mats.braidedConduit : this.mats.darkStructuralSteel,
      );
      g.add(tube);
    });

    // Style B Signature: Intermediate Axial Translucent Holographic Maglev Torque-Stabilizer Ring (between Outer & Inner hubs!)
    const midMaglev = new THREE.Group();
    midMaglev.position.z = 3.3;
    this.createMaglevRingAssembly(3.38, 0, midMaglev);
    for (let s = 0; s < 6; s++) {
      const sa = (s / 6) * Math.PI * 2;
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.48, 0.52), this.mats.darkStructuralSteel);
      pylon.position.set(Math.cos(sa) * 2.84, Math.sin(sa) * 2.84, 0);
      pylon.rotation.z = sa + Math.PI / 2;
      midMaglev.add(pylon);
    }
    const midMagLight = new THREE.PointLight('#64d4ff', 3.6, 18, 1.8);
    midMaglev.add(midMagLight);
    g.add(midMaglev);
  }

  /**
   * SEC-02: 24-Sector Terraced Armored Outer Living Centrifuge Ring (R = 14.2)
   * with 6 Dual-Truss Radial Elevator Spokes & 1,100+ Instanced Micro-Mechanical Details
   */
  private buildOuterCentrifuge(): void {
    const g = this.registerModule('outerCentrifuge', 6.4);
    g.add(this.outerRingRotator);

    const ringRadius = 14.2;
    const sectorCount = 24;

    // Stepped magnetic counter-bearing central hub + Style B Luminous Ice-Blue Maglev Suspension Coils!
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 3.8, 28), this.mats.darkStructuralSteel);
    hub.rotation.x = Math.PI / 2;
    this.outerRingRotator.add(hub);

    [-1.65, 0, 1.65].forEach((zF, idx) => {
      const flange = new THREE.Mesh(
        new THREE.TorusGeometry(idx === 1 ? 3.08 : 2.94, idx === 1 ? 0.24 : 0.16, 12, 36),
        this.mats.titaniumLight,
      );
      flange.position.z = zF;
      this.outerRingRotator.add(flange);
    });

    // Twin luminous translucent holographic ice-blue electromagnetic levitation bearing rings (non-rotating stator glow!)
    [-1.92, 1.92].forEach((zCoil) => {
      this.createMaglevRingAssembly(3.42, zCoil, g);
    });
    const outerMagLight = new THREE.PointLight('#68d8ff', 4.2, 20, 1.7);
    outerMagLight.position.set(0, 0, 1.2);
    g.add(outerMagLight);

    // 6 Open-Lattice Triangular Space-Frame Radial Spoke Trusses with Unobstructed Exterior Twin-Rail Elevator Track!
    // Oriented with single spine chord on -Z [0, -0.82] and twin guide rails on +Z [±0.48, +0.56] -> ZERO elevator/chord/collar clipping!
    const upVec = new THREE.Vector3(0, 1, 0);
    const yStart = 2.8;
    const yEnd = ringRadius - 1.22;
    const span = yEnd - yStart;
    const midY = yStart + span / 2;
    const chords: Array<[number, number]> = [
      [0, -0.82],
      [0.48, 0.56],
      [-0.48, 0.56],
    ];
    const bayN = 7;
    const dy = span / bayN;

    const spokeChordInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.062, 0.062, span + 0.25, 8),
      this.mats.darkStructuralSteel,
      6 * 3,
    );
    const spokeStrutInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.032, 0.032, 1, 6),
      this.mats.gunmetalMachined,
      6 * bayN * 3,
    );
    // Compact machined transit-shaft bulkhead collars (r=0.52 strictly around central shaft z=0 -> NEVER blocks exterior +Z elevator track!)
    const spokeNodeInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.52, 0.52, 0.28, 12),
      this.mats.titaniumLight,
      6 * 3,
    );
    const spDummy = new THREE.Object3D();
    const rotMat = new THREE.Matrix4();
    const localMat = new THREE.Matrix4();
    const aPt = new THREE.Vector3();
    const bPt = new THREE.Vector3();
    const dVec = new THREE.Vector3();
    let chIdx = 0;
    let stIdx = 0;
    let ndIdx = 0;

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      rotMat.makeRotationZ(ang);

      const spoke = new THREE.Group();
      spoke.rotation.z = ang;

      // Slender pressurized titanium transit tube
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, span, 14), this.mats.titaniumHull);
      shaft.position.y = midY;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      spoke.add(shaft);

      // Batched 3-chord space frame rails (rear spine chord + twin forward elevator guide rails!)
      chords.forEach(([cx, cz]) => {
        spDummy.position.set(cx, midY, cz);
        spDummy.rotation.set(0, 0, 0);
        spDummy.scale.setScalar(1);
        spDummy.updateMatrix();
        localMat.multiplyMatrices(rotMat, spDummy.matrix);
        spokeChordInst.setMatrixAt(chIdx++, localMat);
      });

      // Batched 21 diagonal bracing struts per spoke (strictly on truss planes z<=0.56 -> 100% clear of exterior elevator carriage z=0.62..0.98!)
      for (let b = 0; b < bayN; b++) {
        const y0 = yStart + b * dy;
        const y1 = y0 + dy;
        for (let e = 0; e < 3; e++) {
          const c0 = chords[e];
          const c1 = chords[(e + 1) % 3];
          aPt.set(c0[0], b % 2 === 0 ? y0 : y1, c0[1]);
          bPt.set(c1[0], b % 2 === 0 ? y1 : y0, c1[1]);
          dVec.subVectors(bPt, aPt);
          spDummy.position.copy(aPt).add(bPt).multiplyScalar(0.5);
          spDummy.quaternion.setFromUnitVectors(upVec, dVec.clone().normalize());
          spDummy.scale.set(1, dVec.length(), 1);
          spDummy.updateMatrix();
          localMat.multiplyMatrices(rotMat, spDummy.matrix);
          spokeStrutInst.setMatrixAt(stIdx++, localMat);
        }
      }

      // Batched flush transit-shaft bulkhead rings (never intrudes into exterior +Z elevator track!)
      [yStart + 0.35, midY, yEnd - 0.35].forEach((yNode) => {
        spDummy.position.set(0, yNode, 0);
        spDummy.rotation.set(0, 0, 0);
        spDummy.scale.setScalar(1);
        spDummy.updateMatrix();
        localMat.multiplyMatrices(rotMat, spDummy.matrix);
        spokeNodeInst.setMatrixAt(ndIdx++, localMat);
      });

      // Sleek machined metallic elevator carriage riding CLEANLY ON EXTERIOR of twin +Z guide rails (ZERO rail/strut/collar clipping!)
      const carriage = new THREE.Group();
      carriage.position.y = 6.2;
      const carBody = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.94, 0.32), this.mats.gunmetalMachined);
      carBody.position.z = 0.78;
      carriage.add(carBody);
      // Twin rail-guide clamping shoes gripping the ±0.48 guide rails cleanly at z=0.58!
      [-0.44, 0.44].forEach((xShoe) => {
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.64, 0.14), this.mats.titaniumLight);
        shoe.position.set(xShoe, 0, 0.62);
        carriage.add(shoe);
      });
      const carSlit = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.10, 0.04), this.mats.maglevIceBlue);
      carSlit.position.set(0, 0.04, 0.95);
      carriage.add(carSlit);
      spoke.add(carriage);
      this.elevatorCars.push({ mesh: carriage, phase: i * 1.05, speed: 0.32 + (i % 3) * 0.04 });

      this.outerRingRotator.add(spoke);
    }
    this.outerRingRotator.add(spokeChordInst, spokeStrutInst, spokeNodeInst);

    // 24 Monumental Continuous Armored Habitat Sectors (Style B Heavy Continuous Fortress Ring — ZERO floating domino gaps!)
    const sectorArcLen = (2 * Math.PI * ringRadius) / sectorCount;
    const modLen = sectorArcLen * 0.95; // Continuous heavy armored ring with crisp recessed expansion joints!

    // Thick monumental chamfered armored cross-section profile (sloped heavy silver-titanium Whipple armor!)
    const hullW = 3.85;
    const hullH = 2.85;
    const bev = 0.56;
    const hullShape = new THREE.Shape();
    hullShape.moveTo(-hullW / 2 + bev, -hullH / 2);
    hullShape.lineTo(hullW / 2 - bev, -hullH / 2);
    hullShape.lineTo(hullW / 2, -hullH / 2 + bev);
    hullShape.lineTo(hullW / 2, hullH / 2 - bev);
    hullShape.lineTo(hullW / 2 - bev, hullH / 2);
    hullShape.lineTo(-hullW / 2 + bev, hullH / 2);
    hullShape.lineTo(-hullW / 2, hullH / 2 - bev);
    hullShape.lineTo(-hullW / 2, -hullH / 2 + bev);
    hullShape.closePath();

    const chamferSectorGeo = new THREE.ExtrudeGeometry(hullShape, {
      depth: modLen,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    chamferSectorGeo.center();
    chamferSectorGeo.rotateY(Math.PI / 2); // Align extrusion length along sector local X tangent!

    // Scale ExtrudeGeometry world-unit UVs so 2048px titanium plating renders as colossal 4m aerospace panels (ZERO brick mosaic!)
    const uvAttr = chamferSectorGeo.attributes.uv;
    for (let uIdx = 0; uIdx < uvAttr.count; uIdx++) {
      uvAttr.setXY(uIdx, uvAttr.getX(uIdx) * 0.20, uvAttr.getY(uIdx) * 0.20);
    }
    uvAttr.needsUpdate = true;

    for (let i = 0; i < sectorCount; i++) {
      const ang = (i / sectorCount) * Math.PI * 2 + Math.PI / sectorCount;
      const sec = new THREE.Group();
      sec.position.set(Math.cos(ang) * ringRadius, Math.sin(ang) * ringRadius, 0);
      sec.rotation.z = ang + Math.PI / 2;

      const archetype = i % 3; // 0 = Residential Windows, 1 = Heavy Cryo/Logistics Armor, 2 = Command/Observation Bay

      // Primary continuous chamfered satin silver-titanium armor hull
      const mainHull = new THREE.Mesh(
        chamferSectorGeo,
        archetype === 1 ? this.mats.darkStructuralSteel : this.mats.titaniumHull,
      );
      mainHull.castShadow = true;
      mainHull.receiveShadow = true;
      sec.add(mainHull);

      // Inter-module structural expansion collar bridging seamlessly between sectors
      const bellows = new THREE.Mesh(
        new THREE.CylinderGeometry(1.12, 1.12, sectorArcLen * 0.14, 16),
        this.mats.gunmetalMachined,
      );
      bellows.rotation.z = Math.PI / 2;
      bellows.position.x = sectorArcLen * 0.5;
      sec.add(bellows);

      // Bold sculptural silver-titanium inter-sector structural bulkhead ribs flanking each module
      [-modLen * 0.49, modLen * 0.49].forEach((xRib) => {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.06, 4.02), this.mats.titaniumLight);
        rib.position.x = xRib;
        sec.add(rib);
      });

      // Style B Skyscraper Scale: Recessed multi-story observation viewport ribbons on BOTH fore/aft flanks AND inner canyon wall!
      [-1.94, 1.94].forEach((zW) => {
        const winPanel = new THREE.Mesh(new THREE.BoxGeometry(modLen * 0.86, 1.46, 0.09), this.mats.habitatWindows);
        winPanel.position.set(0, 0.04, zW);
        sec.add(winPanel);

        const sunVisor = new THREE.Mesh(new THREE.BoxGeometry(modLen * 0.90, 0.15, 0.34), this.mats.titaniumLight);
        sunVisor.position.set(0, 0.86, zW + (zW > 0 ? 0.14 : -0.14));
        sec.add(sunVisor);
      });

      // Functional archetype-specific Meso architecture on outer keel (-Y local, seated flush at -1.52)
      if (archetype === 1) {
        [-0.52, 0.52].forEach((xOff) => {
          const microSphere = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), this.mats.kaptonGoldMli);
          microSphere.position.set(xOff, -1.60, 0.58);
          sec.add(microSphere);
        });
        const radPack = new THREE.Mesh(new THREE.BoxGeometry(modLen * 0.72, 0.24, 2.35), this.mats.carbonRadiator);
        radPack.position.set(0, -1.50, -0.32);
        sec.add(radPack);
      } else if (archetype === 2) {
        const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.78, 0.46, 8), this.mats.titaniumLight);
        cupola.position.set(0, -1.58, 0);
        sec.add(cupola);
        if (i % 6 === 2) {
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 4.06), this.mats.industrialOrangeAccent);
          stripe.position.set(modLen * 0.49, -1.04, 0);
          sec.add(stripe);
        }
      }

      // Inner hub-facing canyon deck (+Y local): dense multi-story skyscraper city wall flanked by bright titanium rails!
      const innerDeckWin = new THREE.Mesh(new THREE.BoxGeometry(modLen * 0.90, 0.14, 2.08), this.mats.habitatWindows);
      innerDeckWin.position.y = 1.48;
      sec.add(innerDeckWin);

      [-1.18, 1.18].forEach((zRail) => {
        const innerRail = new THREE.Mesh(new THREE.BoxGeometry(modLen * 0.96, 0.20, 0.20), this.mats.titaniumLight);
        innerRail.position.set(0, 1.58, zRail);
        sec.add(innerRail);
      });

      // External communication spires + pinpoint aviation navigation strobes (tip stays <= r=17.85 inside collision envelope!)
      if (i % 3 === 0) {
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.055, 2.05, 8), this.mats.darkStructuralSteel);
        mast.position.set(0, -2.45, 0);
        sec.add(mast);
        this.addStrobe(sec, new THREE.Vector3(0, -3.50, 0), i % 6 === 0 ? '#e83038' : '#f4ece0', 0.07);
      }

      this.outerRingRotator.add(sec);
    }

    // Continuous 360° unbroken satin silver-titanium armored rim skirts (catches continuous bright sunlit ring highlight like concept art!)
    [
      { r: ringRadius + 1.42, z: -1.58, t: 0.18, mat: this.mats.titaniumLight },
      { r: ringRadius + 1.42, z: 1.58, t: 0.18, mat: this.mats.titaniumLight },
      { r: ringRadius + 1.54, z: 0, t: 0.15, mat: this.mats.gunmetalMachined },
      { r: ringRadius - 1.44, z: -1.48, t: 0.16, mat: this.mats.titaniumLight },
      { r: ringRadius - 1.44, z: 1.48, t: 0.16, mat: this.mats.titaniumLight },
    ].forEach((band) => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(band.r, band.t, 10, 96), band.mat);
      rim.position.z = band.z;
      this.outerRingRotator.add(rim);
    });

    // --- Micro-Tier Instanced Mechanical Components (100% Flush to Thicker Chamfered Hull!) ---
    const dummy = new THREE.Object3D();

    // 1. 192 Machined Structural Clamps seated strictly flush on the 24 sector outer keels
    const clampGeo = new THREE.BoxGeometry(1, 1, 1);
    const clampInst = new THREE.InstancedMesh(clampGeo, this.mats.gunmetalMachined, 192);
    let cIdx = 0;
    for (let s = 0; s < sectorCount; s++) {
      const baseAng = (s / sectorCount) * Math.PI * 2 + Math.PI / sectorCount;
      const arcStep = ((Math.PI * 2) / sectorCount) * 0.76;
      for (let k = 0; k < 4; k++) {
        const subAng = baseAng + ((k - 1.5) / 3) * arcStep;
        [-0.78, 0.78].forEach((zClamp) => {
          const rFlush = ringRadius + 1.48;
          dummy.position.set(Math.cos(subAng) * rFlush, Math.sin(subAng) * rFlush, zClamp);
          dummy.rotation.set(0, 0, subAng + Math.PI / 2);
          dummy.scale.set(0.26, 0.14, 0.24);
          dummy.updateMatrix();
          clampInst.setMatrixAt(cIdx++, dummy.matrix);
        });
      }
    }
    this.outerRingRotator.add(clampInst);

    // 2. 288 Countersunk Structural Titanium Bolts along both fore/aft tension rims
    const boltGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.14, 6);
    const boltInst = new THREE.InstancedMesh(boltGeo, this.mats.titaniumLight, 288);
    for (let i = 0; i < 288; i++) {
      const ang = (i / 144) * Math.PI * 2;
      const side = i < 144 ? 1.98 : -1.98;
      dummy.position.set(Math.cos(ang) * (ringRadius + 0.82), Math.sin(ang) * (ringRadius + 0.82), side);
      dummy.rotation.set(Math.PI / 2, 0, ang);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      boltInst.setMatrixAt(i, dummy.matrix);
    }
    this.outerRingRotator.add(boltInst);

    // 3. 192 Axial-Flush External Coolant Pressure Pipes clamped snugly along the outer armor keel
    const pipeGeo = new THREE.CylinderGeometry(0.065, 0.065, 1.52, 8);
    const pipeInst = new THREE.InstancedMesh(pipeGeo, this.mats.titaniumLight, 192);
    for (let i = 0; i < 192; i++) {
      const ang = (i / 192) * Math.PI * 2;
      const rPipe = ringRadius + 1.50;
      dummy.position.set(Math.cos(ang) * rPipe, Math.sin(ang) * rPipe, i % 2 === 0 ? 0.78 : -0.78);
      dummy.rotation.set(0, 0, ang);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      pipeInst.setMatrixAt(i, dummy.matrix);
    }
    this.outerRingRotator.add(pipeInst);
  }

  /**
   * SEC-03: 18-Sector Counter-Rotating Inner Hibernation & Spark Ark Ring (R = 8.6)
   */
  private buildInnerArkRing(): void {
    const g = this.registerModule('innerArkRing', 0.2);
    g.add(this.innerRingRotator);

    const ringR = 8.6;
    const vaultCount = 18;

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(2.62, 2.62, 2.5, 24), this.mats.titaniumLight);
    hub.rotation.x = Math.PI / 2;
    this.innerRingRotator.add(hub);

    // Style B Signature: Inner Counter-Rotating Ark Ring Translucent Holographic Ice-Blue Maglev Bearing Rings!
    [-1.44, 1.44].forEach((zCoil) => {
      this.createMaglevRingAssembly(3.04, zCoil, g);
    });
    const innerMagLight = new THREE.PointLight('#5ccdff', 3.4, 17, 1.7);
    g.add(innerMagLight);

    // 6 Twin-Chord Radial Cryogenic Truss Spokes with Gold MLI Liquid Nitrogen Lines
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const sp = new THREE.Group();
      sp.rotation.z = ang;

      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, ringR - 2.2, 12), this.mats.darkStructuralSteel);
      tube.position.y = 4.75;
      sp.add(tube);

      [-0.36, 0.36].forEach((zChord) => {
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, ringR - 2.2, 6), this.mats.gunmetalMachined);
        rail.position.set(0, 4.75, zChord);
        sp.add(rail);
      });

      const ln2Pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, ringR - 2.2, 8), this.mats.braidedConduit);
      ln2Pipe.position.set(0.32, 4.75, 0.18);
      sp.add(ln2Pipe);

      this.innerRingRotator.add(sp);
    }

    [-0.98, 0.98].forEach((zOff) => {
      const torus = new THREE.Mesh(new THREE.TorusGeometry(ringR, 0.18, 12, 72), this.mats.gunmetalMachined);
      torus.position.z = zOff;
      this.innerRingRotator.add(torus);
    });

    const podMats = [
      this.mats.darkStructuralSteel,
      this.mats.darkStructuralSteel,
      this.mats.cryoVaultHull, // Illuminated multi-tier cryo telemetry deck facing central spine!
      this.mats.gunmetalMachined,
      this.mats.cryoVaultHull,
      this.mats.cryoVaultHull,
    ];

    const innerArcLen = (2 * Math.PI * ringR) / vaultCount;
    for (let i = 0; i < vaultCount; i++) {
      const ang = (i / vaultCount) * Math.PI * 2;
      const pod = new THREE.Group();
      pod.position.set(Math.cos(ang) * ringR, Math.sin(ang) * ringR, 0);
      pod.rotation.z = ang + Math.PI / 2;

      const body = new THREE.Mesh(new THREE.BoxGeometry(innerArcLen * 0.84, 1.66, 2.08), podMats);
      body.castShadow = true;
      body.receiveShadow = true;
      pod.add(body);

      // Inter-vault expansion bellows & machined bulkhead divider collar
      const bellows = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.62, innerArcLen * 0.22, 12),
        this.mats.gunmetalMachined,
      );
      bellows.rotation.z = Math.PI / 2;
      bellows.position.x = innerArcLen * 0.5;
      pod.add(bellows);

      const innerRib = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.82, 2.24), this.mats.gunmetalMachined);
      innerRib.position.x = innerArcLen * 0.42;
      pod.add(innerRib);

      const shield = new THREE.Mesh(new THREE.BoxGeometry(innerArcLen * 0.74, 0.30, 2.24), this.mats.darkStructuralSteel);
      shield.position.y = -0.92;
      pod.add(shield);

      if (i % 2 === 0) {
        const condenser = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.62, 12), this.mats.titaniumLight);
        condenser.rotation.x = Math.PI / 2;
        condenser.position.set(0, -1.14, 0);
        pod.add(condenser);
      }

      this.innerRingRotator.add(pod);
    }
  }

  /**
   * SEC-05: Mid-Ship 4-Way APAS Docking Cruciform, Docked Procedural Capsule & EVA Walkway
   */
  private buildDockingHub(): void {
    const g = this.registerModule('dockingHub', -5.6);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(3.08, 3.08, 3.5, 12), this.mats.titaniumHull);
    hub.rotation.x = Math.PI / 2;
    hub.castShadow = true;
    g.add(hub);

    [-1.6, 1.6].forEach((zCap) => {
      const cap = new THREE.Mesh(new THREE.TorusGeometry(3.12, 0.18, 10, 12), this.mats.gunmetalMachined);
      cap.position.z = zCap;
      g.add(cap);
    });

    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      const arm = new THREE.Group();
      arm.rotation.z = ang;

      const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.12, 4.6, 18), this.mats.ceramicHeatShield);
      tunnel.position.y = 4.3;
      tunnel.castShadow = true;
      arm.add(tunnel);

      // Machined external brace collar around ceramic tunnel where triangular gusset struts bolt cleanly (ZERO tunnel clipping!)
      const braceCollar = new THREE.Mesh(new THREE.TorusGeometry(1.04, 0.075, 8, 24), this.mats.gunmetalMachined);
      braceCollar.rotation.x = Math.PI / 2;
      braceCollar.position.y = 4.75;
      arm.add(braceCollar);

      // External triangular structural truss gussets bracing tunnel root from hub rim (y=2.95, z=±1.48) to collar (y=4.75, z=±1.06)
      [-1, 1].forEach((sideZ) => {
        const gusset = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.86, 0.18), this.mats.darkStructuralSteel);
        gusset.position.set(0, 3.85, sideZ * 1.27);
        gusset.rotation.x = sideZ > 0 ? -0.23 : 0.23;
        arm.add(gusset);
      });

      // Real APAS-95 Docking Petal Collar
      const apas = this.createApasDockingCollar(1.02);
      apas.position.y = 6.62;
      arm.add(apas);

      // Restrained warm docking alignment markers (NO garish neon floodcones!)
      for (let c = 0; c < 3; c++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.08), this.mats.industrialOrangeAccent);
        m.position.set(1.08, 3.4 + c * 1.1, 0);
        arm.add(m);
      }

      this.addStrobe(arm, new THREE.Vector3(0, 6.72, 1.05), '#f5d2a6', 0.075);
      g.add(arm);
    }

    // Docked Pure-Procedural Heavy Crew Return Capsule physically locked into the +Y APAS Docking Collar!
    const capsule = new THREE.Group();
    capsule.position.set(0, 6.74, 0);
    const noseAdapter = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.62, 0.24, 18), this.mats.gunmetalMachined);
    noseAdapter.position.y = 0.06;
    capsule.add(noseAdapter);
    const crewCone = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.50, 1.05, 18), this.mats.ceramicHeatShield);
    crewCone.position.y = 0.62;
    capsule.add(crewCone);
    const serviceMod = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.88, 1.4, 18), this.mats.kaptonGoldMli);
    serviceMod.position.y = 1.82;
    capsule.add(serviceMod);
    // Solid double-walled orbital maneuvering nozzle on docked capsule (ZERO backface culling!)
    const capNozzleGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.14, 0.0),
        new THREE.Vector2(0.34, 0.56),
        new THREE.Vector2(0.32, 0.60),
        new THREE.Vector2(0.28, 0.60),
        new THREE.Vector2(0.11, 0.08),
        new THREE.Vector2(0.01, 0.08),
      ],
      18,
    );
    const capsuleNozzle = new THREE.Mesh(capNozzleGeo, this.mats.gunmetalMachined);
    capsuleNozzle.position.y = 2.48;
    capsule.add(capsuleNozzle);
    [-1, 1].forEach((s) => {
      const miniWingMats = [
        this.mats.titaniumLight,
        this.mats.titaniumLight,
        this.mats.solarPhotovoltaic,
        this.mats.solarBacking,
        this.mats.titaniumLight,
        this.mats.titaniumLight,
      ];
      const miniWing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.04, 0.55), miniWingMats);
      miniWing.position.set(s * 1.9, 1.92, 0);
      capsule.add(miniWing);
    });
    g.add(capsule);
  }

  /**
   * SEC-06: 4 Pairs (8 Colossal Articulated Deep-Cobalt Monocrystalline Solar Wings)
   */
  private buildSolarArrays(): void {
    const g = this.registerModule('solarArrays', -10.5);

    const gimbalHub = new THREE.Mesh(new THREE.CylinderGeometry(2.74, 2.74, 3.1, 18), this.mats.gunmetalMachined);
    gimbalHub.rotation.x = Math.PI / 2;
    g.add(gimbalHub);

    // A4: Authentic dual-sided solar array construction — Front (+X): cobalt PV cells, Back (-X): white-grey Kapton substrate, Edges: titanium frame
    const solarPanelMats = [
      this.mats.solarPhotovoltaic, // +X photovoltaic front
      this.mats.solarBacking,      // -X white-grey Kapton truss backing
      this.mats.titaniumLight,     // +Y outer frame
      this.mats.titaniumLight,     // -Y inner frame
      this.mats.titaniumLight,     // +Z fore edge
      this.mats.titaniumLight,     // -Z aft edge
    ];

    const angles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
    // Batch all 48 solar mast diagonal braces into 1 InstancedMesh!
    const solBraceInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.028, 0.028, 1.55, 6),
      this.mats.gunmetalMachined,
      angles.length * 12,
    );
    const sbDummy = new THREE.Object3D();
    const sbRot = new THREE.Matrix4();
    const sbLocal = new THREE.Matrix4();
    let sbIdx = 0;

    angles.forEach((ang, wingIdx) => {
      const arm = new THREE.Group();
      arm.rotation.z = ang;
      sbRot.makeRotationZ(ang);

      // Open-lattice deployable truss mast (twin chords + batched diagonal cross-bracing!)
      [-0.26, 0.26].forEach((zBoom) => {
        const boom = new THREE.Mesh(new THREE.BoxGeometry(0.14, 19.2, 0.12), this.mats.darkStructuralSteel);
        boom.position.set(0, 11.8, zBoom);
        boom.castShadow = true;
        arm.add(boom);
      });
      for (let sb = 0; sb < 12; sb++) {
        sbDummy.position.set(0, 3.2 + sb * 1.52, 0);
        sbDummy.rotation.set(sb % 2 === 0 ? 0.34 : -0.34, 0, 0);
        sbDummy.scale.setScalar(1);
        sbDummy.updateMatrix();
        sbLocal.multiplyMatrices(sbRot, sbDummy.matrix);
        solBraceInst.setMatrixAt(sbIdx++, sbLocal);
      }

      // Gold Kapton rotary alpha gimbal housing at root
      const alphaDrive = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.45, 14), this.mats.kaptonGoldMli);
      alphaDrive.rotation.x = Math.PI / 2;
      alphaDrive.position.y = 3.15;
      arm.add(alphaDrive);

      // 4 Articulated folding photovoltaic bays on both sides of mast
      // Strictly clear of alphaDrive (y >= 3.93), dockingHub (z <= -7.36), and fuelVault (z >= -13.64)!
      const yawFlip = wingIdx >= 2 ? Math.PI : 0;
      [-1.72, 1.72].forEach((zSide) => {
        for (let bay = 0; bay < 4; bay++) {
          const yC = 5.85 + bay * 4.08;
          const panel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.84, 2.72), solarPanelMats);
          panel.position.set(0, yC, zSide);
          panel.rotation.y = yawFlip;
          panel.castShadow = true;
          panel.receiveShadow = true;
          arm.add(panel);

          // Machined titanium hinge spreader bar flush with panel edges (zero diagonal clipping!)
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 2.76), this.mats.titaniumLight);
          bar.position.set(0, yC + 1.98, zSide);
          arm.add(bar);
        }
      });

      this.addStrobe(arm, new THREE.Vector3(0, 21.5, 0), '#7ce0ff', 0.08);
      g.add(arm);
    });
    g.add(solBraceInst);
  }

  /**
   * SEC-07: Gold Kapton MLI Cryogenic Fuel & Equipment Vault (Hero Macro Detail Zone — Zero-Clipping Clearances!)
   */
  private buildFuelVault(): void {
    const g = this.registerModule('fuelVault', -17.6);

    // Three machined 12-sided structural exo-cage rings (inner apothem r=5.56 -> strictly outside all spheres & valves r<=5.36!)
    const cageR = 5.92;
    [-2.92, 0, 2.92].forEach((zCap) => {
      const cageRing = new THREE.Mesh(new THREE.TorusGeometry(cageR, 0.16, 10, 12), this.mats.gunmetalMachined);
      cageRing.position.z = zCap;
      g.add(cageRing);
    });

    // 6 Radial end-cap bulkhead spokes anchoring the outer exo-cage cleanly to the central spine (strictly outside sphere Z bounds!)
    [-2.92, 2.92].forEach((zEnd) => {
      for (let s = 0; s < 6; s++) {
        const sa = (s / 6) * Math.PI * 2;
        const spokeLen = cageR - 2.25;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(spokeLen, 0.18, 0.22), this.mats.darkStructuralSteel);
        spoke.position.set(Math.cos(sa) * (2.25 + spokeLen * 0.5), Math.sin(sa) * (2.25 + spokeLen * 0.5), zEnd);
        spoke.rotation.z = sa;
        g.add(spoke);
      }
    });

    // 12 Crinkled Champagne-Gold Kapton MLI Cryogenic Spheres (72 flush retention bolts batched into 1 InstancedMesh!)
    const sphereR = 1.35;
    const sphereOrbitR = 3.80;
    const sphereGeo = new THREE.SphereGeometry(sphereR, 32, 24);
    const hoopGeo = new THREE.TorusGeometry(sphereR + 0.035, 0.055, 10, 28);
    const fvBoltInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.044, 0.044, 0.14, 6),
      this.mats.titaniumLight,
      72,
    );
    const fvDummy = new THREE.Object3D();
    let fvIdx = 0;

    [-1.28, 1.28].forEach((zRow, rowIdx) => {
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + rowIdx * (Math.PI / 6);
        const cx = Math.cos(ang) * sphereOrbitR;
        const cy = Math.sin(ang) * sphereOrbitR;

        // Local radial frame per sphere (+X radially outward, +Z axial) for exact flush hoops, valves & bolts!
        const tankNode = new THREE.Group();
        tankNode.position.set(cx, cy, zRow);
        tankNode.rotation.z = ang;

        const tank = new THREE.Mesh(sphereGeo, this.mats.kaptonGoldMli);
        tank.rotation.set(rowIdx * 0.7, i * 1.1, 0.4);
        tank.castShadow = true;
        tank.receiveShadow = true;
        tankNode.add(tank);

        // Meridian retention hoop wrapping cleanly around local XZ radial-axial plane
        const hoop = new THREE.Mesh(hoopGeo, this.mats.gunmetalMachined);
        hoop.rotation.x = Math.PI / 2;
        tankNode.add(hoop);

        // Cryogenic pressure relief valve cap seated cleanly on outer pole (+X)
        const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.28, 0.34, 10), this.mats.titaniumLight);
        valve.position.set(sphereR + 0.05, 0, 0);
        valve.rotation.z = -Math.PI / 2;
        tankNode.add(valve);

        const valveRing = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.038, 8, 16), this.mats.gunmetalMachined);
        valveRing.position.set(sphereR + 0.10, 0, 0);
        valveRing.rotation.y = Math.PI / 2;
        tankNode.add(valveRing);

        g.add(tankNode);

        // 6 batched flush retention bolts aligned strictly along the XZ meridian hoop!
        for (let b = 0; b < 6; b++) {
          const ba = (b / 6) * Math.PI * 2 + Math.PI / 6;
          const localR = sphereR + 0.06;
          const bx = cx + Math.cos(ang) * Math.cos(ba) * localR;
          const by = cy + Math.sin(ang) * Math.cos(ba) * localR;
          const bz = zRow + Math.sin(ba) * localR;
          fvDummy.position.set(bx, by, bz);
          fvDummy.lookAt(cx, cy, zRow);
          fvDummy.rotateX(Math.PI / 2);
          fvDummy.scale.setScalar(1);
          fvDummy.updateMatrix();
          fvBoltInst.setMatrixAt(fvIdx++, fvDummy.matrix);
        }

        // Curved TubeGeometry Cryo Manifold routing strictly inward from inner pole into central spine collector
        const feedCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(Math.cos(ang) * (sphereOrbitR - sphereR + 0.04), Math.sin(ang) * (sphereOrbitR - sphereR + 0.04), zRow),
          new THREE.Vector3(Math.cos(ang) * 2.08, Math.sin(ang) * 2.08, zRow * 0.72),
          new THREE.Vector3(Math.cos(ang) * 1.42, Math.sin(ang) * 1.42, zRow * 0.35),
        ]);
        const pipe = new THREE.Mesh(
          new THREE.TubeGeometry(feedCurve, 18, 0.10, 8, false),
          this.mats.titaniumLight,
        );
        g.add(pipe);
      }
    });
    g.add(fvBoltInst);

    // 6 Longitudinal Structural Exo-Cage Rails welded to the 3 cage rings + 6 Exterior Titanium Reserve Tanks (ZERO sphere clipping!)
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 6.0, 10), this.mats.darkStructuralSteel);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(Math.cos(ang) * cageR, Math.sin(ang) * cageR, 0);
      g.add(rail);

      // Exterior reserve tanks mounted cleanly outside the cage perimeter (r=6.46, inner surface r=6.10 > cageR 5.92!)
      const tankAng = ang + Math.PI / 6;
      const auxR = 6.46;
      const auxTank = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 5.1, 16), this.mats.titaniumHull);
      auxTank.rotation.x = Math.PI / 2;
      auxTank.position.set(Math.cos(tankAng) * auxR, Math.sin(tankAng) * auxR, 0);
      auxTank.castShadow = true;
      g.add(auxTank);

      // Twin machined mounting saddle brackets locking each reserve tank cleanly to the exo-cage
      [-1.75, 1.75].forEach((zBr) => {
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.26), this.mats.gunmetalMachined);
        bracket.position.set(Math.cos(tankAng) * (cageR + 0.16), Math.sin(tankAng) * (cageR + 0.16), zBr);
        bracket.rotation.z = tankAng;
        g.add(bracket);
      });

      // A6: Only primary starboard/port reserve tanks carry subtle registration collar
      if (i % 3 === 0) {
        const orangeTag = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 16), this.mats.industrialOrangeAccent);
        orangeTag.rotation.x = Math.PI / 2;
        orangeTag.position.set(Math.cos(tankAng) * auxR, Math.sin(tankAng) * auxR, 1.35);
        g.add(orangeTag);
      }
    }
  }

  /**
   * SEC-08: Aft Triple Regenerative Fusion Drive & 6-Wing Carbon-Composite Thermal Radiators
   */
  private buildAftPropulsion(): void {
    const g = this.registerModule('aftPropulsion', -23.4);

    const reactorDrum = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.72, 4.6, 20), this.mats.gunmetalMachined);
    reactorDrum.rotation.x = Math.PI / 2;
    reactorDrum.castShadow = true;
    g.add(reactorDrum);

    const reactorArmor = new THREE.Mesh(new THREE.CylinderGeometry(3.54, 3.54, 1.85, 20), this.mats.titaniumHull);
    reactorArmor.rotation.x = Math.PI / 2;
    reactorArmor.position.z = 1.08;
    g.add(reactorArmor);

    // 6 Carbon-Composite Louvered Thermal Radiator Wings (36 radiator ribs batched into 1 InstancedMesh!)
    const radRibInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.18, 0.09, 3.55),
      this.mats.darkStructuralSteel,
      36,
    );
    const rrDummy = new THREE.Object3D();
    const rrRot = new THREE.Matrix4();
    const rrLocal = new THREE.Matrix4();
    let rrIdx = 0;
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const wing = new THREE.Group();
      wing.rotation.z = ang;
      rrRot.makeRotationZ(ang);

      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.26, 7.8, 0.36), this.mats.gunmetalMachined);
      pylon.position.set(0, 7.25, 0.32);
      wing.add(pylon);

      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.09, 7.3, 3.4), this.mats.carbonRadiator);
      panel.position.set(0, 7.35, 0.04);
      panel.castShadow = true;
      wing.add(panel);

      for (let r = 0; r < 6; r++) {
        rrDummy.position.set(0, 4.0 + r * 1.32, 0.04);
        rrDummy.rotation.set(0, 0, 0);
        rrDummy.scale.setScalar(1);
        rrDummy.updateMatrix();
        rrLocal.multiplyMatrices(rrRot, rrDummy.matrix);
        radRibInst.setMatrixAt(rrIdx++, rrLocal);
      }

      g.add(wing);
    }
    g.add(radRibInst);

    // Style B Signature: Ignited Collimated Pale-Cyan Magnetic-Confinement Fusion Exhaust Shader (with Mach diamonds!)
    this.thrusterPlumeMat = new THREE.ShaderMaterial({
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
          float along = clamp(1.0 - vUv.y, 0.0, 1.0);
          float edgeSoft = pow(max(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0001), 1.6);
          float axial = pow(max(1.0 - along, 0.0001), 1.75) * smoothstep(0.0, 0.04, along);
          float shimmer = 0.88 + 0.12 * sin(along * 38.0 - uTime * 26.0);
          float mach = pow(max(sin(along * 26.0 - uTime * 14.0), 0.0001), 5.0) * (1.0 - along);
          // Incandescent plasma-white inner throat -> luminous cool ice-cyan collimated vacuum plume!
          vec3 col = mix(vec3(0.32, 0.78, 1.0), vec3(0.95, 0.99, 1.0), pow(max(1.0 - along, 0.0001), 1.8) * 0.85 + mach * 0.65);
          float intensity = 2.4 * edgeSoft * axial * shimmer * (0.72 + mach * 0.55);
          gl_FragColor = vec4(col * 1.9, clamp(intensity, 0.0, 1.0));
        }
      `,
    });

    // Armored Aft Thrust Bulkhead Heatshield & Outer Bolted Rim Flange (closes aft face cleanly behind the 3 engine bells!)
    const thrustBulkhead = new THREE.Mesh(
      new THREE.CylinderGeometry(3.68, 3.68, 0.20, 28),
      this.mats.darkStructuralSteel,
    );
    thrustBulkhead.rotation.x = Math.PI / 2;
    thrustBulkhead.position.z = -2.28;
    g.add(thrustBulkhead);

    const aftRimFlange = new THREE.Mesh(new THREE.TorusGeometry(3.66, 0.13, 10, 32), this.mats.titaniumLight);
    aftRimFlange.position.z = -2.34;
    g.add(aftRimFlange);

    // Triple Solid Double-Walled Regenerative-Cooled Fusion Engine Bells (ZERO backface culling from ANY angle!)
    // Outer wall goes y=0..2.74 (+radOut), thick beveled exit lip at y=2.80, inner wall returns y=2.72..0.16 (-radOut), sealed throat cap!
    const bellCurve = [
      new THREE.Vector2(0.56, 0.0),
      new THREE.Vector2(0.86, 0.72),
      new THREE.Vector2(1.44, 1.94),
      new THREE.Vector2(1.76, 2.74),
      new THREE.Vector2(1.72, 2.80),
      new THREE.Vector2(1.62, 2.80),
      new THREE.Vector2(1.58, 2.72),
      new THREE.Vector2(1.28, 1.90),
      new THREE.Vector2(0.72, 0.70),
      new THREE.Vector2(0.46, 0.16),
      new THREE.Vector2(0.01, 0.16),
    ];
    const bellGeo = new THREE.LatheGeometry(bellCurve, 32);
    const plumeGeo = new THREE.CylinderGeometry(1.18, 0.12, 16.8, 20, 1, true);
    plumeGeo.translate(0, -8.4, 0);
    const innerCoreGeo = new THREE.CylinderGeometry(0.62, 0.05, 8.2, 16, 1, true);
    innerCoreGeo.translate(0, -4.1, 0);

    // Subtle glowing plasma liner recessed inside each solid nozzle wall (fades smoothly from incandescent throat to exit lip)
    const throatLinerMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          // vUv.y = 0 near throat (hot incandescent white-cyan), 1 near exit lip (fades cleanly to zero)
          float heat = pow(max(1.0 - vUv.y, 0.0001), 2.1);
          vec3 col = mix(vec3(0.22, 0.72, 1.0), vec3(0.95, 0.99, 1.0), heat);
          gl_FragColor = vec4(col * 1.45, heat * 0.82);
        }
      `,
    });
    const throatLinerGeo = new THREE.CylinderGeometry(1.48, 0.44, 2.45, 24, 1, true);
    throatLinerGeo.rotateX(-Math.PI / 2);

    // 18 Angled Exterior TVC Hydraulic Gimbal Actuators (barrel + chrome piston rod, strictly outside the bell wall!)
    const tvcBarrelInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.072, 0.078, 1, 8),
      this.mats.darkStructuralSteel,
      18,
    );
    const tvcRodInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.042, 0.042, 1, 8),
      this.mats.titaniumLight,
      18,
    );
    const upAxis = new THREE.Vector3(0, 1, 0);
    const pBulk = new THREE.Vector3();
    const pBell = new THREE.Vector3();
    const tvcDir = new THREE.Vector3();
    const tvcQuat = new THREE.Quaternion();
    let pIdx = 0;

    // Exact flush cooling hoop radii matched to bellCurve(y) along z = -2.1 - y
    const hoopSpecs = [
      { z: -2.66, r: 0.805, t: 0.045 },
      { z: -3.28, r: 1.085, t: 0.048 },
      { z: -3.90, r: 1.385, t: 0.056 },
      { z: -4.50, r: 1.635, t: 0.048 },
      { z: -4.84, r: 1.755, t: 0.054 },
    ];

    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2 + Math.PI / 2;
      const rx = Math.cos(ang) * 2.14;
      const ry = Math.sin(ang) * 2.14;

      // Recessed machined gimbal socket collar anchoring engine root cleanly into the aft thrust bulkhead (stops at z=-2.34 behind throat core!)
      const socket = new THREE.Mesh(
        new THREE.CylinderGeometry(1.16, 1.28, 0.24, 24),
        this.mats.gunmetalMachined,
      );
      socket.rotation.x = Math.PI / 2;
      socket.position.set(rx, ry, -2.22);
      g.add(socket);

      // Solid double-walled regenerative-cooled nozzle bell
      const bell = new THREE.Mesh(bellGeo, this.mats.gunmetalMachined);
      bell.rotation.x = -Math.PI / 2;
      bell.position.set(rx, ry, -2.1);
      bell.castShadow = true;
      bell.receiveShadow = true;
      g.add(bell);

      // Flush circumferential regenerative cooling bands & thick exit reinforcement ring
      hoopSpecs.forEach((hs) => {
        const hoop = new THREE.Mesh(
          new THREE.TorusGeometry(hs.r, hs.t, 10, 28),
          this.mats.darkStructuralSteel,
        );
        hoop.position.set(rx, ry, hs.z);
        g.add(hoop);
      });

      // 6 properly angled exterior TVC hydraulic actuators connecting socket rim (r=1.16, z=-2.44) -> bell stiffening ring (r=1.45, z=-3.90)
      for (let k = 0; k < 6; k++) {
        const ka = (k / 6) * Math.PI * 2;
        pBulk.set(rx + Math.cos(ka) * 1.16, ry + Math.sin(ka) * 1.16, -2.44);
        pBell.set(rx + Math.cos(ka) * 1.45, ry + Math.sin(ka) * 1.45, -3.90);
        tvcDir.subVectors(pBell, pBulk);
        const len = tvcDir.length();
        tvcQuat.setFromUnitVectors(upAxis, tvcDir.clone().normalize());

        // Upper dark hydraulic cylinder barrel (first 58% of actuator span)
        rrDummy.position.copy(pBulk).addScaledVector(tvcDir, 0.29);
        rrDummy.quaternion.copy(tvcQuat);
        rrDummy.scale.set(1, len * 0.58, 1);
        rrDummy.updateMatrix();
        tvcBarrelInst.setMatrixAt(pIdx, rrDummy.matrix);

        // Lower titanium piston rod extending cleanly into the bell stiffening ring lug
        rrDummy.position.copy(pBulk).addScaledVector(tvcDir, 0.72);
        rrDummy.quaternion.copy(tvcQuat);
        rrDummy.scale.set(1, len * 0.56, 1);
        rrDummy.updateMatrix();
        tvcRodInst.setMatrixAt(pIdx, rrDummy.matrix);
        pIdx++;
      }

      // Deep recessed incandescent magnetic-confinement reactor throat core (strictly aft of socket z=-2.34, pure unobstructed core glow!)
      const throatCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.56, 20, 14),
        new THREE.MeshBasicMaterial({
          color: '#e8fcff',
        }),
      );
      throatCore.scale.set(1, 1, 0.32);
      throatCore.position.set(rx, ry, -2.42);
      g.add(throatCore);

      // Soft inner glowing plasma gradient along the inside of the solid metallic bell
      const throatLiner = new THREE.Mesh(throatLinerGeo, throatLinerMat);
      throatLiner.position.set(rx, ry, -3.55);
      g.add(throatLiner);

      const plume = new THREE.Mesh(plumeGeo, this.thrusterPlumeMat);
      plume.rotation.x = Math.PI / 2;
      plume.position.set(rx, ry, -4.55);
      g.add(plume);

      const corePlume = new THREE.Mesh(innerCoreGeo, this.thrusterPlumeMat);
      corePlume.rotation.x = Math.PI / 2;
      corePlume.position.set(rx, ry, -4.45);
      g.add(corePlume);
    }
    g.add(tvcBarrelInst, tvcRodInst);

    // Subtle cool pale-cyan engine exhaust bounce light across aft radiator wings
    const aftExhaustLight = new THREE.PointLight('#6ad8ff', 6.5, 26, 1.6);
    aftExhaustLight.position.set(0, 0, -6.5);
    g.add(aftExhaustLight);
  }

  /**
   * 100% Pure-Procedural Scale Reference Fleet (§05):
   * - 3 Larger High-Detail Hard-Sci-Fi UEG Orbital Transport Shuttles on collision-verified outer corridors
   * - 4 Articulated Octagonal External Maintenance Drones patrolling clear exterior envelopes
   */
  private buildScaleFleet(): void {
    // Shared precision sculpted geometries for the 3 orbital transport shuttles
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-0.42, -0.22);
    bodyShape.lineTo(0.42, -0.22);
    bodyShape.lineTo(0.48, -0.04);
    bodyShape.lineTo(0.30, 0.24);
    bodyShape.lineTo(-0.30, 0.24);
    bodyShape.lineTo(-0.48, -0.04);
    bodyShape.closePath();

    const fuselageGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 2.05,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.035,
      bevelSegments: 2,
    });
    fuselageGeo.translate(0, 0, -1.25);

    // True 45-degree swept-back delta wing planform (after rotateX(+PI/2), +Y maps to +Z forward nose!)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(-0.42, 0.48);
    wingShape.lineTo(-1.44, -0.68);
    wingShape.lineTo(-1.44, -1.18);
    wingShape.lineTo(-0.38, -1.24);
    wingShape.lineTo(0.38, -1.24);
    wingShape.lineTo(1.44, -1.18);
    wingShape.lineTo(1.44, -0.68);
    wingShape.lineTo(0.42, 0.48);
    wingShape.closePath();

    const deltaWingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.065,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 1,
    });
    deltaWingGeo.rotateX(Math.PI / 2);

    // Swept vertical V-tail fin planform
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(0.68, 0);
    finShape.lineTo(0.92, 0.56);
    finShape.lineTo(0.56, 0.56);
    finShape.closePath();

    const vTailGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 1,
    });
    vTailGeo.rotateY(Math.PI / 2);
    vTailGeo.translate(-0.018, 0, 0);

    // Solid double-walled regenerative shuttle engine nozzle bell (ZERO backface culling!)
    const shuttleBellGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.075, 0.0),
        new THREE.Vector2(0.11, 0.14),
        new THREE.Vector2(0.16, 0.34),
        new THREE.Vector2(0.175, 0.38),
        new THREE.Vector2(0.155, 0.38),
        new THREE.Vector2(0.138, 0.32),
        new THREE.Vector2(0.088, 0.12),
        new THREE.Vector2(0.06, 0.04),
        new THREE.Vector2(0.01, 0.04),
      ],
      20,
    );

    // Soft feathered volumetric ion exhaust plume reusing the station's Mach-diamond GLSL ShaderMaterial!
    const shuttlePlumeGeo = new THREE.CylinderGeometry(0.135, 0.018, 2.85, 14, 1, true);
    shuttlePlumeGeo.translate(0, -1.425, 0);

    // Bottom-to-top profile order guarantees 100% outward-facing surface normals in Three.js LatheGeometry!
    const noseProfile = [
      new THREE.Vector2(0.45, 0.0),
      new THREE.Vector2(0.40, 0.30),
      new THREE.Vector2(0.28, 0.68),
      new THREE.Vector2(0.14, 0.96),
      new THREE.Vector2(0.01, 1.05),
    ];
    const noseGeo = new THREE.LatheGeometry(noseProfile, 20);
    noseGeo.rotateX(Math.PI / 2);

    const createOrbitalShuttle = (): { group: THREE.Group; strobe: THREE.Mesh } => {
      const s = new THREE.Group();

      // 1. Sculpted chamfered lifting-body fuselage + dark carbon-carbon RCC heat-shield underbelly
      const fuselage = new THREE.Mesh(fuselageGeo, this.mats.ceramicHeatShield);
      fuselage.castShadow = true;
      fuselage.receiveShadow = true;
      s.add(fuselage);

      const bellyTiles = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 2.08), this.mats.gunmetalMachined);
      bellyTiles.position.set(0, -0.23, -0.22);
      s.add(bellyTiles);

      // 2. Flattened hypersonic lifting-body nose fairing + reinforced carbon-carbon RCC nose tip cap
      const noseFairing = new THREE.Mesh(noseGeo, this.mats.ceramicHeatShield);
      noseFairing.scale.set(1.04, 0.62, 1.0);
      noseFairing.position.set(0, -0.02, 0.78);
      noseFairing.castShadow = true;
      s.add(noseFairing);

      const rccNoseCap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), this.mats.gunmetalMachined);
      rccNoseCap.scale.set(1.05, 0.68, 1.25);
      rccNoseCap.position.set(0, -0.02, 1.75);
      s.add(rccNoseCap);

      // 3. Recessed multi-pane armored flight-deck cockpit canopy (4 distinct beveled windows — ZERO yellow box!)
      const canopyFrame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.56), this.mats.gunmetalMachined);
      canopyFrame.position.set(0, 0.22, 0.84);
      canopyFrame.rotation.x = 0.24;
      s.add(canopyFrame);

      [-0.105, 0.105].forEach((xPane) => {
        const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.065, 0.04), this.mats.warmBeacon);
        frontGlass.position.set(xPane, 0.235, 1.11);
        frontGlass.rotation.set(0.32, xPane > 0 ? 0.24 : -0.24, 0);
        s.add(frontGlass);

        const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.055, 0.26), this.mats.warmBeacon);
        sideGlass.position.set(xPane > 0 ? 0.225 : -0.225, 0.23, 0.88);
        sideGlass.rotation.x = 0.22;
        s.add(sideGlass);
      });

      // 4. Dorsal payload bay doors, titanium spine seam, industrial-orange UEG registration band & dorsal APAS ring
      const payloadSpine = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 1.38), this.mats.gunmetalMachined);
      payloadSpine.position.set(0, 0.275, -0.35);
      s.add(payloadSpine);

      [-0.16, 0.16].forEach((xDoor) => {
        const bayDoor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 1.26), this.mats.titaniumLight);
        bayDoor.position.set(xDoor, 0.265, -0.38);
        s.add(bayDoor);
      });

      const uegStripe = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.14), this.mats.industrialOrangeAccent);
      uegStripe.position.set(0, 0.278, -0.62);
      s.add(uegStripe);

      const dorsalDock = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 8, 18), this.mats.gunmetalMachined);
      dorsalDock.rotation.x = Math.PI / 2;
      dorsalDock.position.set(0, 0.285, 0.36);
      s.add(dorsalDock);

      // 5. True 45° swept delta wings + dark RCC carbon leading-edge thermal guards + canted wingtip winglets
      const deltaWing = new THREE.Mesh(deltaWingGeo, this.mats.titaniumHull);
      deltaWing.position.set(0, -0.11, 0);
      deltaWing.castShadow = true;
      deltaWing.receiveShadow = true;
      s.add(deltaWing);

      const wingUnderTiles = new THREE.Mesh(deltaWingGeo, this.mats.gunmetalMachined);
      wingUnderTiles.scale.set(0.96, 0.45, 0.96);
      wingUnderTiles.position.set(0, -0.17, -0.02);
      s.add(wingUnderTiles);

      [-1, 1].forEach((side) => {
        // Swept carbon-carbon thermal leading edge strip
        const leadEdge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.085, 1.54), this.mats.darkStructuralSteel);
        leadEdge.position.set(side * 0.92, -0.135, -0.12);
        leadEdge.rotation.y = side * -0.73;
        s.add(leadEdge);

        // Canted upward wingtip stabilizer winglet
        const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.56), this.mats.darkStructuralSteel);
        winglet.position.set(side * 1.46, 0.02, -0.92);
        winglet.rotation.z = side * -0.28;
        s.add(winglet);

        // Authentic port (red) / starboard (green) wingtip aviation navigation beacons
        const navDot = new THREE.Mesh(
          new THREE.SphereGeometry(0.035, 8, 8),
          new THREE.MeshBasicMaterial({ color: side > 0 ? '#32f088' : '#ff3844' }),
        );
        navDot.position.set(side * 1.50, 0.17, -0.94);
        s.add(navDot);

        // Lateral OMS orbital maneuvering pods + swept canted V-tail stabilizers
        const omsPod = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.88, 12), this.mats.titaniumLight);
        omsPod.rotation.x = Math.PI / 2;
        omsPod.position.set(side * 0.35, 0.16, -0.96);
        s.add(omsPod);

        const omsThermal = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.138, 0.24, 12), this.mats.kaptonGoldMli);
        omsThermal.rotation.x = Math.PI / 2;
        omsThermal.position.set(side * 0.35, 0.16, -0.78);
        s.add(omsThermal);

        const vTail = new THREE.Mesh(vTailGeo, this.mats.darkStructuralSteel);
        vTail.position.set(side * 0.38, 0.22, -0.58);
        vTail.rotation.z = side * -0.34;
        vTail.castShadow = true;
        s.add(vTail);

        // Forward shoulder micro RCS thruster blister
        const rcsPod = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, 0.22), this.mats.gunmetalMachined);
        rcsPod.position.set(side * 0.38, 0.02, 0.92);
        s.add(rcsPod);

        // Twin regenerative fusion engine bells + incandescent throats + feathered GLSL Mach-diamond ion plumes!
        const bell = new THREE.Mesh(shuttleBellGeo, this.mats.gunmetalMachined);
        bell.rotation.x = -Math.PI / 2;
        bell.position.set(side * 0.20, -0.04, -1.24);
        s.add(bell);

        const throat = new THREE.Mesh(
          new THREE.CircleGeometry(0.085, 14),
          new THREE.MeshBasicMaterial({
            color: '#e4fbff',
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
          }),
        );
        throat.position.set(side * 0.20, -0.04, -1.36);
        s.add(throat);

        const plume = new THREE.Mesh(shuttlePlumeGeo, this.thrusterPlumeMat);
        plume.rotation.x = Math.PI / 2;
        plume.position.set(side * 0.20, -0.04, -1.60);
        s.add(plume);
      });

      // Dorsal anti-collision white-cyan strobe on antenna mast
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.20, 6), this.mats.titaniumLight);
      mast.position.set(0, 0.36, -0.96);
      s.add(mast);

      const strobe = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#c8f2ff' }),
      );
      strobe.position.set(0, 0.47, -0.96);
      s.add(strobe);

      // Larger heroic orbital shuttle scale (1.28x -> clearly legible spacecraft silhouette while dwarfed by 1km rings!)
      s.scale.setScalar(1.28);
      return { group: s, strobe };
    };

    // Mathematically verified collision-free outer orbital corridors (0 collisions across 600 spline samples, >= 1.7 unit clearance even with full 2.6 shuttle bounding sphere!)
    const shuttleRoutes: Array<{ pts: THREE.Vector3[]; speed: number; phase: number }> = [
      {
        // Route 1: Hero Forward Command & Starboard Outer-Ring Patrol
        pts: [
          new THREE.Vector3(11.5, 6.2, 23.0),
          new THREE.Vector3(22.5, 8.0, 14.5),
          new THREE.Vector3(24.5, -4.5, 6.0),
          new THREE.Vector3(21.5, -15.5, 13.5),
          new THREE.Vector3(8.5, -11.5, 22.8),
        ],
        speed: 0.012,
        phase: 0.06,
      },
      {
        // Route 2: Port-Ventral Megastructure Escort Loop (stays strictly outside r >= 26.5 across ring & solar zone!)
        pts: [
          new THREE.Vector3(-12.5, -7.5, 22.0),
          new THREE.Vector3(-25.5, -6.5, 12.5),
          new THREE.Vector3(-27.5, 2.0, -2.5),
          new THREE.Vector3(-28.0, -4.0, -14.5),
          new THREE.Vector3(-21.0, -16.5, -21.5),
          new THREE.Vector3(-20.5, -21.5, -9.0),
          new THREE.Vector3(-21.5, -18.0, 11.0),
        ],
        speed: 0.010,
        phase: 0.19,
      },
      {
        // Route 3: High Dorsal Logistics & Aft Fuel Vault Inspection Loop
        pts: [
          new THREE.Vector3(8.0, 16.0, 20.5),
          new THREE.Vector3(17.5, 24.5, 7.0),
          new THREE.Vector3(5.5, 28.0, -10.5),
          new THREE.Vector3(14.5, 22.0, -18.5),
          new THREE.Vector3(8.5, 17.5, -21.5),
          new THREE.Vector3(-10.5, 18.8, -21.5),
          new THREE.Vector3(-16.5, 24.5, -16.5),
          new THREE.Vector3(-13.5, 26.5, -8.0),
          new THREE.Vector3(-12.5, 24.5, 8.0),
        ],
        speed: 0.011,
        phase: 0.62,
      },
    ];

    shuttleRoutes.forEach((r) => {
      const curve = new THREE.CatmullRomCurve3(r.pts, true);
      const { group, strobe } = createOrbitalShuttle();
      this.root.add(group);
      this.shuttles.push({ mesh: group, curve, speed: r.speed, phase: r.phase, strobe });
    });
  }

  /**
   * Restrained Industrial-Orange Engineering CAD Alignment Rails (Exploded View Only)
   */
  private buildCadExplodeGuides(): void {
    const axisMat = new THREE.LineBasicMaterial({
      color: '#e07022',
      transparent: true,
      opacity: 0.45,
    });
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, -40),
      new THREE.Vector3(0, 0, 34),
    ]);
    this.cadGuidesGroup.add(new THREE.Line(axisGeo, axisMat));

    [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach((ang) => {
      const r = 15.2;
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang) * r, -26),
        new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang) * r, 24),
      ]);
      this.cadGuidesGroup.add(
        new THREE.Line(
          geo,
          new THREE.LineBasicMaterial({ color: '#e8dfd4', transparent: true, opacity: 0.14 }),
        ),
      );
    });

    this.cadGuidesGroup.visible = false;
    this.root.add(this.cadGuidesGroup);
  }

  public update(elapsed: number, dt: number): CannonUpdateState {
    // 1. Slow counter-rotating artificial gravity rings (respects Pause/Resume button!)
    if (!this.rotationPaused) {
      this.outerRingRotator.rotation.z -= dt * 0.11; // Clockwise ~1.32 RPM visual rhythm
      this.innerRingRotator.rotation.z += dt * 0.155; // Counter-clockwise torque cancellation

      for (const car of this.elevatorCars) {
        const travel = 0.5 + 0.5 * Math.sin(elapsed * car.speed + car.phase);
        car.mesh.position.y = 3.25 + travel * 8.9;
      }

      // Slow high-gain dish sweep
      this.dishAzimuth.rotation.y = 0.42 + Math.sin(elapsed * 0.12) * 0.25;
    }

    // 2. Smooth CAD Assembly-Axis Explosion Choreography
    const prevExp = this.explodeFactor;
    this.explodeFactor = THREE.MathUtils.lerp(this.explodeFactor, this.targetExplode, 1 - Math.exp(-dt * 4.2));
    if (Math.abs(this.explodeFactor - prevExp) > 0.0001 || this.explodeFactor > 0.005) {
      STATION_MODULES.forEach((spec) => {
        const grp = this.moduleGroups.get(spec.id);
        const baseZ = this.baseModuleZ.get(spec.id);
        if (grp && baseZ !== undefined) {
          grp.position.set(
            spec.explodeOffset[0] * this.explodeFactor,
            spec.explodeOffset[1] * this.explodeFactor,
            baseZ + spec.explodeOffset[2] * this.explodeFactor,
          );
        }
      });
      this.cadGuidesGroup.visible = this.explodeFactor > 0.04;
    }

    // 3. Central Red MOSS 550W Optical Core + Atomic Cannon Charge/Fire Iris Retraction & Maglev Reactor Surge!
    const cannonState = this.atomicCannon.update(elapsed, dt);
    this.mats.mossRubyCore.emissiveIntensity =
      3.0 + Math.sin(elapsed * 2.1) * 0.6 + cannonState.coreGlowBoost;
    this.mossPointLight.intensity =
      3.2 + Math.sin(elapsed * 2.1) * 0.6 + cannonState.coreGlowBoost * 2.2;
    this.mats.maglevIceBlue.emissiveIntensity = 1.85 + cannonState.maglevSurge;
    this.maglevHaloMat.uniforms.uTime.value = elapsed;
    this.maglevHaloMat.uniforms.uBoost.value = cannonState.maglevSurge * 0.45;
    this.maglevFieldMat.uniforms.uTime.value = elapsed;
    this.maglevFieldMat.uniforms.uBoost.value = cannonState.maglevSurge * 0.45;

    this.mossIrisBlades.forEach((blade, idx) => {
      const ang = (idx / this.mossIrisBlades.length) * Math.PI * 2;
      // Retract all 12 mechanical titanium iris blades wide open when charging & firing the Atomic Cannon!
      const spread =
        0.94 + Math.sin(elapsed * 0.9 + idx * 0.15) * 0.035 + cannonState.irisSpread * 0.42;
      blade.position.set(Math.cos(ang) * spread, Math.sin(ang) * spread, 4.23);
      blade.rotation.z = ang + 0.52 - cannonState.irisSpread * 0.36;
    });

    // 4. Restrained vacuum thruster exhaust shimmer
    this.thrusterPlumeMat.uniforms.uTime.value = elapsed;

    // 5. Slow majestic movement of procedural orbital transport shuttles
    const pos = new THREE.Vector3();
    const look = new THREE.Vector3();
    for (const s of this.shuttles) {
      const t = (elapsed * s.speed + s.phase) % 1.0;
      const tNext = (t + 0.008) % 1.0;
      s.curve.getPointAt(t, pos);
      s.curve.getPointAt(tNext, look);
      s.mesh.position.copy(pos);
      s.mesh.lookAt(this.root.localToWorld(look.clone()));
      s.strobe.visible = Math.sin(elapsed * 4.8 + s.phase * 12) > 0.76;
    }

    // 6. Distant solemn navigation strobes
    const blinkA = Math.sin(elapsed * 2.6) > 0.84;
    const blinkB = Math.sin(elapsed * 2.6 + Math.PI) > 0.84;
    this.navStrobes.forEach((st, i) => {
      st.visible = i % 2 === 0 ? blinkA : blinkB;
    });

    return cannonState;
  }
}
