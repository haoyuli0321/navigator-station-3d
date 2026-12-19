import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import './styles/main.css';

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import {
  INSPECTION_PRESETS,
  STATION_MODULES,
  type QualityLevel,
} from './data/archiveData';
import { ProceduralJupiterWorld } from './scene/proceduralJupiter';
import { ProceduralWanderingEarth } from './scene/proceduralEarth';
import {
  createProceduralMaterialSuite,
  createProceduralSpaceEnvMap,
} from './scene/proceduralMaterials';
import { ProceduralNavigatorStation } from './scene/navigatorStation';
import { PrologueDirector } from './cinematics/prologueDirector';
import { ArchiveHudController } from './ui/archiveHud';
import { SpaceAudioEngine } from './audio/spaceAudioEngine';

/**
 * Restrained Cinema Optics Pass:
 * dynamic Act-I exposure ramp, subtle warm anamorphic solar glint,
 * optical vignette, and fine 35mm film grain.
 */
const CinemaOpticsShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uExposureMult: { value: 1.0 },
    uVignette: { value: 0.30 },
    uTint: { value: new THREE.Vector3(0.95, 0.99, 1.04) },
    uContrast: { value: 1.03 },
    uSaturation: { value: 0.98 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uExposureMult;
    uniform float uVignette;
    uniform vec3 uTint;
    uniform float uContrast;
    uniform float uSaturation;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);
      vec2 ca = centered * dist * 0.00055;

      float r = texture2D(tDiffuse, vUv + ca).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - ca).b;
      vec3 col = vec3(r, g, b);

      // Style B Fast 8-tap continuous cool-silver anamorphic flare strictly on extreme HDR peaks (>2.6)
      vec3 streak = vec3(0.0);
      for (int i = -4; i <= 4; i++) {
        if (i == 0) continue;
        float fi = float(i);
        vec3 s = texture2D(tDiffuse, vUv + vec2(fi * 0.0014, 0.0)).rgb;
        float peak = max(0.0, max(s.r, max(s.g, s.b)) - 2.6);
        float w = exp(-(fi * fi) / 9.0);
        streak += s * peak * w * 0.028;
      }
      col += streak * vec3(0.76, 0.91, 1.0);

      // Subtle cinema vignette & dynamic prologue wake-up exposure
      float vig = smoothstep(0.98, 0.34, dist * (1.0 + uVignette));
      col *= mix(1.0 - uVignette, 1.0, vig) * uExposureMult;

      // A8: Filmic linear-HDR color grading (saturation, 0.18-pivot contrast, per-act color tint)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = max(mix(vec3(luma), col, uSaturation), vec3(0.0));
      col = pow(max(col / 0.18, vec3(0.00001)), vec3(uContrast)) * 0.18;
      col *= uTint;

      // Delicate 35mm photographic grain
      float grain = (hash(vUv * 960.0 + fract(uTime)) - 0.5) * 0.012;
      col += vec3(grain);

      gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(10.0)), 1.0);
    }
  `,
};

function bootstrap(): void {
  const container = document.getElementById('viewport')!;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#020306');
  scene.environmentIntensity = 0.98;

  const initialPreset = INSPECTION_PRESETS[0];
  const camera = new THREE.PerspectiveCamera(
    initialPreset.fov,
    window.innerWidth / window.innerHeight,
    0.15,
    2600,
  );
  camera.position.set(...initialPreset.position);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.minDistance = 4.2;
  controls.maxDistance = 145;
  controls.target.set(...initialPreset.target);
  controls.autoRotate = false;
  controls.autoRotateSpeed = 0.3;

  // --- Style B Cinematic Gunmetal-Titanium Daylight Key + Cool Rim + Luminous Jupiter Bounce ---
  const sunLight = new THREE.DirectionalLight('#f6f9ff', 3.15);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 40;
  sunLight.shadow.camera.far = 320;
  const sBounds = 26;
  sunLight.shadow.camera.left = -sBounds;
  sunLight.shadow.camera.right = sBounds;
  sunLight.shadow.camera.top = sBounds;
  sunLight.shadow.camera.bottom = -sBounds;
  sunLight.shadow.bias = -0.00022;
  sunLight.shadow.normalBias = 0.018;
  sunLight.shadow.radius = 2.0;
  scene.add(sunLight);

  // Warm creamy-ochre planetary fill reflected off Jupiter's cloud deck below
  const jupiterBounceLight = new THREE.DirectionalLight('#dfa878', 0.92);
  jupiterBounceLight.position.set(-125, -105, -165);
  scene.add(jupiterBounceLight);

  // Style B Cool Silver-Blue Rim Light (sculpts machined gunmetal bevel edges cleanly!)
  const spaceRimLight = new THREE.DirectionalLight('#7cb8f4', 0.78);
  spaceRimLight.position.set(110, 72, -105);
  scene.add(spaceRimLight);

  // Restrained orbital daylight fill (preserves dramatic dark-slate contrast while keeping all rivets readable!)
  const hemiLight = new THREE.HemisphereLight('#96b6d8', '#403226', 0.28);
  scene.add(hemiLight);

  // --- 100% Pure-Code Procedural World & Megastructure ---
  const jupiterWorld = new ProceduralJupiterWorld();
  scene.add(jupiterWorld.group);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const materials = createProceduralMaterialSuite(maxAniso);
  const earthWorld = new ProceduralWanderingEarth(materials);
  scene.add(earthWorld.group);
  const station = new ProceduralNavigatorStation(materials);
  scene.add(station.root);

  // Compute Style B Colossal Hero Initial Framing directly in station-local space!
  station.root.updateMatrixWorld(true);
  const localCamToWorld = (lx: number, ly: number, lz: number): [number, number, number] => {
    const v = station.root.localToWorld(new THREE.Vector3(lx, ly, lz));
    return [v.x, v.y, v.z];
  };
  const heroInitPos = localCamToWorld(11.8, 3.8, 27.6);
  const heroInitTarget = localCamToWorld(-2.8, -0.8, -5.2);
  camera.position.set(...heroInitPos);
  camera.fov = 49;
  camera.updateProjectionMatrix();
  controls.target.set(...heroInitTarget);
  controls.update();

  const jupiterDir = jupiterWorld.jupiterGroup.position.clone().normalize();
  let currentEnvMap: THREE.Texture | null = null;
  let currentSunAzimuthDeg = -14;
  let lastEnvSunDeg = -999;

  const applySunAzimuth = (azimuthDeg: number, rebuildEnv = true) => {
    currentSunAzimuthDeg = azimuthDeg;
    const rad = THREE.MathUtils.degToRad(azimuthDeg);
    const elev = THREE.MathUtils.degToRad(15);
    const dir = new THREE.Vector3(
      Math.cos(elev) * Math.cos(rad),
      Math.sin(elev),
      Math.cos(elev) * Math.sin(rad),
    ).normalize();

    sunLight.position.copy(dir).multiplyScalar(195);
    jupiterWorld.setSunDirection(dir);
    earthWorld.setSunDirection(dir);

    if (rebuildEnv && Math.abs(azimuthDeg - lastEnvSunDeg) >= 6) {
      lastEnvSunDeg = azimuthDeg;
      const nextEnv = createProceduralSpaceEnvMap(renderer, dir, jupiterDir);
      scene.environment = nextEnv;
      if (currentEnvMap) currentEnvMap.dispose();
      currentEnvMap = nextEnv;
    }
  };
  applySunAzimuth(-14, true);

  // --- Multi-Sampled HDR Post-Processing Composer ---
  let composer!: EffectComposer;
  let bloomPass!: UnrealBloomPass;
  let opticsPass!: ShaderPass;
  let renderTarget!: THREE.WebGLRenderTarget;
  let currentQuality: QualityLevel = 'high';

  const buildComposer = (q: QualityLevel) => {
    // Optimized high-DPI pixel ratio caps: cuts 200%-scaled laptop fillrate by 44% while staying razor-sharp with MSAA!
    const dprCap = q === 'high' ? 1.5 : q === 'medium' ? 1.15 : 0.85;
    const samples = q === 'high' ? 4 : q === 'medium' ? 2 : 0;
    const shadowRes = q === 'high' ? 2048 : q === 'medium' ? 1024 : 512;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, dprCap));
    renderer.setSize(window.innerWidth, window.innerHeight);

    if (sunLight.shadow.mapSize.width !== shadowRes) {
      sunLight.shadow.mapSize.set(shadowRes, shadowRes);
      sunLight.shadow.map?.dispose();
      sunLight.shadow.map = null;
    }

    jupiterWorld.setQuality(q);
    earthWorld.setQuality(q);

    const dpr = renderer.getPixelRatio();
    renderTarget?.dispose();
    renderTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(window.innerWidth * dpr)),
      Math.max(1, Math.floor(window.innerHeight * dpr)),
      { type: THREE.HalfFloatType, samples },
    );

    composer = new EffectComposer(renderer, renderTarget);
    composer.addPass(new RenderPass(scene, camera));

    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.20, // restrained jewel-like halation on cyan maglev rings, MOSS eye & plumes (ZERO blown-out white ring glare!)
      0.32,
      1.24,
    );
    composer.addPass(bloomPass);

    opticsPass = new ShaderPass(CinemaOpticsShader);
    composer.addPass(opticsPass);
    composer.addPass(new OutputPass());
  };

  buildComposer('high');

  // --- Camera Smooth Tweening & 45s Real-Time Prologue Director ---
  const prologue = new PrologueDirector();
  const camTween = {
    active: false,
    pos: new THREE.Vector3(...heroInitPos),
    target: new THREE.Vector3(...heroInitTarget),
    fov: 45,
  };

  controls.addEventListener('start', () => {
    camTween.active = false;
    if (prologue.isActive()) {
      prologue.stop();
      hud.setCinemaModeUi(false);
    }
  });

  const flyTo = (pos: [number, number, number], target: [number, number, number], fov = 38) => {
    camTween.pos.set(...pos);
    camTween.target.set(...target);
    camTween.fov = fov;
    camTween.active = true;
  };

  // --- High-Resolution Screenshot Export (§08) ---
  const captureHighResPng = () => {
    const prevW = window.innerWidth;
    const prevH = window.innerHeight;
    const prevDpr = renderer.getPixelRatio();
    const scale = Math.min(2, Math.floor(3840 / Math.max(prevW, 1)));
    const targetDpr = Math.max(prevDpr, scale);

    renderer.setPixelRatio(targetDpr);
    renderer.setSize(prevW, prevH, false);
    composer.setPixelRatio(targetDpr);
    composer.setSize(prevW, prevH);
    composer.render();

    const dataUrl = renderer.domElement.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `navigator-station-${Date.now()}.png`;
    link.href = dataUrl;
    link.click();

    renderer.setPixelRatio(prevDpr);
    renderer.setSize(prevW, prevH, false);
    composer.setPixelRatio(prevDpr);
    composer.setSize(prevW, prevH);
  };

  // --- 100% Pure-Code Procedural Web Audio Engine (Deep-Space Score, Reactor Hum & Atomic Cannon SFX) ---
  const audio = new SpaceAudioEngine();
  (window as unknown as { __navigatorAudio?: SpaceAudioEngine }).__navigatorAudio = audio;

  // --- Aerospace Engineering Archive UI Controller ---
  const hud = new ArchiveHudController({
    onSelectPreset: (presetId) => {
      audio.playUiClick('nav');
      prologue.stop();
      controls.enabled = true;
      station.root.updateMatrixWorld(true);
      if (presetId === 'hero') {
        // Concept-Matched Style B Signature Sweeping Close-Up: heavy silver-titanium MOSS prow -> translucent holographic cyan maglev spine -> colossal continuous ring -> luminous Jupiter limb!
        flyTo(localCamToWorld(11.8, 3.8, 27.6), localCamToWorld(-2.8, -0.8, -5.2), 49);
        return;
      }
      if (presetId === 'moss') {
        // Exact station-local framing centering BOTH the glowing crimson MOSS 550W iris core & dorsal skeletal dish!
        flyTo(localCamToWorld(13.2, 4.2, 32.8), localCamToWorld(0.0, 1.0, 19.2), 27);
        return;
      }
      if (presetId === 'solar') {
        // Unobstructed aft-starboard telephoto showcase of clearcoat sapphire solar wings, Kapton backing & cyan fusion plumes!
        flyTo(localCamToWorld(27.5, 16.0, -29.5), localCamToWorld(6.5, 9.0, -10.5), 30);
        return;
      }
      if (presetId === 'macro') {
        // Sunlit macro inspection of crisp-faceted antique-gold Kapton MLI spheres, 12-sided outer cage & exterior titanium reserve tanks!
        flyTo(localCamToWorld(13.2, 4.8, -13.2), localCamToWorld(2.2, 1.4, -17.6), 26);
        return;
      }
      if (presetId === 'grs') {
        jupiterWorld.jupiterGroup.updateMatrixWorld(true);
        const grsWorld = jupiterWorld.getGreatRedSpotWorldPoint(new THREE.Vector3());
        // Dead-center unobstructed NASA Juno Perijove framing on enlarged R=540 Jupiter!
        flyTo([36, -12, 34], [grsWorld.x, grsWorld.y, grsWorld.z], 24);
        return;
      }
      if (presetId === 'earth') {
        earthWorld.earthGroup.updateMatrixWorld(true);
        const eCenter = earthWorld.getWorldCenter(new THREE.Vector3());
        // Full-globe IMAX telephoto portrait of Frozen Wandering Earth & its coherent northern Planetary Engine crown!
        flyTo(
          [eCenter.x + 36.0, eCenter.y + 18.0, eCenter.z + 56.0],
          [eCenter.x + 0.5, eCenter.y + 1.8, eCenter.z],
          34,
        );
        return;
      }
      const p = INSPECTION_PRESETS.find((item) => item.id === presetId);
      if (p) flyTo(p.position, p.target, p.fov);
    },
    onSelectModule: (moduleId) => {
      audio.playUiClick('confirm');
      prologue.stop();
      controls.enabled = true;
      const spec = STATION_MODULES.find((m) => m.id === moduleId);
      if (!spec) return;
      const center = station.getModuleWorldCenter(moduleId, new THREE.Vector3());
      const offset = new THREE.Vector3(...spec.inspectCamOffset).applyQuaternion(station.root.quaternion);
      const dest = center.clone().add(offset);
      flyTo([dest.x, dest.y, dest.z], [center.x, center.y, center.z], 34);
    },
    onToggleMode: (cinemaMode) => {
      audio.playUiClick('toggle');
      if (cinemaMode) {
        if (station.isExploded()) {
          station.setExploded(false);
          hud.setExplodeUi(false);
        }
        controls.autoRotate = false;
        hud.setAutoCruiseUi(false);
        controls.enabled = false;
        camTween.active = false;
        prologue.start();
      } else {
        prologue.stop();
        controls.enabled = true;
        opticsPass.uniforms.uExposureMult.value = 1.0;
        applySunAzimuth(currentSunAzimuthDeg, true);
        flyTo(localCamToWorld(12.2, 4.4, 28.0), localCamToWorld(-1.8, -0.8, -4.8), 46);
      }
    },
    onReplayPrologue: () => {
      prologue.start();
    },
    onSeekPrologue: (sec) => {
      if (!prologue.isActive()) {
        prologue.start();
        hud.setCinemaModeUi(true);
      }
      prologue.seek(sec);
    },
    onToggleExplode: () => {
      audio.playUiClick('toggle');
      const next = !station.isExploded();
      station.setExploded(next);
      if (next) {
        // Pull telephoto framing back cleanly so all 8 separated coaxial modules & 3D CAD pins fit with clean margins!
        flyTo([76, 22.0, 85], [-1.5, -1.0, -1.8], 32);
      } else {
        flyTo(localCamToWorld(12.2, 4.4, 28.0), localCamToWorld(-1.8, -0.8, -4.8), 46);
      }
      return next;
    },
    onToggleRotation: () => {
      const next = !station.isRotationPaused();
      station.setRotationPaused(next);
      return next;
    },
    onToggleAutoCruise: () => {
      controls.autoRotate = !controls.autoRotate;
      return controls.autoRotate;
    },
    onFireAtomicCannon: () => {
      if (prologue.isActive()) {
        prologue.stop();
        controls.enabled = true;
        hud.setCinemaModeUi(false);
      }
      const fired = station.fireAtomicCannon();
      if (fired) {
        audio.playAtomicCannon();
        // Only glide forward when zoomed tightly into Hero Vista (01) or behind the nose;
        // preserve pulled-back Full Overview (02) and close MOSS (03) framing cleanly!
        station.root.updateMatrixWorld(true);
        const camLocal = station.root.worldToLocal(camera.position.clone());
        const tgtLocal = station.root.worldToLocal(controls.target.clone());
        const camDist = camera.position.distanceTo(controls.target);
        if (camLocal.z < 10 || (camDist < 42 && tgtLocal.z < 6)) {
          flyTo(localCamToWorld(23.5, 7.2, 38.5), localCamToWorld(-1.5, -0.4, 24.5), 39);
        }
      }
      return fired;
    },
    onToggleSound: () => audio.toggleSound(),
    onSunAngleChange: (deg) => {
      applySunAzimuth(deg, true);
    },
    onQualityChange: (q) => {
      if (q === currentQuality) return;
      currentQuality = q;
      buildComposer(q);
    },
    onCaptureScreenshot: captureHighResPng,
  });

  // Sync audio pill & auto-unlock procedural soundscape smoothly on first pointer/keyboard gesture!
  audio.setStateListener((active) => hud.syncSoundState(active));
  const unlockOnce = (ev: Event) => {
    // Let the explicit Sound button handle its own click without double-toggling
    const target = ev.target as HTMLElement | null;
    if (target?.closest('#btn-sound')) return;
    void audio.ensureUnlocked();
  };
  window.addEventListener('pointerdown', unlockOnce, { once: true, passive: true });
  window.addEventListener('keydown', unlockOnce, { once: true });

  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
  });

  // --- Main Real-Time 3D Render Loop ---
  const clock = new THREE.Clock();
  const prologueTarget = new THREE.Vector3();
  const exploreTint = new THREE.Vector3(0.95, 0.99, 1.04);
  const prevShake = new THREE.Vector3();

  function animate(): void {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    // Remove previous frame's camera micro-shake before OrbitControls / tween updates
    camera.position.sub(prevShake);
    prevShake.set(0, 0, 0);

    jupiterWorld.update(elapsed, dt);
    earthWorld.update(elapsed, dt);
    const cannonState = station.update(elapsed, dt);
    hud.syncCannonPhase(cannonState.phase);

    const pState = prologue.update(dt, camera, prologueTarget);
    const gradeTint = opticsPass.uniforms.uTint.value as THREE.Vector3;
    const gradeLerp = 1 - Math.exp(-dt * 5.0);
    if (pState.active) {
      controls.target.copy(prologueTarget);
      opticsPass.uniforms.uExposureMult.value = pState.exposureMultiplier + cannonState.flashStrength;
      gradeTint.set(pState.grade.tint[0], pState.grade.tint[1], pState.grade.tint[2]);
      opticsPass.uniforms.uContrast.value = pState.grade.contrast;
      opticsPass.uniforms.uSaturation.value = pState.grade.saturation;
      if (pState.sunAzimuthOverrideDeg !== null) {
        applySunAzimuth(pState.sunAzimuthOverrideDeg, false);
        hud.syncSunSlider(pState.sunAzimuthOverrideDeg);
      }
      hud.updatePrologueOverlay(pState);
    } else {
      opticsPass.uniforms.uExposureMult.value =
        THREE.MathUtils.lerp(
          opticsPass.uniforms.uExposureMult.value,
          1.0,
          1 - Math.exp(-dt * 4),
        ) + cannonState.flashStrength;
      gradeTint.lerp(exploreTint, gradeLerp);
      opticsPass.uniforms.uContrast.value = THREE.MathUtils.lerp(
        opticsPass.uniforms.uContrast.value,
        1.03,
        gradeLerp,
      );
      opticsPass.uniforms.uSaturation.value = THREE.MathUtils.lerp(
        opticsPass.uniforms.uSaturation.value,
        0.98,
        gradeLerp,
      );
      if (camTween.active) {
        const k = 1 - Math.exp(-dt * 6.4);
        camera.position.lerp(camTween.pos, k);
        controls.target.lerp(camTween.target, k);
        if (Math.abs(camera.fov - camTween.fov) > 0.04) {
          camera.fov = THREE.MathUtils.lerp(camera.fov, camTween.fov, k);
          camera.updateProjectionMatrix();
        }
        if (
          camera.position.distanceTo(camTween.pos) < 0.08 &&
          controls.target.distanceTo(camTween.target) < 0.08
        ) {
          camTween.active = false;
        }
      }
      controls.update();
    }

    // Subtle heavy cinema micro-shake during Atomic Cannon charge & main firing!
    if (cannonState.shakeIntensity > 0.001) {
      prevShake.set(
        (Math.sin(elapsed * 73.1) + Math.cos(elapsed * 41.7)) * 0.5 * cannonState.shakeIntensity,
        (Math.cos(elapsed * 67.3) - Math.sin(elapsed * 37.9)) * 0.5 * cannonState.shakeIntensity,
        Math.sin(elapsed * 53.5) * 0.35 * cannonState.shakeIntensity,
      );
      camera.position.add(prevShake);
    }

    opticsPass.uniforms.uTime.value = elapsed;
    audio.update(
      camera.position.distanceTo(station.root.position),
      pState.active,
      pState.timeSec,
      station.isRotationPaused(),
    );
    hud.updateTrackedPins(camera, (id, out) => station.getModuleWorldAnchor(id, out));
    hud.updateScaleBar(camera, controls.target);

    composer.render();
  }

  animate();
}

bootstrap();
