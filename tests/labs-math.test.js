import test from 'node:test';
import assert from 'node:assert/strict';

import { CONSTANTS } from '../js/physics/constants.js';
import {
  UBV_BANDS,
  bvFromTemp,
  tempFromBV,
  bolometricCorrectionApprox,
  stefanBoltzmannFlux,
  relativeSurfaceFluxSolar,
} from '../js/physics/radiation.js';
import {
  zamsRadiusSolar,
  zamsProperties,
  turnoffMassSolar,
  generateClusterIsochrone,
  SOLAR_EVOLUTION_STAGES,
  STELLAR_ENDPOINT_TABLE,
  classifyEvolutionRegime,
  generateMassEvolutionTrack,
  planetaryEquilibriumTemp,
  classifyHrStar,
  estimateStellarStructure,
  computeAbsorptionLines,
} from '../js/physics/evolution.js';
import { PROBLEMS } from '../js/curriculum/problems.js';
import {
  naiveDistanceWithoutExtinction,
  extinctionDistanceErrorPercent,
} from '../js/physics/photometry.js';
import {
  CHANDRASEKHAR_MASS_SOLAR,
  circleOverlapArea,
  eggletonRocheRadiusRatio,
  solveLagrangeL1,
  rocheLobeGeometry,
  sampleRocheLobeContour,
  limbDarkenedBlockedFraction,
  eclipsingBinaryPhaseState,
  sampleEclipsingLightCurve,
  spectroscopicBinaryAmplitudes,
  radialVelocityAtPhase,
  inverseBinaryMassSin3i,
  sampleRadialVelocityCurve,
  tempRatioFromEclipseDepths,
  typeIaSupernovaStateAtDay,
  typeIaSupernovaLightCurve,
} from '../js/physics/binary.js';
import {
  linearRegressionOLS,
  SANDBOX_DATASETS,
} from '../js/physics/sandbox.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseCanvasMathTokens,
  formatSciCanvasTex,
  plainFallbackFromTex,
  renderRichMath,
} from '../js/math-render.js';

function assertClose(actual, expected, relTol = 1e-4, label = '') {
  const diff = Math.abs(actual - expected);
  const scale = Math.max(1e-30, Math.abs(expected));
  assert.ok(
    diff / scale <= relTol,
    `${label} expected ${expected}, got ${actual} (relErr=${(diff / scale).toExponential(3)})`,
  );
}

test('UBV passbands, Ballesteros B-V <-> T_eff round-trip, and bolometric correction', () => {
  assert.equal(UBV_BANDS.U.centerNm, 365);
  assert.equal(UBV_BANDS.B.centerNm, 445);
  assert.equal(UBV_BANDS.V.centerNm, 551);

  assertClose(bvFromTemp(CONSTANTS.T_EFF_SUN), 0.652, 1e-2, 'Sun B-V');
  assertClose(bvFromTemp(4286), 1.212, 1e-2, 'Arcturus B-V');
  assert.ok(bvFromTemp(9602) > 0 && bvFromTemp(9602) < 0.08, 'Vega B-V near 0');

  for (const t of [3500, 4500, 5772, 9602, 20000]) {
    const bv = bvFromTemp(t);
    const recoveredT = tempFromBV(bv);
    assertClose(recoveredT, t, 2e-2, `Round-trip T=${t}`);
  }

  for (const t of [2800, 4200, 5772, 9600, 25000]) {
    const bc = bolometricCorrectionApprox(t);
    assert.ok(Number.isFinite(bc) && bc < 0, `BC must be negative for T=${t}, got ${bc}`);
  }
  assertClose(bolometricCorrectionApprox(5772), -0.08, 0.25, 'Sun BC');
});

test('ZAMS properties, Cluster Turnoff solver & Isochrone generation', () => {
  assertClose(zamsRadiusSolar(1.0), 1.0, 1e-12);
  const sunZams = zamsProperties(1.0);
  assertClose(sunZams.luminositySolar, 1.0, 1e-12);
  assertClose(sunZams.tEffK, CONSTANTS.T_EFF_SUN, 1e-12);
  assertClose(sunZams.tauGyr, 10.0, 1e-12);

  assertClose(turnoffMassSolar(10.0), 1.0, 1e-4, '10 Gyr Turnoff Mass');
  assertClose(turnoffMassSolar(0.1), 5.52, 2e-2, '0.1 Gyr Turnoff Mass');

  for (const age of [0.01, 0.5, 4.5, 12.6]) {
    const iso = generateClusterIsochrone(age, 48);
    assert.equal(iso.points.length, 48);
    assert.ok(iso.turnoff.massSolar > 0 && iso.turnoff.luminositySolar > 0);
    for (const pt of iso.points) {
      assert.ok(Number.isFinite(pt.tEffK) && pt.tEffK > 0);
      assert.ok(Number.isFinite(pt.luminositySolar) && pt.luminositySolar > 0);
      assert.ok(Number.isFinite(pt.absMV) && Number.isFinite(pt.bvColor));
    }
  }
});

test('Solar evolution stages produce physically accurate Earth T_eq progression', () => {
  assert.equal(SOLAR_EVOLUTION_STAGES.length, 7);
  const present = SOLAR_EVOLUTION_STAGES.find((s) => s.id === 'present');
  const rgbTip = SOLAR_EVOLUTION_STAGES.find((s) => s.id === 'rgb-tip');
  const whiteDwarf = SOLAR_EVOLUTION_STAGES.find((s) => s.id === 'white-dwarf');
  assert.ok(present && rgbTip && whiteDwarf);

  const tPresent = planetaryEquilibriumTemp(present.luminositySolar, 1.0, 0.30);
  const tRgb = planetaryEquilibriumTemp(rgbTip.luminositySolar, 1.0, 0.30);
  const tWd = planetaryEquilibriumTemp(whiteDwarf.luminositySolar, 1.0, 0.30);

  assertClose(tPresent, 254.586, 1e-3, 'Present Earth T_eq');
  assert.ok(tRgb > 1000, `Expected RGB Tip Earth T_eq > 1000 K, got ${tRgb}`);
  assert.ok(tWd < 150, `Expected White Dwarf Earth T_eq < 150 K, got ${tWd}`);
});

test('Eclipsing binary circle overlap and synthetic V-band light curve', () => {
  assert.equal(circleOverlapArea(2, 1, 5), 0);
  assertClose(circleOverlapArea(2, 1, 0.5), Math.PI * 1 * 1, 1e-12, 'Complete internal overlap');
  assertClose(circleOverlapArea(1, 1, 0), Math.PI, 1e-12);

  // Benchmark: R1=2.0, T1=9000K, R2=1.0, T2=5000K, a=10 R_sun, i=90 deg
  const params = {
    r1Solar: 2.0,
    r2Solar: 1.0,
    t1K: 9000,
    t2K: 5000,
    separationSolar: 10.0,
    inclinationDeg: 90,
  };
  const lc = sampleEclipsingLightCurve(params, 200);
  assert.equal(lc.points.length, 201);
  assert.equal(lc.isEclipsing, true);
  assert.equal(lc.isTotal, true);
  assertClose(lc.primaryDepthMag, 0.3041, 1e-2, 'Primary eclipse depth mag');
  assertClose(lc.secondaryDepthMag, 0.0250, 1e-2, 'Secondary eclipse depth mag');
  assert.ok(lc.primaryDepthMag > lc.secondaryDepthMag);

  // Quadature (phase = 0.25) has zero eclipse dimming
  const quad = eclipsingBinaryPhaseState(params, 0.25);
  assertClose(quad.deltaMag, 0, 1e-12, 'Quadrature deltaMag');

  // Shallow inclination i = 45 deg avoids eclipses for a=10, R1+R2=3 (d_min ≈ 7.07 > 3)
  const nonEclipsing = sampleEclipsingLightCurve({ ...params, inclinationDeg: 45 }, 100);
  assert.equal(nonEclipsing.isEclipsing, false);
  assertClose(nonEclipsing.primaryDepthMag, 0, 1e-12);

  // Hotter companion (T2 > T1) with large radii and physical separation a = R1 + R2 + 0.5
  const hotSecondaryParams = {
    r1Solar: 6.0,
    r2Solar: 5.0,
    t1K: 3800,
    t2K: 4200,
    separationSolar: 11.5,
    inclinationDeg: 90,
  };
  const hotLc = sampleEclipsingLightCurve(hotSecondaryParams, 200);
  assert.equal(hotLc.isOverlappingOrbit, false);
  assert.equal(hotLc.primaryPhase, 0.5);
  assert.ok(hotLc.primaryDepthMag >= hotLc.secondaryDepthMag);
  for (const ph of [0.249, 0.25, 0.251, 0.749, 0.75, 0.751]) {
    assertClose(eclipsingBinaryPhaseState(hotSecondaryParams, ph).deltaMag, 0, 1e-12, `Smooth quadrature at phase ${ph}`);
  }

  // Flag overlapping unphysical orbits where a <= R1 + R2
  assert.equal(eclipsingBinaryPhaseState({ ...hotSecondaryParams, separationSolar: 5.0 }, 0.25).isOverlappingOrbit, true);
});

test('Extinction naive-distance error & Spectroscopic Binary (SB2) RV/inverse', () => {
  // d_true = 500 pc, A_V = 1.24 => m - M = 5*log10(500) - 5 + 1.24 = 9.73485 -> d_naive = 885.05 pc (+77.0%)
  const modObs = 5 * Math.log10(500) - 5 + 1.24;
  const dNaive = naiveDistanceWithoutExtinction(modObs, 0);
  assertClose(dNaive, 885.05, 1e-3, 'Naive distance without extinction');
  assertClose(extinctionDistanceErrorPercent(1.24), 77.01, 1e-2, 'Distance overestimation %');

  // SB2 forward & exact inverse roundtrip
  const sbParams = { m1Solar: 2.0, m2Solar: 1.0, separationSolar: 10.0, inclinationDeg: 88.0 };
  const amp = spectroscopicBinaryAmplitudes(sbParams);
  assertClose(amp.periodDays, 2.1149, 1e-3, 'SB2 Kepler period');
  assertClose(amp.k1KmS, 79.69, 1e-3, 'SB2 K1');
  assertClose(amp.k2KmS, 159.39, 1e-3, 'SB2 K2');

  const inv = inverseBinaryMassSin3i({
    periodDays: amp.periodDays,
    k1KmS: amp.k1KmS,
    k2KmS: amp.k2KmS,
  });
  assertClose(inv.m1Sin3iSolar, amp.m1Sin3iSolar, 1e-10, 'M1 sin^3(i) inverse');
  assertClose(inv.m2Sin3iSolar, amp.m2Sin3iSolar, 1e-10, 'M2 sin^3(i) inverse');
  assertClose(inv.q, 0.5, 1e-12);

  const rv0 = radialVelocityAtPhase({ k1KmS: 80, k2KmS: 160, vSysKmS: 20 }, 0);
  const rv25 = radialVelocityAtPhase({ k1KmS: 80, k2KmS: 160, vSysKmS: 20 }, 0.25);
  assertClose(rv0.v1KmS, 20, 1e-12);
  assertClose(rv25.v1KmS, -60, 1e-12);
  assertClose(rv25.v2KmS, 180, 1e-12);

  const rvCurve = sampleRadialVelocityCurve({ ...sbParams, vSysKmS: 15 }, 100);
  assert.equal(rvCurve.points.length, 101);
  assertClose(tempRatioFromEclipseDepths(0.20, 0.05), 0.707107, 1e-5);
});

test('OLS linear regression and TAO Data Sandbox seeded observational datasets', () => {
  const exactFit = linearRegressionOLS([
    { x: 0, y: 2 },
    { x: 1, y: 5 },
    { x: 2, y: 8 },
  ]);
  assertClose(exactFit.slope, 3.0, 1e-12);
  assertClose(exactFit.intercept, 2.0, 1e-12);
  assertClose(exactFit.rSquared, 1.0, 1e-12);

  assert.equal(SANDBOX_DATASETS.length, 3);
  for (const ds of SANDBOX_DATASETS) {
    assert.ok(ds.points.length >= 6);
    assert.ok(ds.olsFit.rSquared > 0.90, `${ds.id} R^2=${ds.olsFit.rSquared} should be > 0.90`);
    const fitAnswer = ds.computeAnswerFromFit(ds.olsFit.slope, ds.olsFit.intercept);
    assertClose(fitAnswer, ds.officialAnswer, 1e-12);
    const trueAnswer = ds.computeAnswerFromFit(ds.trueSlope, ds.trueIntercept);
    const pctDiff = (Math.abs(fitAnswer - trueAnswer) / Math.abs(trueAnswer)) * 100;
    assert.ok(pctDiff <= ds.tolerancePct, `${ds.id} fit vs truth diff ${pctDiff.toFixed(2)}%`);
  }
});

test('Barycentric binary coordinates and H-R star visual classifier', () => {
  const bary = eclipsingBinaryPhaseState(
    {
      r1Solar: 2.0,
      r2Solar: 1.0,
      t1K: 9000,
      t2K: 5000,
      separationSolar: 9.0,
      inclinationDeg: 90,
      m1Solar: 2.0,
      m2Solar: 1.0,
    },
    0.25,
  );
  assertClose(bary.a1Solar, 3.0, 1e-12, 'a1 barycentric');
  assertClose(bary.a2Solar, 6.0, 1e-12, 'a2 barycentric');
  assertClose(2.0 * bary.star1X + 1.0 * bary.star2X, 0, 1e-12, 'Center of mass balance');
  assertClose(bary.projectedSepSolar, 9.0, 1e-12, 'Total separation at quadrature');

  assert.equal(classifyHrStar(5772, 1.0, 1.0).kindId, 'main-sequence');
  assert.equal(classifyHrStar(25200, 0.0256, 0.0084).kindId, 'white-dwarf');
  assert.equal(classifyHrStar(3600, 126000, 887).kindId, 'red-supergiant');
  assert.equal(classifyHrStar(12100, 120000, 78.9).kindId, 'blue-supergiant');
  assert.equal(classifyHrStar(7400, 13619, 71).kindId, 'yellow-supergiant');
  assert.equal(classifyHrStar(25300, 20500, 7.5).kindId, 'main-sequence');
  assert.equal(classifyHrStar(4286, 170, 25.4).kindId, 'giant');
  assert.equal(classifyHrStar(3042, 0.0017, 0.154).kindId, 'red-dwarf');
});

test('Roche Lobe Eggleton geometry, L1 contour, proximity effects, and Type Ia SN light curve', () => {
  assert.equal(CHANDRASEKHAR_MASS_SOLAR, 1.44);
  assertClose(eggletonRocheRadiusRatio(1.0), 0.3789, 1e-3, 'Equal-mass Eggleton R_L/a');
  assertClose(eggletonRocheRadiusRatio(0.5), 0.3208, 1e-3, 'q=0.5 Eggleton R_L2/a');
  assertClose(solveLagrangeL1(1.0), 0.5, 1e-10, 'Equal-mass L1 at midpoint');
  assertClose(solveLagrangeL1(0.5), 0.5708, 1e-3, 'q=0.5 L1 position');

  const detached = rocheLobeGeometry({ m1Solar: 2.0, m2Solar: 1.0, separationSolar: 10.0, r1Solar: 1.8, r2Solar: 1.0 });
  assert.equal(detached.morphology, 'detached');
  assert.equal(detached.lightCurveClass, 'EA');

  const semiDet = rocheLobeGeometry({ m1Solar: 3.0, m2Solar: 0.9, separationSolar: 9.2, r1Solar: 2.0, r2Solar: 2.7 });
  assert.equal(semiDet.morphology, 'semi-detached-2');
  assert.equal(semiDet.lightCurveClass, 'EB');

  const contact = rocheLobeGeometry({ m1Solar: 1.2, m2Solar: 0.6, separationSolar: 3.1, r1Solar: 1.45, r2Solar: 1.08 });
  assert.equal(contact.morphology, 'contact');
  assert.equal(contact.lightCurveClass, 'EW');

  const contour = sampleRocheLobeContour(0.5, 36);
  assert.equal(contour.lobe1.length, 36);
  assert.equal(contour.lobe2.length, 36);
  for (const pt of [...contour.lobe1, ...contour.lobe2]) {
    assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y));
  }

  // Limb darkening concentration check
  const ldUniform = limbDarkenedBlockedFraction(2.0, 1.0, 0.0, 0.0);
  const ldCenter = limbDarkenedBlockedFraction(2.0, 1.0, 0.0, 0.6);
  const ldLimb = limbDarkenedBlockedFraction(2.0, 1.0, 0.9, 0.6);
  assertClose(ldUniform, 0.25, 1e-12);
  assert.ok(ldCenter > ldUniform && ldCenter > ldLimb, 'Central transit blocks more limb-darkened flux');

  // Proximity effects vs spherical baseline on Contact W UMa system
  const contactParams = {
    m1Solar: 1.2,
    m2Solar: 0.6,
    r1Solar: 1.45,
    r2Solar: 1.08,
    t1K: 5900,
    t2K: 5700,
    separationSolar: 3.1,
    inclinationDeg: 65,
  };
  const lcSphere = sampleEclipsingLightCurve(contactParams, 80);
  const lcProx = sampleEclipsingLightCurve({
    ...contactParams,
    effects: { gravityDarkening: true, reflection: true, limbDarkening: true },
  }, 80);
  assert.equal(lcProx.points[0].phase, 0);
  assert.equal(lcProx.points[lcProx.points.length - 1].phase, 1);
  assert.ok(Math.abs(lcProx.points[0].deltaMag - lcSphere.points[0].deltaMag) > 0.01);

  // Type Ia Supernova Ni-56/Co-56 standard candle curve
  const sn = typeIaSupernovaLightCurve(120, 120, 0.6);
  assert.ok(sn.peakDay >= 16 && sn.peakDay <= 20, `SN Ia peak at day ${sn.peakDay}`);
  assertClose(sn.peakAbsMagB, -19.30, 1e-6);
  assert.ok(sn.dm15B >= 0.95 && sn.dm15B <= 1.30, `dm15(B) = ${sn.dm15B}`);
  const day100 = typeIaSupernovaStateAtDay(100, 0.6, sn.fPeak);
  assert.ok(day100.absMagB > -17.0 && day100.ejectaRadiusAu > 500);

  // Face-on inclination (i = 0 deg) produces completely flat light curve & zero RV amplitudes even with proximity effects
  const faceOnParams = {
    m1Solar: 2.0,
    m2Solar: 1.0,
    r1Solar: 3.92,
    r2Solar: 1.0,
    t1K: 3000,
    t2K: 20000,
    separationSolar: 7.9,
    inclinationDeg: 0,
    effects: { gravityDarkening: true, reflection: true, limbDarkening: true },
  };
  const lcFaceOn = sampleEclipsingLightCurve(faceOnParams, 80);
  const ampFaceOn = spectroscopicBinaryAmplitudes(faceOnParams);
  assert.equal(lcFaceOn.isEclipsing, false);
  assert.ok(Math.max(...lcFaceOn.points.map((p) => Math.abs(p.deltaMag))) < 1e-12);
  assert.equal(ampFaceOn.k1KmS, 0);
  assert.equal(ampFaceOn.k2KmS, 0);
});

test('Canvas LaTeX math tokenizer parses scripts, italics, roman groups, and scientific notation', () => {
  const teffTokens = parseCanvasMathTokens('อุณหภูมิยังผล $T_{\\mathrm{eff}}$ (K)');
  assert.deepEqual(teffTokens, [
    { text: 'อุณหภูมิยังผล ', style: 'prose', script: 'normal' },
    { text: 'T', style: 'math-it', script: 'normal' },
    { text: 'eff', style: 'math-rm', script: 'sub' },
    { text: ' (K)', style: 'prose', script: 'normal' },
  ]);

  const powTokens = parseCanvasMathTokens('$10^{-4}$');
  assert.deepEqual(powTokens, [
    { text: '10', style: 'math-rm', script: 'normal' },
    { text: '\u22124', style: 'math-rm', script: 'sup' },
  ]);

  const planckTokens = parseCanvasMathTokens('$B_\\lambda$');
  assert.deepEqual(planckTokens, [
    { text: 'B', style: 'math-it', script: 'normal' },
    { text: '\u03bb', style: 'math-it', script: 'sub' },
  ]);

  const isotopeTokens = parseCanvasMathTokens('$^{56}\\mathrm{Ni}$');
  assert.deepEqual(isotopeTokens, [
    { text: '56', style: 'math-rm', script: 'sup' },
    { text: 'Ni', style: 'math-rm', script: 'normal' },
  ]);

  assert.equal(formatSciCanvasTex(2.2e13, 1), '2.2\\times 10^{13}');
  assert.equal(formatSciCanvasTex(0, 1), '0');
});

test('estimateStellarStructure handles MS, fully-convective, Giants, Supergiants, and White Dwarfs accurately', () => {
  // Sun: solar-type MS
  const sun = estimateStellarStructure(5772, 1.0, 1.0, { massSolar: 1.0, tEffK: 5772, radiusSolar: 1.0 });
  assert.equal(sun.structureType, 'solar-type');
  assertClose(sun.massSolar, 1.0, 1e-6);
  assertClose(sun.logG, 4.438, 0.01);
  assertClose(sun.densitySolar, 1.0, 1e-6);
  assert.equal(sun.earth1AuStatus, 'habitable');

  // Proxima Centauri: fully convective M dwarf
  const prox = estimateStellarStructure(3042, 0.0017, 0.154, { massSolar: 0.122, tEffK: 3042, radiusSolar: 0.154 });
  assert.equal(prox.structureType, 'fully-convective');
  assert.equal(prox.earth1AuStatus, 'too-cold');

  // Sirius B: white dwarf (must NOT use MS mass-luminosity law!)
  const sirB = estimateStellarStructure(25200, 0.0256, 0.0084, { massSolar: 1.018, tEffK: 25200, radiusSolar: 0.0084 });
  assert.equal(sirB.structureType, 'white-dwarf');
  assertClose(sirB.massSolar, 1.018, 1e-6);
  assert.ok(sirB.logG > 8.0, `Expected high log g for WD, got ${sirB.logG}`);
  assert.equal(sirB.tauGyr, null);

  // Betelgeuse: red supergiant (swallows 1 AU!)
  const bet = estimateStellarStructure(3600, 126000, 887, { massSolar: 16.5, tEffK: 3600, radiusSolar: 887 });
  assert.equal(bet.structureType, 'giant-supergiant');
  assertClose(bet.massSolar, 16.5, 1e-6);
  assert.ok(bet.logG < 0.5, `Expected low log g for supergiant, got ${bet.logG}`);
  assert.equal(bet.earth1AuStatus, 'swallowed');

  // Rigel: massive blue supergiant (radiative envelope cutaway)
  const rig = estimateStellarStructure(12100, 120000, 78.9, { massSolar: 21, tEffK: 12100, radiusSolar: 78.9 });
  assert.equal(rig.structureType, 'blue-supergiant');
  assert.equal(rig.earth1AuStatus, 'too-hot');

  // Absorption lines peak physics
  const hotO = computeAbsorptionLines(35000);
  const starA = computeAbsorptionLines(9600);
  const coolM = computeAbsorptionLines(3100);
  assert.ok(hotO.heII > 0.7);
  assert.ok(starA.balmer > 0.95 && starA.balmer > hotO.balmer && starA.balmer > coolM.balmer);
  assert.ok(coolM.tio > 0.7);
});

test('v31: clean textbook math fallbacks, zero raw LaTeX/code strings in index.html, WebGL2 astro-bodies-3d & cache v31', () => {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(rootDir, 'sw.js'), 'utf8');

  assert.ok(sw.includes("CACHE_NAME = 'stellar-properties-v75'"));
  assert.ok(sw.includes('share/sim-bridge.js'));
  assert.ok(sw.includes('share/realworld/physics-solvers.js'));
  assert.ok(sw.includes('share/realworld/luminous-corona-kit.js'));
  assert.ok(sw.includes('js/data/glossary.js'));
  assert.ok(sw.includes('share/tooltip.js'));
  assert.ok(sw.includes('share/realworld/diorama-core.js'));
  assert.ok(sw.includes('share/realworld/astro-bodies-3d.js'));
  assert.ok(sw.includes('Response.error()'), 'sw.js must include Response.error() fallback');
  assert.equal(sw.includes('topojson'), false, 'stellar-properties must not precache unused TopoJSON');
  assert.ok(html.includes('src="js/app.js?v=75"'));
  assert.ok(/\/share\/aurora-shell\.css\?v=13/.test(html));
  assert.ok(fs.readFileSync(path.join(rootDir, 'js/labs/star-visual.js'), 'utf8').includes('renderStar3D'));
  assert.ok(fs.readFileSync(path.join(rootDir, 'js/labs/binary-lab.js'), 'utf8').includes('renderBinaryOrbit3D'));

  // Verify plainFallbackFromTex strips LaTeX commands and formats Unicode exponents/subscripts
  const lumFallback = plainFallbackFromTex('3.828 \\times 10^{26}\\ \\mathrm{W}');
  assert.equal(lumFallback, '3.828 × 10²⁶ W');
  const sigmaFallback = plainFallbackFromTex('5.6704 \\times 10^{-8}\\ \\mathrm{W\\,m^{-2}\\,K^{-4}}');
  assert.ok(sigmaFallback.includes('10⁻⁸') && sigmaFallback.includes('m⁻²') && sigmaFallback.includes('K⁻⁴'));
  assert.equal(plainFallbackFromTex('\\log L'), 'log L');
  assert.equal(plainFallbackFromTex('\\lambda_1'), 'λ₁');
  assert.equal(plainFallbackFromTex('\\bar{\\rho}/\\bar{\\rho}_\\odot'), 'ρ̄/ρ̄⊙');
  assert.equal(plainFallbackFromTex('\\left(\\frac{T}{5772\\ \\mathrm{K}}\\right)^4'), '((T)/(5772 K))⁴');
  assert.equal(plainFallbackFromTex('\\log(\\text{อายุ/ปี})'), 'log(อายุ/ปี)');
  assert.ok(!plainFallbackFromTex('\\log L').includes('\\'));

  // Strip script/style/HTML tags and verify visible text has zero raw LaTeX/code tokens or emojis
  const visibleText = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ');
  const forbidden = [
    '\\log', '\\lambda', 'ratio1', 'ratio2',
    'T_eff_sun', 'L_sun', 'R_sun', 'M_sun', 'M_bol_sun',
    '3.828e26', '5.6704e-8', '6.957e8', '1.9884e30', '2.8978e-3',
  ];
  for (const tok of forbidden) {
    assert.equal(visibleText.includes(tok), false, `Raw token "${tok}" leaked into visible index.html text`);
  }
  assert.equal(/\p{Extended_Pictographic}/gu.test(visibleText), false, 'index.html visible text must contain zero emojis');
});

test('v37: lessons.js and problems.js have balanced ** markers and renderRichMath converts **...** to <strong>', () => {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  for (const rel of ['js/curriculum/lessons.js', 'js/curriculum/problems.js']) {
    const rawSrc = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    const src = rawSrc.replace(/\/\*[\s\S]*?\*\//g, '');
    const count = (src.match(/\*\*/g) || []).length;
    assert.equal(count % 2, 0, `${rel} has unmatched ** markers (${count})`);
  }

  // Minimal DOM mock to verify renderRichMath produces <strong> nodes with zero raw **
  const prevDoc = globalThis.document;
  const makeNode = (tag, text = '') => ({
    tag,
    textContent: text,
    className: '',
    children: [],
    appendChild(child) { this.children.push(child); },
    replaceChildren() { this.children = []; },
  });
  globalThis.document = {
    createTextNode: (t) => makeNode('#text', t),
    createElement: (tag) => makeNode(tag),
  };
  try {
    const target = makeNode('p');
    renderRichMath(target, 'ทิศ**ขวา**ของกราฟ และ **$d$ = 1 ปีแสง**');
    const strongNodes = target.children.filter((c) => c.tag === 'strong');
    assert.equal(strongNodes.length, 2, 'Expected 2 <strong> elements');
    const serialize = (n) => (n.tag === '#text' ? n.textContent : (n.textContent || n.children.map(serialize).join('')));
    const flatText = serialize(target);
    assert.equal(flatText.includes('**'), false, `Raw ** leaked in rendered output: ${flatText}`);
    assert.ok(flatText.includes('ขวา') && flatText.includes('ปีแสง'));
  } finally {
    globalThis.document = prevDoc;
  }
});

test('Golden UX (v44): Progressive Disclosure, Fullscreen Parity, Solve Lock & Glossary Terms', async () => {
  const { GLOSSARY_TERMS, canUnlockMissionSolve } = await import('../js/data/glossary.js');
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.match(html, /id="chkShowAllParams"/);
  assert.match(html, /class="[^"]*\bsp-advanced-details\b/);
  assert.match(html, /id="ggFullscreenBtn"/);
  assert.match(html, /id="spTermPopover"/);
  assert.equal(/ว30162|สสวท|สอวน|IPST|POSN/.test(html), false, 'index.html must not contain banned curriculum acronyms');

  assert.equal(canUnlockMissionSolve({ attempts: 0, hintViewed: false }), false);
  assert.equal(canUnlockMissionSolve({ attempts: 1, hintViewed: false }), true);
  assert.equal(canUnlockMissionSolve({ attempts: 0, hintViewed: true }), true);
  for (const key of ['Teff', 'Luminosity', 'ApparentMag', 'AbsoluteMag', 'ColorIndex', 'MainSequence', 'Parsec']) {
    assert.ok(GLOSSARY_TERMS[key] && GLOSSARY_TERMS[key].bodyTh, `Missing glossary term ${key}`);
  }
});

test('Quick Dock v47: tracks real .view-tab[data-view] selector across planck, binary, lab & learn', () => {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.match(html, /\.view-tab\[aria-selected="true"\]/);
  assert.match(html, /getAttribute\('data-view'\)/);
  assert.equal(html.includes(".tab-btn[aria-selected=\"true\"]"), false, 'Must not query stale .tab-btn selector');
  assert.match(html, /tab === 'planck'/);
  assert.match(html, /tab === 'binary'/);
  assert.match(html, /tab === 'lab'/);
  assert.match(html, /tab === 'learn'/);
});

test('v50: mass-dependent evolution tracks, endpoint table, relativeSurfaceFluxSolar & PROBLEMS.length === 18', () => {
  assert.equal(PROBLEMS.length, 18);
  assert.equal(STELLAR_ENDPOINT_TABLE.length, 4);

  // relativeSurfaceFluxSolar & stefanBoltzmannFlux
  assertClose(relativeSurfaceFluxSolar(CONSTANTS.T_EFF_SUN), 1.0, 1e-12, 'Sun relative flux');
  assertClose(relativeSurfaceFluxSolar(2 * CONSTANTS.T_EFF_SUN), 16.0, 1e-12, '2x T_sun relative flux');
  assertClose(
    stefanBoltzmannFlux(2 * CONSTANTS.T_EFF_SUN) / stefanBoltzmannFlux(CONSTANTS.T_EFF_SUN),
    16.0,
    1e-12,
    'Stefan-Boltzmann T^4 ratio',
  );

  // 0.05 M_sun -> Brown Dwarf
  const reg005 = classifyEvolutionRegime(0.05);
  assert.equal(reg005.regimeId, 'brown-dwarf');
  assert.equal(reg005.remnantId, 'brown-dwarf');
  assert.equal(reg005.canSynthesizeHeavyElements, false);
  const tr005 = generateMassEvolutionTrack(0.05);
  assert.equal(tr005.tauMsGyr, null);
  assert.equal(tr005.stages.length, 5);
  assert.equal(tr005.stages[tr005.stages.length - 1].isRemnant, true);

  // 1.0 M_sun -> White Dwarf via Planetary Nebula
  const reg1 = classifyEvolutionRegime(1.0);
  assert.equal(reg1.regimeId, 'low-mid');
  assert.equal(reg1.remnantId, 'co-white-dwarf');
  assert.equal(reg1.canSynthesizeHeavyElements, false);
  const tr1 = generateMassEvolutionTrack(1.0);
  assert.equal(tr1.stages.length, 7);
  assert.ok(tr1.stages.some((s) => s.phaseKey === 'agb-pn' && s.labelTh.includes('เนบิวลาดาวเคราะห์')));
  assert.equal(tr1.stages[tr1.stages.length - 1].isRemnant, true);

  // 15.0 M_sun -> Neutron Star via Iron Core & strictly monotonic R expansion on RSG branch
  const reg15 = classifyEvolutionRegime(15.0);
  assert.equal(reg15.regimeId, 'massive-ns');
  assert.equal(reg15.remnantId, 'neutron-star');
  assert.equal(reg15.canSynthesizeHeavyElements, true);
  const tr15 = generateMassEvolutionTrack(15.0);
  assert.equal(tr15.stages.length, 6);
  assert.ok(tr15.stages.some((s) => s.phaseKey === 'iron-core' && s.fuelChain.includes('Fe')));
  const [sZams, sEndMs, sYsg, sRsg] = tr15.stages;
  assert.ok(sZams.radiusSolar < sEndMs.radiusSolar, '15 M_sun: zams R < end-ms R');
  assert.ok(sEndMs.radiusSolar < sYsg.radiusSolar, '15 M_sun: end-ms R < yellow-sg R');
  assert.ok(sYsg.radiusSolar < sRsg.radiusSolar, '15 M_sun: yellow-sg R < red-sg R');
  assert.equal(tr15.stages[tr15.stages.length - 1].isRemnant, true);

  // 30.0 M_sun -> Black Hole
  const reg30 = classifyEvolutionRegime(30.0);
  assert.equal(reg30.regimeId, 'massive-bh');
  assert.equal(reg30.remnantId, 'black-hole');
  assert.equal(reg30.canSynthesizeHeavyElements, true);
  const tr30 = generateMassEvolutionTrack(30.0);
  assert.equal(tr30.stages.length, 6);
  assert.ok(tr30.stages.some((s) => s.phaseKey === 'iron-core' && s.fuelChain.includes('Fe')));
  assert.equal(tr30.stages[tr30.stages.length - 1].isRemnant, true);

  // Exact L/L_sun = (R/R_sun)^2 * (T/T_sun)^4 consistency across all tracks
  for (const tr of [tr005, tr1, tr15, tr30]) {
    for (const st of tr.stages) {
      const expectedL = st.radiusSolar ** 2 * (st.tEffK / CONSTANTS.T_EFF_SUN) ** 4;
      assertClose(st.luminositySolar, expectedL, 1e-10, `L-R-T consistency for ${tr.massSolar} ${st.id}`);
    }
  }
});

test('v72: offline renderLatexToHtml eliminates raw underscores across all 6 formula cards & removes .app-header backdrop-filter', async () => {
  const { renderLatexToHtml, renderLatex } = await import('../js/math-render.js');
  const formulas = [
    '\\lambda_{\\max} T = 2.8978\\times 10^{-3}\\ \\mathrm{m\\cdot K}',
    '\\frac{L}{L_\\odot} = \\left(\\frac{R}{R_\\odot}\\right)^2\\left(\\frac{T}{5772\\ \\mathrm{K}}\\right)^4',
    'm_V - M_V = 5\\log_{10}(d_{\\mathrm{pc}}) - 5 + R_V E(B-V)',
    'M_{\\mathrm{bol}} = 4.74 - 2.5\\log_{10}\\!\\left(\\frac{L}{L_\\odot}\\right)',
    'T_{\\mathrm{eq}} = \\left[\\frac{L_\\star(1-A)}{16\\pi\\sigma d^2}\\right]^{1/4}',
    'M_1\\sin^3 i = \\frac{P}{2\\pi G}(K_1 + K_2)^2 K_2',
  ];
  for (const tex of formulas) {
    const html = renderLatexToHtml(tex, true);
    assert.ok(html.includes('gg-math'), `Expected offline gg-math HTML for: ${tex}`);
    const plain = html.replace(/<[^>]+>/g, '');
    assert.equal(plain.includes('_'), false, `Raw underscore leaked in offline formula: "${plain}"`);
    assert.equal(plain.includes('\\'), false, `Raw backslash leaked in offline formula: "${plain}"`);
  }
  const fakeEl = { innerHTML: '', textContent: '', classes: [], classList: { add(c) { this.c = c; } } };
  renderLatex(fakeEl, 'm_V - M_V', false);
  assert.ok(fakeEl.innerHTML.includes('<sub>') && !fakeEl.innerHTML.includes('_'), 'renderLatex must populate offline HTML subscripts on DOM element');

  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const css = fs.readFileSync(path.join(rootDir, 'styles', 'main.css'), 'utf8');
  const appHeaderMatch = css.match(/\.app-header\s*\{[^}]*\}/);
  assert.ok(appHeaderMatch, 'Missing .app-header rule');
  assert.equal(/backdrop-filter\s*:/.test(appHeaderMatch[0]), false, '.app-header must not carry direct backdrop-filter');
});

test('v51: offHrDiagram remnants, Brown Dwarf classification, monotonic 3-7.9 M_sun track & O-star ZAMS caps', () => {

  // Brown dwarf classification & structure
  const bdCls = classifyHrStar(1650, 7.8e-5, 0.11);
  assert.equal(bdCls.kindId, 'brown-dwarf');
  const bdStruct = estimateStellarStructure(1650, 7.8e-5, 0.11);
  assert.equal(bdStruct.structureType, 'brown-dwarf');
  assert.equal(bdStruct.tauGyr, null);
  assert.ok(bdStruct.coreLabelTh.includes('ไร้ฟิวชันไฮโดรเจน'));

  // Red dwarf maps tableRowId: null so it does not falsely highlight 0.8-8 M_sun
  assert.equal(classifyEvolutionRegime(0.3).tableRowId, null);

  // offHrDiagram terminal stages & pre-collapse anchors
  const tr15 = generateMassEvolutionTrack(15.0);
  const iron15 = tr15.stages[4];
  const ns15 = tr15.stages[5];
  assert.equal(ns15.offHrDiagram, true);
  assert.equal(ns15.remnantKind, 'neutron-star');
  assert.equal(ns15.tEffK, iron15.tEffK);
  assert.equal(ns15.radiusSolar, iron15.radiusSolar);
  assert.ok(ns15.remnantMetricsTh.includes('10–12 km'));

  const tr30 = generateMassEvolutionTrack(30.0);
  const iron30 = tr30.stages[3];
  const sn30 = tr30.stages[4];
  const bh30 = tr30.stages[5];
  assert.equal(sn30.offHrDiagram, true);
  assert.equal(sn30.remnantKind, 'supernova');
  assert.equal(bh30.offHrDiagram, true);
  assert.equal(bh30.remnantKind, 'black-hole');
  assert.equal(bh30.tEffK, iron30.tEffK);
  assert.equal(bh30.radiusSolar, iron30.radiusSolar);
  assert.ok(tr30.stages[0].tEffK <= 41000, `30 M_sun ZAMS T=${tr30.stages[0].tEffK} should be <= 41000 K`);

  const tr40 = generateMassEvolutionTrack(40.0);
  assert.ok(tr40.stages[0].tEffK <= 43500, `40 M_sun ZAMS T=${tr40.stages[0].tEffK} should be <= 43500 K`);
  for (const st of tr40.stages) {
    assert.ok(st.luminositySolar <= 2.5e6, `40 M_sun ${st.id} L=${st.luminositySolar} should be <= 2.5e6`);
  }

  // Monotonic low-mid tracks for 3-7.9 M_sun
  for (const m of [3.0, 5.0, 7.9]) {
    const tr = generateMassEvolutionTrack(m);
    assert.equal(tr.stages.length, 7);
    const [zams, endMs, sub, rgb, hb] = tr.stages;
    assert.ok(sub.luminositySolar > endMs.luminositySolar, `${m} M_sun: subgiant L > end-ms L`);
    assert.ok(rgb.luminositySolar >= Math.max(1.35 * sub.luminositySolar, 900), `${m} M_sun: rgb L floor`);
    assert.ok(hb.luminositySolar >= Math.max(1.1 * zams.luminositySolar, 0.35 * rgb.luminositySolar), `${m} M_sun: hb L floor`);
    assert.equal(rgb.fuelBadgeTh.includes('ใกล้จุดแฟลช'), false, `${m} M_sun should not claim He flash`);
  }
});


test('v75: contextual data-param-subview scoping, [hidden] !important, binary glossary & bidirectional photometry sync', async () => {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(rootDir, 'styles', 'main.css'), 'utf8');
  const appSrc = fs.readFileSync(path.join(rootDir, 'js', 'app.js'), 'utf8');
  const photoSrc = fs.readFileSync(path.join(rootDir, 'js', 'labs', 'photometry-binary-lab.js'), 'utf8');
  const { GLOSSARY_TERMS } = await import('../js/data/glossary.js');

  assert.match(css, /\[hidden\]\s*\{\s*display:\s*none\s*!important;\s*\}/, 'main.css must enforce [hidden] { display: none !important; }');
  assert.ok(html.includes('id="spContextBanner"'), 'index.html must include #spContextBanner');
  assert.ok(html.includes('id="spBinaryContextCard"'), 'index.html must include #spBinaryContextCard');
  assert.ok(html.includes('id="spLearnContextCard"'), 'index.html must include #spLearnContextCard');
  assert.ok(html.includes('id="binOrbitalControlsWrap"'), 'index.html must scope binary orbital controls');
  assert.ok(html.includes('id="bbAdvancedDetails"'), 'index.html must group secondary Planck controls');
  assert.ok(appSrc.includes('function syncContextualControls()'), 'app.js must define syncContextualControls');
  assert.ok(photoSrc.includes('syncDistanceExtinction('), 'photometry-binary-lab.js must expose syncDistanceExtinction');
  assert.equal(/\?v=74\b/.test(html), false, 'index.html must not contain stale ?v=74 pins');
  for (const key of ['RocheLobe', 'LightCurve', 'RadialVelocity']) {
    assert.ok(GLOSSARY_TERMS[key] && GLOSSARY_TERMS[key].bodyTh, `Missing binary glossary term ${key}`);
  }
});
