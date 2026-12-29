/**
 * Interactive POSN / ระดับท้าทาย Olympiad Problem Bank (18 Original Problems: 6 per Level)
 * Every numerical problem computes its authoritative answer directly from js/physics/.
 */

import { CONSTANTS } from '../physics/constants.js?v=55';
import {
  planckFluxRatio,
  wienPeakNm,
  radiusSolarFromLT,
} from '../physics/radiation.js?v=55';
import {
  pcToLy,
  pogsonFluxRatio,
  pogsonDeltaMag,
  extinctionAV,
  distanceFromModulus,
  naiveDistanceWithoutExtinction,
  bolometricMagnitude,
  luminositySolarFromMbol,
} from '../physics/photometry.js?v=55';
import {
  massLuminositySolar,
  mainSequenceLifetimeGyr,
  planetaryEquilibriumTemp,
} from '../physics/evolution.js?v=55';
import {
  inverseBinaryMassSin3i,
  tempRatioFromEclipseDepths,
} from '../physics/binary.js?v=55';

/**
 * Parse numeric user input supporting commas, standard scientific notation (1.2e4, 1.2E-3),
 * and explicit 10-power forms (e.g. "2.05 x 10^4", "2.05*10^-3", "2.05×10^{4}").
 * Returns NaN if unparseable.
 */
export function parseNumericInput(raw) {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : NaN;
  }
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/,/g, '')
    .replace(/\s+/g, '')
    .replace(/×/g, '*')
    .replace(/[xX](?=10\^)/g, '*')
    .replace(/[{}]/g, '');

  if (!cleaned) return NaN;

  // Match optional coefficient * 10^exp (e.g. "2.05*10^4" or "10^-3")
  const sciMatch = cleaned.match(/^([+-]?\d+(?:\.\d+)?)?\*?10\^([+-]?\d+)$/);
  if (sciMatch) {
    const coeff = sciMatch[1] !== undefined ? sciMatch[1] : '1';
    const exp = Number.parseInt(sciMatch[2], 10);
    if (!Number.isFinite(exp)) return NaN;
    const val = Number.parseFloat(`${coeff}e${exp}`);
    return Number.isFinite(val) ? val : NaN;
  }

  // Standard number or e-notation check
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(cleaned)) {
    return NaN;
  }
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

/**
 * Grade numerical input against expected answer with relative tolerance (default ±2%).
 */
export function gradeNumericAnswer(userVal, expected, tolerancePct = 2) {
  if (!Number.isFinite(userVal) || !Number.isFinite(expected)) {
    return { correct: false, relErrorPct: Infinity };
  }
  if (expected === 0) {
    const absErr = Math.abs(userVal);
    return { correct: absErr <= tolerancePct * 0.01, relErrorPct: absErr * 100 };
  }
  const relErrorPct = (Math.abs(userVal - expected) / Math.abs(expected)) * 100;
  return {
    correct: relErrorPct <= tolerancePct + 1e-9,
    relErrorPct,
  };
}

export const PROBLEMS = Object.freeze([
  // ==================== LEVEL 1: พื้นฐาน / รอบแรก (6 ข้อ) ====================
  {
    id: 'ipst-q1',
    level: 'ipst',
    type: 'mcq',
    titleTh: 'ข้อ 1.1: สีและอุณหภูมิยังผลของดาวฤกษ์',
    promptTh:
      'ดาว $A$ มีความยาวคลื่นยอดสูงสุดของสเปกตรัม $\\lambda_{\\max, A} = 350\\ \\mathrm{nm}$ ขณะที่ดาว $B$ มี $\\lambda_{\\max, B} = 700\\ \\mathrm{nm}$ ข้อใดสรุปถูกต้องเกี่ยวกับอุณหภูมิยังผลและสีปรากฏของดาวทั้งสอง?',
    options: [
      { id: 'a', labelTh: 'ดาว $A$ ร้อนกว่าดาว $B$ เป็น $2$ เท่า และมีสีน้ำเงิน-ขาวมากกว่าดาว $B$' },
      { id: 'b', labelTh: 'ดาว $B$ ร้อนกว่าดาว $A$ เป็น $2$ เท่า เพราะความยาวคลื่นยาวกว่า' },
      { id: 'c', labelTh: 'ดาว $A$ ร้อนกว่าดาว $B$ เป็น $4$ เท่า ตามกฎกำลังสี่' },
      { id: 'd', labelTh: 'ทั้งสองดวงมีอุณหภูมิเท่ากัน แต่ดาว $A$ อยู่ใกล้โลกมากกว่า' },
    ],
    answer: 'a',
    hints: [
      'พิจารณากฎการกระจัดของวีน $\\lambda_{\\max} T_{\\mathrm{eff}} = b$',
      'อุณหภูมิแปรผกผันกับ $\\lambda_{\\max}$ เมื่อ $\\lambda_{\\max}$ สั้นลง $2$ เท่า อุณหภูมิจะสูงขึ้นกี่เท่า?',
    ],
    rubric: [
      { stepTh: 'ใช้กฎของวีนเทียบสัดส่วน $T_A / T_B = \\lambda_{\\max,B} / \\lambda_{\\max,A} = 2$', points: 1 },
    ],
    solutionSteps: [
      'จากกฎของวีน $\\lambda_{\\max} T_{\\mathrm{eff}} = \\text{ค่าคงที่}$ จะได้ $\\frac{T_A}{T_B} = \\frac{\\lambda_{\\max,B}}{\\lambda_{\\max,A}} = \\frac{700}{350} = 2$',
      'ดังนั้นดาว $A$ มีอุณหภูมิพื้นผิวสูงกว่าดาว $B$ เป็น $2$ เท่า ($T_A \\approx 8{,}280\\ \\mathrm{K}$) และมีสีค่อนไปทางน้ำเงิน-ขาว',
    ],
    labPreset: { view: 'planck', level: 'ipst', starId: 'vega', tempK: 8280, radiusSolar: 2.0, distancePc: 10, extinctionAv: 0 },
  },
  {
    id: 'ipst-q2',
    level: 'ipst',
    type: 'mcq',
    titleTh: 'ข้อ 1.2: ตำแหน่งและขนาดรัศมีบนแผนภาพ H–R',
    promptTh:
      'บนแผนภาพ H–R ดาวฤกษ์สองดวงมีกำลังส่องสว่างจริงเท่ากัน ($L_1 = L_2$) แต่ดาวดวงแรกอยู่ทาง **ขวา** ของดาวดวงที่สอง (เช่น $T_1 = 3{,}500\\ \\mathrm{K}$ และ $T_2 = 7{,}000\\ \\mathrm{K}$) ดาวดวงใดมีรัศมีใหญ่กว่าและใหญ่กว่ากี่เท่า?',
    options: [
      { id: 'a', labelTh: 'ดาวดวงที่ $1$ (ฝั่งขวา) มีรัศมีใหญ่กว่า $4$ เท่า' },
      { id: 'b', labelTh: 'ดาวดวงที่ $1$ (ฝั่งขวา) มีรัศมีใหญ่กว่า $2$ เท่า' },
      { id: 'c', labelTh: 'ดาวดวงที่ $2$ (ฝั่งซ้าย) มีรัศมีใหญ่กว่า $4$ เท่า' },
      { id: 'd', labelTh: 'มีรัศมีเท่ากัน เพราะกำลังส่องสว่าง $L$ เท่ากัน' },
    ],
    answer: 'a',
    hints: [
      'จำทิศแกนนอน H–R: ขวาคืออุณหภูมิต่ำกว่า ($T_1 < T_2$)',
      'จาก $L \\propto R^2 T^4$ เมื่อ $L$ คงที่ จะได้ $R \\propto T^{-2}$',
    ],
    rubric: [
      { stepTh: 'ตั้งสัดส่วน $R_1 / R_2 = (T_2 / T_1)^2 = (7000/3500)^2 = 4$', points: 1 },
    ],
    solutionSteps: [
      'จาก $L = 4\\pi R^2 \\sigma T^4$ เมื่อ $L_1 = L_2$ จะได้ $R_1^2 T_1^4 = R_2^2 T_2^4$',
      'ย้ายข้างจะได้ $\\frac{R_1}{R_2} = \\left(\\frac{T_2}{T_1}\\right)^2 = 2^2 = 4$ เท่า (จึงกลายเป็นดาวยักษ์แดงบนด้านขวาบนของแผนภาพ H–R)',
    ],
    labPreset: { view: 'hr', level: 'ipst', starId: 'arcturus', tempK: 4286, radiusSolar: 25.4, distancePc: 11.26, extinctionAv: 0 },
  },
  {
    id: 'ipst-q3',
    level: 'ipst',
    type: 'mcq',
    titleTh: 'ข้อ 1.3: การเปรียบเทียบฟลักซ์สังเกตจากกฎกำลังสองผกผัน',
    promptTh:
      'ดาวฤกษ์ $X$ มีกำลังส่องสว่าง $L_X = 9\\,L_\\odot$ และอยู่ห่างจากโลก $d_X = 30\\ \\mathrm{pc}$ ส่วนดาว $Y$ มี $L_Y = 1\\,L_\\odot$ และอยู่ห่าง $d_Y = 10\\ \\mathrm{pc}$ ฟลักซ์สังเกต $f_X / f_Y$ มีค่าเท่าใด?',
    options: [
      { id: 'a', labelTh: '$1$ (สว่างปรากฏเท่ากัน)' },
      { id: 'b', labelTh: '$9$' },
      { id: 'c', labelTh: '$3$' },
      { id: 'd', labelTh: '$1/3$' },
    ],
    answer: 'a',
    hints: [
      'ใช้สูตรฟลักซ์สังเกต $f = \\frac{L}{4\\pi d^2}$',
      'คำนวณอัตราส่วน $\\frac{f_X}{f_Y} = \\left(\\frac{L_X}{L_Y}\\right) \\left(\\frac{d_Y}{d_X}\\right)^2$',
    ],
    rubric: [
      { stepTh: 'แทนสัดส่วน $\\frac{9}{1} \\times \\left(\\frac{10}{30}\\right)^2 = 9 \\times \\frac{1}{9} = 1$', points: 1 },
    ],
    solutionSteps: [
      '$\\frac{f_X}{f_Y} = \\frac{L_X / d_X^2}{L_Y / d_Y^2} = 9 \\times \\left(\\frac{10}{30}\\right)^2 = 9 \\times \\frac{1}{9} = 1$',
      'ดังนั้นผู้สังเกตบนโลกจะวัดฟลักซ์จากดาวทั้งสองได้เท่ากันแม้กำลังส่องสว่างจริงต่างกัน $9$ เท่า',
    ],
    labPreset: { view: 'lab', level: 'ipst', starId: 'sun', tempK: 5772, radiusSolar: 1, distancePc: 10, extinctionAv: 0 },
  },
  {
    id: 'ipst-q4',
    level: 'ipst',
    type: 'mcq',
    titleTh: 'ข้อ 1.4: ความหมายของหน่วยพารัลแลกซ์',
    promptTh:
      'นักดาราศาสตร์วัดมุมพารัลแลกซ์ประจำปีของดาวดวงหนึ่งได้ $p = 200\\ \\mathrm{mas}$ (มิลลิพิลิปดา) ดาวดวงนี้อยู่ห่างจากระบบสุริยะกี่พาร์เซก ($\\mathrm{pc}$)?',
    options: [
      { id: 'a', labelTh: '$5.0\\ \\mathrm{pc}$' },
      { id: 'b', labelTh: '$0.005\\ \\mathrm{pc}$' },
      { id: 'c', labelTh: '$200\\ \\mathrm{pc}$' },
      { id: 'd', labelTh: '$50\\ \\mathrm{pc}$' },
    ],
    answer: 'a',
    hints: [
      '$1\\ \\mathrm{arcsec} = 1{,}000\\ \\mathrm{mas}$ จึงต้องแปลง $200\\ \\mathrm{mas}$ เป็น $\\mathrm{arcsec}$ ก่อน',
      'แทน $p = 0.200\\ \\mathrm{arcsec}$ ในสูตร $d = 1/p$',
    ],
    rubric: [
      { stepTh: 'แปลง $200\\ \\mathrm{mas} = 0.200\\ \\mathrm{arcsec}$ และคำนวณ $d = 1/0.200 = 5.0\\ \\mathrm{pc}$', points: 1 },
    ],
    solutionSteps: [
      'แปลงหน่วยพารัลแลกซ์: $p = 200\\ \\mathrm{mas} = 0.200\\ \\mathrm{arcsec}$',
      'จาก $d = \\frac{1}{p} = \\frac{1}{0.200} = 5.0\\ \\mathrm{pc}$',
    ],
    labPreset: { view: 'lab', level: 'ipst', starId: 'procyon-a', tempK: 6530, radiusSolar: 2.05, distancePc: 5, extinctionAv: 0 },
  },
  {
    id: 'ipst-q5',
    level: 'ipst',
    type: 'numeric',
    titleTh: 'ข้อ 1.5: คำนวณสัดส่วนกำลังส่องสว่าง $L / L_\\odot$',
    promptTh:
      'ดาวฤกษ์ดวงหนึ่งมีรัศมีเป็น $R = 2.0\\,R_\\odot$ และมีอุณหภูมิยังผลเท่ากับดวงอาทิตย์พอดี ($T_{\\mathrm{eff}} = 5772\\ \\mathrm{K}$) จงหากำลังส่องสว่างของดาวดวงนี้ในหน่วย $L_\\odot$',
    parts: [
      {
        id: 'lum',
        labelTh: 'กำลังส่องสว่าง $L / L_\\odot$',
        unitTex: 'L_\\odot',
        answer: 4.0,
        tolerancePct: 2,
        computeOfficialAnswer: () => (2.0 ** 2) * ((CONSTANTS.T_EFF_SUN / CONSTANTS.T_EFF_SUN) ** 4),
      },
    ],
    hints: [
      'ใช้สูตรสัดส่วน $\\frac{L}{L_\\odot} = \\left(\\frac{R}{R_\\odot}\\right)^2 \\left(\\frac{T}{T_\\odot}\\right)^4$',
      'เมื่อ $T = T_\\odot$ พจน์อุณหภูมิจะมีค่าเท่ากับ $1^4 = 1$',
    ],
    rubric: [
      { stepTh: 'ตั้งสมการ $L/L_\\odot = (2.0)^2 (1)^4 = 4.0\\,L_\\odot$', points: 2 },
    ],
    solutionSteps: [
      '$\\frac{L}{L_\\odot} = (2.0)^2 \\times \\left(\\frac{5772}{5772}\\right)^4 = 4.0\\,L_\\odot$',
    ],
    labPreset: { view: 'hr', level: 'ipst', starId: 'sun', tempK: 5772, radiusSolar: 2.0, distancePc: 10, extinctionAv: 0 },
  },
  {
    id: 'ipst-q6',
    level: 'ipst',
    type: 'numeric',
    titleTh: 'ข้อ 1.6: ยอดคลื่นของดาวร้อน $T = 11{,}544\\ \\mathrm{K}$',
    promptTh:
      'ดาวฤกษ์ดวงหนึ่งมีอุณหภูมิยังผล $T_{\\mathrm{eff}} = 11{,}544\\ \\mathrm{K}$ (เป็น $2$ เท่าของดวงอาทิตย์) จงหาความยาวคลื่นยอดสูงสุด $\\lambda_{\\max}$ ตามกฎของวีนในหน่วยนาโนเมตร ($\\mathrm{nm}$)',
    parts: [
      {
        id: 'wien',
        labelTh: 'ความยาวคลื่นยอดสูงสุด $\\lambda_{\\max}$',
        unitTex: '\\mathrm{nm}',
        answer: 251.02,
        tolerancePct: 2,
        computeOfficialAnswer: () => wienPeakNm(11544),
      },
    ],
    hints: [
      'ใช้ $\\lambda_{\\max} = \\frac{b}{T_{\\mathrm{eff}}}$ โดย $b = 2.8978 \\times 10^{-3}\\ \\mathrm{m\\cdot K}$',
      'แปลงผลลัพธ์จากเมตรเป็นนาโนเมตรด้วยการคูณ $10^9$',
    ],
    rubric: [
      { stepTh: 'แทนค่า $\\lambda_{\\max} = (2.8978 \\times 10^6\\ \\mathrm{nm\\cdot K}) / 11544\\ \\mathrm{K} \\approx 251.0\\ \\mathrm{nm}$', points: 2 },
    ],
    solutionSteps: [
      '$\\lambda_{\\max} = \\frac{2.89777 \\times 10^{-3}\\ \\mathrm{m\\cdot K}}{11544\\ \\mathrm{K}} = 2.5102 \\times 10^{-7}\\ \\mathrm{m} = 251.0\\ \\mathrm{nm}$',
    ],
    labPreset: { view: 'planck', level: 'ipst', starId: 'regulus', tempK: 11544, radiusSolar: 3.09, distancePc: 24.3, extinctionAv: 0 },
  },

  // ==================== LEVEL 2: ระดับประยุกต์ (6 ข้อ) ====================
  {
    id: 'camp1-q1',
    level: 'camp1',
    type: 'numeric',
    titleTh: 'ข้อ 2.1: กฎของวีนกับดาว Vega ($T_{\\mathrm{eff}} = 9602\\ \\mathrm{K}$)',
    promptTh:
      'ดาวเวกา (Vega) มีอุณหภูมิยังผล $T_{\\mathrm{eff}} = 9602\\ \\mathrm{K}$ จงคำนวณหาความยาวคลื่น $\\lambda_{\\max}$ ที่ดาวเวกาแผ่ความเข้มสูงสุด (หน่วย $\\mathrm{nm}$)',
    parts: [
      {
        id: 'wien_vega',
        labelTh: 'ความยาวคลื่นยอดสูงสุด $\\lambda_{\\max}$',
        unitTex: '\\mathrm{nm}',
        answer: 301.79,
        tolerancePct: 2,
        computeOfficialAnswer: () => wienPeakNm(9602),
      },
    ],
    hints: [
      'ใช้ค่าคงที่วีน $b = 2.89777 \\times 10^{-3}\\ \\mathrm{m\\cdot K}$',
      'หาร $b / 9602$ แล้วแปลงเป็นนาโนเมตร',
    ],
    rubric: [
      { stepTh: 'คำนวณ $\\lambda_{\\max} = 2.8978\\times 10^{-3} / 9602 \\approx 3.018\\times 10^{-7}\\ \\mathrm{m}$', points: 1 },
      { stepTh: 'แปลงหน่วยเป็น $301.8\\ \\mathrm{nm}$', points: 1 },
    ],
    solutionSteps: [
      '$\\lambda_{\\max} = \\frac{2.89777 \\times 10^{-3}}{9602} \\times 10^9\\ \\mathrm{nm} = 301.79\\ \\mathrm{nm}$ (อยู่ในช่วง UV-A)',
    ],
    labPreset: { view: 'planck', level: 'camp1', starId: 'vega', tempK: 9602, radiusSolar: 2.362, distancePc: 7.68, extinctionAv: 0 },
  },
  {
    id: 'camp1-q2',
    level: 'camp1',
    type: 'numeric',
    titleTh: 'ข้อ 2.2: อัตราส่วนความสว่าง Sirius A เทียบ Vega',
    promptTh:
      'ดาวซิริอัส เอ ($m_V = -1.46\\ \\mathrm{mag}$) และดาวเวกา ($m_V = +0.03\\ \\mathrm{mag}$) ตามสเกลโชติมาตรของพอกสัน ดาวซิริอัส เอ สว่างปรากฏกว่าดาวเวกากี่เท่า ($f_{\\mathrm{Sirius}} / f_{\\mathrm{Vega}}$)?',
    parts: [
      {
        id: 'flux_ratio',
        labelTh: 'อัตราส่วนฟลักซ์ $f_{\\mathrm{Sirius}} / f_{\\mathrm{Vega}}$',
        unitTex: '',
        answer: 3.9446,
        tolerancePct: 2,
        computeOfficialAnswer: () => pogsonFluxRatio(-1.46, 0.03),
      },
    ],
    hints: [
      'ตั้งสมการ $\\frac{f_1}{f_2} = 10^{-0.4(m_1 - m_2)}$',
      'คำนวณ $\\Delta m = -1.46 - 0.03 = -1.49\\ \\mathrm{mag}$',
    ],
    rubric: [
      { stepTh: 'หา $\\Delta m = -1.49\\ \\mathrm{mag}$', points: 1 },
      { stepTh: 'คำนวณ $10^{0.4 \\times 1.49} \\approx 3.945$ เท่า', points: 2 },
    ],
    solutionSteps: [
      '$\\frac{f_{\\mathrm{Sirius}}}{f_{\\mathrm{Vega}}} = 10^{-0.4(-1.46 - 0.03)} = 10^{0.596} \\approx 3.945$ เท่า',
    ],
    labPreset: { view: 'lab', level: 'camp1', starId: 'sirius-a', tempK: 9940, radiusSolar: 1.711, distancePc: 2.637, extinctionAv: 0 },
  },
  {
    id: 'camp1-q3',
    level: 'camp1',
    type: 'numeric',
    titleTh: 'ข้อ 2.3: รัศมีของดาวยักษ์แดงจากกำลังส่องสว่างและอุณหภูมิ',
    promptTh:
      'ดาวยักษ์แดงดวงหนึ่งมีกำลังส่องสว่าง $L = 100\\,L_\\odot$ และอุณหภูมิยังผล $T_{\\mathrm{eff}} = 4000\\ \\mathrm{K}$ จงคำนวณหารัศมีของดาวยักษ์แดงดวงนี้ในหน่วย $R_\\odot$ (ใช้ $T_\\odot = 5772\\ \\mathrm{K}$)',
    parts: [
      {
        id: 'rg_radius',
        labelTh: 'รัศมีดาว $R / R_\\odot$',
        unitTex: 'R_\\odot',
        answer: 20.822,
        tolerancePct: 2,
        computeOfficialAnswer: () => radiusSolarFromLT(100, 4000),
      },
    ],
    hints: [
      'จัดรูปสมการ $\\frac{R}{R_\\odot} = \\sqrt{\\frac{L}{L_\\odot}} \\left(\\frac{T_\\odot}{T_{\\mathrm{eff}}}\\right)^2$',
      'แทนค่า $\\sqrt{100} = 10$ และ $(5772 / 4000)^2 \\approx 2.0822$',
    ],
    rubric: [
      { stepTh: 'จัดรูปสมการสัดส่วน $R/R_\\odot = \\sqrt{L/L_\\odot}(T_\\odot/T)^2$', points: 1 },
      { stepTh: 'แทนค่าได้คำตอบ $20.82\\,R_\\odot$', points: 2 },
    ],
    solutionSteps: [
      '$\\frac{R}{R_\\odot} = \\sqrt{100} \\times \\left(\\frac{5772}{4000}\\right)^2 = 10 \\times 2.08225 = 20.82\\,R_\\odot$',
    ],
    labPreset: { view: 'hr', level: 'camp1', starId: 'arcturus', tempK: 4000, radiusSolar: 20.82, distancePc: 11.26, extinctionAv: 0 },
  },
  {
    id: 'camp1-q4',
    level: 'camp1',
    type: 'numeric',
    titleTh: 'ข้อ 2.4: หาระยะทางดาวเมื่อทราบ $m_V$, $M_V$ และการสูญสิ้นแสง $A_V$',
    promptTh:
      'นักดาราศาสตร์สังเกตดาวฤกษ์ดวงหนึ่งผ่านเมฆฝุ่นที่มี $A_V = 0.50\\ \\mathrm{mag}$ วัดโชติมาตรปรากฏได้ $m_V = 8.50\\ \\mathrm{mag}$ โดยทราบว่าดาวดวงนี้มีโชติมาตรสัมบูรณ์ $M_V = 1.00\\ \\mathrm{mag}$ ดาวดวงนี้อยู่ห่างจากโลกกี่พาร์เซก ($\\mathrm{pc}$)?',
    parts: [
      {
        id: 'dist_av',
        labelTh: 'ระยะทางจริง $d$',
        unitTex: '\\mathrm{pc}',
        answer: 251.19,
        tolerancePct: 2,
        computeOfficialAnswer: () => distanceFromModulus(8.5, 1.0, 0.5),
      },
    ],
    hints: [
      'ใช้สมการ $m_V - M_V = 5\\log_{10}(d) - 5 + A_V$',
      'หา $\\log_{10}(d) = (8.50 - 1.00 - 0.50 + 5) / 5 = 2.40$',
    ],
    rubric: [
      { stepTh: 'หัก $A_V = 0.50$ ออกจาก $m_V - M_V$ ได้ $5\\log_{10}(d) - 5 = 7.00$', points: 1 },
      { stepTh: 'คำนวณ $d = 10^{2.4} \\approx 251.2\\ \\mathrm{pc}$', points: 2 },
    ],
    solutionSteps: [
      '$5\\log_{10}(d) - 5 = m_V - M_V - A_V = 8.50 - 1.00 - 0.50 = 7.00$',
      '$\\log_{10}(d) = 12.00 / 5 = 2.40 \\implies d = 10^{2.40} = 251.19\\ \\mathrm{pc}$',
    ],
    labPreset: { view: 'lab', level: 'camp1', starId: 'sun', tempK: 5772, radiusSolar: 1, distancePc: 251.2, extinctionAv: 0.5 },
  },
  {
    id: 'camp1-q5',
    level: 'camp1',
    type: 'numeric',
    titleTh: 'ข้อ 2.5: หากำลังส่องสว่างจริงของ Spica จาก $M_V$ และ $BC$',
    promptTh:
      'ดาวสไปกา (Spica) มีโชติมาตรสัมบูรณ์ $M_V = -3.55\\ \\mathrm{mag}$ และค่าแก้โบโลเมตริก $BC = -2.49\\ \\mathrm{mag}$ จงหากำลังส่องสว่างโบโลเมตริก $L / L_\\odot$ ของดาวสไปกา (ใช้ $M_{\\mathrm{bol},\\odot} = 4.74$)',
    parts: [
      {
        id: 'spica_lum',
        labelTh: 'กำลังส่องสว่าง $L / L_\\odot$ (รองรับเลขยกกำลัง เช่น 2.05e4)',
        unitTex: 'L_\\odot',
        answer: 20512,
        tolerancePct: 2,
        computeOfficialAnswer: () => luminositySolarFromMbol(bolometricMagnitude(-3.55, -2.49)),
      },
    ],
    hints: [
      'ขั้นตอนแรกหา $M_{\\mathrm{bol}} = M_V + BC = -3.55 + (-2.49) = -6.04\\ \\mathrm{mag}$',
      'จากนั้นใช้ $L / L_\\odot = 10^{0.4(M_{\\mathrm{bol},\\odot} - M_{\\mathrm{bol}})}$',
    ],
    rubric: [
      { stepTh: 'คำนวณ $M_{\\mathrm{bol}} = -6.04\\ \\mathrm{mag}$', points: 1 },
      { stepTh: 'คำนวณ $L/L_\\odot = 10^{0.4(4.74 - (-6.04))} = 10^{4.312} \\approx 2.05\\times 10^4\\,L_\\odot$', points: 2 },
    ],
    solutionSteps: [
      '$M_{\\mathrm{bol}} = M_V + BC = -3.55 - 2.49 = -6.04\\ \\mathrm{mag}$',
      '$\\frac{L}{L_\\odot} = 10^{0.4(4.74 - (-6.04))} = 10^{4.312} = 2.051 \\times 10^4\\,L_\\odot$',
    ],
    labPreset: { view: 'hr', level: 'camp1', starId: 'spica', tempK: 25300, radiusSolar: 7.47, distancePc: 77, extinctionAv: 0 },
  },
  {
    id: 'camp1-q6',
    level: 'camp1',
    type: 'numeric',
    titleTh: 'ข้อ 2.6: แปลงพารัลแลกซ์ $p = 0.125\\ \\mathrm{arcsec}$ เป็นปีแสง',
    promptTh:
      'ดาวฤกษ์ดวงหนึ่งมีพารัลแลกซ์ประจำปี $p = 0.125\\ \\mathrm{arcsec}$ จงหาระยะทางของดาวดวงนี้ในหน่วย **ปีแสง ($\\mathrm{ly}$)**',
    parts: [
      {
        id: 'd_ly',
        labelTh: 'ระยะทางในหน่วยปีแสง ($\\mathrm{ly}$)',
        unitTex: '\\mathrm{ly}',
        answer: 26.093,
        tolerancePct: 2,
        computeOfficialAnswer: () => pcToLy(1 / 0.125),
      },
    ],
    hints: [
      'หาระยะทางเป็นพาร์เซกก่อน: $d_{\\mathrm{pc}} = 1 / 0.125 = 8.0\\ \\mathrm{pc}$',
      'คูณด้วย $1\\ \\mathrm{pc} \\approx 3.2616\\ \\mathrm{ly}$',
    ],
    rubric: [
      { stepTh: 'หา $d = 8.0\\ \\mathrm{pc}$', points: 1 },
      { stepTh: 'แปลงหน่วย $8.0 \\times 3.26156 = 26.09\\ \\mathrm{ly}$', points: 1 },
    ],
    solutionSteps: [
      '$d = \\frac{1}{0.125} = 8.0\\ \\mathrm{pc} \\implies d_{\\mathrm{ly}} = 8.0 \\times 3.26156 = 26.09\\ \\mathrm{ly}$',
    ],
    labPreset: { view: 'lab', level: 'camp1', starId: 'vega', tempK: 9602, radiusSolar: 2.362, distancePc: 8, extinctionAv: 0 },
  },

  // ==================== LEVEL 3: ระดับท้าทาย / ระดับท้าทาย (6 ข้อ Multi-part) ====================
  {
    id: 'tao-q1',
    level: 'tao',
    type: 'multipart',
    titleTh: 'ข้อ 3.1 (ระดับท้าทาย): พิกัด H–R ของดาวยักษ์แดงและอุณหภูมิสมดุลดาวเคราะห์',
    promptTh:
      'จากแผนภาพ H–R พบดาวยักษ์แดงดวงหนึ่งอยู่ที่ตำแหน่ง $L = 400\\,L_\\odot$ และ $T_{\\mathrm{eff}} = 3800\\ \\mathrm{K}$ โดยมีดาวเคราะห์โคจรรอบดาวดวงนี้ที่ระยะทาง $a = 5.0\\ \\mathrm{AU}$ และมี Bond Albedo $A = 0.25$ จงหา:',
    parts: [
      {
        id: 'a',
        labelTh: '(ก) รัศมีของดาวยักษ์แดง ($R_\\odot$)',
        unitTex: 'R_\\odot',
        answer: 46.144,
        tolerancePct: 2,
        computeOfficialAnswer: () => radiusSolarFromLT(400, 3800),
      },
      {
        id: 'b',
        labelTh: '(ข) อุณหภูมิสมดุล $T_{\\mathrm{eq}}$ ของดาวเคราะห์ ($\\mathrm{K}$)',
        unitTex: '\\mathrm{K}',
        answer: 518.03,
        tolerancePct: 2,
        computeOfficialAnswer: () => planetaryEquilibriumTemp(400, 5.0, 0.25),
      },
    ],
    hints: [
      'ข้อ (ก): ใช้ $\\frac{R}{R_\\odot} = \\sqrt{400}\\left(\\frac{5772}{3800}\\right)^2$',
      'ข้อ (ข): ใช้ $T_{\\mathrm{eq}} = \\left[\\frac{L(1-A)}{16\\pi\\sigma d^2}\\right]^{1/4}$ หรือเทียบจาก $T_{\\mathrm{eq},\\oplus} \\approx 254.6\\ \\mathrm{K}$ (โดยปรับ $\\left(\\frac{L}{L_\\odot} \\frac{1-A}{1-0.30}\\right)^{1/4} d_{\\mathrm{AU}}^{-1/2}$)',
    ],
    rubric: [
      { stepTh: '(ก) คำนวณรัศมีดาวยักษ์แดง $R = 46.14\\,R_\\odot$', points: 2 },
      { stepTh: '(ข) แทนสมดุลพลังงานรวม $(1 - A) = 0.75$ ที่ $5.0\\ \\mathrm{AU}$ ได้ $T_{\\mathrm{eq}} = 518.0\\ \\mathrm{K}$', points: 3 },
    ],
    solutionSteps: [
      '(ก) $\\frac{R}{R_\\odot} = \\sqrt{400} \\times \\left(\\frac{5772}{3800}\\right)^2 = 20 \\times 2.3072 = 46.14\\,R_\\odot$',
      '(ข) $T_{\\mathrm{eq}} = \\left[\\frac{400(3.828\\times 10^{26})(0.75)}{16\\pi (5.67037\\times 10^{-8})(5\\times 1.496\\times 10^{11})^2}\\right]^{1/4} = 518.0\\ \\mathrm{K}$',
    ],
    labPreset: { view: 'hr', level: 'tao', starId: 'aldebaran', tempK: 3800, radiusSolar: 46.14, distancePc: 20, extinctionAv: 0 },
  },
  {
    id: 'tao-q2',
    level: 'tao',
    type: 'multipart',
    titleTh: 'ข้อ 3.2 (ระดับท้าทาย): อัตราส่วนฟังก์ชันพลังค์สองความยาวคลื่นและผลต่างสี',
    promptTh:
      'พิจารณาดาววัตถุดำที่อุณหภูมิ $T = 10{,}000\\ \\mathrm{K}$ ณ ความยาวคลื่น $\\lambda_1 = 450\\ \\mathrm{nm}$ และ $\\lambda_2 = 650\\ \\mathrm{nm}$ (ใช้สมการพลังค์เต็มรูปโดยไม่ตัด $-1$)',
    parts: [
      {
        id: 'a',
        labelTh: '(ก) อัตราส่วนความเข้ม $B_\\lambda(450\\ \\mathrm{nm}) / B_\\lambda(650\\ \\mathrm{nm})$',
        unitTex: '',
        answer: 2.1832,
        tolerancePct: 2,
        computeOfficialAnswer: () => planckFluxRatio(450, 650, 10000),
      },
      {
        id: 'b',
        labelTh: '(ข) ผลต่างโชติมาตร $\\Delta m = -2.5\\log_{10}(B_1 / B_2)$ ($\\mathrm{mag}$)',
        unitTex: '\\mathrm{mag}',
        answer: -0.8478,
        tolerancePct: 2,
        computeOfficialAnswer: () => pogsonDeltaMag(planckFluxRatio(450, 650, 10000)),
      },
    ],
    hints: [
      'คำนวณค่า $x = \\frac{hc}{\\lambda k_B T}$ โดย $hc/k_B \\approx 1.438777 \\times 10^7\\ \\mathrm{nm\\cdot K}$',
      'จะได้ $\\frac{B(\\lambda_1)}{B(\\lambda_2)} = \\left(\\frac{650}{450}\\right)^5 \\frac{e^{x_2} - 1}{e^{x_1} - 1}$',
    ],
    rubric: [
      { stepTh: '(ก) คำนวณ $x_1 = 3.1973, x_2 = 2.2135$ ได้ $B_1/B_2 = 2.183$', points: 3 },
      { stepTh: '(ข) แปลงอัตราส่วนเป็น $\\Delta m = -2.5\\log_{10}(2.1832) = -0.848\\ \\mathrm{mag}$', points: 2 },
    ],
    solutionSteps: [
      '$x_1 = \\frac{1.43878\\times 10^7}{450 \\times 10000} = 3.1973$, $x_2 = \\frac{1.43878\\times 10^7}{650 \\times 10000} = 2.2135$',
      '(ก) $\\frac{B_1}{B_2} = \\left(\\frac{650}{450}\\right)^5 \\frac{e^{2.2135}-1}{e^{3.1973}-1} = 6.2923 \\times \\frac{8.1478}{23.465} = 2.1832$',
      '(ข) $\\Delta m = -2.5\\log_{10}(2.1832) = -0.848\\ \\mathrm{mag}$',
    ],
    labPreset: { view: 'planck', level: 'tao', starId: 'sirius-a', tempK: 10000, radiusSolar: 1.71, distancePc: 2.64, extinctionAv: 0 },
  },
  {
    id: 'tao-q3',
    level: 'tao',
    type: 'multipart',
    titleTh: 'ข้อ 3.3 (ระดับท้าทาย): กระจุกดาวเปิดผ่านม่านฝุ่น — ระยะทางจริง vs ระยะทางลวง',
    promptTh:
      'กระจุกดาวเปิดแห่งหนึ่งวัดโชติมาตรปรากฏเฉลี่ยของดาวสมาชิกได้ $m_V = 11.40\\ \\mathrm{mag}$ โดยมีโชติมาตรสัมบูรณ์จากแผนภาพ H–R เท่ากับ $M_V = 1.50\\ \\mathrm{mag}$ และวัดค่าเกินสีได้ $E(B-V) = 0.30\\ \\mathrm{mag}$ (ใช้ $R_V = 3.1$) จงหา:',
    parts: [
      {
        id: 'a',
        labelTh: '(ก) ค่าการสูญสิ้นแสง $A_V$ ($\\mathrm{mag}$)',
        unitTex: '\\mathrm{mag}',
        answer: 0.93,
        tolerancePct: 2,
        computeOfficialAnswer: () => extinctionAV(0.3, 3.1),
      },
      {
        id: 'b',
        labelTh: '(ข) ระยะทางจริงของกระจุกดาว $d_{\\mathrm{true}}$ ($\\mathrm{pc}$)',
        unitTex: '\\mathrm{pc}',
        answer: 622.30,
        tolerancePct: 2,
        computeOfficialAnswer: () => distanceFromModulus(11.4, 1.5, extinctionAV(0.3, 3.1)),
      },
      {
        id: 'c',
        labelTh: '(ค) ระยะทางที่คำนวณผิดพลาดหากลืมคิดฝุ่น $d_{\\mathrm{naive}}$ ($\\mathrm{pc}$)',
        unitTex: '\\mathrm{pc}',
        answer: 954.99,
        tolerancePct: 2,
        computeOfficialAnswer: () => naiveDistanceWithoutExtinction(11.4, 1.5),
      },
    ],
    hints: [
      'ข้อ (ก): $A_V = R_V E(B-V) = 3.1 \\times 0.30$',
      'ข้อ (ข): $d_{\\mathrm{true}} = 10^{(m_V - M_V - A_V + 5)/5}$ และข้อ (ค) ตั้ง $A_V = 0$',
    ],
    rubric: [
      { stepTh: '(ก) หา $A_V = 0.930\\ \\mathrm{mag}$', points: 1 },
      { stepTh: '(ข) หาระยะทางจริง $d_{\\mathrm{true}} = 622.3\\ \\mathrm{pc}$', points: 2 },
      { stepTh: '(ค) หาระยะทางลวง $d_{\\mathrm{naive}} = 955.0\\ \\mathrm{pc}$ (ไกลเกินจริง $+53.5\\%$)', points: 2 },
    ],
    solutionSteps: [
      '(ก) $A_V = 3.1 \\times 0.30 = 0.930\\ \\mathrm{mag}$',
      '(ข) $d_{\\mathrm{true}} = 10^{(11.40 - 1.50 - 0.930 + 5)/5} = 10^{2.794} = 622.3\\ \\mathrm{pc}$',
      '(ค) หากลืมคิดฝุ่น: $d_{\\mathrm{naive}} = 10^{(11.40 - 1.50 + 5)/5} = 10^{2.98} = 955.0\\ \\mathrm{pc}$',
    ],
    labPreset: { view: 'lab', level: 'tao', starId: 'deneb', tempK: 8525, radiusSolar: 203, distancePc: 622.3, extinctionAv: 0.93 },
  },
  {
    id: 'tao-q4',
    level: 'tao',
    type: 'multipart',
    titleTh: 'ข้อ 3.4 (ระดับท้าทาย): ดาวคู่อุปราคาแบบบังมิด (Total Eclipse)',
    promptTh:
      'ระบบดาวคู่อุปราคาแบบบังมิด (Total Eclipse, $i = 90^\\circ$) วัดสัดส่วนฟลักซ์ที่ลดลงในช่วงก้นแบน (Flat bottom) ได้ $\\Delta F_{\\mathrm{pri}}/F_0 = 0.20$ และ $\\Delta F_{\\mathrm{sec}}/F_0 = 0.05$ หากดาวปฐมภูมิมีอุณหภูมิ $T_1 = 10{,}000\\ \\mathrm{K}$ จงประมาณค่า:',
    parts: [
      {
        id: 'a',
        labelTh: '(ก) อัตราส่วนอุณหภูมิ $T_2 / T_1$ (ใช้ประมาณการโบโลเมตริก $\\propto T^4$)',
        unitTex: '',
        answer: 0.7071,
        tolerancePct: 2,
        computeOfficialAnswer: () => tempRatioFromEclipseDepths(0.20, 0.05),
      },
      {
        id: 'b',
        labelTh: '(ข) อุณหภูมิยังผลของดาวทุติยภูมิ $T_2$ ($\\mathrm{K}$)',
        unitTex: '\\mathrm{K}',
        answer: 7071.1,
        tolerancePct: 2,
        computeOfficialAnswer: () => 10000 * tempRatioFromEclipseDepths(0.20, 0.05),
      },
    ],
    hints: [
      'ในช่วง Total Eclipse พื้นที่จานดาวที่ถูกบังมีขนาดเท่ากับพื้นที่ดาวดวงเล็กทั้งสองจังหวะ',
      'ดังนั้น $\\frac{\\Delta F_{\\mathrm{sec}}}{\\Delta F_{\\mathrm{pri}}} = \\frac{\\pi R_{\\mathrm{small}}^2 \\sigma T_2^4}{\\pi R_{\\mathrm{small}}^2 \\sigma T_1^4} = \\left(\\frac{T_2}{T_1}\\right)^4$',
    ],
    rubric: [
      { stepTh: '(ก) ถอดรากที่สี่ $(0.05/0.20)^{1/4} = (0.25)^{1/4} = 0.7071$', points: 3 },
      { stepTh: '(ข) คูณ $10{,}000\\ \\mathrm{K}$ ได้ $T_2 = 7{,}071\\ \\mathrm{K}$', points: 2 },
    ],
    solutionSteps: [
      '(ก) $\\frac{T_2}{T_1} = \\left(\\frac{0.05}{0.20}\\right)^{1/4} = \\left(\\frac{1}{4}\\right)^{1/4} = \\frac{1}{\\sqrt{2}} \\approx 0.7071$',
      '(ข) $T_2 = 10{,}000 \\times 0.7071 = 7{,}071\\ \\mathrm{K}$',
    ],
    labPreset: { view: 'lab', level: 'tao', starId: 'sirius-a', tempK: 10000, radiusSolar: 2.0, distancePc: 10, extinctionAv: 0 },
  },
  {
    id: 'tao-q5',
    level: 'tao',
    type: 'multipart',
    titleTh: 'ข้อ 3.5 (ระดับท้าทาย): ดาวคู่สเปกโทรสโกปีแบบเห็นสองเส้น (SB2)',
    promptTh:
      'ระบบดาวคู่ SB2 ที่มีวงโคจรกลมและเกิดอุปราคาเฉียดขอบพอดี ($i = 90^\\circ$) มีคาบการโคจร $P = 4.00\\ \\mathrm{days}$ และแอมพลิจูดความเร็วเชิงรัศมี $K_1 = 60.0\\ \\mathrm{km/s},\\ K_2 = 120.0\\ \\mathrm{km/s}$ จงหา:',
    parts: [
      {
        id: 'a',
        labelTh: '(ก) อัตราส่วนมวล $q = M_2 / M_1$',
        unitTex: '',
        answer: 0.50,
        tolerancePct: 2,
        computeOfficialAnswer: () => inverseBinaryMassSin3i({ periodDays: 4.0, k1KmS: 60.0, k2KmS: 120.0 }).q,
      },
      {
        id: 'b',
        labelTh: '(ข) มวลดาวปฐมภูมิ $M_1$ ($M_\\odot$)',
        unitTex: 'M_\\odot',
        answer: 1.6114,
        tolerancePct: 2,
        computeOfficialAnswer: () => inverseBinaryMassSin3i({ periodDays: 4.0, k1KmS: 60.0, k2KmS: 120.0 }).m1Sin3iSolar,
      },
      {
        id: 'c',
        labelTh: '(ค) มวลดาวทุติยภูมิ $M_2$ ($M_\\odot$)',
        unitTex: 'M_\\odot',
        answer: 0.8057,
        tolerancePct: 2,
        computeOfficialAnswer: () => inverseBinaryMassSin3i({ periodDays: 4.0, k1KmS: 60.0, k2KmS: 120.0 }).m2Sin3iSolar,
      },
    ],
    hints: [
      'ข้อ (ก): จากการอนุรักษ์โมเมนตัมเชิงเส้น $M_1 K_1 = M_2 K_2 \\implies q = M_2/M_1 = K_1/K_2$',
      'ข้อ (ข)–(ค): ใช้ $M_1 = \\frac{P}{2\\pi G}(K_1 + K_2)^2 K_2$ เมื่อ $\\sin i = 1$ (แปลง $P$ เป็นวินาที และ $K$ เป็น $\\mathrm{m/s}$)',
    ],
    rubric: [
      { stepTh: '(ก) หา $q = K_1 / K_2 = 60/120 = 0.500$', points: 1 },
      { stepTh: '(ข) แทน $P = 345{,}600\\ \\mathrm{s}$, $K_1 + K_2 = 1.8\\times 10^5\\ \\mathrm{m/s}$ ได้ $M_1 = 1.611\\,M_\\odot$', points: 2 },
      { stepTh: '(ค) $M_2 = q M_1 = 0.806\\,M_\\odot$', points: 2 },
    ],
    solutionSteps: [
      '(ก) $q = \\frac{M_2}{M_1} = \\frac{K_1}{K_2} = \\frac{60}{120} = 0.500$',
      '(ข) $M_1 = \\frac{4\\times 86400}{2\\pi (6.6743\\times 10^{-11})} (1.8\\times 10^5)^2 (1.2\\times 10^5) \\approx 3.204\\times 10^{30}\\ \\mathrm{kg} = 1.611\\,M_\\odot$',
      '(ค) $M_2 = 0.500 \\times 1.6114 = 0.806\\,M_\\odot$',
    ],
    labPreset: { view: 'lab', level: 'tao', starId: 'sirius-a', tempK: 9940, radiusSolar: 1.71, distancePc: 2.64, extinctionAv: 0 },
  },
  {
    id: 'tao-q6',
    level: 'tao',
    type: 'multipart',
    titleTh: 'ข้อ 3.6 (ระดับท้าทาย): อายุกระจุกดาวจากมวลจุด Turnoff ($M_{\\mathrm{TO}} = 2.5\\,M_\\odot$)',
    promptTh:
      'สังเกตกระจุกดาวเปิดแห่งหนึ่งพบว่าจุดเลี้ยวออกแถบลำดับหลัก (Turnoff Point) อยู่ที่มวลดาว $M_{\\mathrm{TO}} = 2.50\\,M_\\odot$ โดยช่วงมวลนี้ใช้ความสัมพันธ์ $L/L_\\odot = 1.4\\,(M/M_\\odot)^{3.5}$ และอายุขัยดวงอาทิตย์ $\\tau_\\odot = 10.0\\ \\mathrm{Gyr}$ จงหา:',
    parts: [
      {
        id: 'a',
        labelTh: '(ก) กำลังส่องสว่างที่จุด Turnoff $L_{\\mathrm{TO}}$ ($L_\\odot$)',
        unitTex: 'L_\\odot',
        answer: 34.587,
        tolerancePct: 2,
        computeOfficialAnswer: () => massLuminositySolar(2.5),
      },
      {
        id: 'b',
        labelTh: '(ข) อายุโดยประมาณของกระจุกดาว ($\\mathrm{Gyr}$)',
        unitTex: '\\mathrm{Gyr}',
        answer: 0.7228,
        tolerancePct: 2,
        computeOfficialAnswer: () => mainSequenceLifetimeGyr(2.5),
      },
    ],
    hints: [
      'ข้อ (ก): แทน $M = 2.50$ ใน $L/L_\\odot = 1.4 \\times (2.50)^{3.5}$',
      'ข้อ (ข): ใช้ $\\tau_{\\mathrm{MS}} = 10.0 \\times \\frac{M_{\\mathrm{TO}}}{L_{\\mathrm{TO}}}$ (หน่วย $\\mathrm{Gyr}$)',
    ],
    rubric: [
      { stepTh: '(ก) คำนวณ $L_{\\mathrm{TO}} = 1.4 \\times 24.705 = 34.59\\,L_\\odot$', points: 2 },
      { stepTh: '(ข) คำนวณอายุกระจุกดาว $10.0 \\times 2.50 / 34.587 = 0.723\\ \\mathrm{Gyr}$ ($\\approx 723\\ \\mathrm{Myr}$)', points: 3 },
    ],
    solutionSteps: [
      '(ก) $L_{\\mathrm{TO}} = 1.4 \\times (2.50)^{3.5} = 34.59\\,L_\\odot$',
      '(ข) $t_{\\mathrm{cluster}} \\approx \\tau_{\\mathrm{MS}} = 10.0 \\times \\frac{2.50}{34.587} = 0.723\\ \\mathrm{Gyr}$',
    ],
    labPreset: { view: 'hr', level: 'tao', starId: 'vega', tempK: 9602, radiusSolar: 2.362, distancePc: 7.68, extinctionAv: 0 },
  },
]);
