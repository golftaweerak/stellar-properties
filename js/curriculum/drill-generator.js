/**
 * Parametric POSN / ระดับท้าทาย Problem Drill Generator (4 Tiers).
 * Generates reproducible randomized problems whose answers are computed live from js/physics/.
 */

import { CONSTANTS } from '../physics/constants.js?v=78';
import { mulberry32 } from '../physics/sandbox.js?v=78';
import {
  wienPeakNm,
  luminositySolar,
  radiusSolarFromLT,
  planckFluxRatio,
} from '../physics/radiation.js?v=78';
import {
  distanceFromParallax,
  pcToLy,
  pogsonFluxRatio,
  extinctionAV,
  distanceFromModulus,
  bolometricMagnitude,
  luminositySolarFromMbol,
} from '../physics/photometry.js?v=78';
import {
  massLuminositySolar,
  mainSequenceLifetimeGyr,
  planetaryEquilibriumTemp,
} from '../physics/evolution.js?v=78';
import { inverseBinaryMassSin3i } from '../physics/binary.js?v=78';

export const DRILL_TIERS = Object.freeze([
  { id: 'ipst', labelTh: 'แนวคิดหลัก' },
  { id: 'prep', labelTh: 'ฝึกคำนวณ' },
  { id: 'camp12', labelTh: 'ประยุกต์วิเคราะห์' },
  { id: 'tao', labelTh: 'ระดับท้าทาย' },
]);

function pickInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

function pickFloat(rng, min, max, decimals = 2) {
  const val = min + rng() * (max - min);
  return Number.parseFloat(val.toFixed(decimals));
}

const TEMPLATES = {
  ipst: [
    (rng) => {
      const tempK = pickInt(rng, 28, 220) * 100;
      const ans = wienPeakNm(tempK);
      return {
        topicId: 'wien-law',
        topicTh: 'กฎการกระจัดของวีน',
        promptTh: `ดาวฤกษ์ดวงหนึ่งแผ่รังสีคล้ายวัตถุดำที่อุณหภูมิยังผล $T_{\\mathrm{eff}} = ${tempK.toLocaleString('en-US')}\\ \\mathrm{K}$ จงหาความยาวคลื่นยอดสูงสุด $\\lambda_{\\max}$ ในหน่วย $\\mathrm{nm}$`,
        unitTex: '\\mathrm{nm}',
        answer: ans,
        hintTh: 'ใช้ $\\lambda_{\\max} = \\frac{b}{T_{\\mathrm{eff}}}$ โดย $b = 2.8978\\times 10^{-3}\\ \\mathrm{m\\cdot K}$ แล้วคูณ $10^9$ เพื่อแปลงเป็น $\\mathrm{nm}$',
        solutionSteps: [
          `แทนค่าในกฎของวีน: $\\lambda_{\\max} = \\frac{2.89777\\times 10^{-3}}{${tempK}} \\times 10^9\\ \\mathrm{nm}$`,
          `ได้คำตอบ $\\lambda_{\\max} = ${ans.toFixed(2)}\\ \\mathrm{nm}$`,
        ],
      };
    },
    (rng) => {
      const rSolar = pickFloat(rng, 0.4, 8.5, 1);
      const tSolarMul = pickFloat(rng, 0.6, 2.2, 1);
      const tempK = Math.round(CONSTANTS.T_EFF_SUN * tSolarMul);
      const ans = luminositySolar(rSolar, tempK);
      return {
        topicId: 'stefan-boltzmann',
        topicTh: 'กฎสเตฟาน–โบลต์ซมันน์',
        promptTh: `ดาวฤกษ์มีรัศมี $R = ${rSolar}\\,R_\\odot$ และอุณหภูมิยังผล $T_{\\mathrm{eff}} = ${tempK.toLocaleString('en-US')}\\ \\mathrm{K}$ จงหากำลังส่องสว่าง $L / L_\\odot$`,
        unitTex: 'L_\\odot',
        answer: ans,
        hintTh: 'ใช้สมการสัดส่วน $\\frac{L}{L_\\odot} = \\left(\\frac{R}{R_\\odot}\\right)^2\\left(\\frac{T_{\\mathrm{eff}}}{5772}\\right)^4$',
        solutionSteps: [
          `$\\frac{L}{L_\\odot} = (${rSolar})^2 \\left(\\frac{${tempK}}{5772}\\right)^4$`,
          `คำนวณได้ $L = ${ans >= 1000 ? ans.toExponential(3) : ans.toFixed(3)}\\,L_\\odot$`,
        ],
      };
    },
    (rng) => {
      const pArcsec = pickFloat(rng, 0.02, 0.75, 3);
      const ans = distanceFromParallax(pArcsec);
      return {
        topicId: 'parallax-pc',
        topicTh: 'พารัลแลกซ์ตรีโกณมิติ',
        promptTh: `วัดมุมพารัลแลกซ์ประจำปีของดาวฤกษ์ได้ $p = ${pArcsec}\\ \\mathrm{arcsec}$ ดาวดวงนี้อยู่ห่างกี่พาร์เซก ($\\mathrm{pc}$)?`,
        unitTex: '\\mathrm{pc}',
        answer: ans,
        hintTh: 'ใช้ความสัมพันธ์ $d\\,(\\mathrm{pc}) = \\frac{1}{p\\,(\\mathrm{arcsec})}$',
        solutionSteps: [
          `$d = \\frac{1}{${pArcsec}} = ${ans.toFixed(3)}\\ \\mathrm{pc}$`,
        ],
      };
    },
  ],

  prep: [
    (rng) => {
      const m1 = pickFloat(rng, -1.5, 2.0, 2);
      const dm = pickFloat(rng, 1.0, 5.5, 2);
      const m2 = Number.parseFloat((m1 + dm).toFixed(2));
      const ans = pogsonFluxRatio(m1, m2);
      return {
        topicId: 'pogson-flux',
        topicTh: 'สเกลโชติมาตรของพอกสัน',
        promptTh: `ดาว $A$ มีโชติมาตรปรากฏ $m_A = ${m1}\\ \\mathrm{mag}$ และดาว $B$ มี $m_B = ${m2}\\ \\mathrm{mag}$ ดาว $A$ สว่างปรากฏกว่าดาว $B$ กี่เท่า ($f_A / f_B$)?`,
        unitTex: '',
        answer: ans,
        hintTh: 'ใช้ $\\frac{f_A}{f_B} = 10^{-0.4(m_A - m_B)}$',
        solutionSteps: [
          `$m_A - m_B = ${m1} - (${m2}) = ${(m1 - m2).toFixed(2)}\\ \\mathrm{mag}$`,
          `$\\frac{f_A}{f_B} = 10^{-0.4(${(m1 - m2).toFixed(2)})} = ${ans.toFixed(3)}$ เท่า`,
        ],
      };
    },
    (rng) => {
      const pMas = pickInt(rng, 15, 450);
      const pArcsec = pMas / 1000;
      const dPc = distanceFromParallax(pArcsec);
      const ans = pcToLy(dPc);
      return {
        topicId: 'parallax-ly',
        topicTh: 'การแปลงหน่วยพารัลแลกซ์',
        promptTh: `ดาวฤกษ์มีพารัลแลกซ์ $p = ${pMas}\\ \\mathrm{mas}$ จงหาระยะทางในหน่วยปีแสง ($\\mathrm{ly}$)`,
        unitTex: '\\mathrm{ly}',
        answer: ans,
        hintTh: 'แปลง $p$ เป็น $\\mathrm{arcsec}$ โดยหารด้วย $1{,}000$ หา $d_{\\mathrm{pc}} = 1/p$ แล้วคูณ $3.2616\\ \\mathrm{ly/pc}$',
        solutionSteps: [
          `$p = ${pArcsec.toFixed(3)}\\ \\mathrm{arcsec} \\implies d = ${dPc.toFixed(2)}\\ \\mathrm{pc}$`,
          `$d_{\\mathrm{ly}} = ${dPc.toFixed(2)} \\times 3.2616 = ${ans.toFixed(2)}\\ \\mathrm{ly}$`,
        ],
      };
    },
    (rng) => {
      const lum = pickInt(rng, 25, 900);
      const tempK = pickInt(rng, 32, 65) * 100;
      const ans = radiusSolarFromLT(lum, tempK);
      return {
        topicId: 'stefan-radius',
        topicTh: 'การหารัศมีดาวฤกษ์',
        promptTh: `ดาวยักษ์ดวงหนึ่งมี $L = ${lum}\\,L_\\odot$ และ $T_{\\mathrm{eff}} = ${tempK.toLocaleString('en-US')}\\ \\mathrm{K}$ จงหารัศมีของดาวในหน่วย $R_\\odot$`,
        unitTex: 'R_\\odot',
        answer: ans,
        hintTh: 'ใช้ $\\frac{R}{R_\\odot} = \\sqrt{\\frac{L}{L_\\odot}}\\left(\\frac{5772}{T_{\\mathrm{eff}}}\\right)^2$',
        solutionSteps: [
          `$\\frac{R}{R_\\odot} = \\sqrt{${lum}} \\left(\\frac{5772}{${tempK}}\\right)^2 = ${ans.toFixed(2)}\\,R_\\odot$`,
        ],
      };
    },
  ],

  camp12: [
    (rng) => {
      const mAbs = pickFloat(rng, -2.0, 4.5, 2);
      const mApp = pickFloat(rng, 7.5, 13.5, 2);
      const ebv = pickFloat(rng, 0.12, 0.65, 2);
      const av = extinctionAV(ebv, 3.1);
      const ans = distanceFromModulus(mApp, mAbs, av);
      return {
        topicId: 'extinction-modulus',
        topicTh: 'โมดูลัสระยะทางและการสูญสิ้นแสง',
        promptTh: `วัดโชติมาตรปรากฏ $m_V = ${mApp}\\ \\mathrm{mag}$ จากดาวที่มี $M_V = ${mAbs}\\ \\mathrm{mag}$ และค่าเกินสี $E(B-V) = ${ebv}\\ \\mathrm{mag}$ ($R_V = 3.1$) จงหาระยะทางจริง $d$ ($\\mathrm{pc}$)`,
        unitTex: '\\mathrm{pc}',
        answer: ans,
        hintTh: 'คำนวณ $A_V = 3.1 E(B-V)$ แล้วแทนใน $d = 10^{(m_V - M_V - A_V + 5)/5}$',
        solutionSteps: [
          `$A_V = 3.1 \\times ${ebv} = ${av.toFixed(3)}\\ \\mathrm{mag}$`,
          `$d = 10^{(${mApp} - (${mAbs}) - ${av.toFixed(3)} + 5)/5} = ${ans.toFixed(2)}\\ \\mathrm{pc}$`,
        ],
      };
    },
    (rng) => {
      const mV = pickFloat(rng, -5.5, 1.5, 2);
      const bc = -pickFloat(rng, 0.25, 2.5, 2);
      const mBol = bolometricMagnitude(mV, bc);
      const ans = luminositySolarFromMbol(mBol);
      return {
        topicId: 'bolometric-luminosity',
        topicTh: 'โชติมาตรโบโลเมตริก',
        promptTh: `ดาวฤกษ์ดวงหนึ่งมี $M_V = ${mV}\\ \\mathrm{mag}$ และค่าแก้โบโลเมตริก $BC = ${bc}\\ \\mathrm{mag}$ จงหากำลังส่องสว่าง $L / L_\\odot$`,
        unitTex: 'L_\\odot',
        answer: ans,
        hintTh: 'หา $M_{\\mathrm{bol}} = M_V + BC$ แล้วแทนใน $L/L_\\odot = 10^{0.4(4.74 - M_{\\mathrm{bol}})}$',
        solutionSteps: [
          `$M_{\\mathrm{bol}} = ${mV} + (${bc}) = ${mBol.toFixed(2)}\\ \\mathrm{mag}$`,
          `$L/L_\\odot = 10^{0.4(4.74 - (${mBol.toFixed(2)}))} = ${ans >= 1000 ? ans.toExponential(3) : ans.toFixed(2)}\\,L_\\odot$`,
        ],
      };
    },
    (rng) => {
      const mass = pickFloat(rng, 1.2, 8.0, 1);
      const lum = massLuminositySolar(mass);
      const ans = mainSequenceLifetimeGyr(mass, lum);
      return {
        topicId: 'ms-lifetime',
        topicTh: 'อายุขัยแถบลำดับหลัก',
        promptTh: `ดาวแถบลำดับหลักมวล $M = ${mass}\\,M_\\odot$ มีกำลังส่องสว่าง $L = ${lum.toFixed(2)}\\,L_\\odot$ จงประมาณอายุขัย $\\tau_{\\mathrm{MS}}$ ($\\mathrm{Gyr}$) เมื่อ $\\tau_\\odot = 10.0\\ \\mathrm{Gyr}$`,
        unitTex: '\\mathrm{Gyr}',
        answer: ans,
        hintTh: 'ใช้ $\\tau_{\\mathrm{MS}} = 10.0\\ \\mathrm{Gyr} \\times \\left(\\frac{M}{M_\\odot}\\right)\\left(\\frac{L_\\odot}{L}\\right)$',
        solutionSteps: [
          `$\\tau_{\\mathrm{MS}} = 10.0 \\times \\frac{${mass}}{${lum.toFixed(2)}} = ${ans.toFixed(4)}\\ \\mathrm{Gyr}$`,
        ],
      };
    },
  ],

  tao: [
    (rng) => {
      const lum = pickInt(rng, 2, 120);
      const dAu = pickFloat(rng, 0.5, 4.5, 2);
      const albedo = pickFloat(rng, 0.1, 0.65, 2);
      const ans = planetaryEquilibriumTemp(lum, dAu, albedo);
      return {
        topicId: 'planet-teq',
        topicTh: 'อุณหภูมิสมดุลดาวเคราะห์',
        promptTh: `ดาวเคราะห์ที่มี Bond Albedo $A = ${albedo}$ โคจรที่ระยะ $d = ${dAu}\\ \\mathrm{AU}$ รอบดาวฤกษ์กำลังส่องสว่าง $L = ${lum}\\,L_\\odot$ จงหาอุณหภูมิสมดุล $T_{\\mathrm{eq}}$ ($\\mathrm{K}$)`,
        unitTex: '\\mathrm{K}',
        answer: ans,
        hintTh: 'ใช้ $T_{\\mathrm{eq}} = \\left[\\frac{L(1 - A)}{16\\pi\\sigma d^2}\\right]^{1/4}$ (อย่าลืมพจน์ $1 - A$)',
        solutionSteps: [
          `แทน $L = ${lum}L_\\odot$, $1 - A = ${(1 - albedo).toFixed(2)}$, $d = ${dAu}\\ \\mathrm{AU}$`,
          `จะได้ $T_{\\mathrm{eq}} = ${ans.toFixed(2)}\\ \\mathrm{K}$`,
        ],
      };
    },
    (rng) => {
      const periodDays = pickFloat(rng, 2.0, 12.0, 1);
      const k1 = pickInt(rng, 35, 95);
      const k2 = pickInt(rng, k1 + 15, 190);
      const inv = inverseBinaryMassSin3i({ periodDays, k1KmS: k1, k2KmS: k2 });
      const ans = inv.m1Sin3iSolar;
      return {
        topicId: 'sb2-mass',
        topicTh: 'มวลระบบดาวคู่ SB2',
        promptTh: `ระบบดาวคู่ SB2 (วงโคจรกลม) มีคาบ $P = ${periodDays}\\ \\mathrm{days}$ และแอมพลิจูดความเร็ว $K_1 = ${k1}\\ \\mathrm{km/s},\\ K_2 = ${k2}\\ \\mathrm{km/s}$ จงหาค่า $M_1\\sin^3 i$ (หน่วย $M_\\odot$)`,
        unitTex: 'M_\\odot',
        answer: ans,
        hintTh: 'ใช้ $M_1\\sin^3 i = \\frac{P}{2\\pi G}(K_1 + K_2)^2 K_2$ โดยแปลง $P$ เป็นวินาทีและ $K$ เป็น $\\mathrm{m/s}$',
        solutionSteps: [
          `$P = ${(periodDays * 86400).toExponential(4)}\\ \\mathrm{s}$, $K_1 + K_2 = ${k1 + k2}\\times 10^3\\ \\mathrm{m/s}$`,
          `$M_1\\sin^3 i = ${ans.toFixed(4)}\\,M_\\odot$`,
        ],
      };
    },
    (rng) => {
      const lam1 = pickInt(rng, 36, 50) * 10;
      const lam2 = pickInt(rng, 60, 88) * 10;
      const tempK = pickInt(rng, 45, 180) * 100;
      const ans = planckFluxRatio(lam1, lam2, tempK);
      return {
        topicId: 'planck-ratio',
        topicTh: 'อัตราส่วนฟังก์ชันพลังค์',
        promptTh: `ดาววัตถุดำอุณหภูมิ $T = ${tempK.toLocaleString('en-US')}\\ \\mathrm{K}$ จงหาอัตราส่วนความเข้มรังสี $B_\\lambda(${lam1}\\ \\mathrm{nm}) / B_\\lambda(${lam2}\\ \\mathrm{nm})$`,
        unitTex: '',
        answer: ans,
        hintTh: 'ใช้ $\\frac{B(\\lambda_1)}{B(\\lambda_2)} = \\left(\\frac{\\lambda_2}{\\lambda_1}\\right)^5 \\frac{e^{hc/(\\lambda_2 k_B T)} - 1}{e^{hc/(\\lambda_1 k_B T)} - 1}$',
        solutionSteps: [
          `คำนวณด้วย $hc/k_B = 1.43878\\times 10^7\\ \\mathrm{nm\\cdot K}$`,
          `จะได้ $B(${lam1})/B(${lam2}) = ${ans.toFixed(4)}$`,
        ],
      };
    },
  ],
};

/**
 * Generate a reproducible parametric practice problem for a given tier & seed.
 */
export function generateDrillProblem(tier = 'ipst', seed = Date.now()) {
  const safeTier = TEMPLATES[tier] ? tier : 'ipst';
  const rng = mulberry32(Math.floor(seed));
  const pool = TEMPLATES[safeTier];
  const tpl = pool[Math.floor(rng() * pool.length)];
  const item = tpl(rng);
  return {
    id: `drill-${safeTier}-${seed}`,
    tier: safeTier,
    tolerancePct: 2,
    ...item,
  };
}
