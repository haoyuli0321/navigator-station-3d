# NAVIGATOR · 领航员号国际空间站

[Launch the live 3D demo](https://haoyuli0321.github.io/navigator-station-3d/) · Requires WebGL 2.

**100% Pure-Code Procedural Real-Time 3D Cinema Experience** inspired by *The Wandering Earth* (*流浪地球*).

Built with **Three.js · WebGL 2.0 · GLSL · Web Audio API · TypeScript · Vite** — with **zero external 3D models, zero external textures/images, zero pre-rendered videos, and zero external audio files**. Every spacecraft, planet, material, shader, plasma beam, and sound wave is synthesized live in code.

![Hero Vista — Navigator Station & Jupiter](docs/hero-vista.png)

> 🎬 **1080p Showcase Video (with live procedural soundtrack & Atomic Cannon SFX)**: [media/navigator-showcase.mp4](media/navigator-showcase.mp4)

---

## Visual Highlights

| Full 3-Body Overview (Earth · Station · Jupiter) | Central Red-Core Atomic Cannon (`F`) |
| :---: | :---: |
| ![Overview Three-Body](docs/overview-three-body.png) | ![Atomic Cannon Firing](docs/atomic-cannon.png) |

| Frozen Wandering Earth & 22 Planetary Engines (`7`) |
| :---: |
| ![Frozen Wandering Earth](docs/wandering-earth.png) |

---

## Features / 核心特性

- **3-Tier Procedural Navigator Megastructure (`src/scene/navigatorStation.ts`)**
  - Counter-rotating dual artificial gravity rings (24-sector continuous chamfered armored outer centrifuge + 18-sector inner cryo ark ring) with twin-rail exterior radial elevators.
  - Translucent Fresnel holographic ice-blue magnetic levitation bearing rings, 24-bay open X-braced axial truss spine, 4-way APAS-95 docking hub + docked crew capsule, dual-sided cobalt solar wing arrays + white-grey Kapton backing, 12 crinkled gold Kapton MLI cryogenic spheres inside a 12-sided exo-cage, and solid double-walled triple fusion drive bells with angled TVC hydraulic actuators.
  - 3 high-detail swept-delta-wing orbital transport shuttles cruising collision-verified exterior corridors.
- **Central Red-Core Relativistic Atomic Cannon (`src/scene/atomicCannon.ts`)**
  - Mounted directly inside the central MOSS 550W crimson optical core: 12 titanium iris blades retract wide open, 3 maglev rings surge, 160 plasma filaments implode into the core, and a 3-layer GLSL relativistic beam + 4 feathered volumetric shockwave rings blast across space.
- **NASA Juno-Inspired Procedural Jupiter (`src/scene/proceduralJupiter.ts`)**
  - Real-time 3D Simplex + divergence-free surface curl turbulence, non-repeating zonal jet bands, multi-vortex Great Red Spot with Kármán wake, cloud-top relief lighting, and electric pale-blue Rayleigh atmospheric horizon scattering.
- **Frozen Wandering Earth & 22 Heavy-Fusion Planetary Engines (`src/scene/proceduralEarth.ts`)**
  - Glaciated snowball-Earth oceans & alpine mountain ridges, drifting clouds, night-side subterranean city thermal glow, and 22 grounded multi-tiered hexagonal titanium Planetary Engine citadels firing collimated Mach-diamond azure-white plasma jets.
- **45-Second Real-Time 5-Act Cinema Prologue & Engineering Archive HUD**
  - Interactive CAD coaxial exploded view (`E`), 3D-tracked blueprint callouts with anti-collision SVG elbow leaders, dynamic speculative scale bar, Starlight azimuth slider, High/Med/Low quality tiers, ZH/EN bilingual UI, and 4K PNG screenshot export.
- **100% Pure-Code Procedural Web Audio Engine (`src/audio/spaceAudioEngine.ts`)**
  - Solemn D-minor deep-space ambient score, camera-proximity fusion reactor hum, tactile console clicks, and multi-stage Atomic Cannon detonation audio synthesized live through a dynamics compressor.

---

## Controls & Hotkeys / 操作与快捷键

| Key / Input | Action / 功能 |
| :--- | :--- |
| Left-Drag / Wheel / Right-Drag | Orbit / Zoom / Pan (damped cinema inertia) |
| `1` – `7` | Switch camera presets (`01 巨构纵深` · `02 空间站全景` · `03 MOSS 核心舱` · `04 太阳能阵列` · `05 木星大红斑` · `06 装甲与金箔` · `07 流浪地球`) |
| `F` | Fire Central Red-Core Atomic Cannon / 发射中央红芯原子炮 |
| `C` | Toggle 45-Second Real-Time Cinema Prologue / 45秒电影序章 |
| `E` | Toggle Coaxial CAD Exploded View / 爆炸拆解视图 |
| `M` | Toggle Procedural Deep-Space Audio / 音效开关 |
| `P` | Pause / Resume Ring Rotation / 暂停旋转 |
| `H` | Hide / Show All UI / 隐界纯净模式 |

---

## Local Development & Build / 本地运行与打包

```bash
# Install dependencies
npm install

# Start local dev server (http://127.0.0.1:5174/)
npm run dev

# Type-check & build production bundle into dist/
npm run build

# Preview production bundle locally
npm run preview
```

---

## Architecture / 项目结构

```text
├── src/
│   ├── main.ts                       # Renderer, ACES HDR + Bloom + Cinema Optics pipeline & loop
│   ├── audio/spaceAudioEngine.ts     # 100% procedural Web Audio deep-space & Atomic Cannon synth
│   ├── cinematics/prologueDirector.ts# 45-second 5-act real-time cinema camera & color-grade director
│   ├── data/archiveData.ts           # Bilingual canon vs speculative engineering archive specs
│   ├── scene/
│   │   ├── navigatorStation.ts       # 3-tier procedural Navigator megastructure & orbital shuttles
│   │   ├── atomicCannon.ts           # Central red-core iris retraction, beam & shockwave shaders
│   │   ├── proceduralJupiter.ts      # Real-time Juno-grade procedural Jupiter & deep-space sky
│   │   ├── proceduralEarth.ts        # Frozen Wandering Earth & 22 Planetary Engine citadels
│   │   └── proceduralMaterials.ts    # 24 canvas-synthesized PBR textures, normal maps & HDR envMap
│   ├── ui/archiveHud.ts              # Minimal perimeter HUD, 3D SVG callouts & dynamic scale bar
│   └── styles/main.css               # Aerospace archive styling
├── docs/                             # 1080p showcase screenshots
├── media/navigator-showcase.mp4      # 1080p real-time showcase trailer with audio
└── .github/workflows/deploy.yml      # Automatic GitHub Pages deployment
```
