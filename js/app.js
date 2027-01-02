import { CONSTANTS } from './physics/constants.js?v=78';
import {
  wienPeakNm,
  stefanBoltzmannFlux,
  luminosityWatts,
  luminositySolar,
  blackbodyRgb,
  bolometricCorrectionApprox,
} from './physics/radiation.js?v=78';
import {
  parallaxFromDistance,
  pcToLy,
  observedFluxFromSolar,
  apparentMagnitude,
  bolometricMagnitudeFromL,
} from './physics/photometry.js?v=78';
import { estimateStellarStructure } from './physics/evolution.js?v=78';
import { drawStarPhysicalCanvas } from './labs/star-visual.js?v=78';
import { STARS_CATALOG, STAR_GROUPS, getStarById } from './data/stars-catalog.js?v=78';
import {
  renderInlineTex,
  renderRichMath,
  formatNumberTex,
  renderStaticMathLabels,
  onKatexReady,
} from './math-render.js?v=78';
import { createBlackbodyLab } from './labs/blackbody-lab.js?v=78';
import { createHrDiagramLab } from './labs/hr-diagram-lab.js?v=78';
import { createBinaryLab } from './labs/binary-lab.js?v=78';
import { createPhotometryBinaryLab } from './labs/photometry-binary-lab.js?v=78';
import { createDataSandboxLab } from './labs/data-sandbox-lab.js?v=78';
import { createTrainerUI } from './ui/trainer.js?v=78';
import { disposeAstroBodies3D } from '../share/realworld/astro-bodies-3d.js?v=13';
import { onWebGLContextChange, registerDprSettleCallback } from '../share/realworld/diorama-core.js?v=13';
import { bindSimInteractListeners } from '../share/sim-gamification.js?v=13';
import { resetCanvasOverlayRects } from '../share/canvas-labels.js?v=13';
import { parseSimBridgeParams, buildQuizEmbedUrl, stripEmbedParam, copyTextToClipboard, initBridgeMessenger } from '../share/sim-bridge.js?v=13';

const state = {
  view: 'hr', // 'hr' | 'planck' | 'binary' | 'lab' | 'learn'
  starId: 'sun',
  tempK: CONSTANTS.T_EFF_SUN,
  radiusSolar: 1.0,
  distancePc: 10.0,
  extinctionAv: 0.0,
  nightVision: false,
  sidebarOpen: true,
  starVisMode: 'surface', // 'surface' | 'cutaway'
};

const dom = {};
let labs = null;
let trainerUi = null;
let shareToastTimer = null;
let sliderRafId = null;
let urlSyncTimer = null;
let lastRefDrawerTrigger = null;

function collectDom() {
  const ids = [
    'toggleSidebarBtn',
    'workspaceLayout',
    'controlSidebar',
    'nightVisionBtn',
    'guideBtn',
    'guideDialog',
    'closeGuideBtn',
    'formulaDrawerBtn',
    'referenceDrawer',
    'referenceDrawerBackdrop',
    'closeRefDrawerBtn',
    'shareLinkBtn',
    'shareToast',
    'fullscreenBtn',
    'stageShell',
    'hrPanel',
    'planckPanel',
    'binaryPanel',
    'labPanel',
    'learnPanel',
    'hudTemp',
    'hudWien',
    'hudLum',
    'hudRadius',
    'hudMbol',
    'starSelect',
    'starColorOrb',
    'starIdentityName',
    'starIdentityNote',
    'spectralClassBadge',
    'tempSlider',
    'tempOut',
    'radiusLogSlider',
    'radiusOut',
    'distLogSlider',
    'distOut',
    'extSlider',
    'extOut',
    'resetStarBtn',
    'resetSunBtn',
    'roLumSi',
    'roSurfFlux',
    'roRadiusSi',
    'roDistLy',
    'roObsFlux',
    'roAppMbol',
    'roAbsMv',
    'roAppMv',
    'roLogG',
    'roDensity',
    'sidebarStarPreviewCanvas',
    'sbViewSurfaceBtn',
    'sbViewCutawayBtn',
    'sbReddeningIntrinsic',
    'sbReddeningObserved',
    'sbReddeningAvLabel',
  ];
  for (const id of ids) {
    dom[id] = document.getElementById(id);
  }
  dom.viewTabs = [...document.querySelectorAll('.view-tab[data-view]')];
}

function populateStarSelect() {
  dom.starSelect.replaceChildren();
  const groupKeys = Object.keys(STAR_GROUPS);
  for (const gKey of groupKeys) {
    const stars = STARS_CATALOG.filter((s) => s.group === gKey);
    if (stars.length === 0) continue;
    const og = document.createElement('optgroup');
    og.label = STAR_GROUPS[gKey].labelTh;
    for (const star of stars) {
      const opt = document.createElement('option');
      opt.value = star.id;
      opt.textContent = `${star.nameTh} • ${star.spectralType} (${star.tEffK.toLocaleString('en-US')} K)`;
      og.appendChild(opt);
    }
    dom.starSelect.appendChild(og);
  }
  dom.starSelect.value = state.starId;
}

function syncSlidersFromState() {
  dom.tempSlider.value = String(Math.round(Math.min(40000, Math.max(2000, state.tempK))));
  const logR = Math.log10(Math.min(1000, Math.max(0.005, state.radiusSolar)));
  dom.radiusLogSlider.value = logR.toFixed(3);
  const logD = Math.log10(Math.min(1000, Math.max(1, state.distancePc)));
  dom.distLogSlider.value = logD.toFixed(3);
  dom.extSlider.value = state.extinctionAv.toFixed(2);
}

function applyStarPreset(starId) {
  const star = getStarById(starId);
  if (!star) return;
  state.starId = star.id;
  state.tempK = star.tEffK;
  state.radiusSolar = star.radiusSolar;
  state.distancePc = Math.min(1000, Math.max(1, star.distancePc >= 1 ? star.distancePc : 10));
  state.extinctionAv = 0;
  dom.starSelect.value = star.id;

  syncSlidersFromState();
  labs?.photometry.syncStarPreset(star);
  updateAll();
}

function applyLabPreset(preset) {
  if (!preset) return;
  if (preset.starId && getStarById(preset.starId)) {
    state.starId = preset.starId;
    dom.starSelect.value = preset.starId;
    labs?.photometry.syncStarPreset(getStarById(preset.starId));
  }
  if (Number.isFinite(preset.tempK)) state.tempK = preset.tempK;
  if (Number.isFinite(preset.radiusSolar)) state.radiusSolar = preset.radiusSolar;
  if (Number.isFinite(preset.distancePc)) {
    state.distancePc = Math.min(1000, Math.max(1, preset.distancePc));
  }
  if (Number.isFinite(preset.extinctionAv)) state.extinctionAv = preset.extinctionAv;

  syncSlidersFromState();
  setView(preset.view || 'hr');
  updateAll();
}

function updateReadoutsAndIdentity() {
  const star = getStarById(state.starId);
  const rgb = blackbodyRgb(state.tempK);
  const wienNm = wienPeakNm(state.tempK);
  const lSolar = luminositySolar(state.radiusSolar, state.tempK);
  const lWatts = luminosityWatts(state.radiusSolar, state.tempK);
  const surfFlux = stefanBoltzmannFlux(state.tempK);
  const mBol = bolometricMagnitudeFromL(lSolar);
  const appMbol = apparentMagnitude(mBol, state.distancePc, state.extinctionAv);
  const bcVal = (star && Math.abs(star.tEffK - state.tempK) / Math.max(1, star.tEffK) <= 0.06 && Number.isFinite(star.bc))
    ? star.bc
    : bolometricCorrectionApprox(state.tempK);
  const absMv = mBol - bcVal;
  const appMv = apparentMagnitude(absMv, state.distancePc, state.extinctionAv);
  const structure = estimateStellarStructure(state.tempK, lSolar, state.radiusSolar, star);
  const obsFlux = observedFluxFromSolar(lSolar, state.distancePc) * 10 ** (-0.4 * state.extinctionAv);
  const parallax = parallaxFromDistance(state.distancePc);
  const distLy = pcToLy(state.distancePc);

  renderInlineTex(dom.tempOut, `${Math.round(state.tempK).toLocaleString('en-US')}\\ \\mathrm{K}`);
  renderInlineTex(dom.radiusOut, formatNumberTex(state.radiusSolar, 'R_\\odot', 3));
  renderInlineTex(dom.distOut, `${state.distancePc.toFixed(1)}\\ \\mathrm{pc}`);
  renderInlineTex(dom.extOut, `${state.extinctionAv.toFixed(2)}\\ \\mathrm{mag}`);
  dom.spectralClassBadge.textContent = `Class ${rgb.spectralClass}`;

  renderInlineTex(dom.hudTemp, `${Math.round(state.tempK).toLocaleString('en-US')}\\ \\mathrm{K}\\ (${rgb.spectralClass})`);
  renderInlineTex(dom.hudWien, `${wienNm.toFixed(1)}\\ \\mathrm{nm}`);
  renderInlineTex(dom.hudLum, formatNumberTex(lSolar, 'L_\\odot', 3));
  renderInlineTex(dom.hudRadius, formatNumberTex(state.radiusSolar, 'R_\\odot', 3));
  renderInlineTex(dom.hudMbol, `${mBol.toFixed(2)}\\ \\mathrm{mag}`);

  renderInlineTex(dom.roLumSi, formatNumberTex(lWatts, '\\mathrm{W}', 3));
  renderInlineTex(dom.roSurfFlux, formatNumberTex(surfFlux, '\\mathrm{W/m}^2', 3));
  renderInlineTex(dom.roRadiusSi, formatNumberTex(state.radiusSolar * CONSTANTS.R_SUN, '\\mathrm{m}', 3));
  renderInlineTex(dom.roDistLy, `${distLy.toFixed(1)}\\ \\mathrm{ly}\\ (${parallax.toFixed(3)}'')`);
  renderInlineTex(dom.roObsFlux, formatNumberTex(obsFlux, '\\mathrm{W/m}^2', 3));
  renderInlineTex(dom.roAppMbol, `${appMbol.toFixed(2)}\\ \\mathrm{mag}`);
  if (dom.roAbsMv) renderInlineTex(dom.roAbsMv, `${absMv.toFixed(2)}\\ \\mathrm{mag}`);
  if (dom.roAppMv) renderInlineTex(dom.roAppMv, `${appMv.toFixed(2)}\\ \\mathrm{mag}`);
  if (dom.roLogG) renderInlineTex(dom.roLogG, `${structure.logG.toFixed(2)}`);
  if (dom.roDensity) renderInlineTex(dom.roDensity, formatNumberTex(structure.densitySolar, '\\bar{\\rho}_\\odot', 2));

  // Sidebar live mini star preview & dust reddening swatch
  dom.sbViewSurfaceBtn?.setAttribute('aria-pressed', String(state.starVisMode === 'surface'));
  dom.sbViewCutawayBtn?.setAttribute('aria-pressed', String(state.starVisMode === 'cutaway'));
  if (dom.sidebarStarPreviewCanvas) {
    drawStarPhysicalCanvas(dom.sidebarStarPreviewCanvas, {
      tempK: state.tempK,
      radiusSolar: state.radiusSolar,
      lumSolar: lSolar,
      structure,
      mode: state.starVisMode,
      compact: true,
    });
  }
  const ebvApprox = state.extinctionAv / 3.1;
  const redR = Math.min(255, rgb.r + Math.round(ebvApprox * 65));
  const redG = Math.max(70, rgb.g - Math.round(ebvApprox * 55));
  const redB = Math.max(40, rgb.b - Math.round(ebvApprox * 95));
  if (dom.sbReddeningIntrinsic) {
    dom.sbReddeningIntrinsic.style.backgroundColor = state.nightVision ? '#fca5a5' : rgb.hex;
  }
  if (dom.sbReddeningObserved) {
    dom.sbReddeningObserved.style.backgroundColor = state.nightVision ? '#b91c1c' : `rgb(${redR}, ${redG}, ${redB})`;
  }
  if (dom.sbReddeningAvLabel) {
    dom.sbReddeningAvLabel.textContent = `Av ${state.extinctionAv.toFixed(2)}`;
  }

  dom.starColorOrb.style.backgroundColor = state.nightVision ? '#ff5252' : rgb.hex;
  dom.starColorOrb.style.color = state.nightVision ? '#ff5252' : rgb.hex;
  if (star) {
    dom.starIdentityName.textContent = `${star.nameTh} • ${star.spectralType}`;
    renderRichMath(dom.starIdentityNote, `${star.constellationTh} — ${star.noteTh}`);
  }
}

function updateActiveView() {
  if (state.view === 'hr') labs?.hr.render();
  else if (state.view === 'planck') labs?.blackbody.render();
  else if (state.view === 'binary') labs?.binary.render();
  else if (state.view === 'lab') {
    labs?.photometry.render();
    labs?.sandbox.render();
  }
}

function updateAll() {
  updateReadoutsAndIdentity();
  updateActiveView();
}

function scheduleSliderUpdate() {
  if (sliderRafId !== null) return;
  sliderRafId = window.requestAnimationFrame(() => {
    sliderRafId = null;
    updateAll();
    syncUrlParams();
  });
}

const SP_CONTEXT_META = Object.freeze({
  'hr-explore': { title: 'แผนภาพ H–R • สำรวจดาวเดี่ยว', formula: 'L/L⊙ = (R/R⊙)² (T/T⊙)⁴' },
  'hr-evolution': { title: 'แผนภาพ H–R • เส้นทางวิวัฒนาการ', formula: 'ปรับมวลตั้งต้น & ระยะวิวัฒนาการด้านล่าง' },
  'hr-isochrone': { title: 'แผนภาพ H–R • อายุกระจุกดาว', formula: 'จุด Turnoff บ่งบอกอายุกระจุกดาว' },
  'planck-1': { title: 'การแผ่รังสีวัตถุดำ • ดาวเดียว', formula: 'λmax · T = 2.898 × 10⁻³ m·K' },
  'planck-2': { title: 'การแผ่รังสีวัตถุดำ • เทียบ 2 ดวง', formula: 'Bλ(T₁) เทียบกับ Bλ(T₂) & ฟิลเตอร์ U-B-V' },
  'planck-3': { title: 'การแผ่รังสีวัตถุดำ • เทียบ 3 ดวง', formula: 'เปรียบเทียบสเปกตรัมดาว X, Y, Z' },
  'binary-eclipse': { title: 'ระบบดาวคู่ • กราฟแสงอุปราคา', formula: 'P² = 4π²a³ / G(M₁ + M₂)' },
  'binary-rv': { title: 'ระบบดาวคู่ • ความเร็วเชิงรัศมี RV', formula: 'M₁ sin³i = (P / 2πG)(K₁ + K₂)² K₂' },
  'binary-sn1a': { title: 'ระบบดาวคู่ • ดาวแคระขาวดูดมวล', formula: 'ขีดจำกัดจันทรเศขร MWD ≤ 1.44 M⊙' },
  'binary-sn1a-exploded': { title: 'Supernova Type Ia', formula: 'MB(peak) ≈ −19.30 mag • มาตรฐานวัดระยะ' },
  lab: { title: 'โชติมาตร ระยะทาง & ม่านฝุ่น', formula: 'mV − MV = 5 log₁₀(d) − 5 + RV · E(B−V)' },
  learn: { title: 'บทเรียน & คลังโจทย์ 18 ข้อ', formula: 'ฝึกทำโจทย์และกดทดลองบนกราฟได้ทันที' },
});

function getActiveSubviewSet() {
  const set = new Set([state.view]);
  let primary = state.view;
  if (state.view === 'hr') {
    const evo = labs?.hr?.getEvolutionState?.();
    if (evo?.enabled) {
      set.add('hr-evolution');
      primary = 'hr-evolution';
    } else {
      set.add('hr-explore');
      primary = 'hr-explore';
    }
    if (evo?.showIsochrone) {
      set.add('hr-isochrone');
      if (!evo.enabled) primary = 'hr-isochrone';
    }
  } else if (state.view === 'planck') {
    const cmp = labs?.blackbody?.getComparisonState?.();
    if (cmp?.showCompare && cmp?.showStar3) primary = 'planck-3';
    else if (cmp?.showCompare) primary = 'planck-2';
    else primary = 'planck-1';
    set.add(primary);
  } else if (state.view === 'binary') {
    const bs = labs?.binary?.getSubViewState?.();
    if (bs?.isWhiteDwarfSystem && bs?.sn1aExploded) primary = 'binary-sn1a-exploded';
    else if (bs?.isWhiteDwarfSystem) primary = 'binary-sn1a';
    else if (bs?.showRv) primary = 'binary-rv';
    else primary = 'binary-eclipse';
    set.add(primary);
  }
  return { set, primary };
}

function syncContextualControls() {
  const { set, primary } = getActiveSubviewSet();
  document.body.dataset.paramSubview = primary;

  document.querySelectorAll('[data-param-subview]').forEach((node) => {
    const tokens = (node.getAttribute('data-param-subview') || '').split(/\s+/).filter(Boolean);
    node.hidden = !tokens.some((t) => set.has(t));
  });

  const meta = SP_CONTEXT_META[primary] || SP_CONTEXT_META['hr-explore'];
  const titleEl = document.getElementById('spContextTitle');
  const formEl = document.getElementById('spContextFormula');
  if (titleEl) titleEl.textContent = meta.title;
  if (formEl) formEl.textContent = meta.formula;

  // Dynamic extinction badge
  const extDet = document.querySelector('.sp-advanced-details[data-adv-group="ext"]');
  if (extDet) {
    const changed = Math.abs(state.extinctionAv) > 0.005 ? 1 : 0;
    const badge = extDet.querySelector('.sp-adv-badge');
    if (badge) {
      badge.hidden = changed === 0;
      badge.textContent = `ปรับแล้ว ${changed}`;
    }
    if (changed > 0 && !extDet.hidden && !extDet.dataset.userClosed) {
      extDet.open = true;
    }
  }

  // Respect "เปิดทุกตัวแปร" scoped only to currently visible <details>
  const chkAll = document.getElementById('chkShowAllParams');
  if (chkAll && chkAll.checked) {
    document.querySelectorAll('.sp-advanced-details').forEach((d) => {
      if (!d.hidden) d.open = true;
    });
  }

  if (typeof window.__spSyncQuickDock === 'function') {
    window.__spSyncQuickDock();
  }
}
window.__spSyncContextualControls = syncContextualControls;

function setView(view) {
  const allowed = ['hr', 'planck', 'binary', 'lab', 'learn'];
  const next = allowed.includes(view) ? view : 'hr';
  state.view = next;
  document.body.dataset.activeLab = state.view;
  for (const tab of dom.viewTabs) {
    tab.setAttribute('aria-selected', String(tab.dataset.view === state.view));
  }
  dom.hrPanel.hidden = state.view !== 'hr';
  dom.planckPanel.hidden = state.view !== 'planck';
  dom.binaryPanel.hidden = state.view !== 'binary';
  dom.labPanel.hidden = state.view !== 'lab';
  dom.learnPanel.hidden = state.view !== 'learn';

  labs?.binary.setVisible(state.view === 'binary');
  if (typeof window !== 'undefined' && window.innerWidth < 1100) {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  if (state.view === 'hr') labs?.hr.render();
  if (state.view === 'planck') labs?.blackbody.render();
  if (state.view === 'lab') {
    labs?.photometry.render();
    labs?.sandbox.render();
  }
  if (state.view === 'learn') trainerUi?.render();
  syncContextualControls();
  syncUrlParams();
}

function toggleSidebar(forceOpen = null) {
  if (window.__ggSidebarCtrl) {
    const next = forceOpen === null ? !window.__ggSidebarCtrl.isOpen() : Boolean(forceOpen);
    window.__ggSidebarCtrl.setOpen(next);
    state.sidebarOpen = next;
  } else {
    state.sidebarOpen = forceOpen === null ? !state.sidebarOpen : Boolean(forceOpen);
    dom.workspaceLayout.classList.toggle('is-sidebar-collapsed', !state.sidebarOpen);
    dom.toggleSidebarBtn?.setAttribute('aria-expanded', String(state.sidebarOpen));
  }
  window.requestAnimationFrame(handleResizeAll);
}

function toggleNightVision(forceState = null) {
  const root = document.documentElement;
  root.classList.add('gg-theme-switching');
  try {
    if (dom.nightVisionBtn?.getAttribute('data-disable-night-vision') === 'true') {
      state.nightVision = false;
      root.removeAttribute('data-theme');
      dom.nightVisionBtn?.setAttribute('aria-pressed', 'false');
      return;
    }
    state.nightVision = forceState === null ? !state.nightVision : Boolean(forceState);
    if (state.nightVision) {
      root.setAttribute('data-theme', 'night-vision');
    } else {
      root.removeAttribute('data-theme');
    }
    try { localStorage.setItem('gg_night_vision', state.nightVision ? '1' : '0'); } catch (_e) {}
    dom.nightVisionBtn?.setAttribute('aria-pressed', String(state.nightVision));
    updateAll();
  } finally {
    void root.offsetHeight;
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('gg-theme-switching')));
  }
}

async function toggleFullscreen(forceExit = false) {
  const isNative = Boolean(document.fullscreenElement);
  const isPseudo = dom.stageShell.classList.contains('is-pseudo-fullscreen');

  if (forceExit || isNative || isPseudo) {
    dom.stageShell.classList.remove('is-pseudo-fullscreen');
    if (isNative && document.exitFullscreen) {
      try {
        await document.exitFullscreen();
      } catch {
        // Ignore
      }
    }
    dom.fullscreenBtn.setAttribute('aria-pressed', 'false');
    document.getElementById('ggFullscreenBtn')?.setAttribute('aria-pressed', 'false');
    handleResizeAll();
    return;
  }

  try {
    if (dom.stageShell.requestFullscreen) {
      await dom.stageShell.requestFullscreen();
      dom.fullscreenBtn.setAttribute('aria-pressed', 'true');
      document.getElementById('ggFullscreenBtn')?.setAttribute('aria-pressed', 'true');
    } else {
      dom.stageShell.classList.add('is-pseudo-fullscreen');
      dom.fullscreenBtn.setAttribute('aria-pressed', 'true');
      document.getElementById('ggFullscreenBtn')?.setAttribute('aria-pressed', 'true');
    }
  } catch {
    dom.stageShell.classList.add('is-pseudo-fullscreen');
    dom.fullscreenBtn.setAttribute('aria-pressed', 'true');
    document.getElementById('ggFullscreenBtn')?.setAttribute('aria-pressed', 'true');
  }
  handleResizeAll();
}

function handleResizeAll() {
  labs?.blackbody.handleResize();
  labs?.hr.handleResize();
  labs?.binary.handleResize();
  labs?.photometry.handleResize();
  labs?.sandbox.handleResize();
}

function writeUrlParamsNow() {
  try {
    const existing = new URLSearchParams(window.location.search);
    const params = new URLSearchParams();
    params.set('lab', state.view);
    params.set('star', state.starId);
    params.set('T', String(Math.round(state.tempK)));
    params.set('R', state.radiusSolar.toFixed(3));
    params.set('d', state.distancePc.toFixed(2));
    params.set('av', state.extinctionAv.toFixed(2));
    const evo = labs?.hr?.getEvolutionState?.();
    if (state.view === 'hr' && evo?.enabled) {
      params.set('mode', 'evolution');
      params.set('mass', evo.massSolar < 0.2 ? evo.massSolar.toFixed(2) : evo.massSolar.toFixed(evo.massSolar >= 10 ? 1 : 2));
      params.set('stage', String(evo.stageIndex));
    }
    const bbCmp = labs?.blackbody?.getComparisonState?.();
    if (state.view === 'planck' && bbCmp?.showCompare && bbCmp?.showStar3) {
      params.set('stars', '3');
    }
    if (existing.get('embed') === '1') {
      params.set('embed', '1');
    }
    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, '', nextUrl);
  } catch {
    // Ignore restricted origin errors
  }
}

function syncUrlParams(immediate = false) {
  if (urlSyncTimer !== null) {
    window.clearTimeout(urlSyncTimer);
    urlSyncTimer = null;
  }
  if (immediate) {
    writeUrlParamsNow();
    return;
  }
  urlSyncTimer = window.setTimeout(() => {
    urlSyncTimer = null;
    writeUrlParamsNow();
  }, 250);
}

function applyInitialUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const bridgeParsed = parseSimBridgeParams(window.location.search, {
    validModes: ['evolution'],
  });
  const rawTab = (params.get('tab') || '').toLowerCase();
  const mappedTab = rawTab === 'blackbody' ? 'planck' : rawTab;
  const view = mappedTab || params.get('lab') || params.get('view');
  const starId = params.get('star');
  const hasExplicitT = params.has('T') && Number.isFinite(Number.parseFloat(params.get('T') ?? ''));
  const tParam = Number.parseFloat(params.get('T') ?? '');
  const rParam = Number.parseFloat(params.get('R') ?? '');
  const dParam = Number.parseFloat(params.get('d') ?? '');
  const avParam = Number.parseFloat(params.get('av') ?? '');
  const starsCount = Number.parseInt(params.get('stars') ?? '', 10);
  const evoMode = (params.get('mode') || '').toLowerCase() === 'evolution' || bridgeParsed.patch.activeMode === 'evolution';
  const evoMass = Number.parseFloat(params.get('mass') ?? '');
  const evoStage = params.has('stage') ? Number.parseInt(params.get('stage') ?? '', 10) : null;

  applyStarPreset(starId && getStarById(starId) ? starId : 'sun');
  if (hasExplicitT && tParam >= 2000 && tParam <= 40000) {
    state.tempK = tParam;
  }
  if (Number.isFinite(rParam) && rParam >= 0.005 && rParam <= 1000) {
    state.radiusSolar = rParam;
  }
  if (Number.isFinite(dParam) && dParam >= 1 && dParam <= 1000) {
    state.distancePc = dParam;
  }
  if (Number.isFinite(avParam) && avParam >= 0 && avParam <= 4) {
    state.extinctionAv = avParam;
  }

  if (starsCount === 3) {
    if (!hasExplicitT) {
      state.tempK = 10000;
    }
    labs?.blackbody.setComparisonStars({ count: 3, temp2K: 5772, temp3K: 3500 });
  }

  syncSlidersFromState();
  if (evoMode) {
    const m = Number.isFinite(evoMass) && evoMass > 0 ? Math.max(0.05, Math.min(40, evoMass)) : 1.0;
    setView('hr');
    labs?.hr.setEvolutionMode({ enabled: true, massSolar: m, stageIndex: Number.isFinite(evoStage) ? evoStage : 0 });
  } else {
    setView(view || 'hr');
  }
}

function setReferenceDrawerOpen(open) {
  if (!dom.referenceDrawer || !dom.referenceDrawerBackdrop) return;
  const isOpen = Boolean(open);
  const topbar = document.querySelector('header.app-header');
  const footer = document.querySelector('footer.app-footer');

  if (isOpen) {
    if (dom.referenceDrawer.hidden && document.activeElement instanceof HTMLElement) {
      lastRefDrawerTrigger = document.activeElement;
    }
    dom.referenceDrawer.hidden = false;
    dom.referenceDrawerBackdrop.hidden = false;
    dom.formulaDrawerBtn?.setAttribute('aria-expanded', 'true');
    if (dom.workspaceLayout) dom.workspaceLayout.inert = true;
    if (dom.controlSidebar) dom.controlSidebar.inert = true;
    if (topbar) topbar.inert = true;
    if (footer) footer.inert = true;
    renderStaticMathLabels(dom.referenceDrawer);
    dom.closeRefDrawerBtn?.focus();
  } else {
    dom.referenceDrawer.hidden = true;
    dom.referenceDrawerBackdrop.hidden = true;
    dom.formulaDrawerBtn?.setAttribute('aria-expanded', 'false');
    if (dom.workspaceLayout) dom.workspaceLayout.inert = false;
    if (dom.controlSidebar) dom.controlSidebar.inert = false;
    if (topbar) topbar.inert = false;
    if (footer) footer.inert = false;
    const focusTarget = lastRefDrawerTrigger && typeof lastRefDrawerTrigger.focus === 'function'
      ? lastRefDrawerTrigger
      : dom.formulaDrawerBtn;
    lastRefDrawerTrigger = null;
    focusTarget?.focus();
  }
}

function showShareToast(message) {
  if (!dom.shareToast) return;
  dom.shareToast.textContent = message;
  dom.shareToast.hidden = false;
  if (shareToastTimer) window.clearTimeout(shareToastTimer);
  shareToastTimer = window.setTimeout(() => {
    dom.shareToast.hidden = true;
  }, 2600);
}

async function copyShareLink() {
  syncUrlParams(true);
  const shareUrl = window.location.href;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(shareUrl);
    } else {
      throw new Error('Clipboard API unavailable');
    }
    showShareToast('คัดลอกลิงก์การทดลองแล้ว');
  } catch {
    showShareToast('อัปเดตลิงก์ในแถบที่อยู่ (Address Bar) เรียบร้อยแล้ว');
  }
}

function bindEvents() {
  // Sidebar open/close/backdrop events are managed by share/aurora-sidebar.js (no double toggle)
  dom.sbViewSurfaceBtn?.addEventListener('click', () => {
    state.starVisMode = 'surface';
    updateAll();
  });
  dom.sbViewCutawayBtn?.addEventListener('click', () => {
    state.starVisMode = 'cutaway';
    updateAll();
  });

  // Watch data-color-mode & data-theme changes from Aurora Shell buttons
  const themeObserver = new MutationObserver(() => {
    const isNv = document.documentElement.getAttribute('data-theme') === 'night-vision';
    state.nightVision = isNv;
    dom.nightVisionBtn?.setAttribute('aria-pressed', String(isNv));
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', isNv ? '#050000' : (document.documentElement.getAttribute('data-color-mode') === 'light' ? '#f8fafc' : '#060b19'));
    }
    window.requestAnimationFrame(updateAll);
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-color-mode', 'data-theme'],
  });

  for (const tab of dom.viewTabs) {
    tab.addEventListener('click', () => setView(tab.dataset.view));
  }

  dom.starSelect.addEventListener('change', () => {
    applyStarPreset(dom.starSelect.value);
    syncUrlParams();
  });

  dom.tempSlider.addEventListener('input', () => {
    state.tempK = Number.parseFloat(dom.tempSlider.value);
    scheduleSliderUpdate();
  });

  dom.radiusLogSlider.addEventListener('input', () => {
    state.radiusSolar = 10 ** Number.parseFloat(dom.radiusLogSlider.value);
    scheduleSliderUpdate();
  });

  dom.distLogSlider.addEventListener('input', () => {
    state.distancePc = 10 ** Number.parseFloat(dom.distLogSlider.value);
    labs?.photometry.syncDistanceExtinction(state.distancePc, state.extinctionAv);
    scheduleSliderUpdate();
  });

  dom.extSlider.addEventListener('input', () => {
    state.extinctionAv = Number.parseFloat(dom.extSlider.value);
    labs?.photometry.syncDistanceExtinction(state.distancePc, state.extinctionAv);
    syncContextualControls();
    scheduleSliderUpdate();
  });

  dom.resetStarBtn.addEventListener('click', () => {
    applyStarPreset(state.starId);
    syncUrlParams();
  });

  dom.resetSunBtn.addEventListener('click', () => {
    applyStarPreset('sun');
    labs?.blackbody.setStar2Preset(CONSTANTS.T_EFF_SUN, 1.0);
    syncUrlParams();
  });

  dom.nightVisionBtn?.addEventListener('click', () => toggleNightVision());
  dom.fullscreenBtn.addEventListener('click', () => toggleFullscreen(false));
  const ggFsBtn = document.getElementById('ggFullscreenBtn');
  if (ggFsBtn) {
    if (document.documentElement.classList.contains('gg-embed-mode')) ggFsBtn.hidden = true;
    else ggFsBtn.addEventListener('click', () => toggleFullscreen(false));
  }
  dom.shareLinkBtn?.addEventListener('click', () => copyShareLink());
  dom.formulaDrawerBtn?.addEventListener('click', () => {
    const isHidden = dom.referenceDrawer?.hidden ?? true;
    setReferenceDrawerOpen(isHidden);
  });
  dom.closeRefDrawerBtn?.addEventListener('click', () => setReferenceDrawerOpen(false));
  dom.referenceDrawerBackdrop?.addEventListener('click', () => setReferenceDrawerOpen(false));

  dom.guideBtn.addEventListener('click', () => {
    if (typeof dom.guideDialog.showModal === 'function') dom.guideDialog.showModal();
    else dom.guideDialog.setAttribute('open', '');
  });

  document.getElementById('spHrEvoBackBtn')?.addEventListener('click', () => {
    document.getElementById('hrModeExploreBtn')?.click();
  });
  document.getElementById('spJumpHrBtn')?.addEventListener('click', () => setView('hr'));
  document.getElementById('spJumpPlanckBtn')?.addEventListener('click', () => setView('planck'));
  document.getElementById('spJumpBinaryBtn')?.addEventListener('click', () => setView('binary'));
  document.getElementById('spJumpLabBtn')?.addEventListener('click', () => setView('lab'));
  document.querySelectorAll('.sp-advanced-details').forEach((det) => {
    det.addEventListener('toggle', () => {
      if (!det.open && !det.hidden) det.dataset.userClosed = '1';
      else if (det.open) delete det.dataset.userClosed;
    });
  });

  dom.closeGuideBtn.addEventListener('click', () => {
    if (typeof dom.guideDialog.close === 'function') dom.guideDialog.close();
    else dom.guideDialog.removeAttribute('open');
  });

  document.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
      if (e.key === 'Escape') e.target.blur();
      return;
    }
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      toggleFullscreen(false);
    } else if (e.key === 'Escape') {
      if (dom.referenceDrawer && !dom.referenceDrawer.hidden) {
        setReferenceDrawerOpen(false);
      } else if (dom.stageShell.classList.contains('is-pseudo-fullscreen') || document.fullscreenElement) {
        toggleFullscreen(true);
      }
    }
  });

  document.addEventListener('fullscreenchange', () => {
    const isFs = String(Boolean(document.fullscreenElement));
    dom.fullscreenBtn.setAttribute('aria-pressed', isFs);
    document.getElementById('ggFullscreenBtn')?.setAttribute('aria-pressed', isFs);
    handleResizeAll();
  });

  if (typeof ResizeObserver !== 'undefined') {
    let roRaf = 0;
    const ro = new ResizeObserver(() => {
      if (roRaf) return;
      roRaf = requestAnimationFrame(() => {
        roRaf = 0;
        handleResizeAll();
      });
    });
    ro.observe(dom.stageShell);
  } else {
    window.addEventListener('resize', handleResizeAll);
  }
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Non-fatal in private browsing / unsupported origins
    });
  }
}

function init() {
  collectDom();
  state.nightVision = document.documentElement.getAttribute('data-theme') === 'night-vision';
  dom.nightVisionBtn?.setAttribute('aria-pressed', String(state.nightVision));
  populateStarSelect();

  const labCtx = {
    getState: () => state,
    setState(patch, opts = {}) {
      Object.assign(state, patch);
      syncSlidersFromState();
      if (opts.skipPhotometrySync !== true) {
        labs?.photometry?.syncDistanceExtinction?.(state.distancePc, state.extinctionAv);
      }
      updateAll();
      syncContextualControls();
      syncUrlParams();
    },
    onSelectStar(starId) {
      applyStarPreset(starId);
      syncUrlParams();
    },
    onSubViewChange() {
      syncContextualControls();
    },
  };

  labs = {
    blackbody: createBlackbodyLab(labCtx),
    hr: createHrDiagramLab(labCtx),
    binary: createBinaryLab(labCtx),
    photometry: createPhotometryBinaryLab(labCtx),
    sandbox: createDataSandboxLab(labCtx),
  };

  trainerUi = createTrainerUI({
    getState: () => state,
    onApplyPreset: applyLabPreset,
  });
  bindSimInteractListeners('stellar-properties');

  bindEvents();
  const bridge = initBridgeMessenger({
    labSlug: 'stellar-properties',
    onTheme({ colorMode }) {
      if (colorMode === 'light' || colorMode === 'dark') {
        document.documentElement.setAttribute('data-color-mode', colorMode);
        document.documentElement.classList.toggle('dark', colorMode === 'dark');
        updateAll();
      }
    },
  });
  applyInitialUrlParams();
  syncContextualControls();
  updateAll();
  renderStaticMathLabels();

  function bindCopyQuizLinkButton(btnId, buildUrlFn) {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    btn.addEventListener('click', async () => {
      const url = buildUrlFn();
      const ok = await copyTextToClipboard(url);
      const span = btn.querySelector('span');
      const prev = span ? span.textContent : '';
      if (span) span.textContent = ok ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกไม่สำเร็จ';
      btn.setAttribute('data-copied', ok ? '1' : '0');
      window.setTimeout(() => {
        if (span) span.textContent = prev || 'คัดลอกลิงก์ฝังข้อสอบ';
        btn.removeAttribute('data-copied');
      }, 1800);
    });
  }
  function updateEmbedOpenFullHref(btnId) {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    const isEmbed = document.documentElement.classList.contains('gg-embed-mode');
    btn.hidden = !isEmbed;
    if (isEmbed) btn.href = stripEmbedParam(window.location.href);
  }

  bindCopyQuizLinkButton('spCopyQuizLinkBtn', () => buildQuizEmbedUrl(window.location.href, {
    tab: state.view,
    T: Math.round(state.tempK),
    R: state.radiusSolar,
    d: state.distancePc
  }));
  updateEmbedOpenFullHref('spEmbedOpenFullBtn');
  resetCanvasOverlayRects();
  bridge.notifyReady(state.view);

  onKatexReady(() => {
    renderStaticMathLabels();
    updateAll();
    trainerUi?.render();
  });

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready.then(() => {
      updateAll();
    });
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('gg-fonts-ready', () => {
      updateAll();
    }, { once: true });
  }

  registerServiceWorker();
  onWebGLContextChange((ev) => {
  if (ev === 'restored') updateAll();
});
registerDprSettleCallback(() => updateAll());
window.addEventListener('pagehide', () => disposeAstroBodies3D());
}

init();
