/**
 * IAU 2015 Nominal Solar Values & CODATA 2018 Physical Constants.
 * Pure ES6 module with zero DOM dependencies (browser & Node.js compatible).
 */

const AU_M = 1.495978707e11;
const PC_M = AU_M * (648000 / Math.PI);
const LY_M = 9.4607304725808e15;

export const CONSTANTS = Object.freeze({
  // IAU 2015 Resolution B3 Nominal Solar Values
  T_EFF_SUN: 5772, // K
  L_SUN: 3.828e26, // W
  R_SUN: 6.957e8, // m
  M_SUN: 1.98841e30, // kg
  M_BOL_SUN: 4.74, // mag

  // CODATA 2018 / SI Exact Physical Constants
  SIGMA: 5.670374419e-8, // W m^-2 K^-4 (Stefan-Boltzmann constant)
  B_WIEN: 2.897771955e-3, // m K (Wien's displacement constant)
  H_PLANCK: 6.62607015e-34, // J s (Planck constant, exact)
  C_LIGHT: 299792458, // m s^-1 (Speed of light in vacuum, exact)
  K_BOLTZ: 1.380649e-23, // J K^-1 (Boltzmann constant, exact)
  G_NEWTON: 6.67430e-11, // m^3 kg^-1 s^-2 (Gravitational constant)

  // Astronomical Distance & Time Conversions
  AU_M,
  PC_M,
  LY_M,
  PC_TO_LY: PC_M / LY_M,
  YEAR_S: 31557600, // Julian year (365.25 d * 86400 s)
  TAU_SUN_GYR: 10.0, // Standard solar main-sequence lifetime benchmark (Gyr)
  R_V_DEFAULT: 3.1, // Standard Milky Way total-to-selective extinction ratio
});

export function assertPositiveFinite(value, name) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive finite number (got ${value})`);
  }
}

export function assertFinite(value, name) {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} must be a finite number (got ${value})`);
  }
}
