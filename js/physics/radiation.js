/**
 * Blackbody Radiation, Wien's Law, Stefan-Boltzmann Law & Spectral Color.
 * Pure ES6 module using IAU 2015 & CODATA 2018 constants.
 */

import { CONSTANTS, assertFinite, assertPositiveFinite } from './constants.js?v=55';

export const UBV_BANDS = Object.freeze({
  U: Object.freeze({ centerNm: 365, fwhmNm: 66, label: 'U', color: '#a855f7' }),
  B: Object.freeze({ centerNm: 445, fwhmNm: 94, label: 'B', color: '#3b82f6' }),
  V: Object.freeze({ centerNm: 551, fwhmNm: 88, label: 'V', color: '#22c55e' }),
});

/**
 * Planck spectral radiance B_lambda(lambda, T) in W sr^-1 m^-3.
 * @param {number} lambdaNm Wavelength in nanometers (nm)
 * @param {number} tempK Effective blackbody temperature in Kelvin (K)
 * @returns {number} Spectral radiance in W sr^-1 m^-3
 */
export function planckRadiance(lambdaNm, tempK) {
  assertPositiveFinite(lambdaNm, 'lambdaNm');
  assertPositiveFinite(tempK, 'tempK');

  const lambdaM = lambdaNm * 1e-9;
  const { H_PLANCK, C_LIGHT, K_BOLTZ } = CONSTANTS;
  const exponent = (H_PLANCK * C_LIGHT) / (lambdaM * K_BOLTZ * tempK);

  if (exponent > 709) {
    return 0;
  }

  const numerator = 2 * H_PLANCK * C_LIGHT * C_LIGHT;
  const lambda5 = lambdaM ** 5;
  return (numerator / lambda5) / Math.expm1(exponent);
}

/**
 * Ratio of Planck spectral radiances at two wavelengths for a fixed temperature:
 * B_lambda(lambda1, T) / B_lambda(lambda2, T).
 */
export function planckFluxRatio(lambda1Nm, lambda2Nm, tempK) {
  const b1 = planckRadiance(lambda1Nm, tempK);
  const b2 = planckRadiance(lambda2Nm, tempK);
  if (b2 === 0) {
    return b1 === 0 ? 1 : Infinity;
  }
  return b1 / b2;
}

/**
 * Ratio of Planck spectral radiances at a fixed wavelength for two temperatures:
 * B_lambda(lambda, T1) / B_lambda(lambda, T2).
 */
export function planckTempRatio(lambdaNm, temp1K, temp2K) {
  const b1 = planckRadiance(lambdaNm, temp1K);
  const b2 = planckRadiance(lambdaNm, temp2K);
  if (b2 === 0) {
    return b1 === 0 ? 1 : Infinity;
  }
  return b1 / b2;
}

/**
 * Wien's displacement peak wavelength in nanometers (nm).
 */
export function wienPeakNm(tempK) {
  assertPositiveFinite(tempK, 'tempK');
  return (CONSTANTS.B_WIEN / tempK) * 1e9;
}

/**
 * Blackbody temperature (K) inferred from Wien's peak wavelength (nm).
 */
export function tempFromWienPeakNm(lambdaMaxNm) {
  assertPositiveFinite(lambdaMaxNm, 'lambdaMaxNm');
  return CONSTANTS.B_WIEN / (lambdaMaxNm * 1e-9);
}

/**
 * Stefan-Boltzmann emergent surface flux F = sigma * T^4 (W m^-2).
 */
export function stefanBoltzmannFlux(tempK) {
  assertPositiveFinite(tempK, 'tempK');
  return CONSTANTS.SIGMA * tempK ** 4;
}

/**
 * Relative emergent surface flux compared to the Sun:
 * F / F_sun = (T / T_eff_sun)^4.
 */
export function relativeSurfaceFluxSolar(tempK) {
  assertPositiveFinite(tempK, 'tempK');
  return (tempK / CONSTANTS.T_EFF_SUN) ** 4;
}

/**
 * Total stellar luminosity in Watts (W) from radius (in R_sun) and T_eff (K).
 */
export function luminosityWatts(radiusSolar, tempK) {
  assertPositiveFinite(radiusSolar, 'radiusSolar');
  assertPositiveFinite(tempK, 'tempK');
  const radiusM = radiusSolar * CONSTANTS.R_SUN;
  return 4 * Math.PI * radiusM * radiusM * stefanBoltzmannFlux(tempK);
}

/**
 * Total stellar luminosity in solar units (L / L_sun) via normalized scaling:
 * L / L_sun = (R / R_sun)^2 * (T / T_eff_sun)^4.
 */
export function luminositySolar(radiusSolar, tempK) {
  assertPositiveFinite(radiusSolar, 'radiusSolar');
  assertPositiveFinite(tempK, 'tempK');
  return radiusSolar ** 2 * (tempK / CONSTANTS.T_EFF_SUN) ** 4;
}

/**
 * Stellar radius in solar units (R / R_sun) from L / L_sun and T_eff (K).
 */
export function radiusSolarFromLT(lumSolar, tempK) {
  assertPositiveFinite(lumSolar, 'lumSolar');
  assertPositiveFinite(tempK, 'tempK');
  return Math.sqrt(lumSolar) * (CONSTANTS.T_EFF_SUN / tempK) ** 2;
}

/**
 * Sample Planck spectrum uniformly across [minNm, maxNm].
 */
export function samplePlanckSpectrum(tempK, minNm = 100, maxNm = 2500, steps = 240) {
  assertPositiveFinite(tempK, 'tempK');
  assertPositiveFinite(minNm, 'minNm');
  assertPositiveFinite(maxNm, 'maxNm');
  if (!Number.isInteger(steps) || steps < 2) {
    throw new RangeError(`steps must be an integer >= 2 (got ${steps})`);
  }
  if (maxNm <= minNm) {
    throw new RangeError('maxNm must be greater than minNm');
  }

  const points = [];
  const stepSize = (maxNm - minNm) / steps;
  for (let i = 0; i <= steps; i += 1) {
    const lambdaNm = minNm + i * stepSize;
    points.push({
      lambdaNm,
      radiance: planckRadiance(lambdaNm, tempK),
    });
  }

  const peakNm = wienPeakNm(tempK);
  const peakRadiance = planckRadiance(peakNm, tempK);
  return { points, peakNm, peakRadiance };
}

/**
 * Classify Harvard spectral class (O-B-A-F-G-K-M) from effective temperature.
 */
export function spectralClassFromTemp(tempK) {
  assertPositiveFinite(tempK, 'tempK');
  if (tempK >= 30000) return 'O';
  if (tempK >= 10000) return 'B';
  if (tempK >= 7500) return 'A';
  if (tempK >= 6000) return 'F';
  if (tempK >= 5200) return 'G';
  if (tempK >= 3700) return 'K';
  return 'M';
}

/**
 * Approximate perceptual sRGB color of a blackbody star from T_eff (K).
 * Based on Tanner Helland's blackbody RGB fit calibrated for stellar temperatures.
 */
export function blackbodyRgb(tempK) {
  assertPositiveFinite(tempK, 'tempK');
  const clamped = Math.min(40000, Math.max(1000, tempK)) / 100;

  let r;
  let g;
  let b;

  if (clamped <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(clamped) - 161.1195681661;
    b = clamped <= 19 ? 0 : 138.5177312231 * Math.log(clamped - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * (clamped - 60) ** -0.1332047592;
    g = 288.1221695283 * (clamped - 60) ** -0.0755148492;
    b = 255;
  }

  const clampByte = (val) => Math.max(0, Math.min(255, Math.round(val)));
  const ri = clampByte(r);
  const gi = clampByte(g);
  const bi = clampByte(b);
  const toHex = (n) => n.toString(16).padStart(2, '0');

  return {
    r: ri,
    g: gi,
    b: bi,
    hex: `#${toHex(ri)}${toHex(gi)}${toHex(bi)}`,
    css: `rgb(${ri}, ${gi}, ${bi})`,
    spectralClass: spectralClassFromTemp(tempK),
  };
}

/**
 * Ballesteros (2012) closed-form inverse mapping T_eff (K) -> Johnson B - V color index.
 * Returns B - V clamped cleanly to [-0.45, 2.30] mag.
 */
export function bvFromTemp(tempK) {
  assertPositiveFinite(tempK, 'tempK');
  const u = tempK / 4600;
  const a = u;
  const b = 2.32 * u - 2.0;
  const c = 1.054 * u - 2.32;
  const disc = Math.max(0, b * b - 4 * a * c);
  const x = (-b + Math.sqrt(disc)) / (2 * a);
  const bv = x / 0.92;
  return Math.max(-0.45, Math.min(2.30, bv));
}

/**
 * Ballesteros (2012) empirical transformation Johnson B - V -> T_eff (K).
 */
export function tempFromBV(bv) {
  assertFinite(bv, 'bv');
  const c = Math.max(-0.40, Math.min(2.25, bv));
  const term1 = 1 / (0.92 * c + 1.7);
  const term2 = 1 / (0.92 * c + 0.62);
  return 4600 * (term1 + term2);
}

/**
 * Smooth empirical Bolometric Correction BC = M_bol - M_V (<= 0 mag) from T_eff (K),
 * anchored near the visual bandpass peak (~6600 K) and calibrated around IAU solar values.
 */
export function bolometricCorrectionApprox(tempK) {
  assertPositiveFinite(tempK, 'tempK');
  const t = Math.max(2000, Math.min(45000, tempK));
  if (t >= 6600) {
    const dLog = Math.log10(t / 6600);
    return Math.min(-0.02, -0.03 - 5.9 * dLog ** 1.7);
  }
  const dLog = Math.log10(6600 / t);
  return Math.min(-0.02, -0.03 - 14.5 * dLog ** 2.0);
}
