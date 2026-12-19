import * as THREE from 'three';
import {
  INSPECTION_PRESETS,
  PROLOGUE_ACTS,
  STATION_MODULES,
  type Lang,
  type QualityLevel,
  type StationModuleSpec,
} from '../data/archiveData';
import type { PrologueFrameState } from '../cinematics/prologueDirector';
import type { CannonPhase } from '../scene/atomicCannon';

export interface ArchiveHudCallbacks {
  onSelectPreset: (presetId: string) => void;
  onSelectModule: (moduleId: string) => void;
  onToggleMode: (cinemaMode: boolean) => void;
  onReplayPrologue: () => void;
  onSeekPrologue: (sec: number) => void;
  onToggleExplode: () => boolean;
  onToggleRotation: () => boolean;
  onToggleAutoCruise: () => boolean;
  onFireAtomicCannon: () => boolean;
  onToggleSound: () => Promise<boolean>;
  onSunAngleChange: (azimuthDeg: number) => void;
  onQualityChange: (q: QualityLevel) => void;
  onCaptureScreenshot: () => void;
}

const UI_STRINGS = {
  zh: {
    archiveTitle: '领航员号国际空间站',
    archiveMeta: '联合政府航天工程档案 · UEGC-NISS-01 · 100% 程序化实时渲染',
    modeCinema: '45s 电影序章',
    modeArchive: '工程档案模式',
    explode: '爆炸拆解',
    annotations: '3D 标注',
    pauseRot: '暂停旋转',
    resumeRot: '恢复旋转',
    cruise: '电影巡航',
    sunAngle: '恒星光照',
    quality: '渲染画质',
    language: '界面语言',
    explodedState: 'EXPLODED · 拆解视图',
    qHigh: '高',
    qMed: '中',
    qLow: '低',
    fullscreen: '全屏',
    screenshot: '高分截图',
    hideUi: '隐界',
    showUi: '显示界面 (H)',
    exitCinema: '退出序章 · 进入自由探索',
    replayCinema: '重播序章',
    badgeCanon: '影视设定',
    badgeSpec: '推演',
    moduleCanonHead: '影视设定背景',
    moduleSpecHead: '自行推演参数',
    legendCanon: '影视设定',
    legendSpec: '自行推演参数（非真实航天数据）',
    cannonReady: '发射原子炮',
    cannonCharging: '核心蓄能...',
    cannonFiring: '原子炮发射',
    cannonCooling: '散热冷却...',
    soundOn: '音效开',
    soundOff: '开启音效',
    scaleTag: '推演尺度',
    hint: '拖拽旋转 · 滚轮缩放 · 右键平移 · 1-7 切换机位 · F 发射原子炮 · M 音效 · E 拆解 · H 隐界',
  },
  en: {
    archiveTitle: 'NAVIGATOR STATION',
    archiveMeta: 'UEG AEROSPACE ENGINEERING ARCHIVE · NISS-01 · 100% PROCEDURAL REAL-TIME',
    modeCinema: '45s Cinema Prologue',
    modeArchive: 'Archive Mode',
    explode: 'Explode CAD',
    annotations: '3D Callouts',
    pauseRot: 'Pause Spin',
    resumeRot: 'Resume Spin',
    cruise: 'Auto Cruise',
    sunAngle: 'Starlight',
    quality: 'Quality',
    language: 'Language',
    explodedState: 'EXPLODED VIEW',
    qHigh: 'High',
    qMed: 'Med',
    qLow: 'Low',
    fullscreen: 'Fullscreen',
    screenshot: 'Capture PNG',
    hideUi: 'Hide UI',
    showUi: 'Show UI (H)',
    exitCinema: 'Exit Prologue · Explore 3D',
    replayCinema: 'Replay',
    badgeCanon: 'CANON',
    badgeSpec: 'SPEC',
    moduleCanonHead: 'Film Canon Context',
    moduleSpecHead: 'Speculative Engineering',
    legendCanon: 'Film Canon',
    legendSpec: 'Speculative Design (Not Real Flight Data)',
    cannonReady: 'Atomic Cannon',
    cannonCharging: 'Charging...',
    cannonFiring: 'FIRING BEAM',
    cannonCooling: 'Cooling...',
    soundOn: 'Audio On',
    soundOff: 'Enable Audio',
    scaleTag: 'SPECULATIVE SCALE',
    hint: 'Drag Orbit · Wheel Zoom · Right-Drag Pan · 1-7 Views · F Cannon · M Audio · E Explode · H Hide UI',
  },
};

interface TrackedPinEntry {
  spec: StationModuleSpec;
  el: HTMLButtonElement;
  line: SVGPolylineElement;
  diamond: SVGPolygonElement;
  hovered: boolean;
}

export class ArchiveHudController {
  private lang: Lang = 'zh';
  private cinemaMode = false;
  private showPins = false;
  private uiHidden = false;
  private settingsOpen = false;
  private hudHovered = false;
  private idleTimer: number | null = null;
  private hintTimer: number | null = null;
  private hintDismissed = false;
  private activePresetId: string | null = 'hero';
  private activeModuleId: string | null = null;
  private exploded = false;
  private paused = false;
  private autoCruise = false;
  private cannonPhase: CannonPhase = 'ready';
  private soundActive = false;
  private quality: QualityLevel = 'high';

  private hudRoot: HTMLElement;
  private cinemaOverlay: HTMLElement;
  private calloutsLayer: HTMLElement;
  private calloutsSvg: SVGSVGElement;
  private calloutsPinsEl: HTMLElement;
  private moduleCard: HTMLElement;
  private settingsPopover: HTMLElement;
  private btnSettings: HTMLButtonElement;
  private explodedBadge: HTMLElement;
  private scaleBarRule: HTMLElement;
  private scaleBarVal: HTMLElement;
  private scaleBarTag: HTMLElement;
  private btnRestoreUi: HTMLButtonElement;

  private presetContainer: HTMLElement;
  private pins: TrackedPinEntry[] = [];
  private readonly tmpVec = new THREE.Vector3();
  private lastScalePx = '';
  private lastScaleText = '';
  private lastSvgW = 0;
  private lastSvgH = 0;

  private elTitle: HTMLElement;
  private elMeta: HTMLElement;
  private btnMode: HTMLButtonElement;
  private btnSound: HTMLButtonElement;
  private btnLang: HTMLButtonElement;
  private langLabelEl: HTMLElement;
  private btnCannon: HTMLButtonElement;
  private btnExplode: HTMLButtonElement;
  private btnPins: HTMLButtonElement;
  private btnPause: HTMLButtonElement;
  private btnCruise: HTMLButtonElement;
  private btnFullscreen: HTMLButtonElement;
  private btnScreenshot: HTMLButtonElement;
  private btnHideUi: HTMLButtonElement;
  private sunSlider: HTMLInputElement;
  private sunValEl: HTMLElement;
  private sunLabelEl: HTMLElement;
  private qualityLabelEl: HTMLElement;
  private hintBarEl: HTMLElement;

  // Cinema prologue HUD nodes
  private cinemaActTitle: HTMLElement;
  private cinemaActCaption: HTMLElement;
  private cinemaTimeEl: HTMLElement;
  private cinemaBarFill: HTMLElement;
  private cinemaTitlePoster: HTMLElement;
  private btnExitCinema: HTMLButtonElement;
  private btnReplayCinema: HTMLButtonElement;
  private actJumpContainer: HTMLElement;

  constructor(private readonly cb: ArchiveHudCallbacks) {
    this.hudRoot = document.getElementById('archive-hud')!;
    this.cinemaOverlay = document.getElementById('cinema-overlay')!;
    this.calloutsLayer = document.getElementById('callouts-layer')!;
    this.calloutsSvg = document.getElementById('callouts-svg') as unknown as SVGSVGElement;
    this.calloutsPinsEl = document.getElementById('callouts-pins')!;
    this.moduleCard = document.getElementById('module-card')!;
    this.settingsPopover = document.getElementById('settings-popover')!;
    this.btnSettings = document.getElementById('btn-settings') as HTMLButtonElement;
    this.explodedBadge = document.getElementById('exploded-badge')!;
    this.scaleBarRule = document.getElementById('scale-bar-rule')!;
    this.scaleBarVal = document.getElementById('scale-bar-val')!;
    this.scaleBarTag = document.getElementById('scale-bar-tag')!;
    this.btnRestoreUi = document.getElementById('btn-restore-ui') as HTMLButtonElement;

    this.presetContainer = document.getElementById('preset-nav')!;
    this.elTitle = document.getElementById('archive-title')!;
    this.elMeta = document.getElementById('archive-meta')!;
    this.btnMode = document.getElementById('btn-mode') as HTMLButtonElement;
    this.btnSound = document.getElementById('btn-sound') as HTMLButtonElement;
    this.btnLang = document.getElementById('btn-lang') as HTMLButtonElement;
    this.langLabelEl = document.getElementById('lang-label')!;
    this.btnCannon = document.getElementById('btn-cannon') as HTMLButtonElement;
    this.btnExplode = document.getElementById('btn-explode') as HTMLButtonElement;
    this.btnPins = document.getElementById('btn-pins') as HTMLButtonElement;
    this.btnPause = document.getElementById('btn-pause') as HTMLButtonElement;
    this.btnCruise = document.getElementById('btn-cruise') as HTMLButtonElement;
    this.btnFullscreen = document.getElementById('btn-fullscreen') as HTMLButtonElement;
    this.btnScreenshot = document.getElementById('btn-screenshot') as HTMLButtonElement;
    this.btnHideUi = document.getElementById('btn-hide-ui') as HTMLButtonElement;
    this.sunSlider = document.getElementById('sun-slider') as HTMLInputElement;
    this.sunValEl = document.getElementById('sun-val')!;
    this.sunLabelEl = document.getElementById('sun-label')!;
    this.qualityLabelEl = document.getElementById('quality-label')!;
    this.hintBarEl = document.getElementById('hint-bar')!;

    this.cinemaActTitle = document.getElementById('cinema-act-title')!;
    this.cinemaActCaption = document.getElementById('cinema-act-caption')!;
    this.cinemaTimeEl = document.getElementById('cinema-time')!;
    this.cinemaBarFill = document.getElementById('cinema-bar-fill')!;
    this.cinemaTitlePoster = document.getElementById('cinema-title-poster')!;
    this.btnExitCinema = document.getElementById('btn-exit-cinema') as HTMLButtonElement;
    this.btnReplayCinema = document.getElementById('btn-replay-cinema') as HTMLButtonElement;
    this.actJumpContainer = document.getElementById('cinema-act-jumps')!;

    this.buildPins();
    this.buildActJumps();
    this.bindEvents();
    this.initIdleAndHint();
    this.applyLanguage();
  }

  private initIdleAndHint(): void {
    // B1: One-time hint bar — auto-dismiss after first interaction or 6s, remembered in localStorage
    let seen = false;
    try {
      seen = window.localStorage.getItem('navigator_hint_seen') === '1';
    } catch {
      seen = false;
    }
    if (seen) {
      this.hintDismissed = true;
      this.hintBarEl.classList.add('is-dismissed');
    } else {
      this.hintTimer = window.setTimeout(() => this.dismissHint(), 6000);
    }

    // B2: 3-second idle fade
    const wakeHud = () => {
      this.hudRoot.classList.remove('is-idle');
      if (this.idleTimer !== null) window.clearTimeout(this.idleTimer);
      this.idleTimer = window.setTimeout(() => {
        if (
          !this.hudHovered &&
          !this.settingsOpen &&
          !this.exploded &&
          !this.cinemaMode &&
          this.cannonPhase === 'ready' &&
          !this.activeModuleId
        ) {
          this.hudRoot.classList.add('is-idle');
        }
      }, 3000);
    };

    const wakeAndDismiss = () => {
      wakeHud();
      this.dismissHint();
    };

    window.addEventListener('pointermove', wakeHud, { passive: true });
    window.addEventListener('pointerdown', wakeAndDismiss, { passive: true });
    window.addEventListener('wheel', wakeAndDismiss, { passive: true });
    window.addEventListener('keydown', wakeAndDismiss);

    // Suppress idle fade while hovering interactive HUD zones
    const interactiveZones = [
      this.hudRoot.querySelector('.hud-bottom'),
      this.hudRoot.querySelector('.top-right-controls'),
      this.settingsPopover,
      this.moduleCard,
    ];
    interactiveZones.forEach((zone) => {
      if (!zone) return;
      zone.addEventListener('pointerenter', () => {
        this.hudHovered = true;
        this.hudRoot.classList.remove('is-idle');
      });
      zone.addEventListener('pointerleave', () => {
        this.hudHovered = false;
        wakeHud();
      });
    });

    wakeHud();
  }

  private dismissHint(): void {
    if (this.hintDismissed) return;
    this.hintDismissed = true;
    if (this.hintTimer !== null) {
      window.clearTimeout(this.hintTimer);
      this.hintTimer = null;
    }
    this.hintBarEl.classList.add('is-dismissed');
    try {
      window.localStorage.setItem('navigator_hint_seen', '1');
    } catch {
      // ignore storage errors in restricted contexts
    }
  }

  private setSettingsOpen(open: boolean): void {
    this.settingsOpen = open;
    this.settingsPopover.classList.toggle('is-open', open);
    this.btnSettings.classList.toggle('is-open', open);
    this.btnSettings.setAttribute('aria-expanded', String(open));
    if (open) this.hudRoot.classList.remove('is-idle');
  }

  private buildPins(): void {
    const SVG_NS = 'http://www.w3.org/2000/svg';
    this.calloutsPinsEl.innerHTML = '';
    this.calloutsSvg.innerHTML = '';

    this.pins = STATION_MODULES.map((spec) => {
      const line = document.createElementNS(SVG_NS, 'polyline');
      line.setAttribute('class', 'cad-leader-line');
      line.setAttribute('fill', 'none');
      this.calloutsSvg.appendChild(line);

      const diamond = document.createElementNS(SVG_NS, 'polygon');
      diamond.setAttribute('class', 'cad-leader-diamond');
      this.calloutsSvg.appendChild(diamond);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cad-pin';
      btn.dataset.moduleId = spec.id;

      const entry = { spec, el: btn, line, diamond, hovered: false };

      btn.addEventListener('pointerenter', () => {
        entry.hovered = true;
        line.classList.add('is-hot');
        diamond.classList.add('is-hot');
      });
      btn.addEventListener('pointerleave', () => {
        entry.hovered = false;
        const isSel = this.activeModuleId === spec.id;
        line.classList.toggle('is-hot', isSel);
        diamond.classList.toggle('is-hot', isSel);
      });
      btn.addEventListener('click', () => {
        this.openModuleCard(spec);
        this.cb.onSelectModule(spec.id);
      });

      this.calloutsPinsEl.appendChild(btn);
      return entry;
    });
  }

  private buildActJumps(): void {
    this.actJumpContainer.innerHTML = '';
    PROLOGUE_ACTS.forEach((act) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'act-pill';
      b.dataset.actIdx = String(act.index);
      b.textContent = `0${act.index}`;
      b.addEventListener('click', () => this.cb.onSeekPrologue(act.startSec + 0.1));
      this.actJumpContainer.appendChild(b);
    });
  }

  private renderPresets(): void {
    this.presetContainer.innerHTML = '';
    INSPECTION_PRESETS.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isCurrent = !this.exploded && p.id === this.activePresetId;
      btn.className = `preset-btn${isCurrent ? ' is-active' : ''}`;
      btn.dataset.presetId = p.id;
      const num = p.key.padStart(2, '0');
      btn.innerHTML = `<span class="preset-key">${num}</span><span class="preset-label">${p.label[this.lang]}</span>`;
      btn.addEventListener('click', () => {
        this.activePresetId = p.id;
        if (this.exploded) {
          this.setExplodeUi(this.cb.onToggleExplode());
        }
        this.setCinemaModeUi(false);
        this.cb.onSelectPreset(p.id);
        this.updateActivePresetUi();
      });
      this.presetContainer.appendChild(btn);
    });
  }

  private updateActivePresetUi(): void {
    this.presetContainer.querySelectorAll<HTMLButtonElement>('.preset-btn').forEach((b) => {
      b.classList.toggle('is-active', !this.exploded && b.dataset.presetId === this.activePresetId);
    });
  }

  public applyLanguage(): void {
    const t = UI_STRINGS[this.lang];
    this.elTitle.textContent = t.archiveTitle;
    this.elMeta.textContent = t.archiveMeta;
    this.btnLang.textContent = this.lang === 'zh' ? 'EN' : '中文';
    this.btnMode.querySelector('.btn-label')!.textContent = this.cinemaMode ? t.modeArchive : t.modeCinema;
    this.updateSoundButtonLabel();
    this.updateCannonButtonLabel();
    this.btnExplode.querySelector('.btn-label')!.textContent = t.explode;
    this.btnPins.querySelector('.btn-label')!.textContent = t.annotations;
    this.btnPause.querySelector('.btn-label')!.textContent = this.paused ? t.resumeRot : t.pauseRot;
    this.btnCruise.querySelector('.btn-label')!.textContent = t.cruise;
    this.btnFullscreen.querySelector('.btn-label')!.textContent = t.fullscreen;
    this.btnScreenshot.querySelector('.btn-label')!.textContent = t.screenshot;
    this.btnHideUi.querySelector('.btn-label')!.textContent = t.hideUi;
    this.btnRestoreUi.querySelector('.btn-label')!.textContent = t.showUi;
    this.sunLabelEl.textContent = t.sunAngle;
    this.qualityLabelEl.textContent = t.quality;
    this.langLabelEl.textContent = t.language;
    this.explodedBadge.textContent = t.explodedState;
    this.scaleBarTag.textContent = t.scaleTag;
    this.hintBarEl.textContent = t.hint;
    this.btnExitCinema.textContent = t.exitCinema;
    this.btnReplayCinema.textContent = t.replayCinema;

    document.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((b) => {
      const q = b.dataset.quality as QualityLevel;
      b.textContent = q === 'high' ? t.qHigh : q === 'medium' ? t.qMed : t.qLow;
      b.classList.toggle('is-active', q === this.quality);
    });

    this.renderPresets();
    this.pins.forEach(({ spec, el }) => {
      el.innerHTML =
        `<span class="pin-code">${spec.code}</span>` +
        `<span class="pin-name pin-name-short">${spec.shortName[this.lang]}</span>` +
        `<span class="pin-name pin-name-full">${spec.name[this.lang]}</span>`;
    });

    if (this.activeModuleId) {
      const spec = STATION_MODULES.find((m) => m.id === this.activeModuleId);
      if (spec) this.openModuleCard(spec);
    }
  }

  public openModuleCard(spec: StationModuleSpec): void {
    this.activeModuleId = spec.id;
    const t = UI_STRINGS[this.lang];
    const metricRows = spec.metrics
      .map(
        (m) => `
      <div class="spec-row kind-row-${m.kind}">
        <div class="spec-row-left">
          <span class="kind-glyph kind-glyph-${m.kind}" aria-hidden="true">${m.kind === 'canon' ? '■' : '□'}</span>
          <span class="spec-k">${m.label[this.lang]}</span>
          ${m.kind === 'spec' ? `<span class="spec-tag-inline">${t.badgeSpec}</span>` : ''}
        </div>
        <span class="spec-v">${m.value}</span>
      </div>`,
      )
      .join('');

    this.moduleCard.innerHTML = `
      <div class="card-head">
        <div>
          <span class="card-code">${spec.code}</span>
          <h3>${spec.name[this.lang]}</h3>
          <div class="card-sub">${spec.subtitle[this.lang]}</div>
        </div>
        <button type="button" class="close-btn" id="close-module-card" aria-label="Close">
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6">
            <path d="M3 3l10 10M13 3L3 13"/>
          </svg>
        </button>
      </div>
      <div class="card-block block-canon">
        <div class="block-tag tag-canon"><span class="kind-glyph-canon" aria-hidden="true">■</span> ${t.moduleCanonHead}</div>
        <p>${spec.canonNote[this.lang]}</p>
      </div>
      <div class="card-block block-spec">
        <div class="block-tag tag-spec"><span class="kind-glyph-spec" aria-hidden="true">□</span> ${t.moduleSpecHead}</div>
        <p>${spec.engineeringNote[this.lang]}</p>
      </div>
      <div class="spec-table">${metricRows}</div>
      <div class="card-legend">
        <span><span class="kind-glyph-canon" aria-hidden="true">■</span> ${t.legendCanon}</span>
        <span><span class="kind-glyph-spec" aria-hidden="true">□</span> ${t.legendSpec}</span>
      </div>
    `;
    this.moduleCard.classList.add('is-visible');
    this.hudRoot.classList.remove('is-idle');
    document.getElementById('close-module-card')?.addEventListener('click', () => this.closeModuleCard());
    this.pins.forEach((p) => {
      const sel = p.spec.id === spec.id;
      p.el.classList.toggle('is-selected', sel);
      p.line.classList.toggle('is-hot', sel || p.hovered);
      p.diamond.classList.toggle('is-hot', sel || p.hovered);
    });
  }

  public closeModuleCard(): void {
    this.activeModuleId = null;
    this.moduleCard.classList.remove('is-visible');
    this.pins.forEach((p) => {
      p.el.classList.remove('is-selected');
      p.line.classList.toggle('is-hot', p.hovered);
      p.diamond.classList.toggle('is-hot', p.hovered);
    });
  }

  public setCinemaModeUi(active: boolean): void {
    this.cinemaMode = active;
    this.hudRoot.classList.toggle('is-cinema-mode', active);
    this.cinemaOverlay.classList.toggle('is-active', active);
    if (active) {
      this.closeModuleCard();
      this.calloutsLayer.classList.remove('is-visible');
    } else if (this.showPins) {
      this.calloutsLayer.classList.add('is-visible');
    }
    this.btnMode.classList.toggle('is-active', active);
    const t = UI_STRINGS[this.lang];
    this.btnMode.querySelector('.btn-label')!.textContent = active ? t.modeArchive : t.modeCinema;
  }

  public setExplodeUi(exploded: boolean): void {
    this.exploded = exploded;
    this.btnExplode.classList.toggle('is-active', exploded);
    this.explodedBadge.classList.toggle('is-visible', exploded);
    this.showPins = exploded;
    this.btnPins.classList.toggle('is-active', this.showPins);
    this.calloutsLayer.classList.toggle('is-visible', this.showPins && !this.cinemaMode);
    if (exploded) {
      this.hudRoot.classList.remove('is-idle');
    } else {
      this.closeModuleCard();
    }
    // B3: Clear preset orange highlight during exploded view; restore when exiting!
    this.updateActivePresetUi();
  }

  public setAutoCruiseUi(active: boolean): void {
    this.autoCruise = active;
    this.btnCruise.classList.toggle('is-active', active);
  }

  public syncSoundState(active: boolean): void {
    this.soundActive = active;
    this.btnSound.classList.toggle('is-active', active);
    this.updateSoundButtonLabel();
  }

  private updateSoundButtonLabel(): void {
    const t = UI_STRINGS[this.lang];
    const lbl = this.btnSound.querySelector('.btn-label');
    if (lbl) lbl.textContent = this.soundActive ? t.soundOn : t.soundOff;
  }

  public syncCannonPhase(phase: CannonPhase): void {
    if (phase === this.cannonPhase) return;
    this.cannonPhase = phase;
    this.btnCannon.dataset.phase = phase;
    this.btnCannon.classList.toggle('is-active', phase === 'charging' || phase === 'firing');
    this.btnCannon.disabled = phase !== 'ready';
    if (phase !== 'ready') this.hudRoot.classList.remove('is-idle');
    this.updateCannonButtonLabel();
  }

  private updateCannonButtonLabel(): void {
    const t = UI_STRINGS[this.lang];
    const lbl = this.btnCannon.querySelector('.btn-label');
    if (!lbl) return;
    lbl.textContent =
      this.cannonPhase === 'charging'
        ? t.cannonCharging
        : this.cannonPhase === 'firing'
          ? t.cannonFiring
          : this.cannonPhase === 'cooling'
            ? t.cannonCooling
            : t.cannonReady;
  }

  public syncSunSlider(deg: number): void {
    this.sunSlider.value = String(Math.round(deg));
    this.sunValEl.textContent = `${Math.round(deg)}°`;
  }

  public updatePrologueOverlay(state: PrologueFrameState): void {
    if (!state.active) return;
    this.cinemaActTitle.textContent = state.act.title[this.lang];
    this.cinemaActCaption.textContent = state.act.caption[this.lang];
    const fmt = (s: number) => `00:${String(Math.floor(s)).padStart(2, '0')}`;
    this.cinemaTimeEl.textContent = `${fmt(state.timeSec)} / 00:45`;
    this.cinemaBarFill.style.width = `${(state.progress * 100).toFixed(2)}%`;

    this.actJumpContainer.querySelectorAll<HTMLButtonElement>('.act-pill').forEach((b) => {
      b.classList.toggle('is-current', Number(b.dataset.actIdx) === state.act.index);
    });

    this.cinemaTitlePoster.style.opacity = state.titleOpacity.toFixed(3);
    this.cinemaTitlePoster.classList.toggle('is-shown', state.showFinalTitle);
  }

  /**
   * B8: Dynamic Speculative Aerospace Scale Bar
   * Outer ring radius 14.2 scene units = 500 m nominal radius => 1 unit ≈ 35.211 m
   */
  public updateScaleBar(camera: THREE.PerspectiveCamera, target: THREE.Vector3): void {
    if (this.cinemaMode || this.uiHidden) return;
    const h = Math.max(window.innerHeight, 1);
    const d = Math.max(camera.position.distanceTo(target), 0.5);
    const vFovRad = THREE.MathUtils.degToRad(camera.fov);
    const visUnits = 2 * d * Math.tan(vFovRad * 0.5);
    const metersPerUnit = 500 / 14.2;
    const metersPerPx = (visUnits * metersPerUnit) / h;

    // Pick clean 1, 2, 5 × 10^n step targeting ~96px bar width (64..156px bounds)
    const idealMeters = metersPerPx * 96;
    const exp = Math.floor(Math.log10(Math.max(idealMeters, 1e-3)));
    const base = Math.pow(10, exp);
    let nice = base;
    for (const m of [1, 2, 5, 10]) {
      const candidate = m * base;
      const px = candidate / metersPerPx;
      nice = candidate;
      if (px >= 68 && px <= 156) break;
    }
    const barPx = `${THREE.MathUtils.clamp(nice / metersPerPx, 52, 168).toFixed(0)}px`;
    if (barPx !== this.lastScalePx) {
      this.lastScalePx = barPx;
      this.scaleBarRule.style.width = barPx;
    }

    const label =
      nice >= 1000
        ? `${Number.isInteger(nice / 1000) ? nice / 1000 : (nice / 1000).toFixed(1)} km`
        : `${Math.round(nice)} m`;
    if (label !== this.lastScaleText) {
      this.lastScaleText = label;
      this.scaleBarVal.textContent = label;
    }
  }

  /**
   * B4: Engineering Blueprint 3D Callouts with SVG 45° leader elbows, diamond anchors,
   * automatic right-edge flip (<28% margin), and >=26px vertical anti-collision spacing!
   */
  public updateTrackedPins(
    camera: THREE.Camera,
    getAnchor: (id: string, out: THREE.Vector3) => THREE.Vector3,
  ): void {
    if (!this.showPins || this.cinemaMode || this.uiHidden) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w !== this.lastSvgW || h !== this.lastSvgH) {
      this.lastSvgW = w;
      this.lastSvgH = h;
      this.calloutsSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    }

    interface ProjectedPin {
      entry: TrackedPinEntry;
      ax: number;
      ay: number;
      side: 1 | -1;
      ly: number;
    }

    const leftGroup: ProjectedPin[] = [];
    const rightGroup: ProjectedPin[] = [];

    for (const entry of this.pins) {
      getAnchor(entry.spec.id, this.tmpVec);
      this.tmpVec.project(camera);
      const ax = (this.tmpVec.x * 0.5 + 0.5) * w;
      const ay = (-this.tmpVec.y * 0.5 + 0.5) * h;
      const visible =
        this.tmpVec.z < 1 &&
        this.tmpVec.z > -1 &&
        ax >= 12 &&
        ax <= w - 12 &&
        ay >= 56 &&
        ay <= h - 72;

      if (!visible) {
        entry.el.style.opacity = '0';
        entry.el.style.pointerEvents = 'none';
        entry.line.style.opacity = '0';
        entry.diamond.style.opacity = '0';
        continue;
      }

      // Edge-flip: anchors within rightmost 28% flip label cleanly to the left!
      const side: 1 | -1 = ax > w * 0.72 ? -1 : 1;
      const prefY = ay > h * 0.62 ? ay + 24 : ay - 26;
      const item: ProjectedPin = { entry, ax, ay, side, ly: THREE.MathUtils.clamp(prefY, 74, h - 86) };
      if (side === -1) leftGroup.push(item);
      else rightGroup.push(item);
    }

    const resolveCollisions = (group: ProjectedPin[]) => {
      const minGap = 28;
      const topBound = 74;
      const botBound = h - 86;
      group.sort((a, b) => a.ly - b.ly);
      for (let i = 1; i < group.length; i++) {
        if (group[i].ly - group[i - 1].ly < minGap) {
          group[i].ly = group[i - 1].ly + minGap;
        }
      }
      if (group.length > 0 && group[group.length - 1].ly > botBound) {
        group[group.length - 1].ly = botBound;
        for (let i = group.length - 2; i >= 0; i--) {
          if (group[i + 1].ly - group[i].ly < minGap) {
            group[i].ly = Math.max(topBound, group[i + 1].ly - minGap);
          }
        }
      }
    };

    resolveCollisions(leftGroup);
    resolveCollisions(rightGroup);

    const renderGroup = (group: ProjectedPin[]) => {
      for (const item of group) {
        const { entry, ax, ay, side, ly } = item;
        const dy = Math.abs(ly - ay);
        const diagDx = THREE.MathUtils.clamp(dy, 18, 48);
        const elbowX = THREE.MathUtils.clamp(ax + side * diagDx, 28, w - 28);
        const tailLen = 20;
        const endX = THREE.MathUtils.clamp(elbowX + side * tailLen, 20, w - 20);

        // 4px diamond anchor node centered at exact 3D anchor
        const r = 4.2;
        entry.diamond.setAttribute(
          'points',
          `${ax.toFixed(1)},${(ay - r).toFixed(1)} ${(ax + r).toFixed(1)},${ay.toFixed(1)} ${ax.toFixed(1)},${(ay + r).toFixed(1)} ${(ax - r).toFixed(1)},${ay.toFixed(1)}`,
        );
        entry.diamond.style.opacity = '1';

        // 45° elbow + horizontal leader segment
        entry.line.setAttribute(
          'points',
          `${ax.toFixed(1)},${ay.toFixed(1)} ${elbowX.toFixed(1)},${ly.toFixed(1)} ${endX.toFixed(1)},${ly.toFixed(1)}`,
        );
        entry.line.style.opacity = '1';

        entry.el.classList.toggle('is-left', side === -1);
        entry.el.style.opacity = '1';
        entry.el.style.pointerEvents = 'auto';
        const tx = side === 1 ? endX + 4 : endX - 4;
        entry.el.style.transform =
          side === 1
            ? `translate3d(${tx.toFixed(1)}px, ${(ly - 10).toFixed(1)}px, 0)`
            : `translate3d(${tx.toFixed(1)}px, ${(ly - 10).toFixed(1)}px, 0) translateX(-100%)`;
      }
    };

    renderGroup(leftGroup);
    renderGroup(rightGroup);
  }

  private bindEvents(): void {
    this.btnSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setSettingsOpen(!this.settingsOpen);
    });

    document.addEventListener('pointerdown', (e) => {
      if (!this.settingsOpen) return;
      const target = e.target as Node;
      if (!this.settingsPopover.contains(target) && !this.btnSettings.contains(target)) {
        this.setSettingsOpen(false);
      }
    });

    this.btnLang.addEventListener('click', () => {
      this.lang = this.lang === 'zh' ? 'en' : 'zh';
      this.applyLanguage();
    });

    this.btnMode.addEventListener('click', () => {
      const next = !this.cinemaMode;
      this.setCinemaModeUi(next);
      this.cb.onToggleMode(next);
    });

    this.btnExitCinema.addEventListener('click', () => {
      this.setCinemaModeUi(false);
      this.cb.onToggleMode(false);
    });

    this.btnReplayCinema.addEventListener('click', () => {
      this.cb.onReplayPrologue();
    });

    this.btnCannon.addEventListener('click', () => {
      this.cb.onFireAtomicCannon();
    });

    this.btnSound.addEventListener('click', () => {
      void this.cb.onToggleSound().then((active) => this.syncSoundState(active));
    });

    this.btnExplode.addEventListener('click', () => {
      const next = this.cb.onToggleExplode();
      this.setExplodeUi(next);
    });

    this.btnPins.addEventListener('click', () => {
      this.showPins = !this.showPins;
      this.btnPins.classList.toggle('is-active', this.showPins);
      this.calloutsLayer.classList.toggle('is-visible', this.showPins && !this.cinemaMode);
      if (!this.showPins) this.closeModuleCard();
    });

    this.btnPause.addEventListener('click', () => {
      this.paused = this.cb.onToggleRotation();
      this.btnPause.classList.toggle('is-active', this.paused);
      const t = UI_STRINGS[this.lang];
      this.btnPause.querySelector('.btn-label')!.textContent = this.paused ? t.resumeRot : t.pauseRot;
    });

    this.btnCruise.addEventListener('click', () => {
      this.autoCruise = this.cb.onToggleAutoCruise();
      this.btnCruise.classList.toggle('is-active', this.autoCruise);
    });

    this.sunSlider.addEventListener('input', () => {
      const deg = Number(this.sunSlider.value);
      this.sunValEl.textContent = `${deg}°`;
      this.cb.onSunAngleChange(deg);
    });

    document.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((b) => {
      b.addEventListener('click', () => {
        this.quality = b.dataset.quality as QualityLevel;
        document.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((x) => {
          x.classList.toggle('is-active', x.dataset.quality === this.quality);
        });
        this.cb.onQualityChange(this.quality);
      });
    });

    this.btnFullscreen.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.();
      } else {
        void document.exitFullscreen?.();
      }
    });

    this.btnScreenshot.addEventListener('click', () => {
      this.cb.onCaptureScreenshot();
    });

    const toggleUi = () => {
      this.uiHidden = !this.uiHidden;
      this.hudRoot.classList.toggle('is-ui-hidden', this.uiHidden);
      this.cinemaOverlay.classList.toggle('is-ui-hidden', this.uiHidden);
      this.calloutsLayer.classList.toggle('is-visible', !this.uiHidden && this.showPins && !this.cinemaMode);
      this.setSettingsOpen(false);
      this.btnRestoreUi.classList.toggle('is-visible', this.uiHidden);
    };
    this.btnHideUi.addEventListener('click', toggleUi);
    this.btnRestoreUi.addEventListener('click', toggleUi);

    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      const k = e.key.toLowerCase();
      if (k >= '1' && k <= '7') {
        const p = INSPECTION_PRESETS[Number(k) - 1];
        if (p) {
          this.activePresetId = p.id;
          if (this.exploded) {
            this.setExplodeUi(this.cb.onToggleExplode());
          }
          this.setCinemaModeUi(false);
          this.cb.onToggleMode(false);
          this.cb.onSelectPreset(p.id);
          this.updateActivePresetUi();
        }
      } else if (k === 'f') {
        this.cb.onFireAtomicCannon();
      } else if (k === 'm') {
        void this.cb.onToggleSound().then((active) => this.syncSoundState(active));
      } else if (k === 'e') {
        if (this.cinemaMode) {
          this.setCinemaModeUi(false);
          this.cb.onToggleMode(false);
        }
        this.setExplodeUi(this.cb.onToggleExplode());
      } else if (k === 'h') {
        toggleUi();
      } else if (k === 'p') {
        this.btnPause.click();
      } else if (k === 'c') {
        this.btnMode.click();
      } else if (k === 'escape') {
        if (this.settingsOpen) {
          this.setSettingsOpen(false);
        } else if (this.cinemaMode) {
          this.setCinemaModeUi(false);
          this.cb.onToggleMode(false);
        } else {
          this.closeModuleCard();
        }
      }
    });
  }
}
