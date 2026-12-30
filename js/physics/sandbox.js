/**
 * ระดับท้าทาย Data Analysis Sandbox: Seeded Gaussian Observational Datasets & OLS Linear Regression.
 * Pure ES6 module with zero DOM dependencies.
 */

import { CONSTANTS, assertFinite } from './constants.js?v=61';

/**
 * Deterministic 32-bit PRNG (Mulberry32) for reproducible noisy datasets.
 */
export function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Standard normal sample via Box-Muller transform.
 */
export function seededGaussian(rng) {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * Ordinary Least Squares (OLS) linear regression y = slope * x + intercept.
 */
export function linearRegressionOLS(points) {
  if (!Array.isArray(points) || points.length < 2) {
    throw new RangeError('linearRegressionOLS requires at least 2 points');
  }
  const n = points.length;
  let sumX = 0;
  let sumY = 0;
  for (const pt of points) {
    assertFinite(pt.x, 'pt.x');
    assertFinite(pt.y, 'pt.y');
    sumX += pt.x;
    sumY += pt.y;
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const pt of points) {
    const dx = pt.x - meanX;
    const dy = pt.y - meanY;
    sxx += dx * dx;
    sxy += dx * dy;
    syy += dy * dy;
  }

  const slope = sxx === 0 ? 0 : sxy / sxx;
  const intercept = meanY - slope * meanX;
  const ssRes = points.reduce((acc, pt) => {
    const err = pt.y - (slope * pt.x + intercept);
    return acc + err * err;
  }, 0);
  const rSquared = syy === 0 ? 1 : Math.max(0, 1 - ssRes / syy);

  return { slope, intercept, rSquared };
}

function buildDataset({
  id,
  seed,
  titleTh,
  subtitleTh,
  xLabel,
  yLabel,
  xs,
  trueSlope,
  trueIntercept,
  yErrScale,
  questionTh,
  answerLabelTh,
  answerUnitTex,
  tolerancePct,
  hintTh,
  computeAnswerFromFit,
  buildSolutionTex,
}) {
  const rng = mulberry32(seed);
  const points = xs.map((x) => {
    const sigma = yErrScale * Math.max(1, Math.abs(trueSlope * x + trueIntercept) * 0.06);
    const y = trueSlope * x + trueIntercept + seededGaussian(rng) * sigma;
    return { x, y, yErr: sigma };
  });
  const fit = linearRegressionOLS(points);
  const officialAnswer = computeAnswerFromFit(fit.slope, fit.intercept);

  return Object.freeze({
    id,
    titleTh,
    subtitleTh,
    xLabel,
    yLabel,
    trueSlope,
    trueIntercept,
    olsFit: fit,
    points: Object.freeze(points.map((p) => Object.freeze(p))),
    questionTh,
    answerLabelTh,
    answerUnitTex,
    officialAnswer,
    tolerancePct,
    hintTh,
    computeAnswerFromFit,
    solutionTex: buildSolutionTex(fit, officialAnswer),
  });
}

export const SANDBOX_DATASETS = Object.freeze([
  buildDataset({
    id: 'stefan-radius',
    seed: 201508,
    titleTh: 'ชุดที่ 1: ค่าคงที่สเตฟาน–โบลต์ซมันน์จากสเปกตรัมดาว',
    subtitleTh: 'ความสัมพันธ์ $F = \\sigma T_{\\mathrm{eff}}^4$ เมื่อ $x = T^4 / 10^{16}\\ (\\mathrm{K}^4)$ และ $y = F / 10^8\\ (\\mathrm{W/m}^2)$',
    xLabel: '$x = T_{\\mathrm{eff}}^4 / 10^{16}\\ (\\mathrm{K}^4)$',
    yLabel: '$y = F / 10^8\\ (\\mathrm{W\\,m^{-2}})$',
    xs: [0.05, 0.12, 0.25, 0.45, 0.72, 1.05, 1.45, 1.90],
    trueSlope: CONSTANTS.SIGMA * 1e8, // 5.6703744
    trueIntercept: 0.0,
    yErrScale: 0.55,
    questionTh: 'จากความชันของเส้นตรงฟิตกราฟ $y = m x + c$ จงหาค่าคงที่ $\\sigma$ ที่วัดได้ (ในหน่วย $10^{-8}\\ \\mathrm{W\\,m^{-2}\\,K^{-4}}$)',
    answerLabelTh: 'ค่า $\\sigma$ ที่วัดได้ ($\\times 10^{-8}\\ \\mathrm{W\\,m^{-2}\\,K^{-4}}$)',
    answerUnitTex: '\\times 10^{-8}\\ \\mathrm{W\\,m^{-2}\\,K^{-4}}',
    tolerancePct: 5,
    hintTh: 'เนื่องจาก $F / 10^8 = (\\sigma \\times 10^8) \\cdot (T^4 / 10^{16})$ ดังนั้นตัวเลขความชัน (Slope) คือค่า $\\sigma$ ในหน่วย $10^{-8}$ โดยตรง',
    computeAnswerFromFit: (slope) => slope,
    buildSolutionTex: (fit, ans) =>
      String.raw`\sigma_{\mathrm{fit}} = \text{Slope} \times 10^{-8} = ${ans.toFixed(3)} \times 10^{-8}\ \mathrm{W\,m^{-2}\,K^{-4}}\quad (R^2 = ${fit.rSquared.toFixed(4)})`,
  }),
  buildDataset({
    id: 'cluster-extinction',
    seed: 199804,
    titleTh: 'ชุดที่ 2: ระยะทางกระจุกดาวเปิดผ่านม่านฝุ่น ISM',
    subtitleTh: 'กราฟโมดูลัสระยะทางสังเกต $y = m_V - M_V$ กับค่าเกินสี $x = E(B-V)$ ตาม $m_V - M_V = \\mu_0 + R_V E(B-V)$',
    xLabel: '$x = E(B - V)\\ (\\mathrm{mag})$',
    yLabel: '$y = m_V - M_V\\ (\\mathrm{mag})$',
    xs: [0.06, 0.12, 0.18, 0.24, 0.31, 0.38, 0.45, 0.52],
    trueSlope: 3.10,
    trueIntercept: 8.0103, // 5*log10(400 pc) - 5
    yErrScale: 0.06,
    questionTh: 'จุดตัดแกน $y$ (Intercept $\\mu_0$) คือโมดูลัสระยะทางจริงที่ไม่ติดฝุ่น จงคำนวณระยะทางจริงของกระจุกดาว (หน่วย $\\mathrm{pc}$)',
    answerLabelTh: 'ระยะทางกระจุกดาว $d$ ($\\mathrm{pc}$)',
    answerUnitTex: '\\mathrm{pc}',
    tolerancePct: 5,
    hintTh: 'ใช้จุดตัดแกน $y$ เป็น $\\mu_0$ แล้วคำนวณ $d = 10^{(\\mu_0 + 5)/5}$ (ส่วนความชัน Slope จะเข้าใกล้ $R_V \\approx 3.1$)',
    computeAnswerFromFit: (_slope, intercept) => 10 ** ((intercept + 5) / 5),
    buildSolutionTex: (fit, ans) =>
      String.raw`\mu_0 = c = ${fit.intercept.toFixed(3)}\ \mathrm{mag},\quad R_V \approx ${fit.slope.toFixed(2)} \implies d = 10^{(\mu_0 + 5)/5} = ${ans.toFixed(1)}\ \mathrm{pc}`,
  }),
  buildDataset({
    id: 'binary-rv',
    seed: 202411,
    titleTh: 'ชุดที่ 3: เส้นโค้งความเร็วเชิงรัศมีของดาวคู่ SB2',
    subtitleTh: 'พล็อต $y = v_{r,1}$ ($\\mathrm{km/s}$) เทียบกับ $x = \\sin(2\\pi\\varphi)$ ตามสมการ $v_{r,1} = v_{\\mathrm{sys}} - K_1\\sin(2\\pi\\varphi)$',
    xLabel: '$x = \\sin(2\\pi\\varphi)$',
    yLabel: '$y = v_{r,1}\\ (\\mathrm{km/s})$',
    xs: [-0.95, -0.71, -0.35, -0.05, 0.22, 0.58, 0.84, 0.98],
    trueSlope: -68.0,
    trueIntercept: 24.0,
    yErrScale: 0.45,
    questionTh: 'จากสมการเส้นตรง $v_{r,1} = v_{\\mathrm{sys}} - K_1 \\sin(2\\pi\\varphi)$ จงหาแอมพลิจูดความเร็ว $K_1$ (ขนาดของ Slope, หน่วย $\\mathrm{km/s}$)',
    answerLabelTh: 'แอมพลิจูด $K_1$ ($\\mathrm{km/s}$)',
    answerUnitTex: '\\mathrm{km/s}',
    tolerancePct: 5,
    hintTh: 'ค่าความชันมีเครื่องหมายลบ ($m = -K_1$) ดังนั้น $K_1 = |\\text{Slope}|$ และจุดตัดแกน $y$ คือ $v_{\\mathrm{sys}} \\approx +24\\ \\mathrm{km/s}$',
    computeAnswerFromFit: (slope) => Math.abs(slope),
    buildSolutionTex: (fit, ans) =>
      String.raw`K_1 = |\text{Slope}| = ${ans.toFixed(2)}\ \mathrm{km/s},\qquad v_{\mathrm{sys}} = \text{Intercept} = ${fit.intercept.toFixed(2)}\ \mathrm{km/s}`,
  }),
]);
