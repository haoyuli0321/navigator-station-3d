import * as THREE from 'three';

export interface ProceduralMaterialSuite {
  titaniumHull: THREE.MeshStandardMaterial;
  titaniumLight: THREE.MeshStandardMaterial;
  darkStructuralSteel: THREE.MeshStandardMaterial;
  gunmetalMachined: THREE.MeshStandardMaterial;
  ceramicHeatShield: THREE.MeshStandardMaterial;
  kaptonGoldMli: THREE.MeshStandardMaterial;
  braidedConduit: THREE.MeshStandardMaterial;
  solarPhotovoltaic: THREE.MeshPhysicalMaterial;
  solarBacking: THREE.MeshStandardMaterial;
  habitatWindows: THREE.MeshStandardMaterial;
  cryoVaultHull: THREE.MeshStandardMaterial;
  carbonRadiator: THREE.MeshStandardMaterial;
  industrialOrangeAccent: THREE.MeshStandardMaterial;
  maglevIceBlue: THREE.MeshStandardMaterial;
  mossRubyCore: THREE.MeshStandardMaterial;
  warmBeacon: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Converts a greyscale height canvas into a crisp OpenGL tangent-space Normal Map
 * using a 3x3 Sobel filter (100% pure code, sharp metallic seam catchlights!).
 */
function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.DataTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const ctx = heightCanvas.getContext('2d')!;
  const src = ctx.getImageData(0, 0, w, h).data;
  const dst = new Uint8Array(w * h * 4);

  const sample = (x: number, y: number) => {
    const cx = (x + w) % w;
    const cy = (y + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(dst, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(16, maxAniso);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function finalizeCanvasTex(
  canvas: HTMLCanvasElement,
  isSRGB: boolean,
  maxAniso: number,
  rx = 1,
  ry = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = Math.min(16, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a 100% Procedural HDR Space/Solar/Jupiter PMREM Environment Map.
 * Dynamically reflects the exact sun direction and Jupiter's warm ochre bounce hemisphere
 * across titanium armor, gold Kapton foil, and solar silicon glass — ZERO external HDRI!
 */
export function createProceduralSpaceEnvMap(
  renderer: THREE.WebGLRenderer,
  sunDir: THREE.Vector3,
  jupiterDir: THREE.Vector3,
): THREE.Texture {
  const envScene = new THREE.Scene();
  const domeGeo = new THREE.SphereGeometry(60, 48, 32);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uSunDir: { value: sunDir.clone().normalize() },
      uJupDir: { value: jupiterDir.clone().normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uJupDir;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        // Sculptural gunmetal orbital steel baseline (readable dark-slate shadows, zero milky wash-out!)
        vec3 col = vec3(0.036, 0.048, 0.070);

        // Crisp solar specular reflection lobes (zero 1px PMREM dots!)
        float sunDot = max(dot(d, uSunDir), 0.0);
        col += vec3(1.0, 0.98, 0.94) * pow(max(sunDot, 0.0001), 54.0) * 4.2;
        col += vec3(0.96, 0.97, 1.0) * pow(max(sunDot, 0.0001), 9.0) * 0.95;

        // Luminous warm-cream & ochre planetary bounce dome reflected off colossal Jupiter below!
        float jupDot = max(dot(d, uJupDir), 0.0);
        col += vec3(0.84, 0.68, 0.50) * pow(max(jupDot, 0.0001), 2.0) * 1.15;
        col += vec3(0.92, 0.82, 0.68) * pow(max(jupDot, 0.0001), 6.5) * 0.65;

        // Style B Cool steel-blue atmospheric horizon & zenith reflection rim
        float rimUp = smoothstep(-0.35, 0.9, d.y);
        col += vec3(0.18, 0.28, 0.42) * rimUp * 0.62;
        float horizonBand = exp(-d.y * d.y * 4.2);
        col += vec3(0.20, 0.30, 0.44) * horizonBand * 0.46;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const dome = new THREE.Mesh(domeGeo, domeMat);
  envScene.add(dome);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromScene(envScene, 0.015);
  domeGeo.dispose();
  domeMat.dispose();
  pmrem.dispose();
  return rt.texture;
}

/**
 * Generates the complete 100% Pure-Code Aerospace PBR Material Suite (§04 & §09).
 */
export function createProceduralMaterialSuite(maxAniso: number): ProceduralMaterialSuite {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // =========================================================================
  // 1. 2048x1024 Machined Brushed Titanium & Aluminum-Lithium Hull Plating
  //    (seams, countersunk rivets, brushed grain, scratches, oxidation, stencils)
  // =========================================================================
  const buildTitaniumHull = () => {
    const W = 2048;
    const H = 1024;
    const rand = mulberry32(207511);

    const cAlb = document.createElement('canvas');
    cAlb.width = W;
    cAlb.height = H;
    const a = cAlb.getContext('2d')!;

    const cHgt = document.createElement('canvas');
    cHgt.width = W;
    cHgt.height = H;
    const h = cHgt.getContext('2d')!;

    const cRgh = document.createElement('canvas');
    cRgh.width = W;
    cRgh.height = H;
    const r = cRgh.getContext('2d')!;

    const cMet = document.createElement('canvas');
    cMet.width = W;
    cMet.height = H;
    const m = cMet.getContext('2d')!;

    a.fillStyle = '#5f656e';
    a.fillRect(0, 0, W, H);
    h.fillStyle = '#808080';
    h.fillRect(0, 0, W, H);
    r.fillStyle = '#888888';
    r.fillRect(0, 0, W, H);
    m.fillStyle = '#cccccc';
    m.fillRect(0, 0, W, H);

    // Style B: Sleek cool satin silver-titanium & machined anodized steel (monolithic value harmony, roughness-driven!)
    const alloyShades = ['#9aa5b4', '#909baa', '#a4afbe', '#8893a2', '#96a1b0', '#aab4c2', '#8e99a8'];

    const rows = 16;
    const rowH = H / rows;
    for (let row = 0; row < rows; row++) {
      let x = 0;
      const y = row * rowH;
      while (x < W) {
        const pw = Math.min(W - x, (1 + Math.floor(rand() * 3)) * 64);
        const shade = alloyShades[Math.floor(rand() * alloyShades.length)];
        const hVal = Math.floor(118 + rand() * 44);
        const rVal = Math.floor(68 + rand() * 104); // dramatic panel-to-panel roughness contrast!
        const mVal = Math.floor(175 + rand() * 72);

        a.fillStyle = shade;
        a.fillRect(x + 2, y + 2, pw - 4, rowH - 4);

        // Directional subtle brushed aluminum grain lines
        a.fillStyle = 'rgba(255,255,255,0.032)';
        for (let gy = y + 4; gy < y + rowH - 4; gy += 3) {
          a.fillRect(x + 3, gy, pw - 6, 1);
        }

        // Oxidation / space exposure edge darkening
        const grad = a.createLinearGradient(x, y, x, y + rowH);
        grad.addColorStop(0, 'rgba(255,248,238,0.05)');
        grad.addColorStop(0.75, 'rgba(0,0,0,0.0)');
        grad.addColorStop(1, 'rgba(18,14,12,0.16)');
        a.fillStyle = grad;
        a.fillRect(x + 2, y + 2, pw - 4, rowH - 4);

        h.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
        h.fillRect(x + 2, y + 2, pw - 4, rowH - 4);

        r.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
        r.fillRect(x + 2, y + 2, pw - 4, rowH - 4);

        m.fillStyle = `rgb(${mVal},${mVal},${mVal})`;
        m.fillRect(x + 2, y + 2, pw - 4, rowH - 4);

        // Deep chamfered structural seam groove (restrained for monumental plate scale)
        a.strokeStyle = 'rgba(20,23,28,0.58)';
        a.lineWidth = 2;
        a.strokeRect(x + 1, y + 1, pw - 2, rowH - 2);
        h.strokeStyle = '#121212';
        h.lineWidth = 2.6;
        h.strokeRect(x + 1, y + 1, pw - 2, rowH - 2);
        r.strokeStyle = '#e0e0e0';
        r.lineWidth = 2;
        r.strokeRect(x + 1, y + 1, pw - 2, rowH - 2);

        // Countersunk perimeter aerospace fasteners / rivets along plate edges
        h.fillStyle = '#242424';
        a.fillStyle = 'rgba(22,25,30,0.55)';
        for (let rx = x + 8; rx <= x + pw - 8; rx += 22) {
          h.fillRect(rx, y + 5, 2, 2);
          h.fillRect(rx, y + rowH - 7, 2, 2);
          a.fillRect(rx, y + 5, 2, 2);
          a.fillRect(rx, y + rowH - 7, 2, 2);
        }

        // Functional meso details inside selected hull plates
        const roll = rand();
        if (roll < 0.08 && pw >= 128) {
          // Recessed thermal louver vent bay
          a.fillStyle = '#23262c';
          a.fillRect(x + 16, y + 12, pw - 32, rowH - 24);
          h.fillStyle = '#202020';
          h.fillRect(x + 16, y + 12, pw - 32, rowH - 24);
          for (let ly = y + 15; ly < y + rowH - 14; ly += 5) {
            a.fillStyle = '#4e545d';
            a.fillRect(x + 18, ly, pw - 36, 2);
            h.fillStyle = '#bdbdbd';
            h.fillRect(x + 18, ly, pw - 36, 2);
          }
        } else if (roll < 0.105) {
          // Subtle satin service foil patch (restrained count to avoid patchy speckling)
          a.fillStyle = '#9a8b68';
          a.fillRect(x + 12, y + 10, pw - 24, rowH - 20);
          r.fillStyle = '#525252';
          r.fillRect(x + 12, y + 10, pw - 24, rowH - 20);
          m.fillStyle = '#e0e0e0';
          m.fillRect(x + 12, y + 10, pw - 24, rowH - 20);
        } else if (roll < 0.15) {
          // Recessed maintenance service hatch (neutral charcoal — orange reserved strictly for key structures!)
          a.fillStyle = '#484d55';
          a.fillRect(x + 12, y + 12, 26, rowH - 24);
          h.fillStyle = '#464646';
          h.fillRect(x + 12, y + 12, 26, rowH - 24);
        }

        x += pw;
      }
    }

    // Fine micrometeoroid scratches, oxidation blotches & weld-seam weathering
    for (let i = 0; i < 420; i++) {
      const sx = rand() * W;
      const sy = rand() * H;
      const len = 8 + rand() * 44;
      const ang = (rand() - 0.5) * 0.4;
      a.strokeStyle = rand() > 0.45 ? 'rgba(235,232,226,0.14)' : 'rgba(18,16,14,0.18)';
      a.lineWidth = 0.8 + rand() * 0.8;
      a.beginPath();
      a.moveTo(sx, sy);
      a.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      a.stroke();

      r.strokeStyle = 'rgba(40,40,40,0.45)';
      r.lineWidth = 1;
      r.beginPath();
      r.moveTo(sx, sy);
      r.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      r.stroke();
    }

    // Subtle oxidation smudges & thermal exhaust patina
    for (let i = 0; i < 110; i++) {
      const ox = rand() * W;
      const oy = rand() * H;
      const rad = 16 + rand() * 58;
      const g = a.createRadialGradient(ox, oy, 2, ox, oy, rad);
      g.addColorStop(0, `rgba(28,22,18,${0.06 + rand() * 0.1})`);
      g.addColorStop(1, 'rgba(28,22,18,0)');
      a.fillStyle = g;
      a.fillRect(ox - rad, oy - rad, rad * 2, rad * 2);

      const rg = r.createRadialGradient(ox, oy, 2, ox, oy, rad);
      rg.addColorStop(0, 'rgba(215,215,215,0.22)');
      rg.addColorStop(1, 'rgba(215,215,215,0)');
      r.fillStyle = rg;
      r.fillRect(ox - rad, oy - rad, rad * 2, rad * 2);
    }

    // Restrained industrial charcoal & aerospace orange UEG registration markings
    a.fillStyle = 'rgba(26,28,32,0.82)';
    a.fillRect(0, 128, W, 20);
    a.fillStyle = 'rgba(212,102,28,0.86)';
    a.fillRect(0, 148, W, 6);
    m.fillStyle = '#303030';
    m.fillRect(0, 128, W, 26);

    a.fillStyle = 'rgba(24,26,30,0.78)';
    a.font = 'bold 28px monospace';
    a.fillText('UEG // NISS-01 NAVIGATOR', 64, 224);
    a.fillText('SECTOR HAB · PRESSURIZED', 640, 224);
    a.fillText('CAUTION · RCS EXHAUST ZONE', 1240, 224);

    return {
      map: trackTex(finalizeCanvasTex(cAlb, true, maxAniso, 1, 1)),
      normalMap: trackTex(heightCanvasToNormalTexture(cHgt, 2.2, maxAniso, 1, 1)),
      roughnessMap: trackTex(finalizeCanvasTex(cRgh, false, maxAniso, 1, 1)),
      metalnessMap: trackTex(finalizeCanvasTex(cMet, false, maxAniso, 1, 1)),
    };
  };

  // =========================================================================
  // 2. 512x512 Authentic Apollo/JWST Broad-Faceted Gold Kapton MLI Foil
  //    Clean broad angular metallic creases (NO honeycomb, NO leopard spots, NO pixel noise!)
  // =========================================================================
  const buildKaptonMli = () => {
    const S = 512;
    const rand = mulberry32(207599);

    interface FoldWave {
      fx: number;
      fy: number;
      phase: number;
      amp: number;
    }
    const waves: FoldWave[] = [];
    const addOctave = (count: number, minF: number, maxF: number, amp: number) => {
      for (let i = 0; i < count; i++) {
        const ang = rand() * Math.PI * 2;
        const f = Math.max(1, Math.round(minF + rand() * (maxF - minF)));
        const fx = Math.round(Math.cos(ang) * f);
        const fy = Math.round(Math.sin(ang) * f);
        if (fx === 0 && fy === 0) continue;
        waves.push({ fx, fy, phase: rand() * Math.PI * 2, amp });
      }
    };
    addOctave(7, 2, 4, 0.44);   // Broad sculptural pillowed foil blanket facets
    addOctave(13, 5, 9, 0.28);  // Crisp hand-wrapped triangular Kapton creases
    addOctave(10, 10, 15, 0.11); // Fine folded-foil paper micro-creases

    const hField = new Float32Array(S * S);
    const albData = new Uint8Array(S * S * 4);
    const norData = new Uint8Array(S * S * 4);
    const rghData = new Uint8Array(S * S * 4);

    for (let py = 0; py < S; py++) {
      const v = (py / S) * Math.PI * 2;
      for (let px = 0; px < S; px++) {
        const u = (px / S) * Math.PI * 2;
        let h = 0;
        for (let k = 0; k < waves.length; k++) {
          const w = waves[k];
          // Crisp triangular crease ridge creates unmistakable folded Apollo/JWST gold foil facets!
          const s = Math.sin(u * w.fx + v * w.fy + w.phase);
          const ridge = 1.0 - Math.sqrt(s * s + 0.0022);
          h += ridge * w.amp;
        }
        // Subtle stitched thermal blanket tape overlap every 256px
        const seamDist = Math.min(px % 256, 256 - (px % 256), py % 256, 256 - (py % 256));
        const seamDip = seamDist < 3 ? (3 - seamDist) * 0.055 : 0;
        hField[py * S + px] = h - seamDip;
      }
    }

    const sampleH = (x: number, y: number) => hField[((y + S) % S) * S + ((x + S) % S)];

    for (let py = 0; py < S; py++) {
      for (let px = 0; px < S; px++) {
        const hC = sampleH(px, py);
        // Crisp metallic foil crease gradient (sharp angular gold facets without camo speckles!)
        const dx = (sampleH(px + 1, py) - sampleH(px - 1, py)) * 2.15;
        const dy = (sampleH(px, py + 1) - sampleH(px, py - 1)) * 2.15;
        const dz = 1.0;
        const inv = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

        const i4 = (py * S + px) * 4;
        norData[i4] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
        norData[i4 + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
        norData[i4 + 2] = Math.round((dz * inv * 0.5 + 0.5) * 255);
        norData[i4 + 3] = 255;

        // A7: Pale champagne spacecraft Kapton gold albedo (higher lightness, reduced orange saturation!)
        const seamDist = Math.min(px % 256, 256 - (px % 256), py % 256, 256 - (py % 256));
        const isSeam = seamDist < 2;
        const slope = Math.min(1, Math.sqrt(dx * dx + dy * dy) * 0.65);
        const shade = (0.94 + Math.min(0.10, hC * 0.024) - slope * 0.05) * (isSeam ? 0.80 : 1.0);

        albData[i4] = Math.min(255, Math.round(232 * shade));
        albData[i4 + 1] = Math.min(255, Math.round(200 * shade));
        albData[i4 + 2] = Math.min(255, Math.round(120 * shade));
        albData[i4 + 3] = 255;

        // Satin metallic foil planes (0.28) vs slightly brushed micro-creases (0.44)
        const rVal = isSeam ? 0.62 : 0.28 + slope * 0.16;
        const rByte = Math.min(255, Math.round(rVal * 255));
        rghData[i4] = rByte;
        rghData[i4 + 1] = rByte;
        rghData[i4 + 2] = rByte;
        rghData[i4 + 3] = 255;
      }
    }

    const mkDataTex = (data: Uint8Array, isSRGB: boolean) => {
      const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
      tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(2, 1);
      tex.anisotropy = Math.min(16, maxAniso);
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
      return trackTex(tex);
    };

    return {
      map: mkDataTex(albData, true),
      normalMap: mkDataTex(norData, false),
      roughnessMap: mkDataTex(rghData, false),
    };
  };

  // =========================================================================
  // 3. 1024x1024 Matte Weathered Silica Ceramic Thermal Protection Tiles
  // =========================================================================
  const buildCeramicShield = () => {
    const S = 1024;
    const rand = mulberry32(207533);

    const cAlb = document.createElement('canvas');
    cAlb.width = S;
    cAlb.height = S;
    const a = cAlb.getContext('2d')!;

    const cHgt = document.createElement('canvas');
    cHgt.width = S;
    cHgt.height = S;
    const h = cHgt.getContext('2d')!;

    const cRgh = document.createElement('canvas');
    cRgh.width = S;
    cRgh.height = S;
    const r = cRgh.getContext('2d')!;

    // A7: Cool crisp aerospace silica ceramic grey-white (replaces warm cardboard tan!)
    a.fillStyle = '#aeb3b9';
    a.fillRect(0, 0, S, S);
    h.fillStyle = '#909090';
    h.fillRect(0, 0, S, S);
    r.fillStyle = '#c8c8c8';
    r.fillRect(0, 0, S, S);

    const tileW = 64;
    const tileH = 32;
    for (let row = 0; row < S / tileH; row++) {
      const offset = (row % 2) * (tileW / 2);
      for (let col = -1; col <= S / tileW; col++) {
        const x = col * tileW + offset;
        const y = row * tileH;
        const v = Math.floor(172 + rand() * 18);
        const cool = Math.floor(rand() * 5);
        a.fillStyle = `rgb(${v - 2}, ${v}, ${v + 3 + cool})`;
        a.fillRect(x + 2, y + 2, tileW - 4, tileH - 4);
        a.strokeStyle = 'rgba(32,36,42,0.46)';
        a.lineWidth = 2;
        a.strokeRect(x + 1, y + 1, tileW - 2, tileH - 2);

        const hv = Math.floor(126 + rand() * 36);
        h.fillStyle = `rgb(${hv},${hv},${hv})`;
        h.fillRect(x + 2, y + 2, tileW - 4, tileH - 4);
        h.strokeStyle = '#161616';
        h.lineWidth = 2.5;
        h.strokeRect(x + 1, y + 1, tileW - 2, tileH - 2);

        const rv = Math.floor(182 + rand() * 52);
        r.fillStyle = `rgb(${rv},${rv},${rv})`;
        r.fillRect(x + 2, y + 2, tileW - 4, tileH - 4);
      }
    }

    return {
      map: trackTex(finalizeCanvasTex(cAlb, true, maxAniso, 2, 2)),
      normalMap: trackTex(heightCanvasToNormalTexture(cHgt, 2.0, maxAniso, 2, 2)),
      roughnessMap: trackTex(finalizeCanvasTex(cRgh, false, maxAniso, 2, 2)),
    };
  };

  // =========================================================================
  // 4. 1024x1024 Deep Cobalt Monocrystalline Photovoltaic Solar Array Matrix
  // =========================================================================
  const buildSolarMatrix = () => {
    const S = 1024;
    const cAlb = document.createElement('canvas');
    cAlb.width = S;
    cAlb.height = S;
    const a = cAlb.getContext('2d')!;

    const cHgt = document.createElement('canvas');
    cHgt.width = S;
    cHgt.height = S;
    const h = cHgt.getContext('2d')!;

    const cRgh = document.createElement('canvas');
    cRgh.width = S;
    cRgh.height = S;
    const r = cRgh.getContext('2d')!;

    a.fillStyle = '#050c1b';
    a.fillRect(0, 0, S, S);
    h.fillStyle = '#202020';
    h.fillRect(0, 0, S, S);
    r.fillStyle = '#d0d0d0';
    r.fillRect(0, 0, S, S);

    const cw = 32;
    const ch = 64;
    for (let y = 0; y < S; y += ch) {
      for (let x = 0; x < S; x += cw) {
        const alt = ((x / cw + y / ch) & 1) === 0;
        // Rich aerospace sapphire-cobalt silicon wafer hues (distinctly blue under grazing starlight!)
        a.fillStyle = alt ? '#183f82' : '#122f68';
        a.fillRect(x + 2, y + 2, cw - 4, ch - 4);

        // Crisp chamfered octagonal wafer corners
        a.fillStyle = '#071124';
        a.fillRect(x + 2, y + 2, 4, 4);
        a.fillRect(x + cw - 6, y + 2, 4, 4);
        a.fillRect(x + 2, y + ch - 6, 4, 4);
        a.fillRect(x + cw - 6, y + ch - 6, 4, 4);

        // Fine silver micro-collector grid fingers
        a.fillStyle = 'rgba(182, 212, 250, 0.28)';
        for (let fy = y + 6; fy < y + ch - 4; fy += 6) {
          a.fillRect(x + 3, fy, cw - 6, 1);
        }

        h.fillStyle = '#c8c8c8';
        h.fillRect(x + 2, y + 2, cw - 4, ch - 4);

        r.fillStyle = alt ? '#2a2a2a' : '#363636';
        r.fillRect(x + 2, y + 2, cw - 4, ch - 4);
      }
    }

    // Crisp bronze-copper interconnect busbars
    a.fillStyle = 'rgba(208, 156, 74, 0.85)';
    for (let x = 0; x <= S; x += 128) a.fillRect(x - 2, 0, 4, S);
    for (let y = 0; y <= S; y += 256) a.fillRect(0, y - 3, S, 6);

    return {
      map: trackTex(finalizeCanvasTex(cAlb, true, maxAniso, 3, 1)),
      normalMap: trackTex(heightCanvasToNormalTexture(cHgt, 1.8, maxAniso, 3, 1)),
      roughnessMap: trackTex(finalizeCanvasTex(cRgh, false, maxAniso, 3, 1)),
    };
  };

  // =========================================================================
  // 4B. 1024x1024 A4 White-Grey Kapton Solar Wing Rear Substrate & Truss Grid
  // =========================================================================
  const buildSolarBacking = () => {
    const S = 1024;
    const rand = mulberry32(207588);

    const cAlb = document.createElement('canvas');
    cAlb.width = S;
    cAlb.height = S;
    const a = cAlb.getContext('2d')!;

    const cHgt = document.createElement('canvas');
    cHgt.width = S;
    cHgt.height = S;
    const h = cHgt.getContext('2d')!;

    const cRgh = document.createElement('canvas');
    cRgh.width = S;
    cRgh.height = S;
    const r = cRgh.getContext('2d')!;

    a.fillStyle = '#d4d0c7';
    a.fillRect(0, 0, S, S);
    h.fillStyle = '#868686';
    h.fillRect(0, 0, S, S);
    r.fillStyle = '#bababa';
    r.fillRect(0, 0, S, S);

    // Segmented off-white Kapton/Tedlar thermal backing blankets
    const stepX = 128;
    const stepY = 128;
    for (let y = 0; y < S; y += stepY) {
      for (let x = 0; x < S; x += stepX) {
        const v = Math.floor(204 + rand() * 14);
        a.fillStyle = `rgb(${v + 2}, ${v}, ${v - 4})`;
        a.fillRect(x + 3, y + 3, stepX - 6, stepY - 6);

        // Subtle rear truss diamond tension rib imprint
        a.strokeStyle = 'rgba(72,76,84,0.22)';
        a.lineWidth = 2;
        a.beginPath();
        a.moveTo(x + 4, y + 4);
        a.lineTo(x + stepX - 4, y + stepY - 4);
        a.moveTo(x + stepX - 4, y + 4);
        a.lineTo(x + 4, y + stepY - 4);
        a.stroke();

        h.strokeStyle = '#bcbcbc';
        h.lineWidth = 2.5;
        h.beginPath();
        h.moveTo(x + 4, y + 4);
        h.lineTo(x + stepX - 4, y + stepY - 4);
        h.moveTo(x + stepX - 4, y + 4);
        h.lineTo(x + 4, y + stepY - 4);
        h.stroke();

        // Structural grid framing bars & corner grommets
        a.strokeStyle = '#525760';
        a.lineWidth = 5;
        a.strokeRect(x + 2, y + 2, stepX - 4, stepY - 4);
        h.strokeStyle = '#ececec';
        h.lineWidth = 5;
        h.strokeRect(x + 2, y + 2, stepX - 4, stepY - 4);

        const rv = Math.floor(172 + rand() * 28);
        r.fillStyle = `rgb(${rv},${rv},${rv})`;
        r.fillRect(x + 4, y + 4, stepX - 8, stepY - 8);
      }
    }

    // Fine copper/silver rear collector trace strips every 64px
    a.fillStyle = 'rgba(130,136,144,0.45)';
    for (let y = 0; y < S; y += 64) {
      a.fillRect(0, y - 1, S, 3);
      h.fillStyle = '#c8c8c8';
      h.fillRect(0, y - 1, S, 3);
    }

    return {
      map: trackTex(finalizeCanvasTex(cAlb, true, maxAniso, 2, 1)),
      normalMap: trackTex(heightCanvasToNormalTexture(cHgt, 2.1, maxAniso, 2, 1)),
      roughnessMap: trackTex(finalizeCanvasTex(cRgh, false, maxAniso, 2, 1)),
    };
  };

  // =========================================================================
  // 5. 2048x512 Style B Skyscraper-Scale Dense Multi-Deck Architectural Windows
  //    8 ultra-fine decks of cool lab-white / ice-cyan / warm-ivory pinpoints -> colossal 1km ring scale!
  // =========================================================================
  const buildHabitatWindows = () => {
    const W = 2048;
    const H = 512;
    const rand = mulberry32(207544);

    const cAlb = document.createElement('canvas');
    cAlb.width = W;
    cAlb.height = H;
    const a = cAlb.getContext('2d')!;

    const cEm = document.createElement('canvas');
    cEm.width = W;
    cEm.height = H;
    const e = cEm.getContext('2d')!;

    const cHgt = document.createElement('canvas');
    cHgt.width = W;
    cHgt.height = H;
    const h = cHgt.getContext('2d')!;

    a.fillStyle = '#6c7888';
    a.fillRect(0, 0, W, H);
    e.fillStyle = '#000000';
    e.fillRect(0, 0, W, H);
    h.fillStyle = '#b8b8b8';
    h.fillRect(0, 0, W, H);

    // Bold structural vertical titanium deck mullions (sculptural architectural ribs!)
    for (let x = 0; x < W; x += 64) {
      a.fillStyle = '#485464';
      a.fillRect(x, 0, 9, H);
      h.fillStyle = '#e0e0e0';
      h.fillRect(x, 0, 9, H);
    }

    // 8 dense skyscraper-scale pressurized decks (establishes immediate human floor scale!)
    const deckYs = [52, 108, 164, 220, 276, 332, 388, 444];
    deckYs.forEach((dy, dIdx) => {
      // Dark recessed armored observation channel
      a.fillStyle = '#141820';
      a.fillRect(0, dy - 4, W, 22);
      h.fillStyle = '#202020';
      h.fillRect(0, dy - 4, W, 22);

      for (let x = 10; x < W - 8; x += 12) {
        if (x % 64 < 9 || x % 64 > 55) continue;
        const winW = dIdx % 3 === 1 ? 8 : 6;
        const winH = dIdx % 3 === 1 ? 9 : 6;
        const wy = dy + (14 - winH) / 2;

        // 42% unlit cabins for authentic organic orbital habitation density
        const lit = rand();
        if (lit < 0.42) {
          a.fillStyle = '#0f141c';
          a.fillRect(x, wy, winW, winH);
          continue;
        }

        // Style B precision palette: crisp cool lab-white, pale ice-cyan & restrained warm-ivory
        const col =
          lit > 0.78
            ? '#dff4ff' // crisp cool lab-white
            : lit > 0.58
              ? '#98dcff' // pale ice-cyan telemetry deck
              : '#f0dec2'; // subtle warm-ivory habitat cabin
        const intensity = 0.45 + rand() * 0.55;

        a.fillStyle = col;
        a.fillRect(x, wy, winW, winH);
        e.fillStyle = col;
        e.globalAlpha = intensity;
        e.fillRect(x, wy, winW, winH);
        e.globalAlpha = 1;
      }
    });

    // Precision satin steel top & bottom armor bands
    a.fillStyle = '#6c7684';
    a.fillRect(0, 0, W, 28);
    a.fillRect(0, H - 28, W, 28);
    a.fillStyle = '#5cb8e6';
    a.fillRect(0, 28, W, 2);
    a.fillRect(0, H - 30, W, 2);

    return {
      map: trackTex(finalizeCanvasTex(cAlb, true, maxAniso, 2, 1)),
      emissiveMap: trackTex(finalizeCanvasTex(cEm, true, maxAniso, 2, 1)),
      normalMap: trackTex(heightCanvasToNormalTexture(cHgt, 2.0, maxAniso, 2, 1)),
    };
  };

  // =========================================================================
  // 6. 1024x512 Inner Hibernation / Cryo Vault Micro-Status Hull (Style B Ice-Cyan!)
  // =========================================================================
  const buildCryoVault = () => {
    const W = 1024;
    const H = 512;
    const rand = mulberry32(207555);

    const cAlb = document.createElement('canvas');
    cAlb.width = W;
    cAlb.height = H;
    const a = cAlb.getContext('2d')!;

    const cEm = document.createElement('canvas');
    cEm.width = W;
    cEm.height = H;
    const e = cEm.getContext('2d')!;

    const cHgt = document.createElement('canvas');
    cHgt.width = W;
    cHgt.height = H;
    const h = cHgt.getContext('2d')!;

    a.fillStyle = '#5c6674';
    a.fillRect(0, 0, W, H);
    e.fillStyle = '#000000';
    e.fillRect(0, 0, W, H);
    h.fillStyle = '#888888';
    h.fillRect(0, 0, W, H);

    for (let x = 0; x < W; x += 64) {
      a.fillStyle = x % 128 === 0 ? '#6e7988' : '#586270';
      a.fillRect(x + 3, 20, 58, H - 40);
      a.strokeStyle = '#191e26';
      a.lineWidth = 3;
      a.strokeRect(x + 2, 20, 60, H - 40);
      h.strokeStyle = '#141414';
      h.lineWidth = 3;
      h.strokeRect(x + 2, 20, 60, H - 40);

      // Cryogenic louver fins
      for (let y = 56; y < 190; y += 14) {
        a.fillStyle = '#242a34';
        a.fillRect(x + 10, y, 44, 5);
        h.fillStyle = '#303030';
        h.fillRect(x + 10, y, 44, 5);
      }

      // 4 fine horizontal rows of cool-white & pale ice-cyan cryo chamber status micro-slits
      for (let row = 0; row < 4; row++) {
        const ly = 224 + row * 56;
        for (let k = 0; k < 4; k++) {
          if (rand() < 0.32) continue;
          const ledCol = rand() > 0.35 ? '#c6ecff' : '#8cd8ff';
          a.fillStyle = ledCol;
          a.fillRect(x + 10 + k * 11, ly, 7, 5);
          e.fillStyle = ledCol;
          e.globalAlpha = 0.78;
          e.fillRect(x + 10 + k * 11, ly, 7, 5);
          e.globalAlpha = 1;
        }
      }
    }

    return {
      map: trackTex(finalizeCanvasTex(cAlb, true, maxAniso, 2, 1)),
      emissiveMap: trackTex(finalizeCanvasTex(cEm, true, maxAniso, 2, 1)),
      normalMap: trackTex(heightCanvasToNormalTexture(cHgt, 2.2, maxAniso, 2, 1)),
    };
  };

  // =========================================================================
  // 7. 1024x1024 Carbon-Composite Louvered Thermal Radiator Micro-Fins
  // =========================================================================
  const buildCarbonRadiator = () => {
    const S = 1024;
    const cAlb = document.createElement('canvas');
    cAlb.width = S;
    cAlb.height = S;
    const a = cAlb.getContext('2d')!;

    const cHgt = document.createElement('canvas');
    cHgt.width = S;
    cHgt.height = S;
    const h = cHgt.getContext('2d')!;

    a.fillStyle = '#24252a';
    a.fillRect(0, 0, S, S);
    h.fillStyle = '#404040';
    h.fillRect(0, 0, S, S);

    // Dense parallel micro heat-pipe grooves
    for (let y = 0; y < S; y += 16) {
      a.fillStyle = '#33363d';
      a.fillRect(0, y, S, 7);
      a.fillStyle = '#18191d';
      a.fillRect(0, y + 7, S, 9);

      h.fillStyle = '#d4d4d4';
      h.fillRect(0, y, S, 7);
      h.fillStyle = '#222222';
      h.fillRect(0, y + 7, S, 9);
    }

    // Crosswise titanium collector manifolds
    for (let x = 0; x < S; x += 256) {
      a.fillStyle = '#454850';
      a.fillRect(x, 0, 14, S);
      h.fillStyle = '#f0f0f0';
      h.fillRect(x, 0, 14, S);
    }

    return {
      map: trackTex(finalizeCanvasTex(cAlb, true, maxAniso, 2, 3)),
      normalMap: trackTex(heightCanvasToNormalTexture(cHgt, 2.8, maxAniso, 2, 3)),
    };
  };

  const ti = buildTitaniumHull();
  const mli = buildKaptonMli();
  const cer = buildCeramicShield();
  const sol = buildSolarMatrix();
  const solBack = buildSolarBacking();
  const win = buildHabitatWindows();
  const cryo = buildCryoVault();
  const rad = buildCarbonRadiator();

  // Concept-Matched Style B Satin Machined Gunmetal-Titanium Palette (rich mid-dark steel contrast, ZERO nuclear white glare!)
  const titaniumHull = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#9eaab8'),
      map: ti.map,
      normalMap: ti.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: ti.roughnessMap,
      metalnessMap: ti.metalnessMap,
      roughness: 0.52,
      metalness: 0.68,
      envMapIntensity: 1.08,
    }),
  );

  const titaniumLight = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#b8c4d2'),
      map: ti.map,
      normalMap: ti.normalMap,
      normalScale: new THREE.Vector2(0.82, 0.82),
      roughnessMap: ti.roughnessMap,
      roughness: 0.44,
      metalness: 0.66,
      envMapIntensity: 1.12,
    }),
  );

  const darkStructuralSteel = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#5a6674'),
      map: ti.map,
      normalMap: ti.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: ti.roughnessMap,
      roughness: 0.54,
      metalness: 0.72,
      envMapIntensity: 1.02,
    }),
  );

  const gunmetalMachined = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#46505e'),
      normalMap: ti.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.42,
      metalness: 0.78,
      envMapIntensity: 1.06,
    }),
  );

  const ceramicHeatShield = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#adb4bc'),
      map: cer.map,
      normalMap: cer.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: cer.roughnessMap,
      roughness: 0.86,
      metalness: 0.06,
      envMapIntensity: 0.45,
    }),
  );

  // Refined antique crinkled champagne-gold Kapton MLI (pops richly off dark gunmetal armor!)
  const kaptonGoldMli = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#cca858'),
      map: mli.map,
      normalMap: mli.normalMap,
      normalScale: new THREE.Vector2(1.12, 1.12),
      roughnessMap: mli.roughnessMap,
      roughness: 0.36,
      metalness: 0.88,
      envMapIntensity: 1.05,
    }),
  );

  // A6: Matte satin braided dark-bronze/titanium conduit (eliminates neon orange streak along central spine!)
  const braidedConduit = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#7c7362'),
      normalMap: ti.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.58,
      metalness: 0.68,
      envMapIntensity: 0.72,
    }),
  );

  const solarPhotovoltaic = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#c8deff'),
      map: sol.map,
      normalMap: sol.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: sol.roughnessMap,
      roughness: 0.24,
      metalness: 0.56,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      iridescence: 0.16, // Restrained optical AR coating (zero muddy purple shift!)
      iridescenceIOR: 1.48,
      envMapIntensity: 1.45,
      side: THREE.FrontSide,
    }),
  );

  // A4: Crisp white-grey aerospace Kapton rear substrate with fine structural truss grid
  const solarBacking = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d6d1c6'),
      map: solBack.map,
      normalMap: solBack.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: solBack.roughnessMap,
      roughness: 0.72,
      metalness: 0.10,
      envMapIntensity: 0.58,
      side: THREE.FrontSide,
    }),
  );

  const habitatWindows = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d2dce8'),
      map: win.map,
      normalMap: win.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      emissive: new THREE.Color('#d8f2ff'),
      emissiveMap: win.emissiveMap,
      emissiveIntensity: 2.05,
      roughness: 0.44,
      metalness: 0.52,
      envMapIntensity: 1.15,
    }),
  );

  const cryoVaultHull = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#c6d2e0'),
      map: cryo.map,
      normalMap: cryo.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      emissive: new THREE.Color('#a8e4ff'),
      emissiveMap: cryo.emissiveMap,
      emissiveIntensity: 1.95,
      roughness: 0.46,
      metalness: 0.62,
      envMapIntensity: 1.18,
    }),
  );

  const carbonRadiator = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#2c2f36'),
      map: rad.map,
      normalMap: rad.normalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      emissive: new THREE.Color('#6a1a0c'),
      emissiveIntensity: 0.06, // Barely perceptible deep thermal warmth inside carbon louvers
      roughness: 0.64,
      metalness: 0.62,
      envMapIntensity: 0.75,
      side: THREE.DoubleSide,
    }),
  );

  const industrialOrangeAccent = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#c85a1c'),
      normalMap: ti.normalMap,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughnessMap: ti.roughnessMap,
      roughness: 0.68,
      metalness: 0.14,
      envMapIntensity: 0.55,
    }),
  );

  // Style B Signature: Jewel-like electric ice-blue maglev core (rich saturated blue under ACES, ZERO white bloom blowout!)
  const maglevIceBlue = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1ea2ff'),
      emissive: new THREE.Color('#1496ff'),
      emissiveIntensity: 1.85,
      roughness: 0.16,
      metalness: 0.18,
    }),
  );

  const mossRubyCore = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d81020'),
      emissive: new THREE.Color('#ff1e30'),
      emissiveIntensity: 3.25,
      roughness: 0.1,
      metalness: 0.2,
    }),
  );

  const warmBeacon = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffe0b5'),
      emissive: new THREE.Color('#ffaa50'),
      emissiveIntensity: 1.65,
      roughness: 0.2,
    }),
  );

  return {
    titaniumHull,
    titaniumLight,
    darkStructuralSteel,
    gunmetalMachined,
    ceramicHeatShield,
    kaptonGoldMli,
    braidedConduit,
    solarPhotovoltaic,
    solarBacking,
    habitatWindows,
    cryoVaultHull,
    carbonRadiator,
    industrialOrangeAccent,
    maglevIceBlue,
    mossRubyCore,
    warmBeacon,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
