/**
 * Eclipsing Binary Star Projected Geometry & Synthetic V-Band Light Curve.
 * Pure ES6 module with zero DOM dependencies.
 */

import { CONSTANTS, assertFinite, assertPositiveFinite } from './constants.js?v=73';
import { planckRadiance } from './radiation.js?v=73';

const V_BAND_NM = 551;
const DAY_S = 86400;
const HC_OVER_LK_V = (CONSTANTS.H_PLANCK * CONSTANTS.C_LIGHT) / (V_BAND_NM * 1e-9 * CONSTANTS.K_BOLTZ);

export const CHANDRASEKHAR_MASS_SOLAR = 1.44;

function clampUnit(v) {
  return Math.max(-1, Math.min(1, v));
}

function lambertPhaseFunction(cosAlpha) {
  const c = clampUnit(cosAlpha);
  const alpha = Math.acos(c);
  return (Math.sin(alpha) + (Math.PI - alpha) * c) / Math.PI;
}

function gravityDarkeningTauV(tempK) {
  const beta = tempK >= 7500 ? 0.25 : 0.08;
  const x = HC_OVER_LK_V / tempK;
  return (beta * x) / (1 - Math.exp(-x));
}

/**
 * Eggleton (1983) effective Roche-lobe radius ratio R_L / a for mass ratio q = M_star / M_companion.
 */
export function eggletonRocheRadiusRatio(q) {
  assertPositiveFinite(q, 'q');
  const q13 = q ** (1 / 3);
  const q23 = q13 * q13;
  return (0.49 * q23) / (0.6 * q23 + Math.log(1 + q13));
}

/**
 * Dimensionless Kopal Roche potential Omega(x, y) in orbital plane (z = 0),
 * with M1 at (0, 0), M2 at (1, 0), and mass ratio q = M2 / M1.
 */
export function rochePotential2D(x, y, q) {
  assertFinite(x, 'x');
  assertFinite(y, 'y');
  assertPositiveFinite(q, 'q');
  const r1 = Math.max(1e-6, Math.hypot(x, y));
  const r2 = Math.max(1e-6, Math.hypot(x - 1, y));
  const xCm = q / (1 + q);
  const dxCm = x - xCm;
  return 1 / r1 + q / r2 + 0.5 * (1 + q) * (dxCm * dxCm + y * y);
}

/**
 * Inner Lagrange point x_L1 (in units of separation a measured from M1 toward M2)
 * for mass ratio q = M2 / M1 via bisection.
 */
export function solveLagrangeL1(q) {
  assertPositiveFinite(q, 'q');
  let lo = 1e-6;
  let hi = 1 - 1e-6;
  for (let i = 0; i < 60; i += 1) {
    const mid = 0.5 * (lo + hi);
    const force = -1 / (mid * mid) + q / ((1 - mid) * (1 - mid)) + (1 + q) * mid - q;
    if (force < 0) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

/**
 * Compute Eggleton Roche-lobe radii, filling factors (R / R_L), and binary morphology class
 * (Detached EA, Semi-Detached EB, or Contact W UMa / EW).
 */
export function rocheLobeGeometry({ m1Solar = 1, m2Solar = 1, separationSolar, r1Solar, r2Solar }) {
  assertPositiveFinite(m1Solar, 'm1Solar');
  assertPositiveFinite(m2Solar, 'm2Solar');
  assertPositiveFinite(separationSolar, 'separationSolar');
  assertPositiveFinite(r1Solar, 'r1Solar');
  assertPositiveFinite(r2Solar, 'r2Solar');

  const q = m2Solar / m1Solar;
  const rL1Solar = separationSolar * eggletonRocheRadiusRatio(1 / q);
  const rL2Solar = separationSolar * eggletonRocheRadiusRatio(q);
  const fill1 = r1Solar / rL1Solar;
  const fill2 = r2Solar / rL2Solar;
  const xL1Frac = solveLagrangeL1(q);

  let morphology = 'detached';
  let lightCurveClass = 'EA';
  let morphologyTh = 'ดาวคู่แยกตัว (Detached • EA)';
  let massTransferDirection = 'none';

  if (fill1 >= 0.98 && fill2 >= 0.98) {
    morphology = 'contact';
    lightCurveClass = 'EW';
    morphologyTh = 'ดาวคู่สัมผัส (Contact • W UMa / EW)';
    massTransferDirection = 'shared';
  } else if (fill1 >= 0.98) {
    morphology = 'semi-detached-1';
    lightCurveClass = 'EB';
    morphologyTh = 'ดาวคู่กึ่งสัมผัส ($M_1$ ถ่ายเทมวล • EB)';
    massTransferDirection = '1->2';
  } else if (fill2 >= 0.98) {
    morphology = 'semi-detached-2';
    lightCurveClass = 'EB';
    morphologyTh = 'ดาวคู่กึ่งสัมผัส ($M_2$ ถ่ายเทมวล • EB)';
    massTransferDirection = '2->1';
  }

  return {
    q,
    rL1Solar,
    rL2Solar,
    fill1,
    fill2,
    xL1Frac,
    morphology,
    lightCurveClass,
    morphologyTh,
    massTransferDirection,
  };
}

/**
 * Trace exact critical equipotential Roche-lobe contour (figure-8 around M1 and M2)
 * in center-of-mass coordinates (units of separation a).
 */
export function sampleRocheLobeContour(q, samplesPerLobe = 48) {
  assertPositiveFinite(q, 'q');
  const n = Math.max(16, Math.round(samplesPerLobe));
  const xL1 = solveLagrangeL1(q);
  const omegaL1 = rochePotential2D(xL1, 0, q);
  const xCm = q / (1 + q);

  const traceLobe = (cx, rMax) => {
    const pts = [];
    for (let i = 0; i < n; i += 1) {
      const ang = (2 * Math.PI * i) / n;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      let lo = 1e-4;
      let hi = rMax;
      if (rochePotential2D(cx + hi * cosA, hi * sinA, q) >= omegaL1) {
        pts.push({ x: cx + hi * cosA - xCm, y: hi * sinA });
        continue;
      }
      for (let iter = 0; iter < 28; iter += 1) {
        const mid = 0.5 * (lo + hi);
        const val = rochePotential2D(cx + mid * cosA, mid * sinA, q);
        if (val > omegaL1) lo = mid;
        else hi = mid;
      }
      const r = 0.5 * (lo + hi);
      pts.push({ x: cx + r * cosA - xCm, y: r * sinA });
    }
    return pts;
  };

  return {
    lobe1: traceLobe(0, xL1),
    lobe2: traceLobe(1, 1 - xL1),
    xL1Cm: xL1 - xCm,
    xCm,
  };
}

/**
 * Fraction of total disk flux blocked during eclipse assuming linear limb darkening
 * I(mu) = 1 - u * (1 - mu), integrated over concentric radial annuli.
 */
export function limbDarkenedBlockedFraction(rEclipsed, rOcculter, dist, u, rings = 24) {
  assertPositiveFinite(rEclipsed, 'rEclipsed');
  assertPositiveFinite(rOcculter, 'rOcculter');
  assertFinite(dist, 'dist');
  assertFinite(u, 'u');

  const d = Math.abs(dist);
  if (d >= rEclipsed + rOcculter) {
    return 0;
  }
  if (u <= 0) {
    return circleOverlapArea(rEclipsed, rOcculter, d) / (Math.PI * rEclipsed * rEclipsed);
  }

  const dr = rEclipsed / rings;
  let prevOv = 0;
  let blockedNum = 0;
  let totalNum = 0;
  for (let k = 1; k <= rings; k += 1) {
    const rOut = k * dr;
    const rIn = (k - 1) * dr;
    const rMid = (k - 0.5) * dr;
    const mu = Math.sqrt(Math.max(0, 1 - (rMid / rEclipsed) ** 2));
    const intensity = 1 - u * (1 - mu);
    const ringArea = Math.PI * (rOut * rOut - rIn * rIn);
    const ov = circleOverlapArea(rOut, rOcculter, d);
    const ovRing = Math.max(0, ov - prevOv);
    prevOv = ov;
    blockedNum += ovRing * intensity;
    totalNum += ringArea * intensity;
  }
  return totalNum > 0 ? blockedNum / totalNum : 0;
}

/**
 * Analytical intersection area of two circular disks of radii r1, r2
 * separated by center-to-center distance d.
 */
export function circleOverlapArea(r1, r2, d) {
  assertPositiveFinite(r1, 'r1');
  assertPositiveFinite(r2, 'r2');
  assertFinite(d, 'd');
  const dist = Math.abs(d);

  if (dist >= r1 + r2) {
    return 0;
  }
  if (dist <= Math.abs(r1 - r2)) {
    const rMin = Math.min(r1, r2);
    return Math.PI * rMin * rMin;
  }

  const clampUnit = (v) => Math.max(-1, Math.min(1, v));
  const cos1 = clampUnit((dist * dist + r1 * r1 - r2 * r2) / (2 * dist * r1));
  const cos2 = clampUnit((dist * dist + r2 * r2 - r1 * r1) / (2 * dist * r2));
  const part1 = r1 * r1 * Math.acos(cos1);
  const part2 = r2 * r2 * Math.acos(cos2);
  const heronTerm = (-dist + r1 + r2) * (dist + r1 - r2) * (dist - r1 + r2) * (dist + r1 + r2);
  const part3 = 0.5 * Math.sqrt(Math.max(0, heronTerm));
  return part1 + part2 - part3;
}

/**
 * Instantaneous projected sky geometry and V-band photometric state at orbital phase [0, 1].
 * Phase 0 corresponds to inferior conjunction of Star 2 (Star 2 in front of Star 1 -> primary eclipse
 * when T_1 >= T_2); Phase 0.5 corresponds to Star 1 in front of Star 2 (secondary eclipse).
 */
export function eclipsingBinaryPhaseState(params, phase) {
  const {
    r1Solar,
    r2Solar,
    t1K,
    t2K,
    separationSolar,
    inclinationDeg,
    m1Solar = 1,
    m2Solar = 1,
    effects = null,
    fluxRefOverride = null,
  } = params;

  assertPositiveFinite(r1Solar, 'r1Solar');
  assertPositiveFinite(r2Solar, 'r2Solar');
  assertPositiveFinite(t1K, 't1K');
  assertPositiveFinite(t2K, 't2K');
  assertPositiveFinite(separationSolar, 'separationSolar');
  assertPositiveFinite(m1Solar, 'm1Solar');
  assertPositiveFinite(m2Solar, 'm2Solar');
  assertFinite(inclinationDeg, 'inclinationDeg');
  assertFinite(phase, 'phase');

  const wrappedPhase = ((phase % 1) + 1) % 1;
  const theta = 2 * Math.PI * wrappedPhase;
  const incRad = (inclinationDeg * Math.PI) / 180;

  // Barycentric orbital semi-major fractions around center of mass (a1 + a2 = a)
  const totalMass = m1Solar + m2Solar;
  const q = m2Solar / m1Solar;
  const a1Solar = separationSolar * (m2Solar / totalMass);
  const a2Solar = separationSolar * (m1Solar / totalMass);

  // Projected sky plane (X along line of nodes, Y perpendicular, Z toward observer)
  const sinTheta = Math.sin(theta);
  const cosTheta = Math.cos(theta);
  const cosInc = Math.cos(incRad);
  const sinInc = Math.sin(incRad);

  const star2X = a2Solar * sinTheta;
  const star2Y = -a2Solar * cosTheta * cosInc;
  const star2Z = a2Solar * cosTheta * sinInc; // > 0 when closer to observer

  const star1X = -a1Solar * sinTheta;
  const star1Y = a1Solar * cosTheta * cosInc;
  const star1Z = -a1Solar * cosTheta * sinInc;

  const dx = star2X - star1X;
  const dy = star2Y - star1Y;
  const projectedSepSolar = Math.hypot(dx, dy);

  const frontStar = star2Z >= star1Z ? 2 : 1;
  const s1 = planckRadiance(V_BAND_NM, t1K);
  const s2 = planckRadiance(V_BAND_NM, t2K);
  const f1 = Math.PI * r1Solar * r1Solar * s1;
  const f2 = Math.PI * r2Solar * r2Solar * s2;
  const fTotal = f1 + f2;

  const overlapArea = circleOverlapArea(r1Solar, r2Solar, projectedSepSolar);
  const u1 = t1K >= 7500 ? 0.35 : 0.60;
  const u2 = t2K >= 7500 ? 0.35 : 0.60;

  const useLimbDark = Boolean(effects?.limbDarkening);
  const useGravDark = Boolean(effects?.gravityDarkening);
  const useRefl = Boolean(effects?.reflection);

  const fracBlocked1 = useLimbDark
    ? limbDarkenedBlockedFraction(r1Solar, r2Solar, projectedSepSolar, u1)
    : overlapArea / (Math.PI * r1Solar * r1Solar);
  const fracBlocked2 = useLimbDark
    ? limbDarkenedBlockedFraction(r2Solar, r1Solar, projectedSepSolar, u2)
    : overlapArea / (Math.PI * r2Solar * r2Solar);

  const blockedFlux = frontStar === 2 ? f1 * fracBlocked1 : f2 * fracBlocked2;

  let dfEllip = 0;
  if (useGravDark) {
    const rL1 = separationSolar * eggletonRocheRadiusRatio(1 / q);
    const rL2 = separationSolar * eggletonRocheRadiusRatio(q);
    const fill1 = Math.min(1.25, r1Solar / rL1);
    const fill2 = Math.min(1.25, r2Solar / rL2);
    const tau1 = gravityDarkeningTauV(t1K);
    const tau2 = gravityDarkeningTauV(t2K);
    const rawEll1 = ((15 + u1) / (15 - 5 * u1)) * ((1 + tau1) / 4) * q * ((r1Solar / separationSolar) ** 3)
      * (1 + 1.4 * Math.max(0, fill1 - 0.75));
    const rawEll2 = ((15 + u2) / (15 - 5 * u2)) * ((1 + tau2) / 4) * (1 / q) * ((r2Solar / separationSolar) ** 3)
      * (1 + 1.4 * Math.max(0, fill2 - 0.75));
    const aEll1 = Math.min(0.30, rawEll1);
    const aEll2 = Math.min(0.30, rawEll2);
    dfEllip = -(f1 * aEll1 + f2 * aEll2) * sinInc * sinInc * Math.cos(2 * theta);
  }

  let dfRefl = 0;
  if (useRefl) {
    const alb1 = t1K >= 7500 ? 1.0 : 0.5;
    const alb2 = t2K >= 7500 ? 1.0 : 0.5;
    const vis1 = frontStar === 1 ? 1 : Math.max(0, 1 - fracBlocked1);
    const vis2 = frontStar === 2 ? 1 : Math.max(0, 1 - fracBlocked2);
    const ampRefl2 = (2 / 3) * alb2 * ((r2Solar / separationSolar) ** 2) * f1;
    const ampRefl1 = (2 / 3) * alb1 * ((r1Solar / separationSolar) ** 2) * f2;
    dfRefl = ampRefl2 * lambertPhaseFunction(-cosTheta * sinInc) * vis2
      + ampRefl1 * lambertPhaseFunction(cosTheta * sinInc) * vis1;
  }

  const rawObservedFlux = Math.max(1e-30, fTotal + dfEllip + dfRefl - blockedFlux);
  const fluxRef = fluxRefOverride && fluxRefOverride > 0 ? fluxRefOverride : fTotal;
  const fluxRatio = rawObservedFlux / fluxRef;
  const deltaMag = -2.5 * Math.log10(Math.max(1e-30, fluxRatio));

  return {
    phase: wrappedPhase,
    a1Solar,
    a2Solar,
    star1X,
    star1Y,
    star1Z,
    star2X,
    star2Y,
    star2Z,
    projectedSepSolar,
    frontStar,
    overlapArea,
    rawObservedFlux,
    fluxRatio,
    deltaMag,
    dfEllip,
    dfRefl,
    isOverlappingOrbit: separationSolar <= r1Solar + r2Solar,
    s1,
    s2,
  };
}

/**
 * Sample synthetic V-band eclipsing binary light curve over [0, 1] orbital phase.
 */
export function sampleEclipsingLightCurve(params, steps = 200) {
  if (!Number.isInteger(steps) || steps < 20) {
    throw new RangeError(`steps must be an integer >= 20 (got ${steps})`);
  }

  const roche = rocheLobeGeometry({
    m1Solar: params.m1Solar ?? 1,
    m2Solar: params.m2Solar ?? 1,
    separationSolar: params.separationSolar,
    r1Solar: params.r1Solar,
    r2Solar: params.r2Solar,
  });

  const rawStates = [];
  let maxFlux = 0;
  for (let i = 0; i <= steps; i += 1) {
    const phase = i / steps;
    const st = eclipsingBinaryPhaseState(params, phase);
    rawStates.push(st);
    if (st.rawObservedFlux > maxFlux) maxFlux = st.rawObservedFlux;
  }

  const hasProximityFx = Boolean(params.effects?.gravityDarkening || params.effects?.reflection);
  const fTotal = (Math.PI * params.r1Solar * params.r1Solar * planckRadiance(V_BAND_NM, params.t1K))
    + (Math.PI * params.r2Solar * params.r2Solar * planckRadiance(V_BAND_NM, params.t2K));
  const fRef = hasProximityFx ? Math.max(maxFlux, fTotal * 1e-6) : fTotal;

  const points = rawStates.map((st, idx) => {
    const ratio = st.rawObservedFlux / fRef;
    return {
      phase: idx / steps,
      deltaMag: -2.5 * Math.log10(Math.max(1e-30, ratio)),
      fluxRatio: ratio,
    };
  });

  const phase0State = eclipsingBinaryPhaseState({ ...params, fluxRefOverride: fRef }, 0);
  const phaseHalfState = eclipsingBinaryPhaseState({ ...params, fluxRefOverride: fRef }, 0.5);
  const isEclipsing = phase0State.overlapArea > 0 || phaseHalfState.overlapArea > 0;
  const rMin = Math.min(params.r1Solar, params.r2Solar);
  const isTotal = isEclipsing && phase0State.projectedSepSolar <= Math.abs(params.r1Solar - params.r2Solar) + 1e-9;
  const primaryPhase = phase0State.deltaMag >= phaseHalfState.deltaMag ? 0 : 0.5;
  const primaryDepthMag = Math.max(phase0State.deltaMag, phaseHalfState.deltaMag);
  const secondaryDepthMag = Math.min(phase0State.deltaMag, phaseHalfState.deltaMag);

  return {
    points,
    fRef,
    roche,
    primaryDepthMag,
    secondaryDepthMag,
    primaryPhase,
    isOverlappingOrbit: params.separationSolar <= params.r1Solar + params.r2Solar,
    isEclipsing,
    isTotal,
    minSepAtConjunctionSolar: phase0State.projectedSepSolar,
    rSumSolar: params.r1Solar + params.r2Solar,
    rMinUsed: rMin,
  };
}

/**
 * Circular Keplerian period and radial velocity semi-amplitudes K1, K2 (km/s)
 * for a double-lined spectroscopic binary (SB2).
 */
export function spectroscopicBinaryAmplitudes({ m1Solar, m2Solar, separationSolar, inclinationDeg }) {
  assertPositiveFinite(m1Solar, 'm1Solar');
  assertPositiveFinite(m2Solar, 'm2Solar');
  assertPositiveFinite(separationSolar, 'separationSolar');
  assertFinite(inclinationDeg, 'inclinationDeg');

  const totalMassSolar = m1Solar + m2Solar;
  const totalMassKg = totalMassSolar * CONSTANTS.M_SUN;
  const sepM = separationSolar * CONSTANTS.R_SUN;
  const periodSec = 2 * Math.PI * Math.sqrt((sepM ** 3) / (CONSTANTS.G_NEWTON * totalMassKg));
  const periodDays = periodSec / DAY_S;

  const incRad = (inclinationDeg * Math.PI) / 180;
  const sinInc = Math.sin(incRad);
  const sin3Inc = sinInc ** 3;

  const a1M = sepM * (m2Solar / totalMassSolar);
  const a2M = sepM * (m1Solar / totalMassSolar);
  const k1KmS = ((2 * Math.PI * a1M * sinInc) / periodSec) / 1000;
  const k2KmS = ((2 * Math.PI * a2M * sinInc) / periodSec) / 1000;

  return {
    periodSec,
    periodDays,
    q: m2Solar / m1Solar,
    a1Solar: separationSolar * (m2Solar / totalMassSolar),
    a2Solar: separationSolar * (m1Solar / totalMassSolar),
    k1KmS,
    k2KmS,
    m1Sin3iSolar: m1Solar * sin3Inc,
    m2Sin3iSolar: m2Solar * sin3Inc,
  };
}

/**
 * Radial velocities v1, v2 (km/s) at orbital phase in [0, 1] consistent with conjunction phasing:
 * Phase 0 (Star 2 in front of Star 1) -> zero RV relative to v_sys;
 * Phase 0.25 -> Star 1 moving toward observer (blueshift, v1 < v_sys), Star 2 moving away (v2 > v_sys).
 */
export function radialVelocityAtPhase({ k1KmS, k2KmS, vSysKmS = 0 }, phase) {
  assertFinite(k1KmS, 'k1KmS');
  assertFinite(k2KmS, 'k2KmS');
  assertFinite(vSysKmS, 'vSysKmS');
  assertFinite(phase, 'phase');

  const wrappedPhase = ((phase % 1) + 1) % 1;
  const theta = 2 * Math.PI * wrappedPhase;
  const sinTheta = Math.sin(theta);

  return {
    phase: wrappedPhase,
    v1KmS: vSysKmS - k1KmS * sinTheta,
    v2KmS: vSysKmS + k2KmS * sinTheta,
  };
}

/**
 * Exact ระดับท้าทาย SB2 inverse solver: recover M1*sin^3(i), M2*sin^3(i), and q from P (days), K1, K2 (km/s).
 */
export function inverseBinaryMassSin3i({ periodDays, k1KmS, k2KmS }) {
  assertPositiveFinite(periodDays, 'periodDays');
  assertPositiveFinite(k1KmS, 'k1KmS');
  assertPositiveFinite(k2KmS, 'k2KmS');

  const periodSec = periodDays * DAY_S;
  const k1Ms = k1KmS * 1000;
  const k2Ms = k2KmS * 1000;
  const kSumSq = (k1Ms + k2Ms) ** 2;
  const factor = periodSec / (2 * Math.PI * CONSTANTS.G_NEWTON);

  const m1Sin3iSolar = (factor * kSumSq * k2Ms) / CONSTANTS.M_SUN;
  const m2Sin3iSolar = (factor * kSumSq * k1Ms) / CONSTANTS.M_SUN;

  return {
    m1Sin3iSolar,
    m2Sin3iSolar,
    totalSin3iSolar: m1Sin3iSolar + m2Sin3iSolar,
    q: k1KmS / k2KmS,
  };
}

/**
 * Sample full SB2 radial velocity curves v1(phase) and v2(phase) over [0, 1].
 */
export function sampleRadialVelocityCurve(params, steps = 180) {
  if (!Number.isInteger(steps) || steps < 20) {
    throw new RangeError(`steps must be an integer >= 20 (got ${steps})`);
  }
  const amp = spectroscopicBinaryAmplitudes(params);
  const vSysKmS = params.vSysKmS ?? 0;
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const phase = i / steps;
    const rv = radialVelocityAtPhase({ k1KmS: amp.k1KmS, k2KmS: amp.k2KmS, vSysKmS }, phase);
    points.push(rv);
  }
  return {
    ...amp,
    vSysKmS,
    points,
  };
}

/**
 * Estimate T2 / T1 surface temperature ratio from bolometric/total-eclipse fractional flux drops:
 * (T2 / T1) ≈ (Delta F_sec / Delta F_pri)^(1/4).
 */
export function tempRatioFromEclipseDepths(primaryFluxDrop, secondaryFluxDrop) {
  assertPositiveFinite(primaryFluxDrop, 'primaryFluxDrop');
  assertPositiveFinite(secondaryFluxDrop, 'secondaryFluxDrop');
  return (secondaryFluxDrop / primaryFluxDrop) ** 0.25;
}

function rawSn1aRelFlux(day, mNiSolar) {
  if (day <= 0.05) return 1e-6;
  const tauNi = 8.8;
  const tauCo = 111.3;
  const tRise = 13.8;
  const qNi = Math.exp(-day / tauNi);
  const qCo = 0.22 * (Math.exp(-day / tauCo) - Math.exp(-day / tauNi));
  const gammaTrap = day > 1.0 ? 1 - 0.65 * Math.exp(-((42 / day) ** 2)) : 1;
  const rise = 1 - Math.exp(-((day / tRise) ** 2.4));
  const coolDrop = 0.24 + 0.76 * Math.exp(-((Math.max(0, day - 17.5) / 14.5) ** 1.35));
  return Math.max(1e-8, (mNiSolar / 0.6) * (qNi + qCo * gammaTrap) * rise * coolDrop);
}

/**
 * Synthetic Type Ia Supernova B-band state at post-explosion day (Ni-56 -> Co-56 -> Fe-56 chain).
 */
export function typeIaSupernovaStateAtDay(day, mNiSolar = 0.6, fPeakRef = null) {
  assertFinite(day, 'day');
  assertPositiveFinite(mNiSolar, 'mNiSolar');
  const d = Math.max(0, day);
  let fPeak = fPeakRef;
  if (!fPeak || fPeak <= 0) {
    fPeak = 1e-8;
    for (let t = 0.5; t <= 40; t += 0.5) {
      fPeak = Math.max(fPeak, rawSn1aRelFlux(t, mNiSolar));
    }
  }
  const relFlux = rawSn1aRelFlux(d, mNiSolar);
  const absMagB = -19.30 - 2.5 * Math.log10(relFlux / fPeak);
  const ejectaRadiusAu = (10000e3 * d * DAY_S) / CONSTANTS.AU_M;

  let phaseLabelTh = 'ช่วงกำลังสว่างขึ้น ($^{56}\\mathrm{Ni} \\to {}^{56}\\mathrm{Co}$ Diffusion Rise)';
  if (d >= 15 && d <= 21) phaseLabelTh = 'จุดสูงสุดเทียนมาตรฐาน (Peak $M_B \\approx -19.30\\ \\mathrm{mag}$)';
  else if (d > 21 && d <= 45) phaseLabelTh = 'ช่วงลดแสงหลังจุดสูงสุด ($\\Delta m_{15}(B) \\approx 1.17\\ \\mathrm{mag}$)';
  else if (d > 45) phaseLabelTh = 'ช่วงหางกัมมันตรังสี ($^{56}\\mathrm{Co} \\to {}^{56}\\mathrm{Fe}$ Decay Tail)';

  return {
    day: d,
    absMagB,
    relFlux: relFlux / fPeak,
    ejectaRadiusAu,
    phaseLabelTh,
  };
}

/**
 * Sample Type Ia Supernova B-band light curve from day 0 to maxDays.
 */
export function typeIaSupernovaLightCurve(maxDays = 120, steps = 120, mNiSolar = 0.6) {
  assertPositiveFinite(maxDays, 'maxDays');
  assertPositiveFinite(mNiSolar, 'mNiSolar');
  const n = Math.max(20, Math.round(steps));

  let fPeak = 1e-8;
  let tPeakDay = 17.5;
  for (let t = 0.5; t <= Math.min(maxDays, 40); t += 0.5) {
    const f = rawSn1aRelFlux(t, mNiSolar);
    if (f > fPeak) {
      fPeak = f;
      tPeakDay = t;
    }
  }

  const points = [];
  for (let i = 0; i <= n; i += 1) {
    const d = (i / n) * maxDays;
    points.push(typeIaSupernovaStateAtDay(d, mNiSolar, fPeak));
  }

  const st15 = typeIaSupernovaStateAtDay(tPeakDay + 15, mNiSolar, fPeak);
  const peakAbsMagB = -19.30;
  const dm15B = st15.absMagB - peakAbsMagB;

  return {
    points,
    peakDay: tPeakDay,
    peakAbsMagB,
    dm15B,
    fPeak,
    mNiSolar,
  };
}
