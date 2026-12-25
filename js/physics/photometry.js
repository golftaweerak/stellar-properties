/**
 * Stellar Photometry, Parallax, Pogson Scale, Extinction & Bolometric Magnitude.
 * Pure ES6 module with zero DOM dependencies.
 */

import { CONSTANTS, assertFinite, assertPositiveFinite } from './constants.js?v=24';

/**
 * Stellar distance in parsecs (pc) from annual parallax p in arcseconds.
 */
export function distanceFromParallax(parallaxArcsec) {
  assertPositiveFinite(parallaxArcsec, 'parallaxArcsec');
  return 1 / parallaxArcsec;
}

/**
 * Annual parallax in arcseconds from distance in parsecs (pc).
 */
export function parallaxFromDistance(distancePc) {
  assertPositiveFinite(distancePc, 'distancePc');
  return 1 / distancePc;
}

/**
 * Convert distance from parsecs (pc) to light-years (ly).
 */
export function pcToLy(distancePc) {
  assertPositiveFinite(distancePc, 'distancePc');
  return distancePc * CONSTANTS.PC_TO_LY;
}

/**
 * Observed bolometric radiative flux f = L / (4 * pi * d^2) in W m^-2.
 */
export function observedFlux(lumWatts, distancePc) {
  assertPositiveFinite(lumWatts, 'lumWatts');
  assertPositiveFinite(distancePc, 'distancePc');
  const distM = distancePc * CONSTANTS.PC_M;
  return lumWatts / (4 * Math.PI * distM * distM);
}

/**
 * Observed bolometric radiative flux in W m^-2 from solar luminosity L / L_sun and distance in pc.
 */
export function observedFluxFromSolar(lumSolar, distancePc) {
  assertPositiveFinite(lumSolar, 'lumSolar');
  return observedFlux(lumSolar * CONSTANTS.L_SUN, distancePc);
}

/**
 * Pogson's brightness (flux) ratio f1 / f2 = 10^(-0.4 * (m1 - m2)).
 */
export function pogsonFluxRatio(m1, m2) {
  assertFinite(m1, 'm1');
  assertFinite(m2, 'm2');
  return 10 ** (-0.4 * (m1 - m2));
}

/**
 * Magnitude difference m1 - m2 = -2.5 * log10(f1 / f2).
 */
export function pogsonDeltaMag(fluxRatio) {
  assertPositiveFinite(fluxRatio, 'fluxRatio');
  return -2.5 * Math.log10(fluxRatio);
}

/**
 * Color excess E(B-V) = (B-V)_observed - (B-V)_intrinsic.
 */
export function colorExcess(bvObserved, bvIntrinsic) {
  assertFinite(bvObserved, 'bvObserved');
  assertFinite(bvIntrinsic, 'bvIntrinsic');
  return bvObserved - bvIntrinsic;
}

/**
 * Visual interstellar extinction A_V = R_V * E(B-V) (default R_V = 3.1).
 */
export function extinctionAV(ebv, rV = CONSTANTS.R_V_DEFAULT) {
  assertFinite(ebv, 'ebv');
  assertPositiveFinite(rV, 'rV');
  return rV * ebv;
}

/**
 * Distance modulus m - M = 5 * log10(d_pc) - 5 + A_V.
 */
export function distanceModulus(distancePc, extinctionMag = 0) {
  assertPositiveFinite(distancePc, 'distancePc');
  assertFinite(extinctionMag, 'extinctionMag');
  return 5 * Math.log10(distancePc) - 5 + extinctionMag;
}

/**
 * Apparent magnitude m from absolute magnitude M, distance (pc), and extinction A_V.
 */
export function apparentMagnitude(absMag, distancePc, extinctionMag = 0) {
  assertFinite(absMag, 'absMag');
  return absMag + distanceModulus(distancePc, extinctionMag);
}

/**
 * Absolute magnitude M from apparent magnitude m, distance (pc), and extinction A_V.
 */
export function absoluteMagnitude(appMag, distancePc, extinctionMag = 0) {
  assertFinite(appMag, 'appMag');
  return appMag - distanceModulus(distancePc, extinctionMag);
}

/**
 * Distance in parsecs (pc) from distance modulus with optional extinction A_V.
 */
export function distanceFromModulus(appMag, absMag, extinctionMag = 0) {
  assertFinite(appMag, 'appMag');
  assertFinite(absMag, 'absMag');
  assertFinite(extinctionMag, 'extinctionMag');
  return 10 ** ((appMag - absMag - extinctionMag + 5) / 5);
}

/**
 * Absolute bolometric magnitude M_bol from solar luminosity L / L_sun.
 */
export function bolometricMagnitudeFromL(lumSolar) {
  assertPositiveFinite(lumSolar, 'lumSolar');
  return CONSTANTS.M_BOL_SUN - 2.5 * Math.log10(lumSolar);
}

/**
 * Solar luminosity L / L_sun from absolute bolometric magnitude M_bol.
 */
export function luminositySolarFromMbol(mBol) {
  assertFinite(mBol, 'mBol');
  return 10 ** (0.4 * (CONSTANTS.M_BOL_SUN - mBol));
}

/**
 * Bolometric magnitude from visual magnitude and bolometric correction: m_bol = m_V + BC.
 */
export function bolometricMagnitude(mV, bc) {
  assertFinite(mV, 'mV');
  assertFinite(bc, 'bc');
  return mV + bc;
}

/**
 * Bolometric correction BC = M_bol - M_V (typically <= 0).
 */
export function bolometricCorrection(mBol, mV) {
  assertFinite(mBol, 'mBol');
  assertFinite(mV, 'mV');
  return mBol - mV;
}

/**
 * Naive inferred distance (pc) when an observer neglects interstellar extinction A_V.
 */
export function naiveDistanceWithoutExtinction(appMag, absMag) {
  return distanceFromModulus(appMag, absMag, 0);
}

/**
 * Percentage overestimation in inferred distance caused by neglecting extinction A_V:
 * ((10^(A_V / 5)) - 1) * 100.
 */
export function extinctionDistanceErrorPercent(extinctionMag) {
  assertFinite(extinctionMag, 'extinctionMag');
  return (10 ** (extinctionMag / 5) - 1) * 100;
}
