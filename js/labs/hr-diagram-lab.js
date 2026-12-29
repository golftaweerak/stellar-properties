/**
 * Lab 2: Interactive H-R Diagram, Future Sun T_eq & Cluster Turnoff Isochrone.
 */

import { CONSTANTS } from '../physics/constants.js?v=48';
import {
  luminositySolar,
  radiusSolarFromLT,
  blackbodyRgb,
  spectralClassFromTemp,
  bvFromTemp,
  tempFromBV,
  bolometricCorrectionApprox,
} from '../physics/radiation.js?v=48';
import {
  bolometricMagnitudeFromL,
  luminositySolarFromMbol,
} from '../physics/photometry.js?v=48';
import {
  massFromLuminositySolar,
  mainSequenceLifetimeGyr,
  planetaryEquilibriumTemp,
  habitableZoneAU,
  zamsProperties,
  generateClusterIsochrone,
  SOLAR_EVOLUTION_STAGES,
  classifyHrStar,
  estimateStellarStructure,
} from '../physics/evolution.js?v=48';
import { STARS_CATALOG, getStarById } from '../data/stars-catalog.js?v=48';
import { resizeCanvasHiDpi } from './blackbody-lab.js?v=48';
import {
  getVisualMode,
  applyNightVisionCanvasFilter,
  drawStarPhysicalCanvas,
  drawAbsorptionStrip,
} from './star-visual.js?v=48';
import { renderRichMath, renderInlineTex, formatNumberTex, drawCanvasMath } from '../math-render.js?v=48';

function formatCompact(v) {
  if (!Number.isFinite(v)) return '—';
  if (v >= 1000 || (v > 0 && v < 0.01)) return v.toExponential(2);
  if (v >= 10) return v.toFixed(1);
  return v.toFixed(2);
}

export function createHrDiagramLab({ getState, setState, onSelectStar }) {
  const labState = {
    axisMode: 'theoretical', // 'theoretical' | 'observational'
    showRadii: true,
    showLumClass: true,
    showMs: true,
    showFutureSun: false,
    futureSunIndex: 1,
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
    quickFutureSun: document.getElementById('hrQuickFutureSun'),
    quickIsochrone: document.getElementById('hrQuickIsochrone'),
    futureSunToggle: document.getElementById('hrFutureSunToggle'),
    futureSunDrawer: document.getElementById('hrFutureSunDrawer'),
    futureSunSlider: document.getElementById('hrFutureSunSlider'),
    futureSunStageOut: document.getElementById('hrFutureSunStageOut'),
    futureSunTeqOut: document.getElementById('hrFutureSunTeqOut'),
    futureSunNote: document.getElementById('hrFutureSunNote'),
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
    const pad = { top: isCompact ? 54 : 46, right: isCompact ? 18 : 26, bottom: 48, left: 74 };
    const plotW = Math.max(120, width - pad.left - pad.right);
    const plotH = Math.max(120, height - pad.top - pad.bottom);
    return { isCompact, pad, plotW, plotH };
  }

  function makeCoords({ pad, plotW, plotH }) {
    if (labState.axisMode === 'theoretical') {
      const logTMax = Math.log10(42000);
      const logTMin = Math.log10(2200);
      const logLMin = -5.2;
      const logLMax = 6.2;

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

    // Observational axes: B - V in [-0.45, +2.25], M_V from -9.5 (top) to +19.0 (bottom)
    const bvMin = -0.45;
    const bvMax = 2.25;
    const mvBright = -9.5;
    const mvFaint = 19.0;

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

  function updateControlsReadouts() {
    const appState = getState();
    els.axisTheoBtn?.setAttribute('aria-pressed', String(labState.axisMode === 'theoretical'));
    els.axisObsBtn?.setAttribute('aria-pressed', String(labState.axisMode === 'observational'));
    els.toggleRadii?.setAttribute('aria-pressed', String(labState.showRadii));
    els.toggleLumClass?.setAttribute('aria-pressed', String(labState.showLumClass));
    els.toggleMs?.setAttribute('aria-pressed', String(labState.showMs));
    els.futureSunToggle?.setAttribute('aria-pressed', String(labState.showFutureSun));
    els.isochroneToggle?.setAttribute('aria-pressed', String(labState.showIsochrone));
    els.quickRadii?.setAttribute('aria-pressed', String(labState.showRadii));
    els.quickLumClass?.setAttribute('aria-pressed', String(labState.showLumClass));
    els.quickMs?.setAttribute('aria-pressed', String(labState.showMs));
    els.quickFutureSun?.setAttribute('aria-pressed', String(labState.showFutureSun));
    els.quickIsochrone?.setAttribute('aria-pressed', String(labState.showIsochrone));

    if (els.futureSunDrawer) {
      els.futureSunDrawer.hidden = !labState.showFutureSun;
    }
    if (els.isochroneDrawer) {
      els.isochroneDrawer.hidden = !labState.showIsochrone;
    }

    // Update Future Sun info
    const stage = SOLAR_EVOLUTION_STAGES[labState.futureSunIndex] ?? SOLAR_EVOLUTION_STAGES[1];
    const tEarthK = planetaryEquilibriumTemp(stage.luminositySolar, 1.0, 0.30);
    const hz = habitableZoneAU(stage.luminositySolar);
    if (els.futureSunStageOut) {
      els.futureSunStageOut.textContent = stage.labelTh;
    }
    if (els.futureSunTeqOut) {
      renderInlineTex(
        els.futureSunTeqOut,
        String.raw`T_{\mathrm{eq}}(1\ \mathrm{AU}) = ${tEarthK.toFixed(0)}\ \mathrm{K}\ (${(tEarthK - 273.15).toFixed(0)}^\circ\mathrm{C}),\quad \mathrm{HZ}: ${formatNumberTex(hz.innerAU, '', 3)}\text{–}${formatNumberTex(hz.outerAU, '\\mathrm{AU}', 3)}`,
      );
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
      for (let exp = -4; exp <= 6; exp += 2) {
        const y = toY({ luminositySolar: 10 ** exp });
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(pad.left + plotW, y);
        ctx.stroke();
        ctx.textAlign = 'right';
        drawCanvasMath(ctx, `$10^{${exp}}$`, pad.left - 8, y + 4);
      }

      const tempTicks = isCompact ? [30000, 10000, 6000, 3000] : [30000, 15000, 10000, 6000, 4000, 3000];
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
      for (const mvTick of [-5, 0, 5, 10, 15]) {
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
            { label: 'III', t: 4900, l: 260, dx: 0, dy: -10 },
            { label: 'V', t: 7600, l: 0.35, dx: 18, dy: 12 },
            { label: 'WD', t: 15500, l: 0.0012, dx: 0, dy: 14 },
          ]
        : [
            { label: 'Ia / Ib (ดาวยักษ์ใหญ่)', t: 8500, l: 1.5e5, dx: 0, dy: -10, clampTop: true },
            { label: 'III (ดาวยักษ์)', t: 4300, l: 180, dx: 0, dy: -10 },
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

    // 4) Future Sun Evolutionary Track (always available)
    if (labState.showFutureSun) {
      ctx.strokeStyle = isNight ? '#ff8a65' : '#fbbf24';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      SOLAR_EVOLUTION_STAGES.forEach((st, idx) => {
        const x = toX(st);
        const y = toY(st);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      SOLAR_EVOLUTION_STAGES.forEach((st, idx) => {
        const x = toX(st);
        const y = toY(st);
        const active = idx === labState.futureSunIndex;
        ctx.beginPath();
        ctx.arc(x, y, active ? 7 : 3.5, 0, Math.PI * 2);
        ctx.fillStyle = active ? '#fbbf24' : '#fde68a';
        ctx.fill();
        if (active) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      });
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
      ctx.fillStyle = '#e9d5ff';
      if (isCompact) {
        ctx.textAlign = 'right';
        drawCanvasMath(ctx, `Turnoff ($${iso.turnoff.massSolar.toFixed(2)}\\,M_\\odot$)`, tx - 8, ty - 14);
      } else {
        ctx.textAlign = 'left';
        drawCanvasMath(ctx, `Turnoff ($${iso.turnoff.massSolar.toFixed(2)}\\,M_\\odot$)`, tx + 10, ty - 6);
      }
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
          if (isCompact) { lx = sx + 8; ly = sy - 8; ctx.textAlign = 'left'; }
          else { lx = sx - 10; ly = sy - 10; ctx.textAlign = 'right'; }
        }
        else if (star.id === 'sun') { lx = sx + 14; ly = sy - 12; ctx.textAlign = 'left'; }
        else if (star.id === 'proxima-centauri') {
          if (isCompact) { lx = sx - 8; ly = sy + 14; ctx.textAlign = 'right'; }
          else { lx = sx - 8; ly = sy - 12; ctx.textAlign = 'right'; }
        }
        else if (star.id === 'betelgeuse') ly = sy - 9;
        else if (star.id === 'antares') ly = sy + 13;
        ctx.fillText(star.nameEn, lx, ly);
      }

      labState.pointsCache.push({ star, x: sx, y: sy });
    }

    // 7) Live Active / Dragged Test Star Crosshair
    const curLum = luminositySolar(appState.radiusSolar, appState.tempK);
    const curPos = {
      tEffK: appState.tempK,
      luminositySolar: curLum,
      bvColor: bvFromTemp(appState.tempK),
      absMV: bolometricMagnitudeFromL(curLum) - bolometricCorrectionApprox(appState.tempK),
    };
    const cx = toX(curPos);
    const cy = toY(curPos);
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.strokeStyle = isNight ? '#ef4444' : (isLight ? '#b45309' : '#fbbf24');
    ctx.lineWidth = 2.2;
    ctx.stroke();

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
    const toggleFutureSunFn = () => {
      labState.showFutureSun = !labState.showFutureSun;
      if (labState.showFutureSun) {
        const st = SOLAR_EVOLUTION_STAGES[labState.futureSunIndex];
        if (st) setState({ tempK: st.tEffK, radiusSolar: st.radiusSolar });
      }
      render();
    };
    const toggleIsochroneFn = () => { labState.showIsochrone = !labState.showIsochrone; render(); };

    els.toggleRadii?.addEventListener('click', toggleRadiiFn);
    els.quickRadii?.addEventListener('click', toggleRadiiFn);
    els.toggleLumClass?.addEventListener('click', toggleLumClassFn);
    els.quickLumClass?.addEventListener('click', toggleLumClassFn);
    els.toggleMs?.addEventListener('click', toggleMsFn);
    els.quickMs?.addEventListener('click', toggleMsFn);
    els.futureSunToggle?.addEventListener('click', toggleFutureSunFn);
    els.quickFutureSun?.addEventListener('click', toggleFutureSunFn);
    els.futureSunSlider?.addEventListener('input', () => {
      labState.futureSunIndex = Number.parseInt(els.futureSunSlider.value, 10);
      const st = SOLAR_EVOLUTION_STAGES[labState.futureSunIndex];
      if (st) setState({ tempK: st.tEffK, radiusSolar: st.radiusSolar });
      render();
    });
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
  };
}
