import test from 'node:test';
import assert from 'node:assert/strict';

import { CONSTANTS } from '../js/physics/constants.js';
import {
  planckRadiance,
  planckFluxRatio,
  planckTempRatio,
  wienPeakNm,
  tempFromWienPeakNm,
  stefanBoltzmannFlux,
  luminosityWatts,
  luminositySolar,
  radiusSolarFromLT,
  samplePlanckSpectrum,
  spectralClassFromTemp,
  blackbodyRgb,
} from '../js/physics/radiation.js';
import {
  distanceFromParallax,
  parallaxFromDistance,
  pcToLy,
  observedFlux,
  observedFluxFromSolar,
  pogsonFluxRatio,
  pogsonDeltaMag,
  colorExcess,
  extinctionAV,
  distanceModulus,
  apparentMagnitude,
  absoluteMagnitude,
  distanceFromModulus,
  bolometricMagnitudeFromL,
  luminositySolarFromMbol,
  bolometricMagnitude,
  bolometricCorrection,
} from '../js/physics/photometry.js';
import {
  massLuminositySolar,
  massFromLuminositySolar,
  mainSequenceLifetimeGyr,
  planetaryEquilibriumTemp,
  habitableZoneAU,
  binaryTotalMassSolar,
  binaryTotalMassSI,
  binaryIndividualMasses,
} from '../js/physics/evolution.js';
import { STARS_CATALOG, getStarById } from '../js/data/stars-catalog.js';

function assertClose(actual, expected, relTol = 1e-6, label = '') {
  const diff = Math.abs(actual - expected);
  const scale = Math.max(1e-30, Math.abs(expected));
  assert.ok(
    diff / scale <= relTol,
    `${label} expected ${expected}, got ${actual} (relErr=${(diff / scale).toExponential(3)})`,
  );
}

test('IAU 2015 Sun Stefan-Boltzmann luminosity matches nominal L_sun', () => {
  const lSunSB = luminosityWatts(1.0, CONSTANTS.T_EFF_SUN);
  assertClose(lSunSB, CONSTANTS.L_SUN, 1e-4, 'Sun L_SB vs L_sun');
  assertClose(luminositySolar(1.0, CONSTANTS.T_EFF_SUN), 1.0, 1e-12, 'Normalized solar L');
  assertClose(bolometricMagnitudeFromL(1.0), 4.74, 1e-12, 'Sun M_bol');
  assertClose(luminositySolarFromMbol(4.74), 1.0, 1e-12, 'M_bol inverse');
});

test('Wien peak and Stefan-Boltzmann radius benchmarks (Sun & Arcturus TAO)', () => {
  // Sun Wien peak ~502.04 nm
  const sunPeak = wienPeakNm(CONSTANTS.T_EFF_SUN);
  assertClose(sunPeak, 502.039145, 1e-5, 'Sun Wien peak nm');
  assertClose(tempFromWienPeakNm(sunPeak), CONSTANTS.T_EFF_SUN, 1e-12, 'Wien inverse');

  // TAO benchmark: L = 100 L_sun, T = 4000 K => R ≈ 20.8225 R_sun
  const rArcturusBenchmark = radiusSolarFromLT(100, 4000);
  assert.ok(
    rArcturusBenchmark > 20.8 && rArcturusBenchmark < 20.9,
    `Expected ~20.82 R_sun, got ${rArcturusBenchmark}`,
  );
  assertClose(luminositySolar(rArcturusBenchmark, 4000), 100, 1e-12, 'R->L roundtrip');
  assertClose(stefanBoltzmannFlux(5772), 5.670374419e-8 * 5772 ** 4, 1e-12);
});

test('Planck radiance, ratios, spectral sampling, and blackbody RGB', () => {
  const bSun500 = planckRadiance(500, 5772);
  assertClose(bSun500, 2.623854e13, 1e-5, 'Planck Sun 500 nm');

  // Doubling temperature at 500 nm yields ~13.0937x radiance
  const ratioT = planckTempRatio(500, 11544, 5772);
  assertClose(ratioT, 13.093685, 1e-5, 'Planck temp ratio at 500 nm');

  // Same-T ratio between 500 nm and 1000 nm at 5772 K
  const ratioLambda = planckFluxRatio(500, 1000, 5772);
  assertClose(ratioLambda, 2.443926, 1e-5, 'Planck wavelength ratio 500/1000 nm');

  const spectrum = samplePlanckSpectrum(5772, 100, 2500, 120);
  assert.equal(spectrum.points.length, 121);
  assertClose(spectrum.peakNm, wienPeakNm(5772), 1e-12);

  assert.equal(spectralClassFromTemp(35000), 'O');
  assert.equal(spectralClassFromTemp(5772), 'G');
  assert.equal(spectralClassFromTemp(3042), 'M');

  const hotRgb = blackbodyRgb(25000);
  const coolRgb = blackbodyRgb(3200);
  assert.ok(hotRgb.b > hotRgb.r, 'Hot star should be bluer than red');
  assert.ok(coolRgb.r > coolRgb.b, 'Cool star should be redder than blue');
  assert.match(coolRgb.hex, /^#[0-9a-f]{6}$/);
});

test('Photometry: parallax, flux, Pogson ratio, Vega zero-point, distance modulus & extinction', () => {
  // Proxima Centauri parallax ~0.76807" => ~1.302 pc => ~4.246 ly
  const dProx = distanceFromParallax(0.76807);
  assertClose(dProx, 1.301965, 1e-4, 'Proxima d_pc');
  assertClose(parallaxFromDistance(dProx), 0.76807, 1e-12);
  assertClose(pcToLy(1), 3.261563777, 1e-6, '1 pc in ly');

  // 1 AU observed solar irradiance ≈ 1361 W/m^2
  const solarConstant = observedFluxFromSolar(1.0, CONSTANTS.AU_M / CONSTANTS.PC_M);
  assertClose(solarConstant, 1361.17, 1e-3, 'Solar irradiance at 1 AU');
  assertClose(observedFlux(CONSTANTS.L_SUN, 10), CONSTANTS.L_SUN / (4 * Math.PI * (10 * CONSTANTS.PC_M) ** 2), 1e-12);

  // Pogson's rule: 5 mag difference => exact flux ratio 100
  assertClose(pogsonFluxRatio(1, 6), 100, 1e-12, 'Pogson 5 mag ratio');
  assertClose(pogsonDeltaMag(100), -5, 1e-12, 'Pogson delta mag for 100x');

  // Extinction & Distance Modulus: M = 0.5, d = 100 pc, E(B-V) = 0.2, R_V = 3.1 => A_V = 0.62, m = 6.12
  const ebv = colorExcess(0.45, 0.25);
  assertClose(ebv, 0.2, 1e-12);
  const av = extinctionAV(ebv);
  assertClose(av, 0.62, 1e-12);
  assertClose(distanceModulus(100, av), 5.62, 1e-12);
  assertClose(apparentMagnitude(0.5, 100, av), 6.12, 1e-12);
  assertClose(absoluteMagnitude(6.12, 100, av), 0.5, 1e-12);
  assertClose(distanceFromModulus(6.12, 0.5, av), 100, 1e-12);

  // Vega benchmark check from catalog
  const vega = getStarById('vega');
  assert.ok(vega);
  assert.equal(vega.bvColor, 0.00);
  const vegaAbsFromMod = absoluteMagnitude(vega.mV, vega.distancePc, 0);
  assertClose(vegaAbsFromMod, vega.absMV, 0.05, 'Vega m_V - M_V consistency');

  // Bolometric correction
  assertClose(bolometricMagnitude(-1.46, -0.24), -1.70, 1e-12);
  assertClose(bolometricCorrection(4.74, 4.83), -0.09, 1e-12);
});

test('Evolution: mass-luminosity, lifetime, Earth T_eq, habitable zone, and Alpha Cen binary', () => {
  assertClose(massLuminositySolar(1.0), 1.0, 1e-12);
  assertClose(massLuminositySolar(0.2), 0.23 * 0.2 ** 2.3, 1e-12);
  assertClose(massLuminositySolar(10), 1.4 * 10 ** 3.5, 1e-12);
  assertClose(massLuminositySolar(60), 32000 * 60, 1e-12);

  for (const m of [0.2, 1.0, 10, 65]) {
    const l = massLuminositySolar(m);
    assertClose(massFromLuminositySolar(l), m, 1e-9, `Inverse M-L for M=${m}`);
  }

  assertClose(mainSequenceLifetimeGyr(1.0), 10.0, 1e-12, 'Sun MS lifetime');
  assert.ok(mainSequenceLifetimeGyr(10) < 0.03, 'Massive O/B stars live < 30 Myr');

  // Earth T_eq (L=1, d=1 AU, A=0.30) ≈ 254.59 K
  const tEarth = planetaryEquilibriumTemp(1.0, 1.0, 0.3);
  assertClose(tEarth, 254.586, 1e-3, 'Earth equilibrium temperature');

  const hzSun = habitableZoneAU(1.0);
  assert.ok(hzSun.innerAU < 1.0 && hzSun.outerAU > 1.0);

  // Alpha Cen binary Kepler's 3rd Law: a = 23.4 AU, P = 79.91 yr => ~2.0065 M_sun
  const alphaCenMass = binaryTotalMassSolar(23.4, 79.91);
  assertClose(alphaCenMass, 2.0065, 1e-3, 'Alpha Cen Kepler total mass');

  // SI Kepler consistency
  const earthOrbitSI = binaryTotalMassSI(CONSTANTS.AU_M, CONSTANTS.YEAR_S);
  assertClose(earthOrbitSI.massSolar, 1.0, 1e-3, 'Earth-Sun Kepler mass in SI');

  const split = binaryIndividualMasses(3.0, 10, 20);
  assertClose(split.m1Solar, 2.0, 1e-12);
  assertClose(split.m2Solar, 1.0, 1e-12);
});

test('Benchmark star catalog has >= 25 stars with valid physical values and unique IDs', () => {
  assert.ok(STARS_CATALOG.length >= 25, `Expected >=25 stars, found ${STARS_CATALOG.length}`);
  const ids = new Set();
  for (const star of STARS_CATALOG) {
    assert.ok(!ids.has(star.id), `Duplicate star id: ${star.id}`);
    ids.add(star.id);
    assert.ok(star.tEffK > 0 && star.luminositySolar > 0 && star.radiusSolar > 0);
    assert.ok(star.distancePc > 0);
    // Cross-check Stefan-Boltzmann L ≈ R^2 * (T/T_sun)^4 within 25% observational tolerance
    const computedR = radiusSolarFromLT(star.luminositySolar, star.tEffK);
    const relDiff = Math.abs(computedR - star.radiusSolar) / star.radiusSolar;
    assert.ok(
      relDiff < 0.25,
      `${star.id}: R_cat=${star.radiusSolar} vs R(L,T)=${computedR.toFixed(3)}`,
    );
  }
});

test('Physics functions validate invalid inputs cleanly', () => {
  assert.throws(() => planckRadiance(-100, 5000), RangeError);
  assert.throws(() => wienPeakNm(0), RangeError);
  assert.throws(() => distanceFromParallax(0), RangeError);
  assert.throws(() => planetaryEquilibriumTemp(1, 1, 1.0), RangeError);
});
