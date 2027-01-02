/**
 * Lab 3: Distance, Parallax, Interstellar Dust Reddening, Mass–Luminosity
 * & Planetary Equilibrium Temperature (openly accessible, no tier gating).
 */

import { CONSTANTS } from '../physics/constants.js?v=77';
import {
  blackbodyRgb,
  bvFromTemp,
  luminositySolar,
} from '../physics/radiation.js?v=77';
import {
  distanceFromParallax,
  parallaxFromDistance,
  pcToLy,
  pogsonFluxRatio,
  extinctionAV,
  distanceModulus,
  apparentMagnitude,
  bolometricMagnitudeFromL,
  naiveDistanceWithoutExtinction,
  extinctionDistanceErrorPercent,
} from '../physics/photometry.js?v=77';
import {
  massLuminositySolar,
  mainSequenceLifetimeGyr,
  planetaryEquilibriumTemp,
  habitableZoneAU,
  binaryTotalMassSolar,
  binaryIndividualMasses,
} from '../physics/evolution.js?v=77';
import { resizeCanvasHiDpi } from './blackbody-lab.js?v=77';
import { getVisualMode, applyNightVisionCanvasFilter } from './star-visual.js?v=77';
import { renderInlineTex, formatNumberTex, drawCanvasMath, formatSciCanvasTex } from '../math-render.js?v=77';

function formatSci(value, digits = 3) {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs === 0) return '0';
  if (abs >= 1e-2 && abs < 1e4) {
    return value.toLocaleString('en-US', { maximumSignificantDigits: digits + 1 });
  }
  return value.toExponential(digits - 1);
}

function formatCompact(value) {
  if (!Number.isFinite(value)) return '—';
  if (value >= 1000 || (value > 0 && value < 0.01)) return value.toExponential(2);
  if (value >= 10) return value.toFixed(1);
  return value.toFixed(2);
}

export function createPhotometryBinaryLab({ getState, setState }) {
  let syncingFromApp = false;
  const els = {
    dustCanvas: document.getElementById('dustParallaxCanvas'),
    absMag: document.getElementById('labAbsMag'),
    distPc: document.getElementById('labDistPc'),
    parallaxInput: document.getElementById('labParallaxInput'),
    ebv: document.getElementById('labEbv'),
    rv: document.getElementById('labRv'),
    outDistLy: document.getElementById('labOutDistLy'),
    outAv: document.getElementById('labOutAv'),
    outMod: document.getElementById('labOutMod'),
    outAppMag: document.getElementById('labOutAppMag'),
    outVegaRatio: document.getElementById('labOutVegaRatio'),
    outNaiveDist: document.getElementById('labOutNaiveDist'),

    massSolar: document.getElementById('labMassSolar'),
    bc: document.getElementById('labBc'),
    outLms: document.getElementById('labOutLms'),
    outTau: document.getElementById('labOutTau'),
    outMbol: document.getElementById('labOutMbol'),
    outEstMv: document.getElementById('labOutEstMv'),

    planetAu: document.getElementById('labPlanetAu'),
    albedo: document.getElementById('labAlbedo'),
    outTeq: document.getElementById('labOutTeq'),
    outHz: document.getElementById('labOutHz'),
    outHzStatus: document.getElementById('labOutHzStatus'),

    binA: document.getElementById('labBinA'),
    binP: document.getElementById('labBinP'),
    binV1: document.getElementById('labBinV1'),
    binV2: document.getElementById('labBinV2'),
    outBinMtot: document.getElementById('labOutBinMtot'),
    outBinM1: document.getElementById('labOutBinM1'),
    outBinM2: document.getElementById('labOutBinM2'),
  };

  function getPhotometryValues() {
    const mAbs = Number.parseFloat(els.absMag?.value ?? '4.83');
    const dPc = Number.parseFloat(els.distPc?.value ?? '10');
    const ebv = Math.max(0, Number.parseFloat(els.ebv?.value ?? '0'));
    const rV = Math.max(1, Number.parseFloat(els.rv?.value ?? '3.1') || CONSTANTS.R_V_DEFAULT);
    if (!Number.isFinite(mAbs) || !Number.isFinite(dPc) || dPc <= 0) return null;

    const av = extinctionAV(ebv, rV);
    const mod = distanceModulus(dPc, av);
    const appM = apparentMagnitude(mAbs, dPc, av);
    const dNaive = naiveDistanceWithoutExtinction(appM, mAbs);
    const errPct = extinctionDistanceErrorPercent(av);
    const pArcsec = parallaxFromDistance(dPc);
    const dLy = pcToLy(dPc);
    const ratioVega = pogsonFluxRatio(appM, 0.03);
    return { mAbs, dPc, pArcsec, dLy, ebv, rV, av, mod, appM, dNaive, errPct, ratioVega };
  }

  function drawParallaxDustCanvas() {
    const appState = getState();
    if (appState.view !== 'lab') return;
    const sized = resizeCanvasHiDpi(els.dustCanvas);
    if (!sized) return;
    const { ctx, width, height } = sized;
    const vals = getPhotometryValues();
    if (!vals) return;

    ctx.clearRect(0, 0, width, height);
    const visualMode = getVisualMode();
    const isNight = visualMode === 'night-vision';
    const isLight = visualMode === 'light';
    if (isNight || isLight) {
      ctx.fillStyle = isNight ? '#060000' : '#0f172a';
      ctx.fillRect(0, 0, width, height);
    }
    const labelColor = isNight ? '#fca5a5' : '#cbd5e1';
    const accent = isNight ? '#ef4444' : '#38bdf8';

    // Upper band: Parallax Geometry
    const geoY = 30;
    const sunX = 48;
    const starX = width - 48;

    ctx.strokeStyle = isNight ? 'rgba(255, 82, 82, 0.45)' : 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sunX, geoY - 16);
    ctx.lineTo(sunX, geoY + 16);
    ctx.moveTo(sunX, geoY - 16);
    ctx.lineTo(starX, geoY);
    ctx.lineTo(sunX, geoY + 16);
    ctx.stroke();

    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(sunX, geoY);
    ctx.lineTo(starX, geoY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(sunX, geoY, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = isNight ? '#ff8a65' : '#fbbf24';
    ctx.fill();
    for (const ey of [geoY - 16, geoY + 16]) {
      ctx.beginPath();
      ctx.arc(sunX, ey, 3, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
    }

    ctx.font = '11px "JetBrains Mono", "Sarabun", "Kanit", monospace, sans-serif';
    ctx.fillStyle = labelColor;
    ctx.textAlign = 'left';
    ctx.fillText('1 AU', sunX + 8, geoY - 8);
    ctx.textAlign = 'center';
    drawCanvasMath(
      ctx,
      `$d = ${formatSciCanvasTex(vals.dPc, 2)}$ pc ($${formatSciCanvasTex(vals.dLy, 2)}$ ly) • $p = ${formatSciCanvasTex(vals.pArcsec, 2)}\\prime\\prime$`,
      width / 2,
      geoY + 28,
    );

    // Lower band: Intrinsic Star -> Dust Slab -> Observed Star
    const beamY = Math.max(120, height * 0.67);
    const srcX = 56;
    const obsX = width - 56;

    const slabX = width * 0.42;
    const slabW = Math.max(46, width * 0.18);
    const opacity = Math.min(0.88, 0.12 + vals.av * 0.20);
    const grad = ctx.createLinearGradient(slabX, 0, slabX + slabW, 0);
    grad.addColorStop(0, 'rgba(180, 83, 9, 0)');
    grad.addColorStop(0.5, isNight ? `rgba(255, 82, 82, ${opacity})` : `rgba(217, 119, 6, ${opacity})`);
    grad.addColorStop(1, 'rgba(180, 83, 9, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(slabX, beamY - 24, slabW, 48);

    ctx.font = '11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
    ctx.fillStyle = isNight ? '#ff8a65' : '#fbbf24';
    ctx.textAlign = 'center';
    drawCanvasMath(ctx, `ม่านฝุ่น $A_V = ${vals.av.toFixed(2)}$ mag`, slabX + slabW / 2, beamY - 29);

    ctx.strokeStyle = isNight ? 'rgba(255, 82, 82, 0.5)' : 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(srcX + 20, beamY);
    ctx.lineTo(obsX - 22, beamY);
    ctx.stroke();

    const rgbInt = blackbodyRgb(appState.tempK);
    const bv0 = bvFromTemp(appState.tempK);
    ctx.beginPath();
    ctx.arc(srcX, beamY, 15, 0, Math.PI * 2);
    ctx.fillStyle = isNight ? '#ff6b6b' : rgbInt.hex;
    ctx.fill();
    ctx.font = '11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
    ctx.fillStyle = labelColor;
    drawCanvasMath(ctx, `$M_V = ${vals.mAbs.toFixed(1)}$`, srcX, beamY + 24);

    const redR = Math.min(255, rgbInt.r + Math.round(vals.ebv * 65));
    const redG = Math.max(70, rgbInt.g - Math.round(vals.ebv * 55));
    const redB = Math.max(40, rgbInt.b - Math.round(vals.ebv * 95));
    const obsColor = isNight ? '#ff5252' : `rgb(${redR}, ${redG}, ${redB})`;
    const obsRadius = Math.max(7, 15 - Math.min(8, vals.av * 1.8));
    ctx.beginPath();
    ctx.arc(obsX, beamY, obsRadius, 0, Math.PI * 2);
    ctx.fillStyle = obsColor;
    ctx.fill();
    ctx.fillStyle = labelColor;
    drawCanvasMath(ctx, `$m_V = ${vals.appM.toFixed(2)}$`, obsX, beamY + 24);
    ctx.font = '10px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
    drawCanvasMath(
      ctx,
      `$(B - V)_0 = ${bv0.toFixed(2)} \\to ${(bv0 + vals.ebv).toFixed(2)}$ (+${vals.errPct.toFixed(0)}% ระยะลวง)`,
      width / 2,
      beamY + 42,
    );
    if (isNight) {
      applyNightVisionCanvasFilter(ctx, els.dustCanvas);
    }
  }

  function updateNumericCards() {
    const appState = getState();
    const vals = getPhotometryValues();
    if (vals) {
      renderInlineTex(els.outDistLy, formatNumberTex(vals.dLy, '\\mathrm{ly}', 3));
      renderInlineTex(els.outAv, `${vals.av.toFixed(3)}\\ \\mathrm{mag}`);
      renderInlineTex(els.outMod, `${vals.mod.toFixed(3)}\\ \\mathrm{mag}`);
      renderInlineTex(els.outAppMag, `${vals.appM.toFixed(3)}\\ \\mathrm{mag}`);
      renderInlineTex(els.outVegaRatio, `${formatNumberTex(vals.ratioVega, '\\times', 3)}`);
      renderInlineTex(
        els.outNaiveDist,
        `${formatNumberTex(vals.dNaive, '\\mathrm{pc}', 4)}\\ (+${vals.errPct.toFixed(1)}\\%)`,
      );
      const hLD = document.getElementById('hudLabDist');
      const hLP = document.getElementById('hudLabParallax');
      const hLAv = document.getElementById('hudLabAv');
      const hLMod = document.getElementById('hudLabMod');
      const hLApp = document.getElementById('hudLabAppMag');
      if (hLD) hLD.textContent = `${vals.dPc.toFixed(1)} pc`;
      if (hLP) hLP.textContent = `${vals.pArcsec.toFixed(3)}"`;
      if (hLAv) hLAv.textContent = `${vals.av.toFixed(2)} mag`;
      if (hLMod) hLMod.textContent = `${vals.mod.toFixed(2)} mag`;
      if (hLApp) hLApp.textContent = `${vals.appM.toFixed(2)} mag`;
    }

    const mass = Number.parseFloat(els.massSolar?.value ?? '1');
    const bc = Number.parseFloat(els.bc?.value ?? '-0.09');
    if (Number.isFinite(mass) && mass > 0 && Number.isFinite(bc)) {
      const lMs = massLuminositySolar(mass);
      const tauGyr = mainSequenceLifetimeGyr(mass, lMs);
      const mBol = bolometricMagnitudeFromL(lMs);
      const estMv = mBol - bc;
      renderInlineTex(els.outLms, formatNumberTex(lMs, 'L_\\odot', 3));
      renderInlineTex(els.outTau, formatNumberTex(tauGyr, '\\mathrm{Gyr}', 3));
      renderInlineTex(els.outMbol, `${mBol.toFixed(3)}\\ \\mathrm{mag}`);
      renderInlineTex(els.outEstMv, `${estMv.toFixed(3)}\\ \\mathrm{mag}`);
    }

    const lumCur = luminositySolar(appState.radiusSolar, appState.tempK);
    const pAu = Number.parseFloat(els.planetAu?.value ?? '1');
    const albedo = Number.parseFloat(els.albedo?.value ?? '0.3');
    if (Number.isFinite(pAu) && pAu > 0 && Number.isFinite(albedo) && albedo >= 0 && albedo < 1) {
      const tEq = planetaryEquilibriumTemp(lumCur, pAu, albedo);
      const hz = habitableZoneAU(lumCur);
      renderInlineTex(els.outTeq, `${tEq.toFixed(1)}\\ \\mathrm{K}\\ (${(tEq - 273.15).toFixed(1)}^\\circ\\mathrm{C})`);
      renderInlineTex(els.outHz, `${formatNumberTex(hz.innerAU, '', 3)}\\text{–}${formatNumberTex(hz.outerAU, '\\mathrm{AU}', 3)}`);
      if (els.outHzStatus) {
        if (pAu < hz.innerAU) els.outHzStatus.textContent = 'ร้อนเกินไป (ใกล้กว่าขอบใน HZ)';
        else if (pAu > hz.outerAU) els.outHzStatus.textContent = 'หนาวเกินไป (ไกลกว่าขอบนอก HZ)';
        else els.outHzStatus.textContent = 'อยู่ในเขตเอื้ออาศัย (Habitable)';
      }
    }

    const binA = Number.parseFloat(els.binA?.value ?? '23.4');
    const binP = Number.parseFloat(els.binP?.value ?? '79.91');
    const binV1 = Number.parseFloat(els.binV1?.value ?? '12');
    const binV2 = Number.parseFloat(els.binV2?.value ?? '14.2');
    if (binA > 0 && binP > 0 && binV1 > 0 && binV2 > 0) {
      const mTot = binaryTotalMassSolar(binA, binP);
      const { m1Solar, m2Solar } = binaryIndividualMasses(mTot, binV1, binV2);
      renderInlineTex(els.outBinMtot, `${mTot.toFixed(3)}\\ M_\\odot`);
      renderInlineTex(els.outBinM1, `${m1Solar.toFixed(3)}\\ M_\\odot`);
      renderInlineTex(els.outBinM2, `${m2Solar.toFixed(3)}\\ M_\\odot`);
    }
  }

  function render() {
    updateNumericCards();
    drawParallaxDustCanvas();
  }

  function bindEvents() {
    els.distPc?.addEventListener('input', () => {
      const d = Number.parseFloat(els.distPc.value);
      if (d > 0 && els.parallaxInput) {
        els.parallaxInput.value = parallaxFromDistance(d).toFixed(4);
      }
      render();
      if (!syncingFromApp && d > 0) {
        setState?.({ distancePc: Math.min(1000, Math.max(1, d)) }, { skipPhotometrySync: true });
      }
    });

    els.parallaxInput?.addEventListener('input', () => {
      const p = Number.parseFloat(els.parallaxInput.value);
      if (p > 0 && els.distPc) {
        const d = distanceFromParallax(p);
        els.distPc.value = d >= 0.01 ? d.toFixed(3) : d.toExponential(2);
        if (!syncingFromApp) {
          setState?.({ distancePc: Math.min(1000, Math.max(1, d)) }, { skipPhotometrySync: true });
        }
      }
      render();
    });

    const syncDustToState = () => {
      if (syncingFromApp) return;
      const ebv = Math.max(0, Number.parseFloat(els.ebv?.value ?? '0') || 0);
      const rV = Math.max(1, Number.parseFloat(els.rv?.value ?? '3.1') || CONSTANTS.R_V_DEFAULT);
      const av = Math.min(4, Math.max(0, extinctionAV(ebv, rV)));
      setState?.({ extinctionAv: av }, { skipPhotometrySync: true });
    };
    els.ebv?.addEventListener('input', () => { render(); syncDustToState(); });
    els.rv?.addEventListener('input', () => { render(); syncDustToState(); });

    for (const input of [els.absMag, els.massSolar, els.bc, els.planetAu, els.albedo, els.binA, els.binP, els.binV1, els.binV2]) {
      input?.addEventListener('input', render);
    }
  }

  bindEvents();

  return {
    render,
    handleResize: drawParallaxDustCanvas,
    syncStarPreset(star) {
      if (!star) return;
      if (els.absMag) els.absMag.value = star.absMV.toFixed(2);
      const refDistPc = (star.id === 'sun' || star.distancePc < 0.01) ? 10.0 : star.distancePc;
      if (els.distPc) els.distPc.value = refDistPc.toFixed(2);
      if (els.parallaxInput) {
        els.parallaxInput.value = parallaxFromDistance(refDistPc).toFixed(4);
      }
      if (els.massSolar) els.massSolar.value = star.massSolar.toFixed(2);
      if (els.bc) els.bc.value = star.bc.toFixed(2);
      render();
    },
    syncDistanceExtinction(distancePc, extinctionAv) {
      syncingFromApp = true;
      try {
        if (Number.isFinite(distancePc) && distancePc > 0) {
          if (els.distPc) els.distPc.value = distancePc >= 0.01 ? distancePc.toFixed(2) : distancePc.toExponential(2);
          if (els.parallaxInput) els.parallaxInput.value = parallaxFromDistance(distancePc).toFixed(4);
        }
        if (Number.isFinite(extinctionAv) && extinctionAv >= 0) {
          const rV = Math.max(1, Number.parseFloat(els.rv?.value ?? '3.1') || CONSTANTS.R_V_DEFAULT);
          if (els.ebv) els.ebv.value = (extinctionAv / rV).toFixed(3);
        }
        render();
      } finally {
        syncingFromApp = false;
      }
    },
  };
}
