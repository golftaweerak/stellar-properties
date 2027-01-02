/**
 * Lab 1: Blackbody, Wien Displacement & Planck Spectrum Explorer.
 */

import { CONSTANTS } from '../physics/constants.js?v=77';
import {
  UBV_BANDS,
  planckRadiance,
  planckFluxRatio,
  planckTempRatio,
  wienPeakNm,
  stefanBoltzmannFlux,
  relativeSurfaceFluxSolar,
  luminositySolar,
  samplePlanckSpectrum,
  blackbodyRgb,
  bvFromTemp,
} from '../physics/radiation.js?v=77';
import { getVisualMode, applyNightVisionCanvasFilter } from './star-visual.js?v=77';
import { renderInlineTex, renderRichMath, formatNumberTex, drawCanvasMath, formatSciCanvasTex } from '../math-render.js?v=77';

export function resizeCanvasHiDpi(canvas) {
  if (!canvas) return null;
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(rect.width * dpr);
  const h = Math.round(rect.height * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width: rect.width, height: rect.height };
}

function wavelengthToVisibleCss(lambdaNm, alpha = 0.25) {
  if (lambdaNm < 380 || lambdaNm > 750) return 'rgba(56, 189, 248, 0)';
  let r = 0;
  let g = 0;
  let b = 0;
  if (lambdaNm < 440) {
    r = -(lambdaNm - 440) / 60;
    b = 1;
  } else if (lambdaNm < 490) {
    g = (lambdaNm - 440) / 50;
    b = 1;
  } else if (lambdaNm < 510) {
    g = 1;
    b = -(lambdaNm - 510) / 20;
  } else if (lambdaNm < 580) {
    r = (lambdaNm - 510) / 70;
    g = 1;
  } else if (lambdaNm < 645) {
    r = 1;
    g = -(lambdaNm - 645) / 65;
  } else {
    r = 1;
  }
  return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${alpha})`;
}

function relLumRgb({ r, g, b }) {
  const toLin = (byte) => {
    const s = byte / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function formatFluxRatio(r) {
  if (!Number.isFinite(r)) return '∞';
  if (r >= 1000 || (r > 0 && r < 0.001)) return r.toExponential(2);
  return r.toFixed(3);
}

export function createBlackbodyLab({ getState, setState, onSubViewChange }) {
  const labState = {
    scale: 'linear', // 'linear' | 'log'
    showCompare: true,
    showStar3: false,
    showUbv: true,
    temp2K: CONSTANTS.T_EFF_SUN,
    radius2Solar: 1.0,
    temp3K: 3500,
    radius3Solar: 1.0,
    lam1Nm: 445,
    lam2Nm: 551,
    hoverLambda: null,
  };

  const els = {
    canvas: document.getElementById('planckCanvas'),
    hoverChip: document.getElementById('planckHoverChip'),
    scaleLinearBtn: document.getElementById('bbScaleLinearBtn'),
    scaleLogBtn: document.getElementById('bbScaleLogBtn'),
    compareToggle: document.getElementById('bbCompareToggle'),
    star3Toggle: document.getElementById('bbStar3Toggle'),
    ubvToggle: document.getElementById('bbUbvToggle'),
    temp2Slider: document.getElementById('bbTemp2Slider'),
    temp2Out: document.getElementById('bbTemp2Out'),
    radius2Slider: document.getElementById('bbRadius2LogSlider'),
    radius2Out: document.getElementById('bbRadius2Out'),
    temp3Slider: document.getElementById('bbTemp3Slider'),
    temp3Out: document.getElementById('bbTemp3Out'),
    radius3Slider: document.getElementById('bbRadius3LogSlider'),
    radius3Out: document.getElementById('bbRadius3Out'),
    star3SlidersWrap: document.getElementById('bbStar3SlidersWrap'),
    compareSlidersWrap: document.getElementById('bbCompareSlidersWrap'),
    lam1Input: document.getElementById('bbLam1Input'),
    lam2Input: document.getElementById('bbLam2Input'),
    ratioSameTOut: document.getElementById('bbRatioSameTOut'),
    ratioDualTOut: document.getElementById('bbRatioDualTOut'),
    bvOut: document.getElementById('bbBvOut'),
    previewStrip: document.querySelector('#planckPanel .bb-preview-strip'),
    orb1: document.getElementById('bbOrb1'),
    orb1Meta: document.getElementById('bbOrb1Meta'),
    orb1Bv: document.getElementById('bbOrb1Bv'),
    orb2Wrap: document.getElementById('bbOrb2Wrap'),
    orb2: document.getElementById('bbOrb2'),
    orb2Meta: document.getElementById('bbOrb2Meta'),
    orb2Bv: document.getElementById('bbOrb2Bv'),
    orb3Wrap: document.getElementById('bbOrb3Wrap'),
    orb3: document.getElementById('bbOrb3'),
    orb3Meta: document.getElementById('bbOrb3Meta'),
    orb3Bv: document.getElementById('bbOrb3Bv'),
  };

  function renderOrbItem(orbEl, metaEl, bvEl, labelPrefix, tempK, radiusSolar, nightColor, isNight) {
    if (!orbEl) return;
    const rgb = blackbodyRgb(tempK);
    const size = Math.max(16, Math.min(40, Math.round(24 + 5 * Math.log10(Math.max(0.01, radiusSolar)))));
    const c = isNight ? nightColor : rgb.hex;
    orbEl.style.width = `${size}px`;
    orbEl.style.height = `${size}px`;
    orbEl.style.background = `radial-gradient(circle at 35% 35%, #ffffff, ${c} 58%, rgba(0,0,0,0.2) 100%)`;
    orbEl.style.boxShadow = `0 0 ${Math.round(size * 0.68)}px ${c}`;
    const flux = stefanBoltzmannFlux(tempK);
    const fluxRatio = relativeSurfaceFluxSolar(tempK);
    const lumSol = luminositySolar(radiusSolar, tempK);
    if (metaEl) {
      renderRichMath(
        metaEl,
        `${labelPrefix}: $${Math.round(tempK).toLocaleString('en-US')}\\ \\mathrm{K}$ • $${formatNumberTex(radiusSolar, 'R_\\odot', 3)}$ • $\\lambda_{\\max} = ${wienPeakNm(tempK).toFixed(0)}\\ \\mathrm{nm}$ • $L = ${formatNumberTex(lumSol, 'L_\\odot', 3)}$ • $F = ${formatNumberTex(flux, '\\mathrm{W/m}^2', 2)}$ ($${formatNumberTex(fluxRatio, 'F_\\odot', 2)}$)`,
      );
    }
    if (bvEl) {
      renderInlineTex(bvEl, String.raw`B - V \approx ${bvFromTemp(tempK).toFixed(2)}\ \mathrm{mag}`);
    }
  }

  function updateOrbPreviews() {
    const appState = getState();
    const isNight = appState.nightVision;
    const useXYZ = labState.showStar3;

    renderOrbItem(
      els.orb1,
      els.orb1Meta,
      els.orb1Bv,
      useXYZ ? 'ดาว X ($T_1$)' : 'ดาวหลัก ($T_1$)',
      appState.tempK,
      appState.radiusSolar,
      '#ff5252',
      isNight,
    );

    if (els.orb2Wrap) {
      els.orb2Wrap.hidden = !labState.showCompare;
    }
    if (labState.showCompare) {
      renderOrbItem(
        els.orb2,
        els.orb2Meta,
        els.orb2Bv,
        useXYZ ? 'ดาว Y ($T_2$)' : 'ดาวเทียบ ($T_2$)',
        labState.temp2K,
        labState.radius2Solar,
        '#ff8a65',
        isNight,
      );
    }

    if (els.previewStrip) {
      els.previewStrip.classList.toggle('is-triple', Boolean(labState.showCompare && labState.showStar3));
    }
    if (els.orb3Wrap) {
      els.orb3Wrap.hidden = !(labState.showCompare && labState.showStar3);
    }
    if (labState.showCompare && labState.showStar3) {
      renderOrbItem(
        els.orb3,
        els.orb3Meta,
        els.orb3Bv,
        'ดาว Z ($T_3$)',
        labState.temp3K,
        labState.radius3Solar,
        '#fb7185',
        isNight,
      );
    }
  }

  function updateControlsReadouts() {
    const appState = getState();
    if (els.scaleLinearBtn) els.scaleLinearBtn.setAttribute('aria-pressed', String(labState.scale === 'linear'));
    if (els.scaleLogBtn) els.scaleLogBtn.setAttribute('aria-pressed', String(labState.scale === 'log'));
    if (els.compareToggle) els.compareToggle.setAttribute('aria-pressed', String(labState.showCompare));
    if (els.star3Toggle) els.star3Toggle.setAttribute('aria-pressed', String(labState.showStar3));
    if (els.ubvToggle) els.ubvToggle.setAttribute('aria-pressed', String(labState.showUbv));
    if (els.compareSlidersWrap) els.compareSlidersWrap.hidden = false;
    if (els.star3SlidersWrap) els.star3SlidersWrap.hidden = !(labState.showCompare && labState.showStar3);
    const bbAdv = document.getElementById('bbAdvancedDetails');
    if (bbAdv) {
      const n = labState.showCompare ? (labState.showStar3 ? 4 : 3) : 2;
      const lbl = bbAdv.querySelector('.sp-adv-label');
      if (lbl) lbl.textContent = `+ ปัจจัยเพิ่มเติม (${n}) • รัศมี & ช่วงคลื่นอัตราส่วน`;
      let changed = 0;
      if (labState.showCompare && Math.abs(labState.radius2Solar - 1.0) > 0.02) changed += 1;
      if (labState.showCompare && labState.showStar3 && Math.abs(labState.radius3Solar - 1.0) > 0.02) changed += 1;
      if (Math.abs(labState.lam1Nm - 445) > 0.5) changed += 1;
      if (Math.abs(labState.lam2Nm - 551) > 0.5) changed += 1;
      const badge = bbAdv.querySelector('.sp-adv-badge');
      if (badge) { badge.hidden = changed === 0; badge.textContent = `ปรับแล้ว ${changed}`; }
    }

    renderInlineTex(els.temp2Out, `${Math.round(labState.temp2K).toLocaleString('en-US')}\\ \\mathrm{K}`);
    renderInlineTex(els.radius2Out, formatNumberTex(labState.radius2Solar, 'R_\\odot', 3));
    if (els.temp3Out) renderInlineTex(els.temp3Out, `${Math.round(labState.temp3K).toLocaleString('en-US')}\\ \\mathrm{K}`);
    if (els.radius3Out) renderInlineTex(els.radius3Out, formatNumberTex(labState.radius3Solar, 'R_\\odot', 3));

    const lam1 = Math.max(100, Math.min(2400, labState.lam1Nm));
    const lam2 = Math.max(100, Math.min(2400, labState.lam2Nm));
    renderInlineTex(els.ratioSameTOut, `${formatFluxRatio(planckFluxRatio(lam1, lam2, appState.tempK))}\\times`);
    renderInlineTex(els.ratioDualTOut, `${formatFluxRatio(planckTempRatio(lam1, appState.tempK, labState.temp2K))}\\times`);
    const bv = bvFromTemp(appState.tempK);
    renderInlineTex(els.bvOut, `${bv >= 0 ? '+' : ''}${bv.toFixed(2)}\\ \\mathrm{mag}`);
  }

  function renderCanvas() {
    const appState = getState();
    if (appState.view !== 'planck') return;
    const sized = resizeCanvasHiDpi(els.canvas);
    if (!sized) return;
    const { ctx, width, height } = sized;

    const isCompact = width < 480;
    const pad = { top: isCompact ? 54 : 46, right: isCompact ? 16 : 24, bottom: 58, left: 74 };
    const plotW = Math.max(120, width - pad.left - pad.right);
    const plotH = Math.max(120, height - pad.top - pad.bottom);
    const minNm = 100;
    const maxNm = 2400;

    ctx.clearRect(0, 0, width, height);

    const visualMode = getVisualMode();
    const isNight = visualMode === 'night-vision';
    const isLight = visualMode === 'light';
    if (isNight || isLight) {
      ctx.fillStyle = isNight ? '#060000' : '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }
    const rgb1 = blackbodyRgb(appState.tempK);
    const rgb2 = blackbodyRgb(labState.temp2K);
    const curve1Stroke = isNight ? '#ef4444' : (isLight && relLumRgb(rgb1) > 0.42 ? '#0369a1' : rgb1.hex);
    const curve2Stroke = isNight ? 'rgba(220, 38, 38, 0.72)' : (isLight ? 'rgba(180, 83, 9, 0.85)' : 'rgba(251, 191, 36, 0.80)');
    const curve3Stroke = isNight ? '#fb7185' : (isLight ? '#be123c' : '#f43f5e');
    const gridStroke = isNight ? 'rgba(220, 38, 38, 0.22)' : (isLight ? 'rgba(15, 23, 42, 0.12)' : 'rgba(148, 163, 184, 0.14)');
    const labelColor = isNight ? '#dc2626' : (isLight ? '#334155' : '#94a3b8');

    const toX = (nm) => pad.left + ((nm - minNm) / (maxNm - minNm)) * plotW;

    // Visible rainbow strip (380 - 750 nm)
    if (!isNight) {
      const xVisStart = toX(380);
      const xVisEnd = toX(750);
      const visGrad = ctx.createLinearGradient(xVisStart, 0, xVisEnd, 0);
      visGrad.addColorStop(0.0, wavelengthToVisibleCss(390, 0.28));
      visGrad.addColorStop(0.25, wavelengthToVisibleCss(470, 0.30));
      visGrad.addColorStop(0.5, wavelengthToVisibleCss(535, 0.30));
      visGrad.addColorStop(0.75, wavelengthToVisibleCss(600, 0.30));
      visGrad.addColorStop(1.0, wavelengthToVisibleCss(700, 0.26));
      ctx.fillStyle = visGrad;
      ctx.fillRect(xVisStart, pad.top, xVisEnd - xVisStart, plotH);
    } else {
      ctx.fillStyle = 'rgba(255, 82, 82, 0.08)';
      ctx.fillRect(toX(380), pad.top, toX(750) - toX(380), plotH);
    }

    // U, B, V filter passbands overlay
    if (labState.showUbv) {
      for (const key of ['U', 'B', 'V']) {
        const band = UBV_BANDS[key];
        const x1 = toX(Math.max(minNm, band.centerNm - band.fwhmNm / 2));
        const x2 = toX(Math.min(maxNm, band.centerNm + band.fwhmNm / 2));
        ctx.fillStyle = isNight ? 'rgba(255, 82, 82, 0.10)' : `${band.color}22`;
        ctx.fillRect(x1, pad.top, x2 - x1, plotH);
        ctx.strokeStyle = isNight ? 'rgba(255, 138, 101, 0.45)' : `${band.color}99`;
        ctx.lineWidth = 1;
        ctx.strokeRect(x1, pad.top, x2 - x1, plotH);
        ctx.font = '700 10px "JetBrains Mono", "Sarabun", "Kanit", monospace, sans-serif';
        ctx.fillStyle = isNight ? '#ff8a65' : band.color;
        ctx.textAlign = 'center';
        ctx.fillText(band.label, (x1 + x2) / 2, pad.top + 13);
      }
    }

    const spec1 = samplePlanckSpectrum(appState.tempK, minNm, maxNm, 220);
    const spec2 = labState.showCompare ? samplePlanckSpectrum(labState.temp2K, minNm, maxNm, 220) : null;
    const spec3 = (labState.showCompare && labState.showStar3) ? samplePlanckSpectrum(labState.temp3K, minNm, maxNm, 220) : null;

    const peakMax = Math.max(
      spec1.peakRadiance,
      spec2 ? spec2.peakRadiance : 0,
      spec3 ? spec3.peakRadiance : 0,
      1e11,
    );

    const isLog = labState.scale === 'log';
    const logMax = Math.log10(peakMax * 1.4);
    const logMin = logMax - 4.0;
    const linearMax = peakMax * 1.14;

    const toY = (rad) => {
      if (isLog) {
        const l = Math.log10(Math.max(1e-30, rad));
        const norm = (l - logMin) / (logMax - logMin);
        return pad.top + plotH - Math.max(0, Math.min(1, norm)) * plotH;
      }
      const norm = rad / linearMax;
      return pad.top + plotH - Math.max(0, Math.min(1.04, norm)) * plotH;
    };

    // Grid & Y-axis ticks
    ctx.strokeStyle = gridStroke;
    ctx.lineWidth = 1;
    ctx.font = '11px "JetBrains Mono", "Sarabun", "Kanit", monospace, sans-serif';
    ctx.fillStyle = labelColor;

    for (let i = 0; i <= 4; i += 1) {
      const frac = i / 4;
      const y = pad.top + plotH * (1 - frac);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
      ctx.textAlign = 'right';
      if (isLog) {
        const expVal = logMin + frac * (logMax - logMin);
        drawCanvasMath(ctx, `$10^{${expVal.toFixed(1)}}$`, pad.left - 8, y + 4);
      } else {
        const tickStr = frac === 0 ? '0' : `$${formatSciCanvasTex(linearMax * frac, 1)}$`;
        drawCanvasMath(ctx, tickStr, pad.left - 8, y + 4);
      }
    }

    const xTicks = [100, 380, 750, 1000, 1500, 2000, 2400];
    let lastRow0Right = -Infinity;
    let lastRow1Right = -Infinity;
    for (const tickNm of xTicks) {
      const x = toX(tickNm);
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + plotH);
      ctx.stroke();

      const lbl = `${tickNm}`;
      const halfW = ctx.measureText(lbl).width * 0.5 + 4;
      let row = 0;
      if (x - halfW < lastRow0Right + 6) {
        if (x - halfW < lastRow1Right + 6) row = 2;
        else row = 1;
      }
      const tickY = row === 0
        ? pad.top + plotH + 15
        : (row === 1 ? pad.top + plotH + 29 : pad.top + plotH + 41);
      if (row === 0) lastRow0Right = x + halfW;
      else if (row === 1) lastRow1Right = x + halfW;

      if (row > 0) {
        ctx.save();
        ctx.strokeStyle = gridStroke;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, pad.top + plotH);
        ctx.lineTo(x, tickY - 10);
        ctx.stroke();
        ctx.restore();
      }
      ctx.textAlign = 'center';
      ctx.fillText(lbl, x, tickY);
    }

    // Axis captions
    ctx.fillStyle = labelColor;
    ctx.font = isCompact ? '11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif' : '12px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
    ctx.textAlign = 'center';
    const xCaption = isCompact
      ? '$\\lambda$ (nm) • UV (<380) | แสงขาว (380–750) | IR'
      : 'ความยาวคลื่น $\\lambda$ (nm) • UV (<380) | แสงขาว (380–750) | IR (>750)';
    drawCanvasMath(ctx, xCaption, pad.left + plotW / 2, height - 6);

    ctx.save();
    ctx.translate(13, pad.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    drawCanvasMath(
      ctx,
      isLog
        ? '$\\log B_\\lambda$ ($\\mathrm{W\\,sr^{-1}\\,m^{-3}}$)'
        : 'ความเข้ม $B_\\lambda$ ($\\mathrm{W\\,sr^{-1}\\,m^{-3}}$)',
      0,
      0,
    );
    ctx.restore();

    // Comparison Star 2 dashed curve
    if (spec2) {
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = curve2Stroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      spec2.points.forEach((pt, idx) => {
        const x = toX(pt.lambdaNm);
        const y = toY(pt.radiance);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Comparison Star 3 dash-dot curve
    if (spec3) {
      ctx.save();
      ctx.setLineDash([9, 4, 2, 4]);
      ctx.strokeStyle = curve3Stroke;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      spec3.points.forEach((pt, idx) => {
        const x = toX(pt.lambdaNm);
        const y = toY(pt.radiance);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Active Star 1 Planck curve + gradient fill
    ctx.beginPath();
    spec1.points.forEach((pt, idx) => {
      const x = toX(pt.lambdaNm);
      const y = toY(pt.radiance);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = curve1Stroke;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    ctx.lineTo(toX(maxNm), pad.top + plotH);
    ctx.lineTo(toX(minNm), pad.top + plotH);
    ctx.closePath();
    ctx.fillStyle = isNight
      ? 'rgba(255, 82, 82, 0.14)'
      : `rgba(${rgb1.r}, ${rgb1.g}, ${rgb1.b}, 0.18)`;
    ctx.fill();

    // Halo peak labels (X, Y, Z) when 3-star comparison is active
    const placedLabels = [];
    if (spec3) {
      const drawHaloPeak = (spec, lbl, tempK, color) => {
        const offLeft = spec.peakNm < minNm;
        const offRight = spec.peakNm > maxNm;
        const clampedNm = offLeft ? minNm : (offRight ? maxNm : spec.peakNm);
        const yRad = (offLeft || offRight) ? planckRadiance(clampedNm, tempK) : spec.peakRadiance;
        const text = offLeft ? `← ${lbl}` : (offRight ? `${lbl} →` : lbl);
        let px = offLeft ? pad.left + 8 : (offRight ? pad.left + plotW - 8 : toX(clampedNm));
        let py = Math.max(pad.top + (labState.showUbv ? 28 : 18), toY(yRad) - 10);
        // Stagger away from previously placed labels
        for (const prev of placedLabels) {
          if (Math.abs(px - prev.x) < 28 && Math.abs(py - prev.y) < 16) {
            py = Math.max(pad.top + 16, py - 16);
          }
        }
        // Avoid overlapping Wien peak lambda_max text
        if (spec1.peakNm >= minNm && spec1.peakNm <= maxNm && lbl !== 'X') {
          const wx = toX(spec1.peakNm);
          const wy = Math.max(pad.top + 16, toY(spec1.peakRadiance) - 8);
          if (Math.abs(px - wx) < 44 && Math.abs(py - wy) < 18) {
            py = Math.min(pad.top + plotH - 12, py + 20);
          }
        }
        placedLabels.push({ x: px, y: py });
        ctx.save();
        ctx.font = '700 12px "Sarabun", "Kanit", sans-serif';
        ctx.textAlign = offLeft ? 'left' : (offRight ? 'right' : 'center');
        ctx.lineWidth = 3.4;
        ctx.strokeStyle = isNight ? '#060000' : (isLight ? '#ffffff' : 'rgba(6, 10, 22, 0.92)');
        ctx.strokeText(text, px, py);
        ctx.fillStyle = color;
        ctx.fillText(text, px, py);
        ctx.restore();
      };
      drawHaloPeak(spec1, 'X', appState.tempK, curve1Stroke);
      if (spec2) drawHaloPeak(spec2, 'Y', labState.temp2K, curve2Stroke);
      drawHaloPeak(spec3, 'Z', labState.temp3K, curve3Stroke);
    }

    // Wien Peak marker for Star 1
    if (spec1.peakNm >= minNm && spec1.peakNm <= maxNm) {
      const wienColor = isNight ? '#ff8a65' : (isLight ? '#0369a1' : '#38bdf8');
      const px = toX(spec1.peakNm);
      const py = toY(spec1.peakRadiance);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = wienColor;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, pad.top + plotH);
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fillStyle = wienColor;
      ctx.fill();

      ctx.save();
      ctx.fillStyle = wienColor;
      ctx.font = '600 11px "JetBrains Mono", "Sarabun", "Kanit", monospace, sans-serif';
      ctx.textAlign = px > pad.left + plotW * 0.7 ? 'right' : 'left';
      const offset = px > pad.left + plotW * 0.7 ? -8 : 8;
      const wienY = Math.max(pad.top + (labState.showUbv ? 28 : 16), py - 8);
      drawCanvasMath(ctx, `$\\lambda_{\\mathrm{max}} = ${spec1.peakNm.toFixed(1)}$ nm`, px + offset, wienY);
      ctx.restore();
    }

    // Hover crosshair & chip readout
    if (labState.hoverLambda !== null) {
      const lam = Math.min(maxNm, Math.max(minNm, labState.hoverLambda));
      const hx = toX(lam);
      const rad1 = planckRadiance(lam, appState.tempK);
      const hy1 = toY(rad1);

      ctx.strokeStyle = isNight ? 'rgba(220, 38, 38, 0.5)' : (isLight ? 'rgba(15, 23, 42, 0.35)' : 'rgba(255, 255, 255, 0.45)');
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hx, pad.top);
      ctx.lineTo(hx, pad.top + plotH);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(hx, hy1, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = isNight ? '#fca5a5' : (isLight ? '#b45309' : '#fbbf24');
      ctx.fill();

      if (labState.showCompare && labState.showStar3) {
        const rad2 = planckRadiance(lam, labState.temp2K);
        const rad3 = planckRadiance(lam, labState.temp3K);
        if (els.hoverChip) {
          renderRichMath(
            els.hoverChip,
            `$\\lambda = ${lam.toFixed(0)}\\ \\mathrm{nm}$ • $B_1 = ${formatNumberTex(rad1, '', 2)}$ • $B_2 = ${formatNumberTex(rad2, '', 2)}$ • $B_3 = ${formatNumberTex(rad3, '', 2)}$`,
          );
        }
      } else if (labState.showCompare) {
        const rad2 = planckRadiance(lam, labState.temp2K);
        if (els.hoverChip) {
          renderRichMath(
            els.hoverChip,
            `$\\lambda = ${lam.toFixed(0)}\\ \\mathrm{nm}$ • $B_1 = ${formatNumberTex(rad1, '', 2)}$ • $B_2 = ${formatNumberTex(rad2, '', 2)}$`,
          );
        }
      } else if (els.hoverChip) {
        renderRichMath(
          els.hoverChip,
          `$\\lambda = ${lam.toFixed(0)}\\ \\mathrm{nm}$ • $B_\\lambda = ${formatNumberTex(rad1, '\\mathrm{W\\,sr^{-1}\\,m^{-3}}', 2)}$`,
        );
      }
    } else if (els.hoverChip) {
      const chipText = labState.showCompare && labState.showStar3
        ? `$X: ${Math.round(appState.tempK).toLocaleString('en-US')}\\ \\mathrm{K}$ • $Y: ${Math.round(labState.temp2K).toLocaleString('en-US')}\\ \\mathrm{K}$ • $Z: ${Math.round(labState.temp3K).toLocaleString('en-US')}\\ \\mathrm{K}$`
        : labState.showCompare
          ? `$T_1 = ${Math.round(appState.tempK).toLocaleString('en-US')}\\ \\mathrm{K}$ vs เส้นประ $T_2 = ${Math.round(labState.temp2K).toLocaleString('en-US')}\\ \\mathrm{K}$`
          : `$T_1 = ${Math.round(appState.tempK).toLocaleString('en-US')}\\ \\mathrm{K}$ • ${isLog ? 'สเกล Log' : 'สเกลเชิงเส้น'}`;
      renderRichMath(els.hoverChip, chipText);
    }
    // Color-matched inline series legend strip above the Planck plot
    const legendItems = [
      { label: spec3 ? 'X (T₁)' : 'ดาวหลัก (T₁)', color: curve1Stroke, dash: null },
      ...(spec2 ? [{ label: spec3 ? 'Y (T₂)' : 'ดาวเทียบ (T₂)', color: curve2Stroke, dash: [5, 3] }] : []),
      ...(spec3 ? [{ label: 'Z (T₃)', color: curve3Stroke, dash: [7, 3, 2, 3] }] : []),
      { label: 'λmax', color: isNight ? '#ff8a65' : (isLight ? '#0369a1' : '#38bdf8'), dash: [3, 3] },
    ];
    ctx.save();
    ctx.font = '600 10.5px "Sarabun", "Kanit", sans-serif';
    ctx.textBaseline = 'middle';
    const lGap = 14;
    const lWidths = legendItems.map((it) => 15 + ctx.measureText(it.label).width);
    const lTotal = lWidths.reduce((a, b) => a + b, 0) + lGap * (legendItems.length - 1);
    let lxCur = pad.left + Math.max(0, (plotW - lTotal) * 0.5);
    const lyCur = Math.max(12, pad.top - 14);
    legendItems.forEach((it, idx) => {
      ctx.save();
      if (it.dash) ctx.setLineDash(it.dash);
      ctx.strokeStyle = it.color;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(lxCur, lyCur);
      ctx.lineTo(lxCur + 11, lyCur);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = it.color;
      ctx.textAlign = 'left';
      ctx.fillText(it.label, lxCur + 15, lyCur);
      lxCur += lWidths[idx] + lGap;
    });
    ctx.restore();

    if (isNight) {
      applyNightVisionCanvasFilter(ctx, els.canvas);
    }
  }

  function render() {
    updateControlsReadouts();
    updateOrbPreviews();
    renderCanvas();
  }

  function bindEvents() {
    els.scaleLinearBtn?.addEventListener('click', () => {
      labState.scale = 'linear';
      render();
    });
    els.scaleLogBtn?.addEventListener('click', () => {
      labState.scale = 'log';
      render();
    });
    els.compareToggle?.addEventListener('click', () => {
      labState.showCompare = !labState.showCompare;
      if (!labState.showCompare) labState.showStar3 = false;
      render();
      onSubViewChange?.();
    });
    els.star3Toggle?.addEventListener('click', () => {
      labState.showStar3 = !labState.showStar3;
      if (labState.showStar3) {
        labState.showCompare = true;
        const appState = getState();
        if (Math.abs(labState.temp2K - appState.tempK) < 400) {
          labState.temp2K = appState.tempK < 7500 ? 9500 : 5772;
          if (els.temp2Slider) els.temp2Slider.value = String(Math.round(labState.temp2K));
        }
        if (Math.abs(labState.temp3K - appState.tempK) < 400 || Math.abs(labState.temp3K - labState.temp2K) < 400) {
          labState.temp3K = 3500;
          if (els.temp3Slider) els.temp3Slider.value = String(Math.round(labState.temp3K));
        }
      }
      render();
      onSubViewChange?.();
    });
    els.ubvToggle?.addEventListener('click', () => {
      labState.showUbv = !labState.showUbv;
      render();
    });
    els.temp2Slider?.addEventListener('input', () => {
      labState.temp2K = Number.parseFloat(els.temp2Slider.value);
      render();
    });
    els.radius2Slider?.addEventListener('input', () => {
      labState.radius2Solar = 10 ** Number.parseFloat(els.radius2Slider.value);
      render();
    });
    els.temp3Slider?.addEventListener('input', () => {
      labState.temp3K = Number.parseFloat(els.temp3Slider.value);
      render();
    });
    els.radius3Slider?.addEventListener('input', () => {
      labState.radius3Solar = 10 ** Number.parseFloat(els.radius3Slider.value);
      render();
    });
    els.lam1Input?.addEventListener('input', () => {
      const v = Number.parseFloat(els.lam1Input.value);
      if (Number.isFinite(v) && v >= 100 && v <= 2400) {
        labState.lam1Nm = v;
        render();
      }
    });
    els.lam2Input?.addEventListener('input', () => {
      const v = Number.parseFloat(els.lam2Input.value);
      if (Number.isFinite(v) && v >= 100 && v <= 2400) {
        labState.lam2Nm = v;
        render();
      }
    });

    els.canvas?.addEventListener('pointermove', (e) => {
      const rect = els.canvas.getBoundingClientRect();
      const isCompact = rect.width < 480;
      const padLeft = 74;
      const padRight = isCompact ? 16 : 24;
      const plotW = Math.max(120, rect.width - padLeft - padRight);
      const relX = (e.clientX - rect.left - padLeft) / plotW;
      labState.hoverLambda = relX >= 0 && relX <= 1 ? 100 + relX * 2300 : null;
      renderCanvas();
    });

    els.canvas?.addEventListener('pointerleave', () => {
      labState.hoverLambda = null;
      renderCanvas();
    });

    // Expose T1 direct preset hook if user tweaks star 1 elsewhere
    void setState;
  }

  bindEvents();

  return {
    render,
    handleResize: renderCanvas,
    setStar2Preset(tempK, radiusSolar) {
      labState.temp2K = tempK;
      labState.radius2Solar = radiusSolar;
      if (els.temp2Slider) els.temp2Slider.value = String(Math.round(tempK));
      if (els.radius2Slider) els.radius2Slider.value = Math.log10(Math.min(500, Math.max(0.01, radiusSolar))).toFixed(3);
      render();
    },
    setComparisonStars({ count = 2, temp2K = null, temp3K = null } = {}) {
      if (count >= 3) {
        labState.showCompare = true;
        labState.showStar3 = true;
      } else if (count === 2) {
        labState.showCompare = true;
        labState.showStar3 = false;
      } else {
        labState.showCompare = false;
        labState.showStar3 = false;
      }
      if (Number.isFinite(temp2K) && temp2K >= 2000 && temp2K <= 40000) {
        labState.temp2K = temp2K;
        if (els.temp2Slider) els.temp2Slider.value = String(Math.round(temp2K));
      }
      if (Number.isFinite(temp3K) && temp3K >= 2000 && temp3K <= 40000) {
        labState.temp3K = temp3K;
        if (els.temp3Slider) els.temp3Slider.value = String(Math.round(temp3K));
      }
      render();
    },
    getComparisonState() {
      return {
        showCompare: labState.showCompare,
        showStar3: labState.showStar3,
        temp2K: labState.temp2K,
        temp3K: labState.temp3K,
      };
    },
  };
}
