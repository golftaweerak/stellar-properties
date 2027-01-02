/**
 * Lab 2: Interactive H-R Diagram, Future Sun T_eq & Cluster Turnoff Isochrone.
 */

import { CONSTANTS } from '../physics/constants.js?v=75';
import {
  luminositySolar,
  radiusSolarFromLT,
  blackbodyRgb,
  spectralClassFromTemp,
  bvFromTemp,
  tempFromBV,
  bolometricCorrectionApprox,
} from '../physics/radiation.js?v=75';
import {
  bolometricMagnitudeFromL,
  luminositySolarFromMbol,
} from '../physics/photometry.js?v=75';
import {
  massFromLuminositySolar,
  mainSequenceLifetimeGyr,
  planetaryEquilibriumTemp,
  habitableZoneAU,
  zamsProperties,
  generateClusterIsochrone,
  SOLAR_EVOLUTION_STAGES,
  STELLAR_ENDPOINT_TABLE,
  classifyEvolutionRegime,
  generateMassEvolutionTrack,
  classifyHrStar,
  estimateStellarStructure,
} from '../physics/evolution.js?v=75';
import { STARS_CATALOG, getStarById } from '../data/stars-catalog.js?v=75';
import { resizeCanvasHiDpi } from './blackbody-lab.js?v=75';
import {
  getVisualMode,
  applyNightVisionCanvasFilter,
  drawStarPhysicalCanvas,
  drawAbsorptionStrip,
} from './star-visual.js?v=75';
import { renderRichMath, renderInlineTex, formatNumberTex, drawCanvasMath } from '../math-render.js?v=75';

function formatCompact(v) {
  if (!Number.isFinite(v)) return '—';
  if (v >= 1000 || (v > 0 && v < 0.01)) return v.toExponential(2);
  if (v >= 10) return v.toFixed(1);
  return v.toFixed(2);
}

function hexRelativeLuminance(hex) {
  if (!hex || typeof hex !== 'string') return 0;
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return 0;
  const toLin = (byte) => {
    const s = byte / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const r = toLin(Number.parseInt(clean.slice(0, 2), 16));
  const g = toLin(Number.parseInt(clean.slice(2, 4), 16));
  const b = toLin(Number.parseInt(clean.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const ENDPOINT_ROW_MASS = Object.freeze({
  'brown-dwarf': 0.05,
  'low-mid': 1.0,
  'massive-ns': 15.0,
  'massive-bh': 30.0,
});

export function createHrDiagramLab({ getState, setState, onSelectStar, onSubViewChange }) {
  const labState = {
    axisMode: 'theoretical', // 'theoretical' | 'observational'
    showRadii: true,
    showLumClass: true,
    showMs: true,
    showFutureSun: false,
    futureSunIndex: 0,
    evoMassSolar: 1.0,
    showIsochrone: false,
    clusterLogAgeYr: 9.65, // ~4.47 Gyr
    hoverStarId: null,
    draggingTestStar: false,
    dragMoved: false,
    dragStartX: 0,
    dragStartY: 0,
    starYawDeg: 24,
    starPitchDeg: 16,
    pointsCache: [],
  };

  const els = {
    canvas: document.getElementById('hrCanvas'),
    hoverChip: document.getElementById('hrHoverChip'),
    axisTheoBtn: document.getElementById('hrAxisTheoBtn'),
    axisObsBtn: document.getElementById('hrAxisObsBtn'),
    toggleRadii: document.getElementById('hrToggleRadii'),
    toggleLumClass: document.getElementById('hrToggleLumClass'),
    toggleMs: document.getElementById('hrToggleMs'),
    quickRadii: document.getElementById('hrQuickRadii'),
    quickLumClass: document.getElementById('hrQuickLumClass'),
    quickMs: document.getElementById('hrQuickMs'),
    modeExploreBtn: document.getElementById('hrModeExploreBtn'),
    quickFutureSun: document.getElementById('hrQuickFutureSun'),
    quickIsochrone: document.getElementById('hrQuickIsochrone'),
    starPortraitCard: document.getElementById('hrStarPortraitCard'),
    futureSunToggle: document.getElementById('hrFutureSunToggle'),
    futureSunDrawer: document.getElementById('hrFutureSunDrawer'),
    futureSunSlider: document.getElementById('hrFutureSunSlider'),
    futureSunStageOut: document.getElementById('hrFutureSunStageOut'),
    futureSunTeqOut: document.getElementById('hrFutureSunTeqOut'),
    futureSunNote: document.getElementById('hrFutureSunNote'),
    evoMassSlider: document.getElementById('hrEvoMassSlider'),
    evoMassOut: document.getElementById('hrEvoMassOut'),
    evoMassChips: [...document.querySelectorAll('.hr-evo-mass-chip[data-evo-mass]')],
    evoCoreLayers: document.getElementById('hrEvoCoreLayers'),
    evoCoreLegend: document.getElementById('hrEvoCoreLegend'),
    evoFuelBadge: document.getElementById('hrEvoFuelBadge'),
    evoHeavyBadge: document.getElementById('hrEvoHeavyBadge'),
    endpointsTableBody: document.getElementById('hrEndpointsTableBody'),
    redDwarfNote: document.getElementById('hrRedDwarfNote'),
    isochroneToggle: document.getElementById('hrIsochroneToggle'),
    isochroneDrawer: document.getElementById('hrIsochroneDrawer'),
    clusterAgeSlider: document.getElementById('hrClusterAgeSlider'),
    clusterAgeOut: document.getElementById('hrClusterAgeOut'),
    turnoffOut: document.getElementById('hrTurnoffOut'),
    portraitCanvas: document.getElementById('hrStarVisualCanvas'),
    absorptionCanvas: document.getElementById('hrAbsorptionCanvas'),
    visSurfaceBtn: document.getElementById('hrVisSurfaceBtn'),
    visCutawayBtn: document.getElementById('hrVisCutawayBtn'),
    hzSummaryLine: document.getElementById('hrHzSummaryLine'),
    classLabel: document.getElementById('hrStarClassLabel'),
    classDesc: document.getElementById('hrStarClassDesc'),
    starMetrics: document.getElementById('hrStarMetrics'),
  };

  function getLayout(width, height) {
    const isCompact = width < 480;
    const pad = { top: isCompact ? 68 : 62, right: isCompact ? 18 : 26, bottom: 48, left: 74 };
    const plotW = Math.max(120, width - pad.left - pad.right);
    const plotH = Math.max(120, height - pad.top - pad.bottom);
    return { isCompact, pad, plotW, plotH };
  }

  function makeCoords({ pad, plotW, plotH }) {
    const expandForBd = labState.showFutureSun && labState.evoMassSolar < 0.08;
    if (labState.axisMode === 'theoretical') {
      const expandForMassive = labState.showFutureSun && labState.evoMassSolar > 20;
      const logTMax = Math.log10(expandForMassive ? 48000 : 42000);
      const logTMin = Math.log10(expandForBd ? 650 : 1900);
      const logLMin = expandForBd ? -6.0 : -5.2;
      const logLMax = 6.5;

      return {
        toX: ({ tEffK }) => pad.left + ((logTMax - Math.log10(tEffK)) / (logTMax - logTMin)) * plotW,
        toY: ({ luminositySolar: lum }) => pad.top + ((logLMax - Math.log10(lum)) / (logLMax - logLMin)) * plotH,
        fromXY(mx, my) {
          const rx = Math.max(0, Math.min(1, (mx - pad.left) / plotW));
          const ry = Math.max(0, Math.min(1, (my - pad.top) / plotH));
          const tempK = Math.max(2000, Math.min(40000, 10 ** (logTMax - rx * (logTMax - logTMin))));
          const lumSolar = 10 ** (logLMax - ry * (logLMax - logLMin));
          const radiusSolar = Math.max(0.005, Math.min(1000, radiusSolarFromLT(lumSolar, tempK)));
          return { tempK, radiusSolar };
        },
      };
    }

    // Observational axes: B - V in [-0.45, +2.25] (or +2.45 for BD), M_V from -9.5 (top) to +19.0 (or +23.5)
    const bvMin = -0.45;
    const bvMax = expandForBd ? 2.45 : 2.25;
    const mvBright = -9.5;
    const mvFaint = expandForBd ? 23.5 : 19.0;

    return {
      toX: ({ tEffK, bvColor }) => {
        const bv = Number.isFinite(bvColor) ? bvColor : bvFromTemp(tEffK);
        return pad.left + ((bv - bvMin) / (bvMax - bvMin)) * plotW;
      },
      toY: ({ absMV, luminositySolar: lum, tEffK }) => {
        const mv = Number.isFinite(absMV)
          ? absMV
          : bolometricMagnitudeFromL(lum) - bolometricCorrectionApprox(tEffK);
        return pad.top + ((mv - mvBright) / (mvFaint - mvBright)) * plotH;
      },
      fromXY(mx, my) {
        const rx = Math.max(0, Math.min(1, (mx - pad.left) / plotW));
        const ry = Math.max(0, Math.min(1, (my - pad.top) / plotH));
        const bv = bvMin + rx * (bvMax - bvMin);
        const mv = mvBright + ry * (mvFaint - mvBright);
        const tempK = Math.max(2000, Math.min(40000, tempFromBV(bv)));
        const mBol = mv + bolometricCorrectionApprox(tempK);
        const lumSolar = luminositySolarFromMbol(mBol);
        const radiusSolar = Math.max(0.005, Math.min(1000, radiusSolarFromLT(lumSolar, tempK)));
        return { tempK, radiusSolar };
      },
    };
  }

  function jumpToMass(m) {
    if (!Number.isFinite(m) || m <= 0) return;
    labState.showFutureSun = true;
    labState.evoMassSolar = Math.max(0.05, Math.min(40, m));
    labState.futureSunIndex = 0;
    const track = generateMassEvolutionTrack(labState.evoMassSolar);
    applyEvoStageToState(track.stages[0]);
    render();
  }

  function renderEndpointsTable(activeRowId) {
    if (!els.endpointsTableBody) return;
    els.endpointsTableBody.replaceChildren();
    for (const row of STELLAR_ENDPOINT_TABLE) {
      const tr = document.createElement('tr');
      if (row.id === activeRowId) tr.className = 'is-active-regime';
      tr.setAttribute('tabindex', '0');
      tr.setAttribute('role', 'button');
      const targetMass = ENDPOINT_ROW_MASS[row.id] ?? 1.0;
      tr.setAttribute('aria-label', `เลือกดูวิวัฒนาการช่วงมวล ${row.massRangeLabelTh} (${targetMass} M⊙)`);
      tr.addEventListener('click', () => jumpToMass(targetMass));
      tr.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          jumpToMass(targetMass);
        }
      });
      const cols = [
        row.massRangeLabelTh,
        row.giantPhaseTh,
        row.massLossTh,
        row.remnantTh,
        row.heavyElementsTh,
      ];
      cols.forEach((txt, idx) => {
        const td = document.createElement('td');
        td.textContent = txt;
        if (idx === 4) {
          td.className = row.canSynthesizeHeavyElements ? 'is-heavy-yes' : 'is-heavy-no';
        }
        tr.appendChild(td);
      });
      els.endpointsTableBody.appendChild(tr);
    }
  }

  function renderCoreLayersSvg(stage) {
    const svg = els.evoCoreLayers;
    const layers = stage.coreLayers || [];
    if (svg) {
      const ns = 'http://www.w3.org/2000/svg';
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      const maxR = 54;
      const cx = 60;
      const cy = 60;
      const isLight = getVisualMode() === 'light';
      layers.forEach((layer, idx) => {
        const r = Math.max(12, maxR * Math.max(0.2, Math.min(1, layer.frac)));
        const circle = document.createElementNS(ns, 'circle');
        circle.setAttribute('cx', String(cx));
        circle.setAttribute('cy', String(cy));
        circle.setAttribute('r', r.toFixed(1));
        circle.setAttribute('fill', layer.color);
        circle.setAttribute('stroke', isLight ? 'rgba(15,23,42,0.45)' : 'rgba(255,255,255,0.48)');
        circle.setAttribute('stroke-width', idx === 0 ? '1.8' : '1.0');
        svg.appendChild(circle);
      });
      const inner = layers[layers.length - 1];
      if (inner) {
        const txt = document.createElementNS(ns, 'text');
        txt.setAttribute('x', String(cx));
        txt.setAttribute('y', String(cy + 4.5));
        txt.setAttribute('text-anchor', 'middle');
        txt.setAttribute('font-size', inner.symbol.length > 4 ? '10' : '13');
        txt.setAttribute('font-weight', '700');
        txt.setAttribute('font-family', '"Sarabun", "Kanit", sans-serif');
        const lum = hexRelativeLuminance(inner.color);
        txt.setAttribute('fill', lum > 0.35 ? '#0f172a' : '#f8fafc');
        txt.textContent = inner.symbol;
        svg.appendChild(txt);
      }
    }
    if (els.evoCoreLegend) {
      els.evoCoreLegend.replaceChildren();
      layers.forEach((layer, idx) => {
        if (idx > 0) {
          const arrow = document.createElement('span');
          arrow.className = 'hr-evo-legend-arrow';
          arrow.setAttribute('aria-hidden', 'true');
          arrow.textContent = '→';
          els.evoCoreLegend.appendChild(arrow);
        }
        const chip = document.createElement('span');
        chip.className = 'hr-evo-legend-chip';
        const dot = document.createElement('span');
        dot.className = 'hr-evo-legend-dot';
        dot.style.backgroundColor = layer.color;
        chip.appendChild(dot);
        chip.appendChild(document.createTextNode(layer.symbol));
        els.evoCoreLegend.appendChild(chip);
      });
    }
  }

  function applyEvoStageToState(stage) {
    if (!stage) return;
    const clampedT = Math.max(2000, Math.min(40000, stage.tEffK));
    const clampedR = Math.max(0.005, Math.min(1000, stage.radiusSolar));
    setState({ tempK: clampedT, radiusSolar: clampedR });
  }

  function updateControlsReadouts() {
    els.axisTheoBtn?.setAttribute('aria-pressed', String(labState.axisMode === 'theoretical'));
    els.axisObsBtn?.setAttribute('aria-pressed', String(labState.axisMode === 'observational'));
    els.toggleRadii?.setAttribute('aria-pressed', String(labState.showRadii));
    els.toggleLumClass?.setAttribute('aria-pressed', String(labState.showLumClass));
    els.toggleMs?.setAttribute('aria-pressed', String(labState.showMs));
    els.modeExploreBtn?.setAttribute('aria-pressed', String(!labState.showFutureSun));
    els.futureSunToggle?.setAttribute('aria-pressed', String(labState.showFutureSun));
    els.isochroneToggle?.setAttribute('aria-pressed', String(labState.showIsochrone));
    els.quickRadii?.setAttribute('aria-pressed', String(labState.showRadii));
    els.quickLumClass?.setAttribute('aria-pressed', String(labState.showLumClass));
    els.quickMs?.setAttribute('aria-pressed', String(labState.showMs));
    els.quickFutureSun?.setAttribute('aria-pressed', String(labState.showFutureSun));
    els.quickIsochrone?.setAttribute('aria-pressed', String(labState.showIsochrone));

    if (els.starPortraitCard) {
      els.starPortraitCard.hidden = labState.showFutureSun;
    }
    if (els.futureSunDrawer) {
      els.futureSunDrawer.hidden = !labState.showFutureSun;
    }
    if (els.isochroneDrawer) {
      els.isochroneDrawer.hidden = !labState.showIsochrone;
    }

    // Update Mass-Dependent Evolution track info
    const track = generateMassEvolutionTrack(labState.evoMassSolar);
    const maxIdx = Math.max(0, track.stages.length - 1);
    if (labState.futureSunIndex > maxIdx) labState.futureSunIndex = maxIdx;
    if (labState.futureSunIndex < 0) labState.futureSunIndex = 0;

    if (els.evoMassSlider) {
      els.evoMassSlider.value = Math.log10(track.massSolar).toFixed(3);
    }
    if (els.evoMassOut) {
      els.evoMassOut.textContent = `${track.massSolar < 0.2 ? track.massSolar.toFixed(2) : track.massSolar.toFixed(track.massSolar >= 10 ? 1 : 2)} M⊙`;
    }
    for (const chip of els.evoMassChips) {
      const cm = Number.parseFloat(chip.dataset.evoMass || '1');
      const isMatch = Math.abs(cm - track.massSolar) / Math.max(0.05, cm) < 0.06;
      chip.setAttribute('aria-pressed', String(isMatch));
    }

    if (els.futureSunSlider) {
      els.futureSunSlider.min = '0';
      els.futureSunSlider.max = String(maxIdx);
      els.futureSunSlider.value = String(labState.futureSunIndex);
    }

    const stage = track.stages[labState.futureSunIndex] ?? track.stages[0];
    const tEarthK = planetaryEquilibriumTemp(Math.max(1e-6, stage.luminositySolar), 1.0, 0.30);
    const hz = habitableZoneAU(Math.max(1e-6, stage.luminositySolar));
    if (els.futureSunStageOut) {
      els.futureSunStageOut.textContent = stage.labelTh;
    }
    if (els.evoFuelBadge) {
      els.evoFuelBadge.textContent = stage.fuelBadgeTh;
    }
    if (els.evoHeavyBadge) {
      const canHeavy = track.regime.canSynthesizeHeavyElements;
      els.evoHeavyBadge.className = `hr-evo-heavy-badge ${canHeavy ? 'is-yes' : 'is-no'}`;
      els.evoHeavyBadge.textContent = canHeavy
        ? 'สังเคราะห์ธาตุหนักกว่าเหล็กได้ (ในซูเปอร์โนวา)'
        : 'ไม่สามารถสังเคราะห์ธาตุหนักกว่าเหล็กได้';
    }
    renderCoreLayersSvg(stage);
    renderEndpointsTable(track.regime.tableRowId);
    if (els.redDwarfNote) {
      els.redDwarfNote.hidden = track.regime.regimeId !== 'red-dwarf';
    }
    if (els.futureSunTeqOut) {
      els.futureSunTeqOut.replaceChildren();
      const s1 = document.createElement('span');
      const s2 = document.createElement('span');
      if (stage.offHrDiagram) {
        s1.textContent = 'ไม่มีสมดุลความร้อนแบบดาวฤกษ์ปกติ';
        s2.textContent = stage.remnantMetricsTh || 'อยู่นอกแผนภาพ H–R';
      } else if (stage.radiusSolar / 215.032 >= 1.0) {
        const rAu = stage.radiusSolar / 215.032;
        s1.textContent = `วงโคจร 1 AU ถูกกลืนอยู่ภายในดาว (R ≈ ${rAu.toFixed(2)} AU)`;
        renderInlineTex(
          s2,
          String.raw`\mathrm{HZ}:\ ${formatNumberTex(hz.innerAU, '', 3)}\text{–}${formatNumberTex(hz.outerAU, '\\mathrm{AU}', 3)}`,
        );
      } else {
        renderInlineTex(
          s1,
          String.raw`T_{\mathrm{eq}}(1\ \mathrm{AU}) = ${tEarthK.toFixed(0)}\ \mathrm{K}\ (${(tEarthK - 273.15).toFixed(0)}^\circ\mathrm{C})`,
        );
        renderInlineTex(
          s2,
          String.raw`\mathrm{HZ}:\ ${formatNumberTex(hz.innerAU, '', 3)}\text{–}${formatNumberTex(hz.outerAU, '\\mathrm{AU}', 3)}`,
        );
      }
      els.futureSunTeqOut.appendChild(s1);
      els.futureSunTeqOut.appendChild(s2);
    }
    if (els.futureSunNote) {
      renderRichMath(els.futureSunNote, stage.noteTh);
    }

    // Update Cluster Isochrone info
    const ageGyr = 10 ** labState.clusterLogAgeYr / 1e9;
    const iso = generateClusterIsochrone(ageGyr, 36);
    if (els.clusterAgeOut) {
      const linLabel = ageGyr >= 1 ? `${ageGyr.toFixed(2)}\\ \\mathrm{Gyr}` : `${(ageGyr * 1000).toFixed(0)}\\ \\mathrm{Myr}`;
      renderInlineTex(
        els.clusterAgeOut,
        `\\log_{10}(\\text{อายุ/ปี}) = ${labState.clusterLogAgeYr.toFixed(2)}\\ (${linLabel})`,
      );
    }
    if (els.turnoffOut) {
      const to = iso.turnoff;
      renderInlineTex(
        els.turnoffOut,
        String.raw`\mathrm{Turnoff}:\ M_{\mathrm{TO}} = ${to.massSolar.toFixed(2)}\,M_\odot,\ T = ${Math.round(to.tEffK).toLocaleString('en-US')}\ \mathrm{K},\ L = ${formatNumberTex(to.luminositySolar, 'L_\\odot', 3)}`,
      );
    }
  }

  function renderCanvas() {
    const appState = getState();
    if (appState.view !== 'hr') return;
    const sized = resizeCanvasHiDpi(els.canvas);
    if (!sized) return;
    const { ctx, width, height } = sized;
    const layout = getLayout(width, height);
    const { isCompact, pad, plotW, plotH } = layout;
    const coords = makeCoords(layout);
    const { toX, toY } = coords;

    const mode = getVisualMode();
    const isNight = mode === 'night-vision';
    const isLight = mode === 'light';
    ctx.fillStyle = isNight ? '#060000' : (isLight ? '#ffffff' : 'rgba(6, 10, 22, 0.0)');
    ctx.clearRect(0, 0, width, height);
    if (isNight || isLight) {
      ctx.fillRect(0, 0, width, height);
    }

    const gridStroke = isNight ? 'rgba(220, 38, 38, 0.22)' : (isLight ? 'rgba(15, 23, 42, 0.12)' : 'rgba(148, 163, 184, 0.14)');
    const labelColor = isNight ? '#dc2626' : (isLight ? '#334155' : '#94a3b8');

    // Grid & Axes
    ctx.strokeStyle = gridStroke;
    ctx.lineWidth = 1;
    ctx.font = '11px "JetBrains Mono", "Sarabun", "Kanit", monospace, sans-serif';
    ctx.fillStyle = labelColor;

    if (labState.axisMode === 'theoretical') {
      const expandForBd = labState.showFutureSun && labState.evoMassSolar < 0.08;
      const yTicks = expandForBd ? [-6, -4, -2, 0, 2, 4, 6] : [-4, -2, 0, 2, 4, 6];
      for (const exp of yTicks) {
        const y = toY({ luminositySolar: 10 ** exp });
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(pad.left + plotW, y);
        ctx.stroke();
        ctx.textAlign = 'right';
        drawCanvasMath(ctx, `$10^{${exp}}$`, pad.left - 8, y + 4);
      }

      const tempTicks = expandForBd
        ? (isCompact ? [30000, 10000, 3000, 1000] : [30000, 10000, 6000, 3000, 1500, 800])
        : (isCompact ? [30000, 10000, 6000, 3000] : [30000, 15000, 10000, 6000, 4000, 3000]);
      for (const tempTick of tempTicks) {
        const x = toX({ tEffK: tempTick });
        ctx.beginPath();
        ctx.moveTo(x, pad.top);
        ctx.lineTo(x, pad.top + plotH);
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillText(`${tempTick.toLocaleString('en-US')}`, x, pad.top + plotH + 18);
      }

      const specMarkers = [['O', 34000], ['B', 16000], ['A', 8700], ['F', 6700], ['G', 5600], ['K', 4400], ['M', 3000]];
      ctx.font = '600 12px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
      ctx.textAlign = 'center';
      for (const [sym, tVal] of specMarkers) {
        ctx.fillText(sym, toX({ tEffK: tVal }), pad.top - 12);
      }
    } else {
      const expandForBd = labState.showFutureSun && labState.evoMassSolar < 0.08;
      const obsYTicks = expandForBd ? [-5, 0, 5, 10, 15, 20] : [-5, 0, 5, 10, 15];
      for (const mvTick of obsYTicks) {
        const y = toY({ absMV: mvTick });
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(pad.left + plotW, y);
        ctx.stroke();
        ctx.textAlign = 'right';
        ctx.fillText(`${mvTick > 0 ? `+${mvTick}` : mvTick}`, pad.left - 8, y + 4);
      }

      for (const bvTick of [0.0, 0.5, 1.0, 1.5, 2.0]) {
        const x = toX({ bvColor: bvTick });
        ctx.beginPath();
        ctx.moveTo(x, pad.top);
        ctx.lineTo(x, pad.top + plotH);
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillText(bvTick.toFixed(1), x, pad.top + plotH + 18);
      }

      ctx.font = '600 11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
      ctx.textAlign = 'center';
      drawCanvasMath(ctx, '← ร้อนสีน้ำเงิน ($B - V$ น้อย)', pad.left + plotW * 0.24, pad.top - 12);
      drawCanvasMath(ctx, 'เย็นสีแดง ($B - V$ มาก) →', pad.left + plotW * 0.78, pad.top - 12);
      if (labState.showFutureSun && labState.evoMassSolar < 0.08) {
        ctx.font = '600 10.5px "Sarabun", "Kanit", sans-serif';
        ctx.fillStyle = isNight ? '#fca5a5' : (isLight ? '#92400e' : '#fde68a');
        ctx.textAlign = 'right';
        ctx.fillText('หมายเหตุ: ดาวแคระน้ำตาล L/T/Y แผ่รังสีหลักในย่านอินฟราเรด (J − K)', pad.left + plotW - 6, pad.top + plotH - 8);
        ctx.fillStyle = labelColor;
      }
    }

    // Axis Captions
    ctx.fillStyle = labelColor;
    ctx.font = isCompact ? '11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif' : '12px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
    ctx.textAlign = 'center';
    const xTitle = labState.axisMode === 'theoretical'
      ? (isCompact ? '$T_{\\mathrm{eff}}$ (K) — ร้อน → เย็น' : 'อุณหภูมิยังผล $T_{\\mathrm{eff}}$ (K) — ร้อน (ซ้าย) → เย็น (ขวา)')
      : 'ดัชนีสี $B - V$ (mag) — น้ำเงิน (ซ้าย) → แดง (ขวา)';
    drawCanvasMath(ctx, xTitle, pad.left + plotW / 2, height - 10);

    ctx.save();
    ctx.translate(13, pad.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    drawCanvasMath(
      ctx,
      labState.axisMode === 'theoretical' ? 'กำลังส่องสว่าง $\\log(L / L_\\odot)$' : 'โชติมาตรสัมบูรณ์ $M_V$ (mag)',
      0,
      0,
    );
    ctx.restore();

    // Clipped plot overlays
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad.left, pad.top, plotW, plotH);
    ctx.clip();

    // 1) Constant-Radius Diagonals (0.01 to 1000 R_sun)
    if (labState.showRadii) {
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = isNight ? 'rgba(255, 138, 101, 0.24)' : (isLight ? 'rgba(2, 132, 199, 0.28)' : 'rgba(56, 189, 248, 0.22)');
      ctx.lineWidth = 1;
      const tGrid = [2400, 3500, 5000, 8000, 14000, 25000, 39000];
      for (const rVal of [0.01, 0.1, 1, 10, 100, 1000]) {
        ctx.beginPath();
        tGrid.forEach((t, idx) => {
          const lum = luminositySolar(rVal, t);
          const x = toX({ tEffK: t });
          const y = toY({ luminositySolar: lum, tEffK: t });
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // Subtle radius label in open space (adjusted on compact screens to avoid star collisions)
        let tLbl = rVal === 0.1 ? 5600 : 3200;
        if (isCompact) {
          if (rVal === 1000) tLbl = 5400;
          else if (rVal === 100) tLbl = 6800;
          else if (rVal === 10) tLbl = 3100;
          else if (rVal === 1) tLbl = 3000;
          else if (rVal === 0.1) tLbl = 6400;
          else if (rVal === 0.01) tLbl = 14000;
        }
        const lumLbl = luminositySolar(rVal, tLbl);
        const lx = toX({ tEffK: tLbl });
        const ly = toY({ luminositySolar: lumLbl, tEffK: tLbl });
        if (ly > pad.top + 12 && ly < pad.top + plotH - 8) {
          ctx.font = '10px "JetBrains Mono", "Sarabun", "Kanit", monospace, sans-serif';
          ctx.fillStyle = isNight ? 'rgba(255, 138, 101, 0.6)' : (isLight ? 'rgba(3, 105, 161, 0.78)' : 'rgba(56, 189, 248, 0.55)');
          ctx.textAlign = 'left';
          drawCanvasMath(ctx, `$${rVal}\\,R_\\odot$`, Math.min(lx + 4, pad.left + plotW - 44), ly - 3);
        }
      }
      ctx.setLineDash([]);
    }

    // 2) Luminosity Classes (Ia, Ib, III, V, WD)
    if (labState.showLumClass) {
      const regions = isCompact
        ? [
            { label: 'Ia–Ib', t: 6400, l: 1.5e5, dx: 0, dy: -10, clampTop: true },
            { label: 'III', t: 5600, l: 600, dx: 0, dy: 0 },
            { label: 'V', t: 7600, l: 0.35, dx: 18, dy: 12 },
            { label: 'WD', t: 15500, l: 0.0012, dx: 0, dy: 14 },
          ]
        : [
            { label: 'Ia / Ib (ดาวยักษ์ใหญ่)', t: 8500, l: 1.5e5, dx: 0, dy: -10, clampTop: true },
            { label: 'III (ดาวยักษ์)', t: 5600, l: 600, dx: 0, dy: 0 },
            { label: 'V (แถบลำดับหลัก)', t: 7200, l: 0.45, dx: 26, dy: 14 },
            { label: 'WD (ดาวแคระขาว)', t: 10500, l: 0.0022, dx: 0, dy: 16 },
          ];
      ctx.font = '600 11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
      ctx.fillStyle = isNight ? 'rgba(255, 122, 122, 0.48)' : (isLight ? 'rgba(51, 65, 85, 0.58)' : 'rgba(203, 213, 225, 0.36)');
      ctx.textAlign = 'center';
      for (const reg of regions) {
        const rx = toX({ tEffK: reg.t }) + (reg.dx || 0);
        const rawY = toY({ luminositySolar: reg.l, tEffK: reg.t }) + (reg.dy || 0);
        const ry = reg.clampTop ? Math.max(pad.top + 14, rawY) : rawY;
        ctx.fillText(reg.label, rx, ry);
      }
    }

    // 3) ZAMS Main-Sequence Curve
    if (labState.showMs) {
      ctx.strokeStyle = isNight ? 'rgba(255, 138, 101, 0.48)' : (isLight ? 'rgba(4, 120, 87, 0.46)' : 'rgba(52, 211, 153, 0.42)');
      ctx.lineWidth = 4;
      ctx.beginPath();
      const msMasses = [0.12, 0.25, 0.43, 0.7, 1.0, 1.5, 2.5, 5.0, 12.0, 28.0];
      msMasses.forEach((m, idx) => {
        const props = zamsProperties(m);
        const x = toX(props);
        const y = toY(props);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    // 4) Mass-Dependent Evolutionary Track
    if (labState.showFutureSun) {
      const track = generateMassEvolutionTrack(labState.evoMassSolar);
      const trackColor = isNight
        ? '#ff8a65'
        : (track.regime.canSynthesizeHeavyElements
          ? (isLight ? '#b91c1c' : '#fb7185')
          : (isLight ? '#b45309' : '#fbbf24'));
      const nodeFill = isNight
        ? '#fca5a5'
        : (track.regime.canSynthesizeHeavyElements
          ? (isLight ? '#be123c' : '#fda4af')
          : (isLight ? '#d97706' : '#fde68a'));
      const haloStroke = isNight ? '#060000' : (isLight ? '#ffffff' : 'rgba(6, 10, 22, 0.92)');

      const hrStages = track.stages
        .map((st, idx) => ({ st, idx }))
        .filter(({ st }) => !st.offHrDiagram);
      const hasOffHr = track.stages.some((st) => st.offHrDiagram);

      ctx.strokeStyle = trackColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      hrStages.forEach(({ st }, i) => {
        const x = toX(st);
        const y = toY(st);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Directional arrowheads along on-HR segments
      for (let i = 0; i < hrStages.length - 1; i += 1) {
        const a = hrStages[i].st;
        const b = hrStages[i + 1].st;
        const x1 = toX(a);
        const y1 = toY(a);
        const x2 = toX(b);
        const y2 = toY(b);
        const segLen = Math.hypot(x2 - x1, y2 - y1);
        if (segLen < 24) continue;
        const mx = (x1 + x2) * 0.5;
        const my = (y1 + y2) * 0.5;
        const ang = Math.atan2(y2 - y1, x2 - x1);
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(ang);
        ctx.fillStyle = trackColor;
        ctx.beginPath();
        ctx.moveTo(5, 0);
        ctx.lineTo(-4, -3.5);
        ctx.lineTo(-4, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Stage nodes on H-R diagram & halo label for on-HR remnant
      hrStages.forEach(({ st, idx }, i) => {
        const x = toX(st);
        const y = toY(st);
        const active = idx === labState.futureSunIndex;
        ctx.beginPath();
        ctx.arc(x, y, active ? 7.5 : 3.8, 0, Math.PI * 2);
        ctx.fillStyle = active ? trackColor : nodeFill;
        ctx.fill();
        if (active) {
          ctx.strokeStyle = isLight ? '#0f172a' : '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        if (!hasOffHr && i === hrStages.length - 1) {
          const haloLbl = track.regime.remnantLabelTh.split(' (')[0];
          const nearRight = x > pad.left + plotW * 0.68;
          ctx.save();
          ctx.font = '700 11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
          ctx.textAlign = nearRight ? 'right' : 'left';
          const lx = nearRight ? x - 10 : x + 10;
          const ly = Math.max(pad.top + 14, Math.min(pad.top + plotH - 8, y + (active ? -10 : 4)));
          ctx.lineWidth = 3.2;
          ctx.strokeStyle = haloStroke;
          ctx.strokeText(haloLbl, lx, ly);
          ctx.fillStyle = trackColor;
          ctx.fillText(haloLbl, lx, ly);
          ctx.restore();
        }
      });

      // Dashed outgoing exit arrow for off-HR terminal stages (SN / NS / BH)
      if (hasOffHr && hrStages.length > 0) {
        const anchor = hrStages[hrStages.length - 1].st;
        const ax = toX(anchor);
        const ay = toY(anchor);
        const ex = Math.min(pad.left + plotW - 10, ax + 34);
        const ey = Math.max(pad.top + 18, ay - 28);
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = trackColor;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);
        const ang = Math.atan2(ey - ay, ex - ax);
        ctx.translate(ex, ey);
        ctx.rotate(ang);
        ctx.fillStyle = trackColor;
        ctx.beginPath();
        ctx.moveTo(5, 0);
        ctx.lineTo(-4, -3.5);
        ctx.lineTo(-4, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        const exitLbl = track.regime.regimeId === 'massive-ns'
          ? '→ ซูเปอร์โนวา Type II → ดาวนิวตรอน (นอกแผนภาพ H–R)'
          : '→ ซูเปอร์โนวา → หลุมดำ (นอกแผนภาพ H–R)';
        ctx.save();
        ctx.font = '700 10.5px "Sarabun", "Kanit", sans-serif';
        const nearRight = ex > pad.left + plotW * 0.56;
        ctx.textAlign = nearRight ? 'right' : 'left';
        const lx = nearRight ? Math.min(pad.left + plotW - 8, ex - 4) : Math.max(pad.left + 8, ex + 8);
        const ly = Math.max(pad.top + 26, Math.min(pad.top + plotH - 12, ey - 8));
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = haloStroke;
        ctx.strokeText(exitLbl, lx, ly);
        ctx.fillStyle = trackColor;
        ctx.fillText(exitLbl, lx, ly);
        ctx.restore();
      }
    }

    // 5) Cluster Isochrone & Turnoff Point (always available)
    if (labState.showIsochrone) {
      const ageGyr = 10 ** labState.clusterLogAgeYr / 1e9;
      const iso = generateClusterIsochrone(ageGyr, 48);
      ctx.strokeStyle = isNight ? '#ff5252' : '#c084fc';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      iso.points.forEach((pt, idx) => {
        const x = toX(pt);
        const y = toY(pt);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Highlight Turnoff Point
      const tx = toX(iso.turnoff);
      const ty = toY(iso.turnoff);
      ctx.beginPath();
      ctx.arc(tx, ty, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = '#c084fc';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.font = '600 11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
      ctx.fillStyle = isNight ? '#fca5a5' : (isLight ? '#6d28d9' : '#e9d5ff');
      const turnoffText = `Turnoff ($${iso.turnoff.massSolar.toFixed(2)}\\,M_\\odot$)`;
      const estW = Math.max(118, ctx.measureText(`Turnoff (${iso.turnoff.massSolar.toFixed(2)} M⊙)`).width + 8);
      const minLx = pad.left + 8;
      const maxLx = pad.left + plotW - 8;
      let toAlign = isCompact ? 'right' : 'left';
      let toXPos = isCompact ? tx - 8 : tx + 10;
      if (toAlign === 'left' && toXPos + estW > maxLx) {
        toAlign = 'right';
        toXPos = tx - 8;
      } else if (toAlign === 'right' && toXPos - estW < minLx) {
        toAlign = 'left';
        toXPos = tx + 10;
      }
      toXPos = toAlign === 'right'
        ? Math.max(minLx + estW, Math.min(maxLx, toXPos))
        : Math.max(minLx, Math.min(maxLx - estW, toXPos));
      const toYPos = Math.max(pad.top + 16, Math.min(pad.top + plotH - 8, isCompact ? ty - 14 : ty - 6));
      ctx.textAlign = toAlign;
      drawCanvasMath(ctx, turnoffText, toXPos, toYPos);
    }

    // 6) Catalog Stars (all 28)
    labState.pointsCache = [];
    const showLabelIds = isCompact
      ? new Set(['sun', 'rigel', 'antares', 'sirius-b', 'proxima-centauri'])
      : new Set([
          'sun',
          'sirius-a',
          'vega',
          'arcturus',
          'betelgeuse',
          'rigel',
          'antares',
          'sirius-b',
          'proxima-centauri',
        ]);

    for (const star of STARS_CATALOG) {
      const sx = toX(star);
      const sy = toY(star);
      const sRgb = blackbodyRgb(star.tEffK);
      const isSelected = star.id === appState.starId;
      const isHovered = star.id === labState.hoverStarId;
      const dotR = isSelected ? 6.5 : isHovered ? 5.5 : 4.2;

      ctx.beginPath();
      ctx.arc(sx, sy, dotR, 0, Math.PI * 2);
      ctx.fillStyle = isNight ? '#ff6b6b' : sRgb.hex;
      ctx.fill();

      if (isSelected || isHovered) {
        ctx.strokeStyle = isNight ? '#fca5a5' : (isLight ? '#0f172a' : '#ffffff');
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else if (isLight) {
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }

      if (isSelected || isHovered || showLabelIds.has(star.id)) {
        ctx.font = '11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
        ctx.fillStyle = isNight ? '#fca5a5' : (isLight ? '#0f172a' : '#e2e8f0');
        const nearRight = sx > pad.left + plotW * 0.76;
        ctx.textAlign = nearRight ? 'right' : 'left';
        let lx = nearRight ? sx - 10 : sx + 10;
        let ly = sy + 4;
        if (star.id === 'vega') ly = sy - 10;
        else if (star.id === 'sirius-a') { lx = sx - 10; ly = sy + 14; ctx.textAlign = 'right'; }
        else if (star.id === 'sirius-b') {
          const wdTrackActive = labState.showFutureSun && labState.evoMassSolar >= 0.8 && labState.evoMassSolar < 8.0;
          if (isCompact) { lx = sx + 8; ly = sy - 8; ctx.textAlign = 'left'; }
          else if (wdTrackActive) { lx = sx + 10; ly = sy + 18; ctx.textAlign = 'left'; }
          else { lx = sx - 10; ly = sy - 10; ctx.textAlign = 'right'; }
        }
        else if (star.id === 'sun') { lx = sx + 14; ly = sy - 12; ctx.textAlign = 'left'; }
        else if (star.id === 'proxima-centauri') {
          if (isCompact) { lx = sx - 8; ly = sy + 14; ctx.textAlign = 'right'; }
          else { lx = sx - 8; ly = sy - 12; ctx.textAlign = 'right'; }
        }
        else if (star.id === 'betelgeuse') {
          ly = sy - 9 < pad.top + 14 ? sy + 14 : sy - 9;
        }
        else if (star.id === 'antares') {
          if (plotH < 240 || isCompact) {
            lx = sx - 8;
            ly = Math.max(pad.top + 14, sy - 8);
            ctx.textAlign = 'right';
          } else {
            ly = sy + 13;
          }
        }
        ly = Math.max(pad.top + 14, Math.min(pad.top + plotH - 6, ly));
        ctx.fillText(star.nameEn, lx, ly);
      }

      labState.pointsCache.push({ star, x: sx, y: sy });
    }

    // 7) Live Active / Dragged Test Star Crosshair (use exact evolution stage coords when active)
    let curPos;
    if (labState.showFutureSun) {
      const activeTrack = generateMassEvolutionTrack(labState.evoMassSolar);
      const activeSt = activeTrack.stages[labState.futureSunIndex] ?? activeTrack.stages[0];
      curPos = {
        tEffK: activeSt.tEffK,
        luminositySolar: activeSt.luminositySolar,
        bvColor: activeSt.bvColor,
        absMV: activeSt.absMV,
      };
    } else {
      const curLum = luminositySolar(appState.radiusSolar, appState.tempK);
      curPos = {
        tEffK: appState.tempK,
        luminositySolar: curLum,
        bvColor: bvFromTemp(appState.tempK),
        absMV: bolometricMagnitudeFromL(curLum) - bolometricCorrectionApprox(appState.tempK),
      };
    }
    const rawCx = toX(curPos);
    const rawCy = toY(curPos);
    const minX = pad.left + 11;
    const maxX = pad.left + plotW - 11;
    const minY = pad.top + 11;
    const maxY = pad.top + plotH - 11;
    const isOffPlot = rawCx < pad.left + 2
      || rawCx > pad.left + plotW - 2
      || rawCy < pad.top + 2
      || rawCy > pad.top + plotH - 2;
    const ringColor = isNight ? '#ef4444' : (isLight ? '#b45309' : '#fbbf24');

    if (!isOffPlot) {
      ctx.beginPath();
      ctx.arc(rawCx, rawCy, 10, 0, Math.PI * 2);
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(rawCx, rawCy, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = ringColor;
      ctx.fill();
    } else {
      const clampedX = Math.max(minX, Math.min(maxX, rawCx));
      const clampedY = Math.max(minY, Math.min(maxY, rawCy));
      const dx = rawCx - clampedX;
      const dy = rawCy - clampedY;
      const ang = Math.atan2(dy, dx);

      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([3, 2]);
      ctx.arc(clampedX, clampedY, 9, 0, Math.PI * 2);
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.setLineDash([]);

      // Directional arrowhead pointing toward true (rawCx, rawCy)
      const tipX = clampedX + Math.cos(ang) * 14;
      const tipY = clampedY + Math.sin(ang) * 14;
      const backX = clampedX + Math.cos(ang) * 8.5;
      const backY = clampedY + Math.sin(ang) * 8.5;
      const perpX = -Math.sin(ang) * 4.2;
      const perpY = Math.cos(ang) * 4.2;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(backX + perpX, backY + perpY);
      ctx.lineTo(backX - perpX, backY - perpY);
      ctx.closePath();
      ctx.fillStyle = ringColor;
      ctx.fill();

      // Compact haloed Thai edge label placed safely inside plot area
      const edgeText = rawCy < pad.top + 2
        ? 'อยู่นอกกรอบบน'
        : (rawCy > pad.top + plotH - 2 ? 'อยู่นอกกรอบล่าง' : 'อยู่นอกกรอบ');
      ctx.font = '600 11px "Sarabun", "Kanit", sans-serif';
      const labelAlign = clampedX > pad.left + plotW * 0.65
        ? 'right'
        : (clampedX < pad.left + plotW * 0.35 ? 'left' : 'center');
      ctx.textAlign = labelAlign;
      ctx.textBaseline = 'middle';
      const tx = labelAlign === 'right'
        ? Math.min(maxX, clampedX - 13)
        : (labelAlign === 'left' ? Math.max(minX, clampedX + 13) : clampedX);
      const ty = rawCy < pad.top + 2
        ? Math.min(maxY, clampedY + 20)
        : (rawCy > pad.top + plotH - 2 ? Math.max(minY, clampedY - 20) : clampedY);
      ctx.lineWidth = 3.5;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = isLight ? 'rgba(248, 250, 252, 0.92)' : 'rgba(6, 11, 25, 0.88)';
      ctx.strokeText(edgeText, tx, ty);
      ctx.fillStyle = ringColor;
      ctx.fillText(edgeText, tx, ty);
      ctx.restore();
    }

    ctx.restore();

    // Color-matched inline series legend strip above the H-R Diagram
    const hrLegend = [];
    if (labState.showMs) {
      hrLegend.push({ label: 'ZAMS', color: isNight ? '#ff8a65' : (isLight ? '#047857' : '#34d399'), kind: 'line' });
    }
    if (labState.showFutureSun) {
      const trReg = generateMassEvolutionTrack(labState.evoMassSolar).regime;
      hrLegend.push({
        label: 'วิวัฒนาการ',
        color: isNight ? '#ff8a65' : (trReg.canSynthesizeHeavyElements ? (isLight ? '#b91c1c' : '#fb7185') : (isLight ? '#b45309' : '#fbbf24')),
        kind: 'line',
      });
    }
    if (labState.showIsochrone) {
      hrLegend.push({ label: 'Isochrone', color: isNight ? '#ff5252' : (isLight ? '#6d28d9' : '#c084fc'), kind: 'line' });
    }
    hrLegend.push({ label: 'ดาวที่เลือก', color: ringColor, kind: 'dot' });
    ctx.save();
    ctx.font = '600 10px "Sarabun", "Kanit", sans-serif';
    ctx.textBaseline = 'middle';
    const hlGap = 12;
    const hlWidths = hrLegend.map((it) => 13 + ctx.measureText(it.label).width);
    const hlTotal = hlWidths.reduce((a, b) => a + b, 0) + hlGap * (hrLegend.length - 1);
    let hlx = pad.left + Math.max(0, (plotW - hlTotal) * 0.5);
    const hly = 14;
    hrLegend.forEach((it, idx) => {
      if (it.kind === 'dot') {
        ctx.beginPath();
        ctx.arc(hlx + 4.5, hly, 3.2, 0, Math.PI * 2);
        ctx.strokeStyle = it.color;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else {
        ctx.strokeStyle = it.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(hlx, hly);
        ctx.lineTo(hlx + 10, hly);
        ctx.stroke();
      }
      ctx.fillStyle = it.color;
      ctx.textAlign = 'left';
      ctx.fillText(it.label, hlx + 13, hly);
      hlx += hlWidths[idx] + hlGap;
    });
    ctx.restore();

    if (isNight) {
      applyNightVisionCanvasFilter(ctx, els.canvas);
    }

    if (labState.hoverStarId) {
      const hovered = getStarById(labState.hoverStarId);
      if (hovered && els.hoverChip) {
        renderRichMath(
          els.hoverChip,
          `${hovered.nameTh} • ${hovered.spectralType} • $T_{\\mathrm{eff}} = ${hovered.tEffK.toLocaleString('en-US')}\\ \\mathrm{K}$ • $M_V = ${hovered.absMV.toFixed(2)}$`,
        );
      }
    } else if (els.hoverChip) {
      els.hoverChip.textContent = 'คลิกหรือลากบนแผนภาพเพื่อเลือกตำแหน่งดาว • เส้นประ = รัศมีคงที่';
    }
  }

  function drawStarPortrait() {
    const appState = getState();
    const lCur = luminositySolar(appState.radiusSolar, appState.tempK);
    const catStar = getStarById(appState.starId);
    const structure = estimateStellarStructure(appState.tempK, lCur, appState.radiusSolar, catStar);
    const info = structure.cls;
    const bv = bvFromTemp(appState.tempK);
    const visualMode = appState.starVisMode === 'cutaway' ? 'cutaway' : 'surface';

    els.visSurfaceBtn?.setAttribute('aria-pressed', String(visualMode === 'surface'));
    els.visCutawayBtn?.setAttribute('aria-pressed', String(visualMode === 'cutaway'));

    if (els.classLabel) {
      els.classLabel.textContent = `${info.labelTh} (${info.labelEn})`;
    }
    if (els.classDesc) {
      els.classDesc.textContent = `${info.descTh} • ${structure.coreLabelTh}`;
    }
    if (els.starMetrics) {
      const massTag = structure.massSource === 'catalog'
        ? `M = ${structure.massSolar.toFixed(2)}\\,M_\\odot`
        : `M \\approx ${structure.massSolar.toFixed(2)}\\,M_\\odot`;
      const tauPart = structure.tauGyr !== null
        ? ` • $\\tau_{\\mathrm{MS}} \\approx ${formatNumberTex(structure.tauGyr, '\\mathrm{Gyr}', 3)}$`
        : ` • ${structure.lifetimeLabelTh}`;
      renderRichMath(
        els.starMetrics,
        `$T_{\\mathrm{eff}} = ${Math.round(appState.tempK).toLocaleString('en-US')}\\ \\mathrm{K}$ • $R = ${formatNumberTex(appState.radiusSolar, 'R_\\odot', 3)}$ • $L = ${formatNumberTex(lCur, 'L_\\odot', 3)}$ • $${massTag}$ • $\\log g = ${structure.logG.toFixed(2)}$${tauPart} • $B-V \\approx ${bv.toFixed(2)}$`,
      );
    }
    if (els.hzSummaryLine) {
      const hz = structure.hz;
      const statusBadge = structure.earth1AuStatus === 'swallowed'
        ? 'hz-swallowed'
        : structure.earth1AuStatus === 'habitable'
          ? 'hz-ok'
          : 'hz-warn';
      els.hzSummaryLine.className = `hr-hz-summary ${statusBadge}`;
      renderRichMath(
        els.hzSummaryLine,
        `เขตเอื้อชีวิต (HZ): $${formatNumberTex(hz.innerAU, '', 3)}\\text{–}${formatNumberTex(hz.outerAU, '\\mathrm{AU}', 3)}$ • โลกที่ 1 AU: ${structure.earth1AuTextTh}`,
      );
    }

    if (appState.view !== 'hr') return;
    drawStarPhysicalCanvas(els.portraitCanvas, {
      tempK: appState.tempK,
      radiusSolar: appState.radiusSolar,
      lumSolar: lCur,
      structure,
      mode: visualMode,
      compact: false,
      yawDeg: labState.starYawDeg,
      pitchDeg: labState.starPitchDeg,
    });
    drawAbsorptionStrip(els.absorptionCanvas, appState.tempK);
  }

  function render() {
    updateControlsReadouts();
    renderCanvas();
    drawStarPortrait();
  }

  function applyTestStarAtPointer(clientX, clientY) {
    const rect = els.canvas.getBoundingClientRect();
    const layout = getLayout(rect.width, rect.height);
    const coords = makeCoords(layout);
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const { tempK, radiusSolar } = coords.fromXY(mx, my);
    setState({ tempK, radiusSolar });
  }

  function bindEvents() {
    els.visSurfaceBtn?.addEventListener('click', () => {
      setState({ starVisMode: 'surface' });
    });
    els.visCutawayBtn?.addEventListener('click', () => {
      setState({ starVisMode: 'cutaway' });
    });
    els.axisTheoBtn?.addEventListener('click', () => {
      labState.axisMode = 'theoretical';
      render();
    });
    els.axisObsBtn?.addEventListener('click', () => {
      labState.axisMode = 'observational';
      render();
    });
    const toggleRadiiFn = () => { labState.showRadii = !labState.showRadii; render(); };
    const toggleLumClassFn = () => { labState.showLumClass = !labState.showLumClass; render(); };
    const toggleMsFn = () => { labState.showMs = !labState.showMs; render(); };
    const setEvolutionEnabled = (enabled) => {
      labState.showFutureSun = Boolean(enabled);
      if (labState.showFutureSun) {
        const track = generateMassEvolutionTrack(labState.evoMassSolar);
        const st = track.stages[labState.futureSunIndex] ?? track.stages[0];
        if (st) applyEvoStageToState(st);
      }
      render();
      onSubViewChange?.();
    };
    const toggleFutureSunFn = () => setEvolutionEnabled(!labState.showFutureSun);
    const toggleIsochroneFn = () => { labState.showIsochrone = !labState.showIsochrone; render(); onSubViewChange?.(); };

    els.toggleRadii?.addEventListener('click', toggleRadiiFn);
    els.quickRadii?.addEventListener('click', toggleRadiiFn);
    els.toggleLumClass?.addEventListener('click', toggleLumClassFn);
    els.quickLumClass?.addEventListener('click', toggleLumClassFn);
    els.toggleMs?.addEventListener('click', toggleMsFn);
    els.quickMs?.addEventListener('click', toggleMsFn);
    els.modeExploreBtn?.addEventListener('click', () => setEvolutionEnabled(false));
    els.futureSunToggle?.addEventListener('click', toggleFutureSunFn);
    els.quickFutureSun?.addEventListener('click', () => setEvolutionEnabled(true));
    els.futureSunSlider?.addEventListener('input', () => {
      const track = generateMassEvolutionTrack(labState.evoMassSolar);
      labState.futureSunIndex = Math.max(0, Math.min(track.stages.length - 1, Number.parseInt(els.futureSunSlider.value, 10) || 0));
      applyEvoStageToState(track.stages[labState.futureSunIndex]);
      render();
    });
    els.evoMassSlider?.addEventListener('input', () => {
      labState.evoMassSolar = Math.max(0.05, Math.min(40, 10 ** Number.parseFloat(els.evoMassSlider.value)));
      const track = generateMassEvolutionTrack(labState.evoMassSolar);
      labState.futureSunIndex = Math.min(labState.futureSunIndex, track.stages.length - 1);
      applyEvoStageToState(track.stages[labState.futureSunIndex]);
      render();
    });
    for (const chip of els.evoMassChips) {
      chip.addEventListener('click', () => {
        const m = Number.parseFloat(chip.dataset.evoMass || '1');
        if (!Number.isFinite(m) || m <= 0) return;
        labState.evoMassSolar = Math.max(0.05, Math.min(40, m));
        labState.futureSunIndex = 0;
        const track = generateMassEvolutionTrack(labState.evoMassSolar);
        applyEvoStageToState(track.stages[0]);
        render();
      });
    }
    els.isochroneToggle?.addEventListener('click', toggleIsochroneFn);
    els.quickIsochrone?.addEventListener('click', toggleIsochroneFn);
    els.clusterAgeSlider?.addEventListener('input', () => {
      labState.clusterLogAgeYr = Number.parseFloat(els.clusterAgeSlider.value);
      render();
    });

    els.canvas?.addEventListener('pointerdown', (e) => {
      const rect = els.canvas.getBoundingClientRect();
      labState.draggingTestStar = true;
      labState.dragMoved = false;
      labState.dragStartX = e.clientX - rect.left;
      labState.dragStartY = e.clientY - rect.top;
      if (els.canvas.setPointerCapture) {
        try {
          els.canvas.setPointerCapture(e.pointerId);
        } catch {
          // Safe fallback
        }
      }
    });

    els.canvas?.addEventListener('pointermove', (e) => {
      const rect = els.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      if (labState.draggingTestStar) {
        if (Math.hypot(mx - labState.dragStartX, my - labState.dragStartY) > 4) {
          labState.dragMoved = true;
        }
        if (labState.dragMoved) {
          applyTestStarAtPointer(e.clientX, e.clientY);
          return;
        }
      }

      let closestId = null;
      let bestDist = 16;
      for (const pt of labState.pointsCache) {
        const d = Math.hypot(mx - pt.x, my - pt.y);
        if (d < bestDist) {
          bestDist = d;
          closestId = pt.star.id;
        }
      }
      if (closestId !== labState.hoverStarId) {
        labState.hoverStarId = closestId;
        els.canvas.style.cursor = closestId ? 'pointer' : 'crosshair';
        renderCanvas();
      }
    });

    els.canvas?.addEventListener('pointerup', (e) => {
      if (!labState.draggingTestStar) return;
      const wasDrag = labState.dragMoved;
      labState.draggingTestStar = false;
      if (wasDrag) return;

      const rect = els.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      let closestStar = null;
      let bestDist = 16;
      for (const pt of labState.pointsCache) {
        const d = Math.hypot(mx - pt.x, my - pt.y);
        if (d < bestDist) {
          bestDist = d;
          closestStar = pt.star;
        }
      }
      if (closestStar) {
        onSelectStar(closestStar.id);
      } else {
        applyTestStarAtPointer(e.clientX, e.clientY);
      }
    });

    els.canvas?.addEventListener('pointercancel', () => {
      labState.draggingTestStar = false;
      labState.dragMoved = false;
    });

    els.canvas?.addEventListener('pointerleave', () => {
      if (labState.hoverStarId !== null) {
        labState.hoverStarId = null;
        els.canvas.style.cursor = 'crosshair';
        renderCanvas();
      }
    });

    // Direct 3D orbit drag on portrait/cutaway star canvas
    if (els.portraitCanvas) {
      let sDrag = false;
      let sLx = 0; let sLy = 0;
      els.portraitCanvas.addEventListener('pointerdown', (e) => {
        sDrag = true; sLx = e.clientX; sLy = e.clientY;
        els.portraitCanvas.setPointerCapture?.(e.pointerId);
      });
      els.portraitCanvas.addEventListener('pointermove', (e) => {
        if (!sDrag) return;
        labState.starYawDeg = (labState.starYawDeg + (e.clientX - sLx) * 0.65) % 360;
        labState.starPitchDeg = Math.max(-60, Math.min(60, labState.starPitchDeg + (e.clientY - sLy) * 0.55));
        sLx = e.clientX; sLy = e.clientY;
        drawStarPortrait();
      });
      const endStarDrag = () => { sDrag = false; };
      els.portraitCanvas.addEventListener('pointerup', endStarDrag);
      els.portraitCanvas.addEventListener('pointercancel', endStarDrag);
    }
  }

  bindEvents();

  return {
    render,
    handleResize() {
      renderCanvas();
      drawStarPortrait();
    },
    setEvolutionMode({ enabled = true, massSolar = 1.0, stageIndex = null } = {}) {
      labState.showFutureSun = Boolean(enabled);
      if (Number.isFinite(massSolar) && massSolar > 0) {
        labState.evoMassSolar = Math.max(0.05, Math.min(40, massSolar));
      }
      const track = generateMassEvolutionTrack(labState.evoMassSolar);
      if (stageIndex !== null && Number.isFinite(stageIndex)) {
        labState.futureSunIndex = Math.max(0, Math.min(track.stages.length - 1, Math.round(stageIndex)));
      } else {
        labState.futureSunIndex = Math.min(labState.futureSunIndex, track.stages.length - 1);
      }
      if (labState.showFutureSun) {
        applyEvoStageToState(track.stages[labState.futureSunIndex]);
      }
      render();
    },
    getEvolutionState() {
      return {
        enabled: labState.showFutureSun,
        showIsochrone: labState.showIsochrone,
        massSolar: labState.evoMassSolar,
        stageIndex: labState.futureSunIndex,
      };
    },
  };
}
