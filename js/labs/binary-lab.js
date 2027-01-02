/**
 * Dedicated Binary Star Lab: Barycentric Roche-Lobe Orbit Animation,
 * Close-Binary Proximity Effects Light Curve, SB2 Radial Velocity Curve,
 * and White-Dwarf Accretion -> Type Ia Supernova Simulation.
 */

import { blackbodyRgb } from '../physics/radiation.js?v=79';
import {
  CHANDRASEKHAR_MASS_SOLAR,
  eclipsingBinaryPhaseState,
  sampleEclipsingLightCurve,
  radialVelocityAtPhase,
  sampleRadialVelocityCurve,
  inverseBinaryMassSin3i,
  tempRatioFromEclipseDepths,
  sampleRocheLobeContour,
  typeIaSupernovaStateAtDay,
  typeIaSupernovaLightCurve,
} from '../physics/binary.js?v=79';
import { resizeCanvasHiDpi } from './blackbody-lab.js?v=79';
import { getVisualMode, applyNightVisionCanvasFilter } from './star-visual.js?v=79';
import { renderLatex, renderInlineTex, renderRichMath, drawCanvasMath } from '../math-render.js?v=79';
import { renderBinaryOrbit3D } from '../../share/realworld/astro-bodies-3d.js?v=13';

export const BINARY_PRESETS = Object.freeze({
  algol: {
    m1Solar: 2.0,
    qRatio: 0.50,
    r1Solar: 1.8,
    r2Solar: 1.0,
    t1K: 9000,
    t2K: 5000,
    separationSolar: 10.0,
    inclinationDeg: 88,
    vSysKmS: 15,
    isWhiteDwarfSystem: false,
  },
  'semi-detached': {
    m1Solar: 3.0,
    qRatio: 0.30,
    r1Solar: 2.0,
    r2Solar: 2.7,
    t1K: 9200,
    t2K: 5200,
    separationSolar: 9.2,
    inclinationDeg: 86,
    vSysKmS: 10,
    isWhiteDwarfSystem: false,
  },
  'contact-wuma': {
    m1Solar: 1.2,
    qRatio: 0.50,
    r1Solar: 1.45,
    r2Solar: 1.08,
    t1K: 5900,
    t2K: 5700,
    separationSolar: 3.1,
    inclinationDeg: 84,
    vSysKmS: -5,
    isWhiteDwarfSystem: false,
  },
  'wd-sn1a': {
    m1Solar: 1.32,
    qRatio: 0.65,
    r1Solar: 0.02,
    r2Solar: 2.4,
    t1K: 28000,
    t2K: 3800,
    separationSolar: 6.8,
    inclinationDeg: 82,
    vSysKmS: 12,
    isWhiteDwarfSystem: true,
  },
  twins: {
    m1Solar: 1.4,
    qRatio: 1.00,
    r1Solar: 1.5,
    r2Solar: 1.5,
    t1K: 6800,
    t2K: 6800,
    separationSolar: 8.5,
    inclinationDeg: 87,
    vSysKmS: -10,
    isWhiteDwarfSystem: false,
  },
  'non-eclipsing': {
    m1Solar: 2.0,
    qRatio: 0.50,
    r1Solar: 1.5,
    r2Solar: 1.0,
    t1K: 8000,
    t2K: 5000,
    separationSolar: 12.0,
    inclinationDeg: 45,
    vSysKmS: 0,
    isWhiteDwarfSystem: false,
  },
});

export function createBinaryLab({ getState, onSubViewChange }) {
  const prefersReducedMotion = typeof window !== 'undefined'
    && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

  const labState = {
    presetId: 'algol',
    ...BINARY_PRESETS.algol,
    phase: 0.12,
    speed: 1,
    playing: false,
    showRv: false,
    showRoche: true,
    gravityDarkening: true,
    reflection: true,
    limbDarkening: true,
    wdMassSolar: 1.32,
    sn1aExploded: false,
    sn1aDay: 0,
    rafId: null,
    lastFrameTs: 0,
    lastReadoutTs: 0,
    isVisible: false,
  };

  let cachedCurvesKey = '';
  let cachedCurves = null;
  let cachedRocheQKey = '';
  let cachedRocheContour = null;
  let cachedSnLc = null;

  const els = {
    presetSelect: document.getElementById('binPresetSelect'),
    morphBadge: document.getElementById('binMorphologyBadge'),
    orbitCanvas: document.getElementById('binaryOrbitCanvas'),
    lcCanvas: document.getElementById('binaryLightCurveCanvas'),
    rvWrap: document.getElementById('binaryRvWrap'),
    rvCanvas: document.getElementById('binaryRvCanvas'),
    showRvToggle: document.getElementById('binShowRvToggle'),
    rocheToggle: document.getElementById('binRocheToggle'),
    gravDarkToggle: document.getElementById('binGravDarkToggle'),
    reflectToggle: document.getElementById('binReflectToggle'),
    limbDarkToggle: document.getElementById('binLimbDarkToggle'),

    sn1aBar: document.getElementById('binSn1aBar'),
    wdMassOut: document.getElementById('binWdMassOut'),
    wdMassBarFill: document.getElementById('binWdMassBarFill'),
    triggerSn1aBtn: document.getElementById('binTriggerSn1aBtn'),
    resetSn1aBtn: document.getElementById('binResetSn1aBtn'),
    sn1aDayWrap: document.getElementById('binSn1aDayWrap'),
    sn1aDaySlider: document.getElementById('binSn1aDaySlider'),
    sn1aDayOut: document.getElementById('binSn1aDayOut'),
    sn1aStageNote: document.getElementById('binSn1aStageNote'),

    vsysSliderWrap: document.getElementById('binVsysWrap'),
    playBtn: document.getElementById('binPlayBtn'),
    speedSelect: document.getElementById('binSpeedSelect'),
    phaseSlider: document.getElementById('binPhaseSlider'),
    phaseOut: document.getElementById('binPhaseOut'),

    m1Slider: document.getElementById('binM1Slider'),
    m1Out: document.getElementById('binM1Out'),
    qSlider: document.getElementById('binQSlider'),
    qOut: document.getElementById('binQOut'),
    vsysSlider: document.getElementById('binVsysSlider'),
    vsysOut: document.getElementById('binVsysOut'),
    r1Slider: document.getElementById('binR1Slider'),
    r1Out: document.getElementById('binR1Out'),
    r2Slider: document.getElementById('binR2Slider'),
    r2Out: document.getElementById('binR2Out'),
    t1Slider: document.getElementById('binT1Slider'),
    t1Out: document.getElementById('binT1Out'),
    t2Slider: document.getElementById('binT2Slider'),
    t2Out: document.getElementById('binT2Out'),
    sepSlider: document.getElementById('binSepSlider'),
    sepOut: document.getElementById('binSepOut'),
    incSlider: document.getElementById('binIncSlider'),
    incOut: document.getElementById('binIncOut'),

    rocheOut: document.getElementById('binRocheOut'),
    depthOut: document.getElementById('binDepthOut'),
    currentMagOut: document.getElementById('binCurrentMagOut'),
    inverseMath: document.getElementById('binInverseMath'),
  };

  function getActiveEffects() {
    return {
      gravityDarkening: labState.gravityDarkening,
      reflection: labState.reflection,
      limbDarkening: labState.limbDarkening,
    };
  }

  function effectiveM1Solar() {
    return labState.isWhiteDwarfSystem ? labState.wdMassSolar : labState.m1Solar;
  }

  function enforceSeparationBounds() {
    const minSep = Number((labState.r1Solar + labState.r2Solar + 0.4).toFixed(1));
    if (els.sepSlider) {
      els.sepSlider.min = minSep.toFixed(1);
      if (Number.parseFloat(els.sepSlider.max) < minSep + 4) {
        els.sepSlider.max = String(Math.ceil(minSep + 10));
      }
    }
    if (labState.separationSolar < minSep) {
      labState.separationSolar = minSep;
    }
    if (els.sepSlider) {
      els.sepSlider.value = labState.separationSolar.toFixed(1);
    }
  }

  function syncSliders() {
    if (els.m1Slider) els.m1Slider.value = effectiveM1Solar().toFixed(2);
    if (els.qSlider) els.qSlider.value = String(labState.qRatio);
    if (els.vsysSlider) els.vsysSlider.value = String(labState.vSysKmS);
    if (els.r1Slider) els.r1Slider.value = String(labState.r1Solar);
    if (els.r2Slider) els.r2Slider.value = String(labState.r2Solar);
    if (els.t1Slider) els.t1Slider.value = String(labState.t1K);
    if (els.t2Slider) els.t2Slider.value = String(labState.t2K);
    if (els.incSlider) els.incSlider.value = String(labState.inclinationDeg);
    if (els.phaseSlider) els.phaseSlider.value = labState.phase.toFixed(3);
    if (els.sn1aDaySlider) els.sn1aDaySlider.value = labState.sn1aDay.toFixed(1);
    enforceSeparationBounds();
  }

  function updateReadouts(lc, rvCurve, curEcl, curRv, invMass, snState) {
    const m1Eff = effectiveM1Solar();
    renderInlineTex(els.m1Out, `${m1Eff.toFixed(2)}\\ M_\\odot`);
    renderInlineTex(els.qOut, `${labState.qRatio.toFixed(2)}`);
    renderInlineTex(els.vsysOut, `${labState.vSysKmS >= 0 ? '+' : ''}${labState.vSysKmS.toFixed(0)}\\ \\mathrm{km/s}`);
    renderInlineTex(els.r1Out, `${labState.r1Solar.toFixed(2)}\\ R_\\odot`);
    renderInlineTex(els.r2Out, `${labState.r2Solar.toFixed(1)}\\ R_\\odot`);
    renderInlineTex(els.t1Out, `${Math.round(labState.t1K).toLocaleString('en-US')}\\ \\mathrm{K}`);
    renderInlineTex(els.t2Out, `${Math.round(labState.t2K).toLocaleString('en-US')}\\ \\mathrm{K}`);
    renderInlineTex(els.sepOut, `${labState.separationSolar.toFixed(1)}\\ R_\\odot`);
    renderInlineTex(els.incOut, `${labState.inclinationDeg.toFixed(1)}^\\circ`);
    if (els.phaseOut) els.phaseOut.textContent = labState.phase.toFixed(3);

    if (els.playBtn) {
      els.playBtn.setAttribute('aria-pressed', String(labState.playing));
      els.playBtn.classList.toggle('is-playing', labState.playing);
      const pIcon = document.getElementById('binPlayIcon');
      const paIcon = document.getElementById('binPauseIcon');
      const pLbl = document.getElementById('binPlayLabel');
      pIcon?.toggleAttribute('hidden', labState.playing);
      paIcon?.toggleAttribute('hidden', !labState.playing);
      if (pLbl) pLbl.textContent = labState.playing ? 'หยุดวงโคจร' : 'เล่นวงโคจร';
      else if (!pIcon) els.playBtn.textContent = labState.playing ? 'หยุดวงโคจร' : 'เล่นวงโคจร';
    }
    if (els.showRvToggle) els.showRvToggle.setAttribute('aria-pressed', String(labState.showRv));
    if (els.rocheToggle) els.rocheToggle.setAttribute('aria-pressed', String(labState.showRoche));
    if (els.gravDarkToggle) els.gravDarkToggle.setAttribute('aria-pressed', String(labState.gravityDarkening));
    if (els.reflectToggle) els.reflectToggle.setAttribute('aria-pressed', String(labState.reflection));
    if (els.limbDarkToggle) els.limbDarkToggle.setAttribute('aria-pressed', String(labState.limbDarkening));

    const showRvCanvas = labState.showRv && !labState.sn1aExploded;
    if (els.rvWrap) els.rvWrap.hidden = !showRvCanvas;
    if (els.vsysSliderWrap) els.vsysSliderWrap.hidden = !showRvCanvas;

    // Sidebar Binary Context Card & stageInfoBar cells
    const sbMorph = document.getElementById('sbBinMorphBadge');
    const sbPer = document.getElementById('sbBinPeriodOut');
    const sbMass = document.getElementById('sbBinMassOut');
    const sbInc = document.getElementById('sbBinIncOut');
    const sbK = document.getElementById('sbBinKOut');
    if (sbMorph) sbMorph.textContent = labState.sn1aExploded ? 'SN Ia' : (lc?.roche?.lightCurveClass || 'EA');
    if (sbPer && rvCurve) sbPer.textContent = `${rvCurve.periodDays.toFixed(2)} d`;
    if (sbMass) sbMass.textContent = `${m1Eff.toFixed(2)} / ${(m1Eff * labState.qRatio).toFixed(2)} M⊙`;
    if (sbInc) sbInc.textContent = `${labState.inclinationDeg.toFixed(1)}°`;
    if (sbK && rvCurve) sbK.textContent = `${rvCurve.k1KmS.toFixed(0)} / ${rvCurve.k2KmS.toFixed(0)} km/s`;
    const hBM = document.getElementById('hudBinMorph');
    const hBP = document.getElementById('hudBinPeriod');
    const hBI = document.getElementById('hudBinInc');
    const hBD = document.getElementById('hudBinDepth');
    const hBPh = document.getElementById('hudBinPhase');
    if (hBM) hBM.textContent = labState.sn1aExploded ? 'SN Ia' : (lc?.roche?.lightCurveClass || 'EA');
    if (hBP && rvCurve) hBP.textContent = `${rvCurve.periodDays.toFixed(2)} d`;
    if (hBI) hBI.textContent = `${labState.inclinationDeg.toFixed(1)}°`;
    if (hBD && lc) hBD.textContent = labState.sn1aExploded ? 'MB −19.30' : (lc.isEclipsing ? `+${lc.primaryDepthMag.toFixed(3)} mag` : 'ไม่บังกัน');
    if (hBPh) hBPh.textContent = labState.sn1aExploded ? `${labState.sn1aDay.toFixed(1)} d` : labState.phase.toFixed(3);
    const binAdv = document.getElementById('binAdvancedDetails');
    if (binAdv) {
      const nSec = showRvCanvas ? 7 : 6;
      const lbl = binAdv.querySelector('.sp-adv-label');
      if (lbl) lbl.textContent = `+ ปัจจัยเพิ่มเติม (${nSec}) • มวล & รัศมีดาวคู่`;
      const base = BINARY_PRESETS[labState.presetId] || BINARY_PRESETS.algol;
      let changed = 0;
      if (Math.abs(m1Eff - base.m1Solar) > 0.05) changed += 1;
      if (Math.abs(labState.qRatio - base.qRatio) > 0.02) changed += 1;
      if (Math.abs(labState.r1Solar - base.r1Solar) > 0.05) changed += 1;
      if (Math.abs(labState.r2Solar - base.r2Solar) > 0.05) changed += 1;
      if (Math.abs(labState.t1K - base.t1K) > 100) changed += 1;
      if (Math.abs(labState.t2K - base.t2K) > 100) changed += 1;
      if (showRvCanvas && Math.abs(labState.vSysKmS - base.vSysKmS) > 0.5) changed += 1;
      const badge = binAdv.querySelector('.sp-adv-badge');
      if (badge) { badge.hidden = changed === 0; badge.textContent = `ปรับแล้ว ${changed}`; }
    }

    if (els.morphBadge) {
      if (labState.sn1aExploded) {
        els.morphBadge.textContent = 'Supernova Type Ia (ไม่มีแกนหลงเหลือ)';
      } else if (labState.isWhiteDwarfSystem) {
        els.morphBadge.textContent = 'ดาวแคระขาวดูดมวล (WD + Donor)';
      } else {
        renderRichMath(els.morphBadge, lc.roche.morphologyTh);
      }
    }

    if (els.sn1aBar) {
      els.sn1aBar.hidden = !labState.isWhiteDwarfSystem;
      if (labState.isWhiteDwarfSystem) {
        const pct = Math.min(100, Math.max(5, (labState.wdMassSolar / CHANDRASEKHAR_MASS_SOLAR) * 100));
        if (els.wdMassBarFill) els.wdMassBarFill.style.width = `${pct.toFixed(1)}%`;
        if (els.wdMassOut) {
          if (labState.sn1aExploded) {
            renderInlineTex(
              els.wdMassOut,
              String.raw`\mathrm{M_{WD}} \ge 1.44\,M_\odot \implies \text{เกิด Thermonuclear Runaway (Type Ia)}`,
            );
          } else {
            renderInlineTex(
              els.wdMassOut,
              String.raw`M_{\mathrm{WD}} = ${labState.wdMassSolar.toFixed(3)}\,M_\odot\ /\ ${CHANDRASEKHAR_MASS_SOLAR.toFixed(2)}\,M_\odot\ \text{(กำลังดูดมวลเข้าใกล้ Chandrasekhar)}`,
            );
          }
        }
        if (els.sn1aDayWrap) els.sn1aDayWrap.hidden = !labState.sn1aExploded;
        if (els.sn1aDayOut) els.sn1aDayOut.textContent = `${labState.sn1aDay.toFixed(1)} วัน`;
        if (els.sn1aDaySlider) els.sn1aDaySlider.value = labState.sn1aDay.toFixed(1);
        if (els.sn1aStageNote && snState) {
          renderRichMath(els.sn1aStageNote, snState.phaseLabelTh);
        }
      }
    }

    if (els.rocheOut) {
      const rch = lc.roche;
      renderInlineTex(
        els.rocheOut,
        String.raw`R_{L,1} = ${rch.rL1Solar.toFixed(2)}\,R_\odot\ (${(rch.fill1 * 100).toFixed(0)}\%),\ R_{L,2} = ${rch.rL2Solar.toFixed(2)}\,R_\odot\ (${(rch.fill2 * 100).toFixed(0)}\%)`,
      );
    }

    if (els.depthOut) {
      if (labState.sn1aExploded && snState) {
        renderInlineTex(
          els.depthOut,
          String.raw`M_B(\mathrm{peak}) = -19.30\ \mathrm{mag},\ \Delta m_{15}(B) \approx 1.17\ \mathrm{mag}`,
        );
      } else if (lc.isEclipsing) {
        renderInlineTex(
          els.depthOut,
          String.raw`\Delta m_{\mathrm{pri}} = ${lc.primaryDepthMag.toFixed(3)},\ \Delta m_{\mathrm{sec}} = ${lc.secondaryDepthMag.toFixed(3)}\ \mathrm{mag}\ (${lc.roche.lightCurveClass})`,
        );
      } else {
        const maxDeltaMag = Math.max(0, ...lc.points.map((pt) => pt.deltaMag));
        if (maxDeltaMag >= 0.002 && (labState.gravityDarkening || labState.reflection)) {
          renderInlineTex(
            els.depthOut,
            String.raw`\text{ไม่มีอุปราคา แต่มี Ellipsoidal / Reflection}\ (\Delta m \approx ${maxDeltaMag.toFixed(3)}\ \mathrm{mag})`,
          );
        } else if (labState.inclinationDeg <= 0.05) {
          els.depthOut.textContent = 'มุมมองด้านบนตรง (i = 0°) • กราฟแสงแบนราบ (Δm = 0.000 mag)';
        } else {
          els.depthOut.textContent = 'ไม่เกิดอุปราคา ณ มุมเอียงนี้';
        }
      }
    }

    if (els.currentMagOut) {
      if (labState.sn1aExploded && snState) {
        renderInlineTex(
          els.currentMagOut,
          String.raw`t = ${snState.day.toFixed(1)}\ \mathrm{d},\ M_B = ${snState.absMagB.toFixed(2)}\ \mathrm{mag},\ R_{\mathrm{ejecta}} \approx ${snState.ejectaRadiusAu.toFixed(1)}\ \mathrm{AU}`,
        );
      } else {
        const base = String.raw`\varphi = ${labState.phase.toFixed(3)},\ \Delta m_V = +${curEcl.deltaMag.toFixed(3)}\ \mathrm{mag}`;
        const rvExtra = labState.showRv
          ? String.raw`,\ v_1 = ${curRv.v1KmS.toFixed(1)},\ v_2 = ${curRv.v2KmS.toFixed(1)}\ \mathrm{km/s}`
          : '';
        renderInlineTex(els.currentMagOut, `${base}${rvExtra}`);
      }
    }

    if (els.inverseMath) {
      els.inverseMath.hidden = !showRvCanvas;
      if (showRvCanvas) {
        const fPriDrop = 1 - 10 ** (-0.4 * lc.primaryDepthMag);
        const fSecDrop = 1 - 10 ** (-0.4 * lc.secondaryDepthMag);
        const tEstRatio = lc.isTotal && fPriDrop > 1e-4 && fSecDrop > 1e-5
          ? tempRatioFromEclipseDepths(fPriDrop, fSecDrop)
          : null;
        const ratioSym = labState.t1K >= labState.t2K ? 'T_2/T_1' : 'T_1/T_2';
        const tRatioTex = tEstRatio !== null
          ? String.raw`,\ \left(\frac{${ratioSym.replace('/', '}{')}}\right)_{\mathrm{est}} \approx ${tEstRatio.toFixed(3)}`
          : '';
        renderLatex(
          els.inverseMath,
          String.raw`\begin{aligned}
P &= ${rvCurve.periodDays.toFixed(2)}\ \mathrm{d},\quad K_1 = ${rvCurve.k1KmS.toFixed(1)},\ K_2 = ${rvCurve.k2KmS.toFixed(1)}\ \mathrm{km/s} \\
M_1\sin^3 i &= ${invMass.m1Sin3iSolar.toFixed(3)}\,M_\odot,\quad M_2\sin^3 i = ${invMass.m2Sin3iSolar.toFixed(3)}\,M_\odot${tRatioTex}
\end{aligned}`,
          true,
        );
      }
    }
  }

  function projectOrbitalPoint(u, v, sinTheta, cosTheta, cosInc, cx, cy, scaleSep) {
    const x = cx + scaleSep * (u * sinTheta + v * cosTheta);
    const y = cy + scaleSep * (-u * cosTheta + v * sinTheta) * cosInc;
    return { x, y };
  }

  function drawRocheContourAndL1(ctx, q, sinTheta, cosTheta, cosInc, cx, cy, scaleSep, isNight) {
    const qKey = q.toFixed(6);
    if (cachedRocheQKey !== qKey || !cachedRocheContour) {
      cachedRocheQKey = qKey;
      cachedRocheContour = sampleRocheLobeContour(q, 48);
    }
    const contour = cachedRocheContour;
    ctx.save();
    ctx.strokeStyle = isNight ? 'rgba(255, 138, 101, 0.42)' : 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 3]);

    for (const lobe of [contour.lobe1, contour.lobe2]) {
      ctx.beginPath();
      lobe.forEach((pt, idx) => {
        const p = projectOrbitalPoint(pt.x, pt.y, sinTheta, cosTheta, cosInc, cx, cy, scaleSep);
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.stroke();
    }
    ctx.setLineDash([]);

    const l1 = projectOrbitalPoint(contour.xL1Cm, 0, sinTheta, cosTheta, cosInc, cx, cy, scaleSep);
    ctx.beginPath();
    ctx.arc(l1.x, l1.y, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = isNight ? '#ff8a65' : '#fbbf24';
    ctx.fill();
    ctx.font = '600 10px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
    ctx.fillStyle = isNight ? '#ff8a65' : '#fcd34d';
    ctx.textAlign = 'center';
    drawCanvasMath(ctx, '$L_1$', l1.x, l1.y - 6);
    ctx.restore();
    return l1;
  }

  function drawMassStreamAndDisk(ctx, donorPos, accretorPos, l1Pos, isNight, phase, isWd) {
    ctx.save();
    const midX = 0.5 * (l1Pos.x + accretorPos.x) + (accretorPos.y - l1Pos.y) * 0.16;
    const midY = 0.5 * (l1Pos.y + accretorPos.y) - (accretorPos.x - l1Pos.x) * 0.16;

    // Accretion stream arc from L1 to accretor
    ctx.strokeStyle = isNight ? 'rgba(255, 138, 101, 0.58)' : 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(l1Pos.x, l1Pos.y);
    ctx.quadraticCurveTo(midX, midY, accretorPos.x, accretorPos.y);
    ctx.stroke();

    // Animated plasma stream packets
    const pulse = (phase * 6) % 1;
    for (let k = 0; k < 5; k += 1) {
      const t = (k / 5 + pulse * 0.2) % 1;
      const omt = 1 - t;
      const px = omt * omt * l1Pos.x + 2 * omt * t * midX + t * t * accretorPos.x;
      const py = omt * omt * l1Pos.y + 2 * omt * t * midY + t * t * accretorPos.y;
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = isNight ? '#ff8a8a' : '#bae6fd';
      ctx.fill();
    }

    // Glowing accretion disk when accretor is compact WD
    if (isWd) {
      const diskRx = Math.max(16, Math.hypot(accretorPos.x - l1Pos.x, accretorPos.y - l1Pos.y) * 0.34);
      const diskRy = Math.max(4, diskRx * 0.35);
      const diskGrad = ctx.createRadialGradient(
        accretorPos.x,
        accretorPos.y,
        4,
        accretorPos.x,
        accretorPos.y,
        diskRx,
      );
      diskGrad.addColorStop(0, isNight ? 'rgba(255, 138, 101, 0.85)' : 'rgba(251, 191, 36, 0.85)');
      diskGrad.addColorStop(0.55, isNight ? 'rgba(255, 82, 82, 0.45)' : 'rgba(56, 189, 248, 0.48)');
      diskGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.beginPath();
      ctx.ellipse(accretorPos.x, accretorPos.y, diskRx, diskRy, 0, 0, Math.PI * 2);
      ctx.fillStyle = diskGrad;
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSn1aExplosion(ctx, width, height, snState, isNight) {
    const cx = width * 0.48;
    const cy = height * 0.52;
    const maxR = Math.min(width, height) * 0.40;
    const day = snState.day;
    const frac = Math.min(1, Math.max(0.06, (day / 65) ** 0.72));
    const shellR = Math.max(12, maxR * frac);
    const fade = day > 55 ? Math.max(0.32, 1 - (day - 55) / 90) : 1;

    // Outer shockwave & Ni-56/Co-56 fireball
    const fireball = ctx.createRadialGradient(cx, cy, shellR * 0.08, cx, cy, shellR * 1.35);
    if (isNight) {
      fireball.addColorStop(0, `rgba(255, 190, 190, ${0.95 * fade})`);
      fireball.addColorStop(0.4, `rgba(255, 92, 92, ${0.65 * fade})`);
      fireball.addColorStop(0.85, `rgba(180, 24, 24, ${0.25 * fade})`);
      fireball.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      fireball.addColorStop(0, `rgba(255, 255, 255, ${0.96 * fade})`);
      fireball.addColorStop(0.28, `rgba(186, 230, 253, ${0.78 * fade})`);
      fireball.addColorStop(0.62, `rgba(251, 191, 36, ${0.42 * fade})`);
      fireball.addColorStop(0.88, `rgba(239, 68, 68, ${0.18 * fade})`);
      fireball.addColorStop(1, 'rgba(0, 0, 0, 0)');
    }
    ctx.beginPath();
    ctx.arc(cx, cy, shellR * 1.35, 0, Math.PI * 2);
    ctx.fillStyle = fireball;
    ctx.fill();

    // Shockfront ring
    ctx.beginPath();
    ctx.arc(cx, cy, shellR, 0, Math.PI * 2);
    ctx.strokeStyle = isNight ? `rgba(255, 138, 138, ${0.6 * fade})` : `rgba(125, 211, 252, ${0.65 * fade})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Ejecta filaments (zero compact core remaining at center!)
    ctx.fillStyle = isNight ? `rgba(255, 150, 150, ${0.75 * fade})` : `rgba(254, 240, 138, ${0.75 * fade})`;
    for (let k = 0; k < 14; k += 1) {
      const ang = k * 2.39996;
      const dist = shellR * (0.45 + 0.45 * ((k % 3) / 2));
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Surviving donor companion kicked outward
    const compX = Math.min(width - 24, cx + maxR * 1.15);
    const compY = cy - height * 0.16;
    const compRgb = blackbodyRgb(labState.t2K);
    ctx.beginPath();
    ctx.arc(compX, compY, 8, 0, Math.PI * 2);
    ctx.fillStyle = isNight ? '#ff5252' : compRgb.hex;
    ctx.fill();
    ctx.font = '10px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
    ctx.fillStyle = isNight ? '#ff8a8a' : '#cbd5e1';
    ctx.textAlign = 'right';
    ctx.fillText('ดาวคู่ที่รอดจากการระเบิด', compX + 8, Math.max(32, compY - 14));

    ctx.textAlign = 'left';
    ctx.font = '11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
    ctx.fillStyle = isNight ? '#ff8a8a' : '#fde68a';
    drawCanvasMath(ctx, `ไม่มีแกนหลงเหลือ (Type Ia) • $t = ${day.toFixed(1)}$ วัน ($^{56}\\mathrm{Ni} \\to {}^{56}\\mathrm{Co}$)`, 12, 18);
  }

  function drawCanvases(fromAnimTick = false) {
    const appState = getState();
    if (appState.view !== 'binary') return;

    const m1Eff = effectiveM1Solar();
    const m2Solar = m1Eff * labState.qRatio;
    const effects = getActiveEffects();
    const eclParams = {
      r1Solar: labState.r1Solar,
      r2Solar: labState.r2Solar,
      t1K: labState.t1K,
      t2K: labState.t2K,
      separationSolar: labState.separationSolar,
      inclinationDeg: labState.inclinationDeg,
      m1Solar: m1Eff,
      m2Solar,
      effects,
    };
    const sbParams = {
      m1Solar: m1Eff,
      m2Solar,
      separationSolar: labState.separationSolar,
      inclinationDeg: labState.inclinationDeg,
      vSysKmS: labState.vSysKmS,
    };

    const anyProximityFx = effects.gravityDarkening || effects.reflection || effects.limbDarkening;
    const curvesKey = [
      m1Eff.toFixed(4),
      m2Solar.toFixed(4),
      labState.qRatio.toFixed(4),
      labState.r1Solar.toFixed(4),
      labState.r2Solar.toFixed(4),
      Math.round(labState.t1K),
      Math.round(labState.t2K),
      labState.separationSolar.toFixed(4),
      labState.inclinationDeg.toFixed(3),
      labState.vSysKmS.toFixed(2),
      effects.gravityDarkening ? 1 : 0,
      effects.reflection ? 1 : 0,
      effects.limbDarkening ? 1 : 0,
    ].join('|');

    if (cachedCurvesKey !== curvesKey || !cachedCurves) {
      const lcMemo = sampleEclipsingLightCurve(eclParams, 180);
      const baseLcMemo = anyProximityFx
        ? sampleEclipsingLightCurve({ ...eclParams, effects: { gravityDarkening: false, reflection: false, limbDarkening: false } }, 180)
        : null;
      const rvCurveMemo = sampleRadialVelocityCurve(sbParams, 180);
      const invMassMemo = rvCurveMemo.k1KmS > 0 && rvCurveMemo.k2KmS > 0
        ? inverseBinaryMassSin3i({
          periodDays: rvCurveMemo.periodDays,
          k1KmS: rvCurveMemo.k1KmS,
          k2KmS: rvCurveMemo.k2KmS,
        })
        : { m1Sin3iSolar: 0, m2Sin3iSolar: 0, totalSin3iSolar: 0, q: labState.qRatio };
      cachedCurvesKey = curvesKey;
      cachedCurves = {
        lc: lcMemo,
        baseLc: baseLcMemo,
        rvCurve: rvCurveMemo,
        invMass: invMassMemo,
      };
    }

    const { lc, baseLc, rvCurve, invMass } = cachedCurves;
    const curEcl = eclipsingBinaryPhaseState({ ...eclParams, fluxRefOverride: lc.fRef }, labState.phase);
    const curRv = radialVelocityAtPhase(
      { k1KmS: rvCurve.k1KmS, k2KmS: rvCurve.k2KmS, vSysKmS: labState.vSysKmS },
      labState.phase,
    );
    if (labState.sn1aExploded && !cachedSnLc) {
      cachedSnLc = typeIaSupernovaLightCurve(120, 120, 0.6);
    }
    const snLc = labState.sn1aExploded ? cachedSnLc : null;
    const snState = labState.sn1aExploded ? typeIaSupernovaStateAtDay(labState.sn1aDay, 0.6, snLc.fPeak) : null;
    const isNight = appState.nightVision;

    const nowTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!fromAnimTick || nowTs - labState.lastReadoutTs >= 80) {
      labState.lastReadoutTs = nowTs;
      if (fromAnimTick && els.phaseSlider && !labState.sn1aExploded) {
        els.phaseSlider.value = labState.phase.toFixed(3);
      }
      updateReadouts(lc, rvCurve, curEcl, curRv, invMass, snState);
    }

    // 1. Hero Barycentric Orbit / Roche / SN Ia Canvas
    const visualMode = getVisualMode();
    const isLightMode = visualMode === 'light';
    const orbitSized = resizeCanvasHiDpi(els.orbitCanvas);
    if (orbitSized) {
      const { ctx, width, height } = orbitSized;
      ctx.clearRect(0, 0, width, height);
      if (isNight || isLightMode) {
        ctx.fillStyle = isNight ? '#060000' : '#0f172a';
        ctx.fillRect(0, 0, width, height);
      }

      const qKey = labState.qRatio.toFixed(6);
      if (cachedRocheQKey !== qKey || !cachedRocheContour) {
        cachedRocheQKey = qKey;
        cachedRocheContour = sampleRocheLobeContour(labState.qRatio, 48);
      }
      const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
      const bin3D = renderBinaryOrbit3D(ctx, { x: 0, y: 0, w: width, h: height }, {
        qRatio: labState.qRatio,
        r1Solar: labState.r1Solar,
        r2Solar: labState.r2Solar,
        t1K: labState.t1K,
        t2K: labState.t2K,
        separationSolar: labState.separationSolar,
        inclinationDeg: labState.inclinationDeg,
        phase: labState.phase,
        roche: lc.roche,
        rocheContour: cachedRocheContour,
        showRoche: labState.showRoche,
        gravityDarkening: labState.gravityDarkening,
        reflection: labState.reflection,
        limbDarkening: labState.limbDarkening,
        isWhiteDwarfSystem: labState.isWhiteDwarfSystem,
        sn1aExploded: labState.sn1aExploded,
        snState,
        timeSec: labState.phase * 12.0,
        dpr,
      });

      if (bin3D.rendered) {
        const haloDraw = (str, x, y, fill, align = 'center', font = '600 11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif') => {
          ctx.save();
          ctx.font = font;
          ctx.textAlign = align;
          ctx.lineJoin = 'round';
          ctx.miterLimit = 2;
          ctx.shadowColor = 'rgba(6, 11, 25, 0.96)';
          ctx.shadowBlur = 5;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 0;
          ctx.fillStyle = fill;
          drawCanvasMath(ctx, str, x, y);
          ctx.restore();
        };
        if (bin3D.mode === 'sn1a') {
          if (bin3D.anchors.surv?.visible) {
            haloDraw('ดาวคู่ที่รอดจากการระเบิด', Math.min(width - 10, bin3D.anchors.surv.sx + 24), Math.min(height - 14, bin3D.anchors.surv.sy + 30), isNight ? '#ff8a8a' : '#cbd5e1', 'right', '500 10px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif');
          }
          haloDraw(`ไม่มีแกนหลงเหลือ (Type Ia) • $t = ${snState.day.toFixed(1)}$ วัน ($^{56}\\mathrm{Ni} \\to {}^{56}\\mathrm{Co}$)`, 12, 18, isNight ? '#ff8a8a' : '#fde68a', 'left');
        } else {
          const m1Lbl = labState.isWhiteDwarfSystem ? `WD ($${m1Eff.toFixed(2)}\\,M_\\odot$)` : `$M_1$ ($${m1Eff.toFixed(1)}\\,M_\\odot$)`;
          const m2Lbl = `$M_2$ ($${m2Solar.toFixed(1)}\\,M_\\odot$)`;
          if (bin3D.anchors.star1?.visible) {
            const r1Off = (bin3D.anchors.r1Px || 28);
            const y1Below = bin3D.anchors.star1.sy + r1Off + 14;
            const y1 = y1Below > height - 22 ? Math.max(32, bin3D.anchors.star1.sy - r1Off - 10) : y1Below;
            haloDraw(m1Lbl, bin3D.anchors.star1.sx, y1, isNight ? '#ff8a8a' : '#e2e8f0');
          }
          if (bin3D.anchors.star2?.visible) {
            const r2Off = (bin3D.anchors.r2Px || 28);
            const y2Above = bin3D.anchors.star2.sy - r2Off - 10;
            const y2 = y2Above < 32 ? Math.min(height - 22, bin3D.anchors.star2.sy + r2Off + 14) : y2Above;
            haloDraw(m2Lbl, bin3D.anchors.star2.sx, y2, isNight ? '#ff8a8a' : '#e2e8f0');
          }
          if (labState.showRoche && bin3D.anchors.l1?.visible) {
            haloDraw('$L_1$', bin3D.anchors.l1.sx, bin3D.anchors.l1.sy - 8, isNight ? '#ff8a65' : '#fcd34d', 'center', '600 10px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif');
          }
          haloDraw(
            width < 420
              ? `CM (+) • $P = ${rvCurve.periodDays.toFixed(1)}$d • $i = ${labState.inclinationDeg.toFixed(0)}^\\circ$`
              : `จุดศูนย์กลางมวล (+) • คาบ $P = ${rvCurve.periodDays.toFixed(2)}$ วัน • $i = ${labState.inclinationDeg.toFixed(0)}^\\circ$`,
            12,
            18,
            isNight ? '#ff8a8a' : '#94a3b8',
            'left',
          );
          haloDraw('ลากเพื่อเอียง $i$ / หมุนเฟส $\\varphi$', width - 10, height - 10, 'rgba(148,163,184,0.82)', 'right', '500 9.5px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif');
        }
      } else if (labState.sn1aExploded && snState) {
        drawSn1aExplosion(ctx, width, height, snState, isNight);
      } else {
        const cx = width / 2;
        const cy = height / 2;
        const maxExtentSolar = Math.max(
          2,
          Math.max(curEcl.a1Solar, curEcl.a2Solar) + Math.max(labState.r1Solar, labState.r2Solar) * 1.45,
        );
        const scale = Math.min(width, height) * 0.41 / maxExtentSolar;
        const scaleSep = labState.separationSolar * scale;
        const incRad = (labState.inclinationDeg * Math.PI) / 180;
        const cosInc = Math.abs(Math.cos(incRad));
        const theta = 2 * Math.PI * labState.phase;
        const sinTheta = Math.sin(theta);
        const cosTheta = Math.cos(theta);

        const drawOrbitRing = (aSolar, color) => {
          const rx = Math.max(2, aSolar * scale);
          const ry = Math.max(1.5, rx * cosInc);
          ctx.strokeStyle = color;
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        };

        drawOrbitRing(curEcl.a1Solar, isNight ? 'rgba(255, 122, 122, 0.30)' : 'rgba(56, 189, 248, 0.28)');
        drawOrbitRing(curEcl.a2Solar, isNight ? 'rgba(255, 138, 101, 0.30)' : 'rgba(251, 191, 36, 0.28)');

        let l1Pos = null;
        if (labState.showRoche) {
          l1Pos = drawRocheContourAndL1(
            ctx,
            labState.qRatio,
            sinTheta,
            cosTheta,
            cosInc,
            cx,
            cy,
            scaleSep,
            isNight,
          );
        } else {
          l1Pos = projectOrbitalPoint(
            lc.roche.xL1Frac - lc.roche.q / (1 + lc.roche.q),
            0,
            sinTheta,
            cosTheta,
            cosInc,
            cx,
            cy,
            scaleSep,
          );
        }

        const p1x = cx + curEcl.star1X * scale;
        const p1y = cy + curEcl.star1Y * scale;
        const p2x = cx + curEcl.star2X * scale;
        const p2y = cy + curEcl.star2Y * scale;

        // Center of mass (+)
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy);
        ctx.lineTo(cx + 5, cy);
        ctx.moveTo(cx, cy - 5);
        ctx.lineTo(cx, cy + 5);
        ctx.stroke();

        // Common envelope neck for Contact W UMa binaries
        if (lc.roche.morphology === 'contact') {
          const bridgeR = Math.max(8, Math.min(labState.r1Solar, labState.r2Solar) * scale * 0.72);
          const neckGrad = ctx.createRadialGradient(l1Pos.x, l1Pos.y, 2, l1Pos.x, l1Pos.y, bridgeR * 1.4);
          const midRgb = blackbodyRgb(0.5 * (labState.t1K + labState.t2K));
          neckGrad.addColorStop(0, isNight ? 'rgba(255, 100, 100, 0.75)' : `rgba(${midRgb.r}, ${midRgb.g}, ${midRgb.b}, 0.8)`);
          neckGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.beginPath();
          ctx.arc(l1Pos.x, l1Pos.y, bridgeR * 1.4, 0, Math.PI * 2);
          ctx.fillStyle = neckGrad;
          ctx.fill();
        }

        const drawStar = (px, py, otherX, otherY, rSolar, tK, otherTK, fillRatio, label, labelAbove) => {
          const pr = Math.max(5, rSolar * scale);
          const rgb = blackbodyRgb(tK);
          const fill = isNight ? '#ff5252' : rgb.hex;
          const glow = ctx.createRadialGradient(px, py, pr * 0.2, px, py, pr * 1.65);
          glow.addColorStop(0, isNight ? 'rgba(255, 82, 82, 0.55)' : `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.45)`);
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.beginPath();
          ctx.arc(px, py, pr * 1.65, 0, Math.PI * 2);
          ctx.fillStyle = glow;
          ctx.fill();

          const dx = otherX - px;
          const dy = otherY - py;
          const angToOther = Math.atan2(dy, dx);
          const stretch = fillRatio >= 0.88 ? 1 + Math.min(0.24, (fillRatio - 0.86) * 0.65) : 1;

          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(angToOther);
          ctx.scale(stretch, 1 / Math.sqrt(stretch));

          const grad = ctx.createRadialGradient(-pr * 0.18, -pr * 0.18, pr * 0.08, 0, 0, pr);
          grad.addColorStop(0, '#ffffff');
          grad.addColorStop(0.55, fill);
          grad.addColorStop(1, fill);
          ctx.beginPath();
          ctx.arc(0, 0, pr, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();

          // Gravity darkening shading toward the L1 tidal nose
          if (labState.gravityDarkening && fillRatio >= 0.90) {
            const gdGrad = ctx.createRadialGradient(pr * 0.82, 0, pr * 0.05, pr * 0.72, 0, pr * 0.65);
            gdGrad.addColorStop(0, 'rgba(15, 23, 42, 0.45)');
            gdGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.beginPath();
            ctx.arc(0, 0, pr, 0, Math.PI * 2);
            ctx.fillStyle = gdGrad;
            ctx.fill();
          }

          // Reflection heating crescent on cooler irradiated star
          if (labState.reflection && otherTK - tK > 1200) {
            const reflGrad = ctx.createRadialGradient(pr * 0.85, 0, pr * 0.05, pr * 0.75, 0, pr * 0.7);
            reflGrad.addColorStop(0, isNight ? 'rgba(255, 190, 190, 0.45)' : 'rgba(224, 242, 254, 0.42)');
            reflGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.beginPath();
            ctx.arc(0, 0, pr, 0, Math.PI * 2);
            ctx.fillStyle = reflGrad;
            ctx.fill();
          }
          ctx.restore();

          ctx.font = '600 11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
          ctx.fillStyle = isNight ? '#ff8a8a' : '#e2e8f0';
          ctx.textAlign = 'center';
          const labelY = labelAbove ? Math.max(32, py - pr - 8) : Math.min(height - 8, py + pr + 14);
          drawCanvasMath(ctx, label, px, labelY);
        };

        const m1Label = labState.isWhiteDwarfSystem ? `WD ($${m1Eff.toFixed(2)}\\,M_\\odot$)` : `$M_1$ ($${m1Eff.toFixed(1)}\\,M_\\odot$)`;
        const m2Label = `$M_2$ ($${m2Solar.toFixed(1)}\\,M_\\odot$)`;

        // Mass transfer stream (semi-detached or WD accretion)
        if (lc.roche.massTransferDirection === '2->1' || labState.isWhiteDwarfSystem) {
          drawMassStreamAndDisk(ctx, { x: p2x, y: p2y }, { x: p1x, y: p1y }, l1Pos, isNight, labState.phase, labState.isWhiteDwarfSystem);
        } else if (lc.roche.massTransferDirection === '1->2') {
          drawMassStreamAndDisk(ctx, { x: p1x, y: p1y }, { x: p2x, y: p2y }, l1Pos, isNight, labState.phase, false);
        }

        if (curEcl.frontStar === 2) {
          drawStar(p1x, p1y, p2x, p2y, labState.r1Solar, labState.t1K, labState.t2K, lc.roche.fill1, m1Label, false);
          drawStar(p2x, p2y, p1x, p1y, labState.r2Solar, labState.t2K, labState.t1K, lc.roche.fill2, m2Label, true);
        } else {
          drawStar(p2x, p2y, p1x, p1y, labState.r2Solar, labState.t2K, labState.t1K, lc.roche.fill2, m2Label, true);
          drawStar(p1x, p1y, p2x, p2y, labState.r1Solar, labState.t1K, labState.t2K, lc.roche.fill1, m1Label, false);
        }

        ctx.font = '11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
        ctx.fillStyle = isNight ? '#ff8a8a' : '#94a3b8';
        ctx.textAlign = 'left';
        drawCanvasMath(ctx, `จุดศูนย์กลางมวล (+) • คาบ $P = ${rvCurve.periodDays.toFixed(2)}$ วัน`, 12, 18);
      }
      if (isNight) applyNightVisionCanvasFilter(ctx, els.orbitCanvas);
    }

    // 2. Light Curve Canvas (Normal Eclipsing OR SN Ia B-band Light Curve)
    const lcSized = resizeCanvasHiDpi(els.lcCanvas);
    if (lcSized) {
      const { ctx, width, height } = lcSized;
      ctx.clearRect(0, 0, width, height);
      if (isNight || isLightMode) {
        ctx.fillStyle = isNight ? '#060000' : '#ffffff';
        ctx.fillRect(0, 0, width, height);
      }

      const pad = { top: 26, right: 16, bottom: 32, left: 52 };
      const plotW = Math.max(80, width - pad.left - pad.right);
      const plotH = Math.max(60, height - pad.top - pad.bottom);

      ctx.strokeStyle = isNight ? 'rgba(220, 38, 38, 0.22)' : (isLightMode ? 'rgba(15, 23, 42, 0.12)' : 'rgba(148, 163, 184, 0.16)');
      ctx.lineWidth = 1;
      ctx.font = '10px "JetBrains Mono", "Sarabun", "Kanit", monospace, sans-serif';
      ctx.fillStyle = isNight ? '#dc2626' : (isLightMode ? '#334155' : '#94a3b8');

      if (labState.sn1aExploded && snLc && snState) {
        const magTop = -20.0;
        const magBottom = -13.5;
        const toX = (d) => pad.left + (d / 120) * plotW;
        const toY = (m) => pad.top + ((m - magTop) / (magBottom - magTop)) * plotH;

        for (const mTick of [-19.3, -17.0, -14.5]) {
          const y = toY(mTick);
          ctx.beginPath();
          ctx.moveTo(pad.left, y);
          ctx.lineTo(pad.left + plotW, y);
          ctx.stroke();
          ctx.textAlign = 'right';
          ctx.fillText(mTick.toFixed(1), pad.left - 6, y + 3);
        }
        for (const dTick of [0, 30, 60, 90, 120]) {
          const x = toX(dTick);
          ctx.beginPath();
          ctx.moveTo(x, pad.top);
          ctx.lineTo(x, pad.top + plotH);
          ctx.stroke();
          ctx.textAlign = 'center';
          ctx.fillText(`${dTick}d`, x, pad.top + plotH + 15);
        }

        ctx.beginPath();
        snLc.points.forEach((pt, idx) => {
          const x = toX(pt.day);
          const y = toY(Math.min(magBottom, Math.max(magTop, pt.absMagB)));
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = isNight ? '#ff6b6b' : '#fbbf24';
        ctx.lineWidth = 2.6;
        ctx.stroke();

        // Peak standard candle marker
        const pkX = toX(snLc.peakDay);
        const pkY = toY(snLc.peakAbsMagB);
        ctx.font = '10px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
        ctx.fillStyle = isNight ? '#ff8a8a' : '#fde68a';
        ctx.textAlign = 'left';
        drawCanvasMath(ctx, 'Peak $M_B = -19.30$', Math.min(pad.left + plotW - 108, pkX + 8), Math.max(pad.top + 14, pkY - 4));

        // Current day dot
        ctx.beginPath();
        ctx.arc(toX(snState.day), toY(Math.min(magBottom, Math.max(magTop, snState.absMagB))), 5.2, 0, Math.PI * 2);
        ctx.fillStyle = '#38bdf8';
        ctx.fill();

        ctx.font = '600 11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
        ctx.fillStyle = isNight ? '#ff8a8a' : '#cbd5e1';
        ctx.textAlign = 'left';
        drawCanvasMath(ctx, 'กราฟแสง Supernova Type Ia ($M_B$ เทียบเวลาหลังระเบิด)', pad.left, 15);
      } else {
        const baseMax = baseLc ? Math.max(baseLc.primaryDepthMag, baseLc.secondaryDepthMag) : 0;
        const maxMag = Math.max(0.15, lc.primaryDepthMag * 1.25, lc.secondaryDepthMag * 1.25, baseMax * 1.25);
        const toX = (phi) => pad.left + phi * plotW;
        const toY = (dm) => pad.top + (dm / maxMag) * plotH;

        for (const frac of [0, 0.5, 1.0]) {
          const y = pad.top + frac * plotH;
          ctx.beginPath();
          ctx.moveTo(pad.left, y);
          ctx.lineTo(pad.left + plotW, y);
          ctx.stroke();
          ctx.textAlign = 'right';
          ctx.fillText(`+${(frac * maxMag).toFixed(2)}`, pad.left - 6, y + 3);
        }
        for (const phiTick of [0, 0.25, 0.5, 0.75, 1.0]) {
          const x = toX(phiTick);
          ctx.beginPath();
          ctx.moveTo(x, pad.top);
          ctx.lineTo(x, pad.top + plotH);
          ctx.stroke();
          ctx.textAlign = 'center';
          ctx.fillText(phiTick.toFixed(2), x, pad.top + plotH + 15);
        }

        // Dashed pure-sphere baseline comparison when proximity effects are active
        if (baseLc) {
          ctx.beginPath();
          baseLc.points.forEach((pt, idx) => {
            const x = toX(pt.phase);
            const y = toY(pt.deltaMag);
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.strokeStyle = isNight ? 'rgba(255, 138, 101, 0.35)' : 'rgba(148, 163, 184, 0.38)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.beginPath();
        lc.points.forEach((pt, idx) => {
          const x = toX(pt.phase);
          const y = toY(pt.deltaMag);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = isNight ? '#ff6b6b' : '#38bdf8';
        ctx.lineWidth = 2.6;
        ctx.stroke();

        const curX = toX(labState.phase);
        const curY = toY(curEcl.deltaMag);
        ctx.beginPath();
        ctx.arc(curX, curY, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = '#fbbf24';
        ctx.fill();

        ctx.font = '600 11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
        ctx.fillStyle = isNight ? '#ff8a8a' : '#cbd5e1';
        ctx.textAlign = 'left';
        drawCanvasMath(
          ctx,
          width < 420
            ? (baseLc ? 'กราฟแสง $\\Delta m_V$ (ทึบ=รวม • ประ=กลม)' : 'กราฟแสง $\\Delta m_V$ เทียบเฟส $\\varphi$')
            : (baseLc ? 'กราฟแสง $\\Delta m_V$ (ทึบ = รวมเอฟเฟกต์ • ประ = ทรงกลม)' : 'กราฟแสงอุปราคา $\\Delta m_V$ (mag) เทียบเฟสวงโคจร $\\varphi$'),
          pad.left,
          15,
        );
      }
      if (isNight) applyNightVisionCanvasFilter(ctx, els.lcCanvas);
    }

    // 3. Optional SB2 Radial Velocity Curve Canvas
    if (labState.showRv && !labState.sn1aExploded) {
      const rvSized = resizeCanvasHiDpi(els.rvCanvas);
      if (rvSized) {
        const { ctx, width, height } = rvSized;
        ctx.clearRect(0, 0, width, height);
        if (isNight || isLightMode) {
          ctx.fillStyle = isNight ? '#060000' : '#ffffff';
          ctx.fillRect(0, 0, width, height);
        }

        const pad = { top: 26, right: 16, bottom: 54, left: 52 };
        const plotW = Math.max(80, width - pad.left - pad.right);
        const plotH = Math.max(54, height - pad.top - pad.bottom);

        const maxAmp = Math.max(20, rvCurve.k2KmS, rvCurve.k1KmS) * 1.18;
        const vMin = labState.vSysKmS - maxAmp;
        const vMax = labState.vSysKmS + maxAmp;
        const toX = (phi) => pad.left + phi * plotW;
        const toY = (v) => pad.top + ((vMax - v) / (vMax - vMin)) * plotH;

        ctx.strokeStyle = isNight ? 'rgba(220, 38, 38, 0.22)' : (isLightMode ? 'rgba(15, 23, 42, 0.12)' : 'rgba(148, 163, 184, 0.16)');
        ctx.lineWidth = 1;
        ctx.font = '10px "JetBrains Mono", "Sarabun", "Kanit", monospace, sans-serif';
        ctx.fillStyle = isNight ? '#dc2626' : (isLightMode ? '#334155' : '#94a3b8');

        for (const vTick of [vMin, labState.vSysKmS, vMax]) {
          const y = toY(vTick);
          ctx.beginPath();
          ctx.moveTo(pad.left, y);
          ctx.lineTo(pad.left + plotW, y);
          ctx.stroke();
          ctx.textAlign = 'right';
          ctx.fillText(`${Math.round(vTick)}`, pad.left - 6, y + 3);
        }
        for (const phiTick of [0, 0.25, 0.5, 0.75, 1.0]) {
          const x = toX(phiTick);
          ctx.beginPath();
          ctx.moveTo(x, pad.top);
          ctx.lineTo(x, pad.top + plotH);
          ctx.stroke();
          ctx.textAlign = 'center';
          ctx.fillText(phiTick.toFixed(2), x, pad.top + plotH + 15);
        }

        ctx.beginPath();
        rvCurve.points.forEach((pt, idx) => {
          const x = toX(pt.phase);
          const y = toY(pt.v1KmS);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = isNight ? '#ff5252' : '#38bdf8';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        ctx.beginPath();
        rvCurve.points.forEach((pt, idx) => {
          const x = toX(pt.phase);
          const y = toY(pt.v2KmS);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = isNight ? '#ff8a65' : '#fb923c';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        const curX = toX(labState.phase);
        for (const [val, col] of [[curRv.v1KmS, '#38bdf8'], [curRv.v2KmS, '#fb923c']]) {
          ctx.beginPath();
          ctx.arc(curX, toY(val), 4.5, 0, Math.PI * 2);
          ctx.fillStyle = isNight ? '#ff5252' : col;
          ctx.fill();
        }

        ctx.font = '600 11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
        ctx.fillStyle = isNight ? '#ff8a8a' : '#cbd5e1';
        ctx.textAlign = 'left';
        drawCanvasMath(ctx, 'กราฟความเร็วเชิงรัศมี RV (km/s): $v_1$ (ฟ้า) / $v_2$ (ส้ม)', pad.left, 15);

        // Live Doppler Shift Spectral Strip (H-alpha 656.3 nm rest vs shifted Star 1 & Star 2)
        const stripY = height - 22;
        const stripH = 14;
        const restX = pad.left + plotW * 0.5;
        const sGrad = ctx.createLinearGradient(pad.left, 0, pad.left + plotW, 0);
        sGrad.addColorStop(0.0, isNight ? '#450a0a' : '#991b1b');
        sGrad.addColorStop(0.5, isNight ? '#991b1b' : '#dc2626');
        sGrad.addColorStop(1.0, isNight ? '#450a0a' : '#7f1d1d');
        ctx.fillStyle = sGrad;
        ctx.fillRect(pad.left, stripY, plotW, stripH);

        // Rest-frame dashed H-alpha marker
        ctx.save();
        ctx.setLineDash([2, 2]);
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(restX, stripY - 2); ctx.lineTo(restX, stripY + stripH + 2); ctx.stroke();
        ctx.restore();

        // Shifted lines proportional to radial velocity (km/s), accounting for |vSys| and clamped strictly inside plot
        const shiftScale = (plotW * 0.42) / Math.max(60, maxAmp + Math.abs(labState.vSysKmS));
        const x1 = Math.max(pad.left + 2, Math.min(pad.left + plotW - 2, restX + curRv.v1KmS * shiftScale));
        const x2 = Math.max(pad.left + 2, Math.min(pad.left + plotW - 2, restX + curRv.v2KmS * shiftScale));
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(x1 - 1.5, stripY, 3, stripH);
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(x2 - 1.5, stripY, 3, stripH);
        ctx.font = '500 9.5px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
        ctx.fillStyle = isNight ? '#fca5a5' : '#94a3b8';
        ctx.textAlign = 'right';
        ctx.fillText('Hα', pad.left - 8, stripY + 11);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#7dd3fc';
        ctx.fillText(plotW >= 340 ? '← น้ำเงิน (เข้าหา)' : '← น้ำเงิน', pad.left + 6, stripY + 10);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fca5a5';
        ctx.fillText(plotW >= 340 ? '(ออกห่าง) แดง →' : 'แดง →', pad.left + plotW - 6, stripY + 10);

        if (isNight) applyNightVisionCanvasFilter(ctx, els.rvCanvas);
      }
    }
  }

  function stepAnimation(ts) {
    if (!labState.playing || !labState.isVisible || (typeof document !== 'undefined' && document.hidden)) {
      labState.rafId = null;
      return;
    }
    if (labState.lastFrameTs > 0 && ts - labState.lastFrameTs < 15.5) {
      labState.rafId = window.requestAnimationFrame(stepAnimation);
      return;
    }
    if (labState.lastFrameTs > 0) {
      const dt = Math.min(0.1, (ts - labState.lastFrameTs) / 1000);
      let forceReadout = false;
      if (labState.isWhiteDwarfSystem && labState.sn1aExploded) {
        if (labState.sn1aDay < 120) {
          labState.sn1aDay = Math.min(120, labState.sn1aDay + dt * 10 * labState.speed);
        }
      } else {
        labState.phase = (labState.phase + dt * 0.14 * labState.speed) % 1;
        if (labState.isWhiteDwarfSystem) {
          labState.wdMassSolar = Math.min(CHANDRASEKHAR_MASS_SOLAR, labState.wdMassSolar + dt * 0.012 * labState.speed);
          if (labState.wdMassSolar >= CHANDRASEKHAR_MASS_SOLAR) {
            labState.sn1aExploded = true;
            labState.sn1aDay = 0.5;
            forceReadout = true;
            onSubViewChange?.();
          }
        }
      }
      drawCanvases(!forceReadout);
    }
    labState.lastFrameTs = ts;
    labState.rafId = window.requestAnimationFrame(stepAnimation);
  }

  function updateAnimationLoop() {
    const shouldRun = labState.playing && labState.isVisible && !(typeof document !== 'undefined' && document.hidden);
    if (shouldRun && labState.rafId === null) {
      labState.lastFrameTs = 0;
      labState.rafId = window.requestAnimationFrame(stepAnimation);
    } else if (!shouldRun && labState.rafId !== null) {
      window.cancelAnimationFrame(labState.rafId);
      labState.rafId = null;
    }
  }

  function render() {
    drawCanvases(false);
    updateAnimationLoop();
  }

  function bindEvents() {
    els.presetSelect?.addEventListener('change', () => {
      const preset = BINARY_PRESETS[els.presetSelect.value];
      if (!preset) return;
      labState.presetId = els.presetSelect.value;
      Object.assign(labState, preset);
      labState.wdMassSolar = preset.m1Solar;
      labState.sn1aExploded = false;
      labState.sn1aDay = 0;
      syncSliders();
      render();
      onSubViewChange?.();
    });

    els.playBtn?.addEventListener('click', () => {
      labState.playing = !labState.playing;
      render();
    });

    els.speedSelect?.addEventListener('change', () => {
      const sp = Number.parseFloat(els.speedSelect.value);
      if (Number.isFinite(sp) && sp > 0) labState.speed = sp;
    });

    els.showRvToggle?.addEventListener('click', () => {
      labState.showRv = !labState.showRv;
      render();
      onSubViewChange?.();
    });

    const bindToggle = (el, prop) => {
      el?.addEventListener('click', () => {
        labState[prop] = !labState[prop];
        render();
      });
    };
    bindToggle(els.rocheToggle, 'showRoche');
    bindToggle(els.gravDarkToggle, 'gravityDarkening');
    bindToggle(els.reflectToggle, 'reflection');
    bindToggle(els.limbDarkToggle, 'limbDarkening');

    els.triggerSn1aBtn?.addEventListener('click', () => {
      labState.isWhiteDwarfSystem = true;
      labState.wdMassSolar = CHANDRASEKHAR_MASS_SOLAR;
      labState.sn1aExploded = true;
      labState.sn1aDay = Math.max(1.0, labState.sn1aDay);
      labState.playing = true;
      syncSliders();
      render();
      onSubViewChange?.();
    });

    els.resetSn1aBtn?.addEventListener('click', () => {
      labState.wdMassSolar = 1.32;
      labState.m1Solar = 1.32;
      labState.sn1aExploded = false;
      labState.sn1aDay = 0;
      syncSliders();
      render();
      onSubViewChange?.();
    });

    els.sn1aDaySlider?.addEventListener('input', () => {
      labState.sn1aDay = Number.parseFloat(els.sn1aDaySlider.value);
      render();
    });

    const bindSlider = (el, prop, minSepClamp = false) => {
      el?.addEventListener('input', () => {
        const val = Number.parseFloat(el.value);
        labState[prop] = val;
        if (prop === 'm1Solar' && labState.isWhiteDwarfSystem) {
          labState.wdMassSolar = Math.min(CHANDRASEKHAR_MASS_SOLAR, val);
          if (labState.wdMassSolar >= CHANDRASEKHAR_MASS_SOLAR) {
            labState.sn1aExploded = true;
          } else {
            labState.sn1aExploded = false;
            labState.sn1aDay = 0;
          }
        }
        if (minSepClamp) {
          enforceSeparationBounds();
        }
        render();
      });
    };

    bindSlider(els.m1Slider, 'm1Solar');
    bindSlider(els.qSlider, 'qRatio');
    bindSlider(els.vsysSlider, 'vSysKmS');
    bindSlider(els.r1Slider, 'r1Solar', true);
    bindSlider(els.r2Slider, 'r2Solar', true);
    bindSlider(els.t1Slider, 't1K');
    bindSlider(els.t2Slider, 't2K');
    bindSlider(els.sepSlider, 'separationSolar', true);
    bindSlider(els.incSlider, 'inclinationDeg');
    bindSlider(els.phaseSlider, 'phase');

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        updateAnimationLoop();
      });
    }

    // Direct 3D drag on #binaryOrbitCanvas: vertical tilts inclination i, horizontal scrubs phase
    if (els.orbitCanvas) {
      let bDrag = false;
      let bLx = 0; let bLy = 0;
      els.orbitCanvas.addEventListener('pointerdown', (e) => {
        if (labState.sn1aExploded) return;
        bDrag = true; bLx = e.clientX; bLy = e.clientY;
        els.orbitCanvas.setPointerCapture?.(e.pointerId);
      });
      els.orbitCanvas.addEventListener('pointermove', (e) => {
        if (!bDrag) return;
        const dx = e.clientX - bLx;
        const dy = e.clientY - bLy;
        bLx = e.clientX; bLy = e.clientY;
        labState.phase = (((labState.phase + dx * 0.0032) % 1) + 1) % 1;
        labState.inclinationDeg = Math.max(0, Math.min(90, labState.inclinationDeg - dy * 0.35));
        syncSliders();
        render();
      });
      const endBinDrag = () => { bDrag = false; };
      els.orbitCanvas.addEventListener('pointerup', endBinDrag);
      els.orbitCanvas.addEventListener('pointercancel', endBinDrag);
    }
  }

  syncSliders();
  bindEvents();

  return {
    render,
    handleResize: () => drawCanvases(false),
    setVisible(visible) {
      labState.isVisible = Boolean(visible);
      updateAnimationLoop();
    },
    getSubViewState() {
      return {
        isWhiteDwarfSystem: labState.isWhiteDwarfSystem,
        sn1aExploded: labState.sn1aExploded,
        showRv: labState.showRv,
        presetId: labState.presetId,
      };
    },
  };
}
