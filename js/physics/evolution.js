/**
 * Stellar Mass-Luminosity Relation, Main-Sequence Lifetime,
 * Planetary Equilibrium Temperature & Binary Masses.
 * Pure ES6 module with zero DOM dependencies.
 */

import { CONSTANTS, assertFinite, assertPositiveFinite } from './constants.js?v=52';
import {
  bvFromTemp,
  bolometricCorrectionApprox,
  luminositySolar as lumSolarFromRT,
  radiusSolarFromLT,
} from './radiation.js?v=52';
import { bolometricMagnitudeFromL } from './photometry.js?v=52';

/**
 * Piecewise empirical Main-Sequence Mass-Luminosity relation (L / L_sun):
 *   M < 0.43 M_sun      : L = 0.23 * M^2.3
 *   0.43 <= M < 2 M_sun : L = M^4.0
 *   2 <= M < 55 M_sun   : L = 1.4 * M^3.5
 *   M >= 55 M_sun       : L = 32000 * M
 */
export function massLuminositySolar(massSolar) {
  assertPositiveFinite(massSolar, 'massSolar');
  if (massSolar < 0.43) {
    return 0.23 * massSolar ** 2.3;
  }
  if (massSolar < 2) {
    return massSolar ** 4;
  }
  if (massSolar < 55) {
    return 1.4 * massSolar ** 3.5;
  }
  return 32000 * massSolar;
}

/**
 * Piecewise inverse of the Main-Sequence Mass-Luminosity relation (M / M_sun).
 */
export function massFromLuminositySolar(lumSolar) {
  assertPositiveFinite(lumSolar, 'lumSolar');
  const L_LOW = 0.23 * 0.43 ** 2.3; // ~0.03299 L_sun
  const L_MID = 2 ** 4; // 16 L_sun
  const L_HIGH = 1.4 * 55 ** 3.5; // ~1.732e6 L_sun

  if (lumSolar < L_LOW) {
    return (lumSolar / 0.23) ** (1 / 2.3);
  }
  if (lumSolar < L_MID) {
    return lumSolar ** 0.25;
  }
  if (lumSolar < L_HIGH) {
    return (lumSolar / 1.4) ** (1 / 3.5);
  }
  return lumSolar / 32000;
}

/**
 * Main-sequence lifetime tau_MS in Gigayears (Gyr):
 * tau_MS = tau_sun * (M / M_sun) / (L / L_sun).
 */
export function mainSequenceLifetimeGyr(massSolar, lumSolar = null) {
  assertPositiveFinite(massSolar, 'massSolar');
  const effectiveL = lumSolar === null ? massLuminositySolar(massSolar) : lumSolar;
  assertPositiveFinite(effectiveL, 'lumSolar');
  return CONSTANTS.TAU_SUN_GYR * (massSolar / effectiveL);
}

/**
 * Planetary radiative equilibrium temperature T_eq (K) assuming rapid rotation:
 * T_eq = [ L * (1 - A) / (16 * pi * sigma * d^2) ]^(1/4).
 */
export function planetaryEquilibriumTemp(lumSolar, distanceAU, bondAlbedo = 0.3) {
  assertPositiveFinite(lumSolar, 'lumSolar');
  assertPositiveFinite(distanceAU, 'distanceAU');
  assertFinite(bondAlbedo, 'bondAlbedo');
  if (bondAlbedo < 0 || bondAlbedo >= 1) {
    throw new RangeError(`bondAlbedo must be in [0, 1) (got ${bondAlbedo})`);
  }

  const lumW = lumSolar * CONSTANTS.L_SUN;
  const distM = distanceAU * CONSTANTS.AU_M;
  const numerator = lumW * (1 - bondAlbedo);
  const denominator = 16 * Math.PI * CONSTANTS.SIGMA * distM * distM;
  return (numerator / denominator) ** 0.25;
}

/**
 * Conservative Kopparapu / Kasting habitable zone bounds (AU) scaled by sqrt(L/L_sun).
 */
export function habitableZoneAU(lumSolar) {
  assertPositiveFinite(lumSolar, 'lumSolar');
  return {
    innerAU: Math.sqrt(lumSolar / 1.1),
    outerAU: Math.sqrt(lumSolar / 0.53),
  };
}

/**
 * Total mass of a binary star system (M_sun) using Kepler's 3rd law:
 * M_1 + M_2 = a_AU^3 / P_yr^2.
 */
export function binaryTotalMassSolar(semiMajorAU, periodYears) {
  assertPositiveFinite(semiMajorAU, 'semiMajorAU');
  assertPositiveFinite(periodYears, 'periodYears');
  return semiMajorAU ** 3 / periodYears ** 2;
}

/**
 * Total mass of a binary star system in SI (kg) and solar units from SI inputs:
 * M_tot = 4 * pi^2 * a^3 / (G * P^2).
 */
export function binaryTotalMassSI(semiMajorM, periodSec) {
  assertPositiveFinite(semiMajorM, 'semiMajorM');
  assertPositiveFinite(periodSec, 'periodSec');
  const massKg = (4 * Math.PI * Math.PI * semiMajorM ** 3) / (CONSTANTS.G_NEWTON * periodSec ** 2);
  return {
    massKg,
    massSolar: massKg / CONSTANTS.M_SUN,
  };
}

/**
 * Split binary total mass into individual stellar masses using radial velocity amplitudes
 * via conservation of linear momentum (M_1 * v_1 = M_2 * v_2).
 */
export function binaryIndividualMasses(totalMassSolar, v1KmS, v2KmS) {
  assertPositiveFinite(totalMassSolar, 'totalMassSolar');
  assertPositiveFinite(v1KmS, 'v1KmS');
  assertPositiveFinite(v2KmS, 'v2KmS');
  const vSum = v1KmS + v2KmS;
  return {
    m1Solar: totalMassSolar * (v2KmS / vSum),
    m2Solar: totalMassSolar * (v1KmS / vSum),
  };
}

/**
 * Approximate Zero-Age Main-Sequence (ZAMS) radius (R / R_sun) from stellar mass.
 */
export function zamsRadiusSolar(massSolar) {
  assertPositiveFinite(massSolar, 'massSolar');
  return massSolar <= 1.0 ? massSolar ** 0.8 : massSolar ** 0.57;
}

/**
 * Compute consistent ZAMS stellar properties from initial mass (M / M_sun).
 */
export function zamsProperties(massSolar) {
  assertPositiveFinite(massSolar, 'massSolar');
  const luminositySolar = massLuminositySolar(massSolar);
  const radiusSolar = zamsRadiusSolar(massSolar);
  const tEffK = CONSTANTS.T_EFF_SUN * (luminositySolar / (radiusSolar * radiusSolar)) ** 0.25;
  const tauGyr = mainSequenceLifetimeGyr(massSolar, luminositySolar);
  const mBol = bolometricMagnitudeFromL(luminositySolar);
  const bc = bolometricCorrectionApprox(tEffK);
  const absMV = mBol - bc;
  const bvColor = bvFromTemp(tEffK);
  return {
    massSolar,
    luminositySolar,
    radiusSolar,
    tEffK,
    tauGyr,
    mBol,
    absMV,
    bvColor,
  };
}

/**
 * Solve main-sequence turnoff mass M_TO (M_sun) for a star cluster of age ageGyr
 * via bisection on mainSequenceLifetimeGyr(M) in [0.08, 54.99].
 */
export function turnoffMassSolar(ageGyr) {
  assertPositiveFinite(ageGyr, 'ageGyr');
  let lo = 0.08;
  let hi = 54.99;
  for (let i = 0; i < 80; i += 1) {
    const mid = 0.5 * (lo + hi);
    const tau = mainSequenceLifetimeGyr(mid);
    if (tau > ageGyr) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

/**
 * Generate a synthetic stellar cluster isochrone (ZAMS + turnoff hook + SGB/RGB)
 * for cluster age in Gigayears (Gyr).
 */
export function generateClusterIsochrone(ageGyr, samples = 48) {
  assertPositiveFinite(ageGyr, 'ageGyr');
  if (!Number.isInteger(samples) || samples < 16) {
    throw new RangeError(`samples must be an integer >= 16 (got ${samples})`);
  }

  const mTo = turnoffMassSolar(ageGyr);
  const turnoff = zamsProperties(mTo);
  const points = [];

  const msCount = Math.max(10, Math.floor(samples * 0.65));
  const minMass = 0.14;
  const maxMsMass = Math.max(minMass + 0.05, mTo * 0.98);
  const logMin = Math.log10(minMass);
  const logMax = Math.log10(maxMsMass);

  for (let i = 0; i < msCount; i += 1) {
    const frac = i / Math.max(1, msCount - 1);
    const m = 10 ** (logMin + frac * (logMax - logMin));
    const props = zamsProperties(m);
    points.push({
      tEffK: props.tEffK,
      luminositySolar: props.luminositySolar,
      absMV: props.absMV,
      bvColor: props.bvColor,
      phase: 'ms',
    });
  }

  // Turnoff & post-MS Subgiant -> Red Giant Branch synthetic track
  const postCount = samples - msCount;
  const rgbBaseT = Math.min(turnoff.tEffK * 0.78, 4900);
  const rgbTipT = Math.max(3250, rgbBaseT - 1100);
  const rgbTipL = Math.max(turnoff.luminositySolar * 18, 950);

  for (let j = 0; j < postCount; j += 1) {
    const u = j / Math.max(1, postCount - 1);
    let tEffK;
    let luminositySolar;
    let phase;
    if (u <= 0.35) {
      // Subgiant cooling at near-constant slightly brighter luminosity
      const k = u / 0.35;
      tEffK = turnoff.tEffK * (1 - k) + rgbBaseT * k;
      luminositySolar = turnoff.luminositySolar * (1.25 + 0.35 * Math.sin(k * Math.PI));
      phase = 'sgb';
    } else {
      // Ascending Red Giant Branch
      const k = (u - 0.35) / 0.65;
      tEffK = rgbBaseT * (1 - k) + rgbTipT * k;
      const lStart = turnoff.luminositySolar * 1.4;
      luminositySolar = 10 ** (Math.log10(lStart) * (1 - k) + Math.log10(rgbTipL) * k);
      phase = 'rgb';
    }
    const mBol = bolometricMagnitudeFromL(luminositySolar);
    const absMV = mBol - bolometricCorrectionApprox(tEffK);
    const bvColor = bvFromTemp(tEffK);
    points.push({ tEffK, luminositySolar, absMV, bvColor, phase });
  }

  return { ageGyr, turnoff, points };
}

/**
 * 7 canonical Solar evolutionary stages for interactive H-R + Planet T_eq simulation.
 */
export const SOLAR_EVOLUTION_STAGES = Object.freeze([
  Object.freeze({
    id: 'zams',
    labelTh: '1. แรกเกิด ZAMS (0.0 Gyr)',
    ageGyr: 0.0,
    tEffK: 5620,
    luminositySolar: 0.72,
    radiusSolar: 0.89,
    absMV: 5.19,
    bvColor: 0.70,
    noteTh: 'ดวงอาทิตย์วัยเยาว์สว่างน้อยกว่าปัจจุบัน ~28% (Faint Young Sun)',
  }),
  Object.freeze({
    id: 'present',
    labelTh: '2. ดวงอาทิตย์ปัจจุบัน (4.6 Gyr)',
    ageGyr: 4.6,
    tEffK: CONSTANTS.T_EFF_SUN,
    luminositySolar: 1.0,
    radiusSolar: 1.0,
    absMV: 4.83,
    bvColor: 0.65,
    noteTh: 'สถานะเสถียรบนแถบลำดับหลัก IAU 2015 (T_eq โลก ≈ 254.6 K)',
  }),
  Object.freeze({
    id: 'end-ms',
    labelTh: '3. ปลายแถบลำดับหลัก (10.0 Gyr)',
    ageGyr: 10.0,
    tEffK: 5580,
    luminositySolar: 2.1,
    radiusSolar: 1.55,
    absMV: 4.04,
    bvColor: 0.71,
    noteTh: 'ไฮโดรเจนในแกนกลางใกล้หมด ดวงอาทิตย์สว่างขึ้นกว่าเดิมกว่าเท่าตัว',
  }),
  Object.freeze({
    id: 'subgiant',
    labelTh: '4. ดาวกึ่งยักษ์ (11.6 Gyr)',
    ageGyr: 11.6,
    tEffK: 4920,
    luminositySolar: 4.8,
    radiusSolar: 3.01,
    absMV: 3.30,
    bvColor: 0.94,
    noteTh: 'ผิวขยายตัวและเย็นลงเป็นสีส้ม ขณะเริ่มการหลอมไฮโดรเจนในเปลือก',
  }),
  Object.freeze({
    id: 'rgb-tip',
    labelTh: '5. ยอดดาวยักษ์แดง (12.2 Gyr)',
    ageGyr: 12.2,
    tEffK: 3150,
    luminositySolar: 2200,
    radiusSolar: 157.5,
    absMV: -1.9,
    bvColor: 1.75,
    noteTh: 'รัศมีขยายใหญ่เกือบถึงวงโคจรโลก (T_eq ที่ 1 AU พุ่งทะลุ 1,700 K)',
  }),
  Object.freeze({
    id: 'horizontal-branch',
    labelTh: '6. แถบแนวนอน/ฮีเลียมแฟลช (12.3 Gyr)',
    ageGyr: 12.3,
    tEffK: 4750,
    luminositySolar: 55,
    radiusSolar: 10.9,
    absMV: 0.72,
    bvColor: 1.02,
    noteTh: 'หลอมฮีเลียมเป็นคาร์บอน-ออกซิเจนอย่างเสถียรในแกนกลาง',
  }),
  Object.freeze({
    id: 'white-dwarf',
    labelTh: '7. ดาวแคระขาวซากดาว (12.5 Gyr)',
    ageGyr: 12.5,
    tEffK: 28000,
    luminositySolar: 0.035,
    radiusSolar: 0.008,
    absMV: 11.1,
    bvColor: -0.15,
    noteTh: 'แกนกลางคาร์บอน-ออกซิเจนขนาดเท่าโลกที่ค่อย ๆ เย็นตัวลง',
  }),
]);

/**
 * Classify a star on the H-R Diagram into a physical evolutionary category & surface look.
 */
export function classifyHrStar(tempK, lumSolar, radiusSolar) {
  assertPositiveFinite(tempK, 'tempK');
  assertPositiveFinite(lumSolar, 'lumSolar');
  assertPositiveFinite(radiusSolar, 'radiusSolar');

  if (tempK < 2300 && lumSolar < 3e-3) {
    return {
      kindId: 'brown-dwarf',
      labelTh: 'ดาวแคระน้ำตาล',
      labelEn: 'Brown Dwarf',
      descTh: 'วัตถุต่ำกว่ามวลดาวฤกษ์ (< 0.08 M☉) ไม่สามารถจุดฟิวชันไฮโดรเจนได้ ค่อย ๆ เย็นตัวลง',
      surfaceStyle: 'dim-red',
    };
  }
  if (radiusSolar < 0.05 || (lumSolar < 0.25 && tempK >= 7000)) {
    return {
      kindId: 'white-dwarf',
      labelTh: 'ดาวแคระขาว',
      labelEn: 'White Dwarf',
      descTh: 'ซากแกนกลางดาวความหนาแน่นสูง รัศมีเล็กใกล้เคียงขนาดโลกแต่ร้อนจัด',
      surfaceStyle: 'compact-intense',
    };
  }
  if (lumSolar >= 1e4 && tempK >= 7500 && radiusSolar >= 15) {
    return {
      kindId: 'blue-supergiant',
      labelTh: 'ดาวยักษ์ใหญ่สีน้ำเงิน-ขาว',
      labelEn: 'Blue Supergiant',
      descTh: 'ดาวมวลมากที่สว่างไสวและแผ่รังสี UV รุนแรง รัศมีขยายใหญ่กว่าดวงอาทิตย์หลายสิบเท่า',
      surfaceStyle: 'uv-halo',
    };
  }
  if (lumSolar >= 1e4 && tempK >= 5000 && tempK < 7500) {
    return {
      kindId: 'yellow-supergiant',
      labelTh: 'ดาวยักษ์ใหญ่เหลือง-ขาว',
      labelEn: 'Yellow-White Supergiant',
      descTh: 'ดาวมวลมากที่กำลังวิวัฒนาการผ่านแถบเหลือง-ขาว กำลังส่องสว่างสูงมากและเปลือกชั้นนอกเริ่มขยายตัว',
      surfaceStyle: 'smooth-glow',
    };
  }
  if (lumSolar >= 1e4 && tempK < 5000) {
    return {
      kindId: 'red-supergiant',
      labelTh: 'ดาวยักษ์ใหญ่แดง',
      labelEn: 'Red Supergiant',
      descTh: 'ช่วงท้ายชีวิตของดาวมวลมาก เปลือกชั้นนอกพองตัวมหึมาจนอุณหภูมิผิวเย็นลง',
      surfaceStyle: 'convective-cells',
    };
  }
  if (radiusSolar >= 5 && lumSolar >= 15 && tempK < 7000) {
    return {
      kindId: 'giant',
      labelTh: 'ดาวยักษ์ (Giant)',
      labelEn: 'Red/Yellow Giant',
      descTh: 'ดาวที่พองตัวหลังออกจากแถบลำดับหลัก ผิวเย็นลงเป็นสีส้ม-เหลืองแต่กำลังส่องสว่างสูงมาก',
      surfaceStyle: 'convective-cells',
    };
  }
  if (tempK < 3950 && lumSolar < 0.15) {
    return {
      kindId: 'red-dwarf',
      labelTh: 'ดาวแคระแดง',
      labelEn: 'Red Dwarf',
      descTh: 'ดาวแถบลำดับหลักมวลน้อย อุณหภูมิต่ำ แสงสลัว แต่อายุขัยยืนยาวกว่าแสนล้านปี',
      surfaceStyle: 'dim-red',
    };
  }
  if (radiusSolar >= 2.2 && tempK < 7000 && lumSolar >= 4 && lumSolar < 15) {
    return {
      kindId: 'subgiant',
      labelTh: 'ดาวกึ่งยักษ์',
      labelEn: 'Subgiant',
      descTh: 'ดาวที่เพิ่งเผาผลาญไฮโดรเจนแกนกลางหมดและกำลังเริ่มพองตัว',
      surfaceStyle: 'smooth-glow',
    };
  }
  return {
    kindId: 'main-sequence',
    labelTh: 'ดาวแถบลำดับหลัก',
    labelEn: 'Main Sequence',
    descTh: 'ช่วงเสถียรของการหลอมไฮโดรเจนเป็นฮีเลียมในแกนกลาง (สมดุลอุทกสถิต)',
    surfaceStyle: 'smooth-glow',
  };
}

/**
 * Estimate physically accurate stellar mass, lifetime, surface gravity (log g),
 * mean density (relative to Sun), internal cutaway regime, and 1-AU Earth status.
 * Never applies the MS mass-luminosity law to Giants, Supergiants, or White Dwarfs.
 */
export function estimateStellarStructure(tempK, lumSolar, radiusSolar, catalogStar = null) {
  assertPositiveFinite(tempK, 'tempK');
  assertPositiveFinite(lumSolar, 'lumSolar');
  assertPositiveFinite(radiusSolar, 'radiusSolar');

  const cls = classifyHrStar(tempK, lumSolar, radiusSolar);
  const useCatMass = Boolean(
    catalogStar &&
    Number.isFinite(catalogStar.massSolar) &&
    catalogStar.massSolar > 0 &&
    Math.abs(catalogStar.tEffK - tempK) / Math.max(1, catalogStar.tEffK) <= 0.06 &&
    Math.abs(catalogStar.radiusSolar - radiusSolar) / Math.max(1e-4, catalogStar.radiusSolar) <= 0.08
  );

  let massSolar;
  let massSource;
  let lifetimeLabelTh;
  let tauGyr = null;

  if (cls.kindId === 'brown-dwarf') {
    massSolar = useCatMass ? catalogStar.massSolar : 0.05;
    massSource = useCatMass ? 'catalog' : 'typical';
    lifetimeLabelTh = 'ไม่มีแถบลำดับหลัก (ค่อย ๆ เย็นตัว)';
  } else if (cls.kindId === 'white-dwarf') {
    massSolar = useCatMass ? catalogStar.massSolar : 0.60;
    massSource = useCatMass ? 'catalog' : 'typical';
    lifetimeLabelTh = 'ไม่มีปฏิกิริยาฟิวชัน (ค่อยๆ เย็นตัว)';
  } else if (cls.kindId === 'red-supergiant' || cls.kindId === 'yellow-supergiant' || cls.kindId === 'blue-supergiant') {
    massSolar = useCatMass ? catalogStar.massSolar : Math.min(40, Math.max(10, 10 + Math.log10(Math.max(1e4, lumSolar)) * 3.5 - 10));
    massSource = useCatMass ? 'catalog' : 'evolved';
    lifetimeLabelTh = 'หลังลำดับหลัก (ไม่กี่ล้านปี)';
  } else if (cls.kindId === 'giant' || cls.kindId === 'subgiant') {
    massSolar = useCatMass ? catalogStar.massSolar : Math.min(6.0, Math.max(1.0, 0.9 + Math.log10(Math.max(5, lumSolar)) * 0.7));
    massSource = useCatMass ? 'catalog' : 'evolved';
    lifetimeLabelTh = 'เผาไหม้เปลือก (หลังลำดับหลัก)';
  } else {
    massSolar = useCatMass ? catalogStar.massSolar : Math.max(0.08, Math.min(120, massFromLuminositySolar(lumSolar)));
    massSource = useCatMass ? 'catalog' : 'ms-relation';
    tauGyr = mainSequenceLifetimeGyr(massSolar, lumSolar);
    lifetimeLabelTh = tauGyr >= 100
      ? `${tauGyr.toFixed(0)} Gyr (ยาวนานมาก)`
      : tauGyr >= 1
        ? `${tauGyr.toFixed(2)} Gyr`
        : `${(tauGyr * 1000).toFixed(0)} Myr`;
  }

  // Surface gravity in CGS (cm/s^2): log10(g_sun_cgs) ≈ 4.438
  const gSolarRatio = massSolar / (radiusSolar * radiusSolar);
  const logG = 4.438 + Math.log10(Math.max(1e-8, gSolarRatio));
  const densitySolar = massSolar / (radiusSolar * radiusSolar * radiusSolar);

  let structureType;
  let coreLabelTh;
  if (cls.kindId === 'brown-dwarf') {
    structureType = 'brown-dwarf';
    coreLabelTh = 'ไร้ฟิวชันไฮโดรเจน (¹H) • เย็นตัวด้วยการหดโน้มถ่วง';
  } else if (cls.kindId === 'white-dwarf') {
    structureType = 'white-dwarf';
    coreLabelTh = 'แก่น C–O เสื่อมสถานะอิเล็กตรอน (ไร้ฟิวชัน)';
  } else if (cls.kindId === 'blue-supergiant') {
    structureType = 'blue-supergiant';
    coreLabelTh = 'แก่น He / C พาความร้อน → เขตแผ่รังสีสีฟ้า';
  } else if (cls.kindId === 'giant' || cls.kindId === 'subgiant' || cls.kindId === 'red-supergiant' || cls.kindId === 'yellow-supergiant') {
    structureType = 'giant-supergiant';
    coreLabelTh = cls.kindId === 'red-supergiant'
      ? 'แก่น He / ธาตุหนัก + เปลือกฟิวชัน'
      : 'แก่น He อัดแน่น + เปลือกเผาไหม้ H';
  } else if (massSolar < 0.35) {
    structureType = 'fully-convective';
    coreLabelTh = 'พาความร้อนทั่วทั้งดวง • ปฏิกิริยา pp-chain';
  } else if (massSolar <= 1.3) {
    structureType = 'solar-type';
    coreLabelTh = 'แก่นดาว (pp-chain) → เขตแผ่รังสี → เขตพาความร้อน';
  } else {
    structureType = 'massive-ms';
    coreLabelTh = 'แก่นพาความร้อน (CNO) → เขตแผ่รังสี';
  }

  // Habitable zone & 1-AU Earth status
  const hz = habitableZoneAU(lumSolar);
  const radiusAU = radiusSolar / 215.032;
  let earth1AuStatus = 'habitable';
  let earth1AuTextTh = 'เอื้อต่อสิ่งมีชีวิต (น้ำเป็นของเหลวได้)';
  if (radiusAU >= 1.0) {
    earth1AuStatus = 'swallowed';
    earth1AuTextTh = `ขยายเกินวงโคจรโลก (R ≈ ${radiusAU.toFixed(2)} AU)`;
  } else if (1.0 < hz.innerAU) {
    earth1AuStatus = 'too-hot';
    earth1AuTextTh = 'ร้อนระอุ (ใกล้กว่าขอบใน HZ)';
  } else if (1.0 > hz.outerAU) {
    earth1AuStatus = 'too-cold';
    earth1AuTextTh = 'หนาวแข็ง (ไกลกว่าขอบนอก HZ)';
  }

  return {
    cls,
    massSolar,
    massSource,
    tauGyr,
    lifetimeLabelTh,
    logG,
    densitySolar,
    structureType,
    coreLabelTh,
    hz,
    radiusAU,
    earth1AuStatus,
    earth1AuTextTh,
  };
}

/**
 * Normalized OBAFGKM absorption line strengths (0..1) as a continuous function of T_eff.
 */
export function computeAbsorptionLines(tempK) {
  assertPositiveFinite(tempK, 'tempK');
  const gauss = (x, mu, sigma) => Math.exp(-0.5 * ((x - mu) / sigma) ** 2);
  const logT = Math.log10(tempK);

  return {
    heII: Math.min(1, Math.max(0, (tempK - 22000) / 14000)),
    heI: gauss(logT, Math.log10(20000), 0.14),
    balmer: gauss(logT, Math.log10(9600), 0.15),
    caII: gauss(logT, Math.log10(5200), 0.16),
    metals: Math.min(1, Math.max(0, gauss(logT, Math.log10(4800), 0.22))),
    tio: tempK < 4200 ? Math.min(1, Math.max(0, (4200 - tempK) / 1400)) : 0,
  };
}

/**
 * 4-row canonical stellar endpoint comparison table keyed by initial mass regime.
 */
export const STELLAR_ENDPOINT_TABLE = Object.freeze([
  Object.freeze({
    id: 'brown-dwarf',
    massRangeLabelTh: '< 0.08 M☉',
    giantPhaseTh: 'ไม่มี (ไม่จุดฟิวชันไฮโดรเจน)',
    massLossTh: 'ค่อย ๆ เย็นและสลัวลง',
    remnantTh: 'ดาวแคระน้ำตาล (Brown Dwarf)',
    heavyElementsTh: 'ไม่ได้ (ไม่เกิดซูเปอร์โนวาแกนยุบตัว)',
    canSynthesizeHeavyElements: false,
  }),
  Object.freeze({
    id: 'low-mid',
    massRangeLabelTh: '0.8–8 M☉',
    giantPhaseTh: 'ดาวยักษ์แดง (Red Giant / AGB)',
    massLossTh: 'สลัดเปลือกเป็นเนบิวลาดาวเคราะห์ (Planetary Nebula)',
    remnantTh: 'ดาวแคระขาว (White Dwarf, แกน C–O)',
    heavyElementsTh: 'ไม่ได้ (ไม่เกิดซูเปอร์โนวาแกนยุบตัว)',
    canSynthesizeHeavyElements: false,
  }),
  Object.freeze({
    id: 'massive-ns',
    massRangeLabelTh: '8–20 M☉',
    giantPhaseTh: 'ดาวยักษ์ใหญ่แดง (Red Supergiant)',
    massLossTh: 'ซูเปอร์โนวาแบบแกนกลางยุบตัว (Core-Collapse SN, Type II)',
    remnantTh: 'ดาวนิวตรอน (Neutron Star)',
    heavyElementsTh: 'ได้ (สังเคราะห์ธาตุหนักกว่าเหล็กในซูเปอร์โนวา)',
    canSynthesizeHeavyElements: true,
  }),
  Object.freeze({
    id: 'massive-bh',
    massRangeLabelTh: '> 20 M☉',
    giantPhaseTh: 'ดาวยักษ์ใหญ่สีน้ำเงิน/แดง (Supergiant)',
    massLossTh: 'ซูเปอร์โนวาแบบแกนกลางยุบตัว',
    remnantTh: 'หลุมดำ (Black Hole)',
    heavyElementsTh: 'ได้ (สังเคราะห์ธาตุหนักกว่าเหล็กในซูเปอร์โนวา)',
    canSynthesizeHeavyElements: true,
  }),
]);

/**
 * Classify a star's initial mass (M_sun) into its evolutionary endpoint regime.
 */
export function classifyEvolutionRegime(massSolar) {
  assertPositiveFinite(massSolar, 'massSolar');
  const m = Math.min(40, Math.max(0.05, massSolar));
  if (m < 0.08) {
    return Object.freeze({
      regimeId: 'brown-dwarf',
      tableRowId: 'brown-dwarf',
      remnantId: 'brown-dwarf',
      remnantLabelTh: 'ดาวแคระน้ำตาล (Brown Dwarf)',
      canSynthesizeHeavyElements: false,
      labelTh: 'วัตถุต่ำกว่ามวลดาวฤกษ์ (< 0.08 M☉)',
    });
  }
  if (m < 0.8) {
    return Object.freeze({
      regimeId: 'red-dwarf',
      tableRowId: null,
      remnantId: 'he-white-dwarf',
      remnantLabelTh: 'ดาวแคระขาวแกนฮีเลียม (He White Dwarf)',
      canSynthesizeHeavyElements: false,
      labelTh: 'ดาวแคระแดง/ส้มมวลน้อย (0.08–0.8 M☉)',
    });
  }
  if (m < 8.0) {
    return Object.freeze({
      regimeId: 'low-mid',
      tableRowId: 'low-mid',
      remnantId: 'co-white-dwarf',
      remnantLabelTh: 'ดาวแคระขาว (White Dwarf, แกน C–O)',
      canSynthesizeHeavyElements: false,
      labelTh: 'ดาวมวลน้อย–ปานกลาง (0.8–8 M☉)',
    });
  }
  if (m <= 20.0) {
    return Object.freeze({
      regimeId: 'massive-ns',
      tableRowId: 'massive-ns',
      remnantId: 'neutron-star',
      remnantLabelTh: 'ดาวนิวตรอน (Neutron Star)',
      canSynthesizeHeavyElements: true,
      labelTh: 'ดาวมวลมาก (8–20 M☉)',
    });
  }
  return Object.freeze({
    regimeId: 'massive-bh',
    tableRowId: 'massive-bh',
    remnantId: 'black-hole',
    remnantLabelTh: 'หลุมดำ (Black Hole)',
    canSynthesizeHeavyElements: true,
    labelTh: 'ดาวมวลสูงมาก (> 20 M☉)',
  });
}

function formatEvoAgeLabel(ageGyr) {
  if (!Number.isFinite(ageGyr) || ageGyr <= 0) return '0.0 Myr';
  if (ageGyr >= 100) return `${Math.round(ageGyr).toLocaleString('en-US')} Gyr`;
  if (ageGyr >= 1) return `${ageGyr.toFixed(2)} Gyr`;
  const myr = ageGyr * 1000;
  if (myr >= 1) return `${myr.toFixed(1)} Myr`;
  return `${(myr * 1000).toFixed(0)} kyr`;
}

function buildEvoStage({
  id,
  labelTh,
  phaseKey,
  ageLabelTh,
  tEffK,
  luminositySolar,
  radiusSolar,
  fuelBadgeTh,
  fuelChain,
  coreLayers,
  noteTh,
  isRemnant = false,
  offHrDiagram = false,
  remnantKind = null,
  remnantMetricsTh = '',
}) {
  const t = Math.max(500, tEffK);
  let l;
  let r;
  if (Number.isFinite(luminositySolar) && luminositySolar > 0 && !Number.isFinite(radiusSolar)) {
    l = luminositySolar;
    r = radiusSolarFromLT(l, t);
  } else {
    r = Math.max(1e-6, radiusSolar);
    l = lumSolarFromRT(r, t);
  }
  const mBol = bolometricMagnitudeFromL(l);
  const absMV = mBol - bolometricCorrectionApprox(t);
  const bvColor = bvFromTemp(t);
  return Object.freeze({
    id,
    labelTh,
    phaseKey,
    ageLabelTh,
    tEffK: t,
    luminositySolar: l,
    radiusSolar: r,
    absMV,
    bvColor,
    fuelBadgeTh,
    fuelChain: Object.freeze([...fuelChain]),
    coreLayers: Object.freeze(coreLayers.map((layer) => Object.freeze({ ...layer }))),
    noteTh,
    isRemnant,
    offHrDiagram,
    remnantKind,
    remnantMetricsTh,
  });
}

/**
 * Generate a mass-dependent evolutionary track on the H-R Diagram
 * with core/shell fusion cross-sections and physically consistent (L, R, T).
 */
export function generateMassEvolutionTrack(massSolar) {
  assertPositiveFinite(massSolar, 'massSolar');
  const m = Math.min(40, Math.max(0.05, massSolar));
  const regime = classifyEvolutionRegime(m);
  const tauMsGyr = m < 0.08 ? null : mainSequenceLifetimeGyr(m);
  let stages = [];

  if (regime.regimeId === 'brown-dwarf') {
    const scale = Math.pow(m / 0.05, 0.25);
    stages = [
      buildEvoStage({
        id: 'bd-young',
        labelTh: '1. แรกเกิดหดตัวจากแรงโน้มถ่วง (1 Myr)',
        phaseKey: 'contraction',
        ageLabelTh: '1 Myr',
        tEffK: Math.min(3100, 2800 * scale),
        radiusSolar: 0.16,
        fuelBadgeTh: 'ไม่ถึงเกณฑ์ฟิวชันไฮโดรเจน (T แกน < 3 ล้าน K)',
        fuelChain: ['D?'],
        coreLayers: [
          { symbol: 'H', color: '#78350f', frac: 1.0 },
          { symbol: 'D', color: '#92400e', frac: 0.42 },
        ],
        noteTh: 'มวลต่ำกว่า 0.08 M☉ จึงไม่สามารถจุดฟิวชันไฮโดรเจนได้ ความสว่างเกิดจากการหดตัวโน้มถ่วง',
      }),
      buildEvoStage({
        id: 'bd-l',
        labelTh: '2. ดาวแคระน้ำตาลชนิด L (100 Myr)',
        phaseKey: 'cooling-l',
        ageLabelTh: '100 Myr',
        tEffK: 2200,
        radiusSolar: 0.125,
        fuelBadgeTh: 'ไม่ถึงเกณฑ์ฟิวชันไฮโดรเจน (T แกน < 3 ล้าน K)',
        fuelChain: [],
        coreLayers: [
          { symbol: 'H', color: '#5c2d16', frac: 1.0 },
          { symbol: 'He', color: '#451a03', frac: 0.48 },
        ],
        noteTh: 'ผิวดาวเย็นลงจนเริ่มมีเมฆฝุ่นซิลิเกตในบรรยากาศและแสงสลัวลงมาก',
      }),
      buildEvoStage({
        id: 'bd-t-early',
        labelTh: '3. ดาวแคระน้ำตาลเย็นลง (500 Myr)',
        phaseKey: 'cooling-t1',
        ageLabelTh: '500 Myr',
        tEffK: 1650,
        radiusSolar: 0.11,
        fuelBadgeTh: 'ไม่ถึงเกณฑ์ฟิวชันไฮโดรเจน (T แกน < 3 ล้าน K)',
        fuelChain: [],
        coreLayers: [
          { symbol: 'H', color: '#4c1d18', frac: 1.0 },
          { symbol: 'He', color: '#2b1109', frac: 0.55 },
        ],
        noteTh: 'รังสีหลักเลื่อนลึกเข้าสู่ช่วงอินฟราเรดใกล้และไม่สามารถสังเคราะห์ธาตุหนักได้',
      }),
      buildEvoStage({
        id: 'bd-t',
        labelTh: '4. ดาวแคระน้ำตาลชนิด T (2 Gyr)',
        phaseKey: 'cooling-t2',
        ageLabelTh: '2.0 Gyr',
        tEffK: 1150,
        radiusSolar: 0.10,
        fuelBadgeTh: 'ไม่ถึงเกณฑ์ฟิวชันไฮโดรเจน (T แกน < 3 ล้าน K)',
        fuelChain: [],
        coreLayers: [
          { symbol: 'H', color: '#3b1f2b', frac: 1.0 },
          { symbol: 'He', color: '#1f1016', frac: 0.60 },
        ],
        noteTh: 'อุณหภูมิผิวลดลงจนเกิดมีเทนในชั้นบรรยากาศและขนาดเข้าใกล้ดาวพฤหัสบดี',
      }),
      buildEvoStage({
        id: 'bd-y',
        labelTh: '5. ดาวแคระน้ำตาลชนิด Y (10+ Gyr)',
        phaseKey: 'remnant',
        ageLabelTh: '> 10 Gyr',
        tEffK: 750,
        radiusSolar: 0.095,
        fuelBadgeTh: 'ไม่ถึงเกณฑ์ฟิวชันไฮโดรเจน (T แกน < 3 ล้าน K)',
        fuelChain: [],
        coreLayers: [
          { symbol: 'H', color: '#1e1b2e', frac: 1.0 },
          { symbol: 'He', color: '#111827', frac: 0.66 },
        ],
        noteTh: 'ค่อย ๆ เย็นและสลัวลงตลอดอายุจักรวาล ไม่มีจุดจบแบบดาวยักษ์หรือซูเปอร์โนวา',
        isRemnant: true,
      }),
    ];
  } else if (regime.regimeId === 'red-dwarf') {
    const zams = zamsProperties(m);
    const isFullyConvective = m < 0.35;
    stages = [
      buildEvoStage({
        id: 'rd-zams',
        labelTh: `1. แรกเกิด ZAMS (0 Myr)`,
        phaseKey: 'zams',
        ageLabelTh: '0 Myr',
        tEffK: zams.tEffK,
        radiusSolar: zams.radiusSolar,
        fuelBadgeTh: isFullyConvective ? 'ฟิวชัน H → He (พาความร้อนทั่วทั้งดวง)' : 'ฟิวชัน H → He (ดาวแคระแดง/ส้มมวลน้อย)',
        fuelChain: ['H', 'He'],
        coreLayers: [
          { symbol: 'H', color: '#dc2626', frac: 1.0 },
          { symbol: 'He', color: '#f97316', frac: 0.36 },
        ],
        noteTh: isFullyConvective
          ? 'ดาวแคระแดงมวลต่ำกว่า 0.35 M☉ พาความร้อนทั่วทั้งดวงและมีอายุบนแถบลำดับหลักยาวนานกว่าอายุเอกภพปัจจุบัน'
          : 'ดาวแคระแดง/ส้มมวลน้อย (อายุขัยยาวนานกว่าอายุเอกภพปัจจุบัน)',
      }),
      buildEvoStage({
        id: 'rd-mid',
        labelTh: '2. กลางแถบลำดับหลัก',
        phaseKey: 'ms',
        ageLabelTh: formatEvoAgeLabel(tauMsGyr * 0.5),
        tEffK: zams.tEffK * 1.03,
        radiusSolar: zams.radiusSolar * 1.04,
        fuelBadgeTh: isFullyConvective ? 'ฟิวชัน H → He (พาความร้อนทั่วทั้งดวง)' : 'ฟิวชัน H → He (เขตแผ่รังสี + พาความร้อน)',
        fuelChain: ['H', 'He'],
        coreLayers: [
          { symbol: 'H', color: '#b91c1c', frac: 1.0 },
          { symbol: 'He', color: '#fb923c', frac: 0.42 },
        ],
        noteTh: isFullyConvective
          ? 'การพาความร้อนทั่วทั้งดวงนำไฮโดรเจนจากเปลือกนอกลงสู่แกนกลางได้อย่างสม่ำเสมอ'
          : 'ดาวแคระแดง/ส้มมวลน้อยเผาผลาญไฮโดรเจนอย่างช้ามาก (อายุขัยยาวนานกว่าอายุเอกภพปัจจุบัน)',
      }),
      buildEvoStage({
        id: 'rd-blue',
        labelTh: '3. ดาวแคระน้ำเงิน (Blue Dwarf)',
        phaseKey: 'blue-dwarf',
        ageLabelTh: formatEvoAgeLabel(tauMsGyr * 0.92),
        tEffK: Math.min(9500, zams.tEffK * 1.75),
        radiusSolar: zams.radiusSolar * 0.85,
        fuelBadgeTh: 'H ใกล้หมด • แกน He หดตัวร้อนขึ้น',
        fuelChain: ['H', 'He'],
        coreLayers: [
          { symbol: 'H', color: '#38bdf8', frac: 1.0 },
          { symbol: 'He', color: '#fde047', frac: 0.62 },
        ],
        noteTh: 'เมื่อไฮโดรเจนใกล้หมด ดาวไม่พองเป็นดาวยักษ์แดงแต่จะร้อนขึ้นเป็นดาวแคระน้ำเงินตามแบบจำลองทฤษฎี',
      }),
      buildEvoStage({
        id: 'rd-end',
        labelTh: '4. หยุดฟิวชันไฮโดรเจน',
        phaseKey: 'cooling',
        ageLabelTh: formatEvoAgeLabel(tauMsGyr * 1.02),
        tEffK: Math.min(18000, zams.tEffK * 3.1),
        radiusSolar: Math.max(0.015, zams.radiusSolar * 0.14),
        fuelBadgeTh: 'ไร้ฟิวชัน • หดตัวเป็นดาวแคระขาวแกน He',
        fuelChain: ['He'],
        coreLayers: [
          { symbol: 'He', color: '#e2e8f0', frac: 1.0 },
        ],
        noteTh: 'แกนฮีเลียมร้อนไม่พอที่จะจุดฟิวชันคาร์บอน จึงยุบลงเป็นดาวแคระขาวแกนฮีเลียม',
      }),
      buildEvoStage({
        id: 'rd-he-wd',
        labelTh: '5. ดาวแคระขาวแกนฮีเลียม (He White Dwarf)',
        phaseKey: 'remnant',
        ageLabelTh: formatEvoAgeLabel(tauMsGyr * 1.2),
        tEffK: 14000,
        radiusSolar: 0.013,
        fuelBadgeTh: 'ไร้ฟิวชัน • ไม่สามารถสังเคราะห์ธาตุหนักกว่าเหล็กได้',
        fuelChain: [],
        coreLayers: [
          { symbol: 'WD', color: '#cbd5e1', frac: 1.0 },
        ],
        noteTh: 'ซากดาวแคระขาวแกนฮีเลียมขนาดเล็กและค่อย ๆ เย็นลง ไม่มีการระเบิดซูเปอร์โนวา',
        isRemnant: true,
      }),
    ];
  } else if (regime.regimeId === 'low-mid') {
    const zams = zamsProperties(m);
    const lScale = zams.luminositySolar;
    const tScale = Math.min(1.06, Math.max(0.92, (m / 1.0) ** 0.04));
    const lEndMs = lumSolarFromRT(zams.radiusSolar * 1.48, zams.tEffK * 0.96);
    const lSub1 = lScale * 4.8;
    const lSubHigh = lEndMs * 1.35;
    const lSubgiant = m <= 1.0
      ? lSub1
      : m >= 2.0
        ? lSubHigh
        : lSub1 * (2.0 - m) + lSubHigh * (m - 1.0);
    const lRgbRaw = Math.max(800, Math.min(4500, lScale * 2200 / Math.max(1, lScale ** 0.72)));
    const lRgb = Math.max(1.35 * lSubgiant, 900, lRgbRaw);
    const lHbBase = Math.max(35, Math.min(600, lScale * 55 / Math.max(1, lScale ** 0.65)));
    const lHb = m > 1.8 ? Math.max(lHbBase, 1.1 * zams.luminositySolar, 0.35 * lRgb) : lHbBase;
    const lAgbRaw = Math.max(1500, Math.min(12000, lScale * 3200 / Math.max(1, lScale ** 0.72)));
    const lAgb = Math.max(lAgbRaw, lRgb * 1.15);
    stages = [
      buildEvoStage({
        id: 'lm-zams',
        labelTh: `1. แรกเกิด ZAMS (0 Gyr)`,
        phaseKey: 'zams',
        ageLabelTh: '0 Gyr',
        tEffK: zams.tEffK,
        radiusSolar: zams.radiusSolar,
        fuelBadgeTh: m >= 1.3 ? 'ฟิวชัน H → He (วัฏจักร CNO)' : 'ฟิวชัน H → He (pp-chain)',
        fuelChain: ['H', 'He'],
        coreLayers: [
          { symbol: 'H', color: '#f59e0b', frac: 1.0 },
          { symbol: 'He', color: '#fef08a', frac: 0.34 },
        ],
        noteTh: `เข้าสู่แถบลำดับหลักด้วยอายุขัยประมาณ ${formatEvoAgeLabel(tauMsGyr)}`,
      }),
      buildEvoStage({
        id: 'lm-end-ms',
        labelTh: `2. ปลายแถบลำดับหลัก (${formatEvoAgeLabel(tauMsGyr)})`,
        phaseKey: 'end-ms',
        ageLabelTh: formatEvoAgeLabel(tauMsGyr),
        tEffK: zams.tEffK * 0.96,
        radiusSolar: zams.radiusSolar * 1.48,
        fuelBadgeTh: 'แกน He สะสม • ฟิวชัน H รอบแกน',
        fuelChain: ['H', 'He'],
        coreLayers: [
          { symbol: 'H', color: '#f59e0b', frac: 1.0 },
          { symbol: 'H', color: '#fb923c', frac: 0.42 },
          { symbol: 'He', color: '#fef08a', frac: 0.24 },
        ],
        noteTh: 'ไฮโดรเจนในแกนกลางใกล้หมด กำลังส่องสว่างเพิ่มขึ้นและผิวเริ่มขยายตัว',
      }),
      buildEvoStage({
        id: 'lm-subgiant',
        labelTh: '3. ดาวกึ่งยักษ์ (Subgiant)',
        phaseKey: 'subgiant',
        ageLabelTh: formatEvoAgeLabel(tauMsGyr * 1.08),
        tEffK: Math.min(5400, zams.tEffK * 0.84),
        luminositySolar: lSubgiant,
        fuelBadgeTh: 'เปลือก H หลอมตัวรอบแกน He',
        fuelChain: ['H', 'He'],
        coreLayers: [
          { symbol: 'H', color: '#fb923c', frac: 1.0 },
          { symbol: 'H', color: '#facc15', frac: 0.44 },
          { symbol: 'He', color: '#e2e8f0', frac: 0.24 },
        ],
        noteTh: 'ดาวเคลื่อนไปทางขวาของแผนภาพ H–R เปลือกนอกขยายตัวและเย็นลงเป็นสีส้ม',
      }),
      buildEvoStage({
        id: 'lm-rgb',
        labelTh: '4. ยอดดาวยักษ์แดง (Red Giant Tip)',
        phaseKey: 'rgb',
        ageLabelTh: formatEvoAgeLabel(tauMsGyr * 1.15),
        tEffK: Math.max(3050, Math.min(3650, 3200 * tScale)),
        luminositySolar: lRgb,
        fuelBadgeTh: m <= 2.2
          ? 'เปลือก H • แกน He อัดแน่นใกล้จุดแฟลช'
          : 'เปลือก H • แกน He ร้อนจัดและเริ่มหลอมฮีเลียมอย่างต่อเนื่อง',
        fuelChain: ['H', 'He'],
        coreLayers: [
          { symbol: 'H', color: '#dc2626', frac: 1.0 },
          { symbol: 'H', color: '#f97316', frac: 0.36 },
          { symbol: 'He', color: '#fde047', frac: 0.22 },
        ],
        noteTh: 'ผิวดาวพองตัวมหาศาลและสว่างกว่าตอนแรกเกิดหลายร้อยถึงหลายพันเท่า',
      }),
      buildEvoStage({
        id: 'lm-hb',
        labelTh: '5. หลอมฮีเลียมในแกนกลาง (He Burning)',
        phaseKey: 'he-burning',
        ageLabelTh: formatEvoAgeLabel(tauMsGyr * 1.17),
        tEffK: 4750,
        luminositySolar: lHb,
        fuelBadgeTh: 'ฟิวชัน He → C/O ในแกน • เปลือก H รอบนอก',
        fuelChain: ['H', 'He', 'C/O'],
        coreLayers: [
          { symbol: 'H', color: '#f97316', frac: 1.0 },
          { symbol: 'He', color: '#fbbf24', frac: 0.56 },
          { symbol: 'C/O', color: '#94a3b8', frac: 0.30 },
        ],
        noteTh: 'เกิดการหลอมฮีเลียมเป็นคาร์บอนและออกซิเจนอย่างเสถียรในแกนกลาง',
      }),
      buildEvoStage({
        id: 'lm-agb-pn',
        labelTh: '6. AGB & เนบิวลาดาวเคราะห์ (Planetary Nebula)',
        phaseKey: 'agb-pn',
        ageLabelTh: formatEvoAgeLabel(tauMsGyr * 1.20),
        tEffK: 3450,
        luminositySolar: lAgb,
        fuelBadgeTh: 'สลัดเปลือกนอกเป็นเนบิวลาดาวเคราะห์ • เปลือก H+He',
        fuelChain: ['H', 'He', 'C/O'],
        coreLayers: [
          { symbol: 'H', color: '#38bdf8', frac: 1.0 },
          { symbol: 'He', color: '#f59e0b', frac: 0.52 },
          { symbol: 'C/O', color: '#e2e8f0', frac: 0.28 },
        ],
        noteTh: 'ดาวยักษ์แขนง AGB สลัดเปลือกชั้นนอกออกกลายเป็นเนบิวลาดาวเคราะห์ เผยให้เห็นแกน C–O ที่ร้อนจัด',
      }),
      buildEvoStage({
        id: 'lm-wd',
        labelTh: '7. ดาวแคระขาว (White Dwarf, แกน C–O)',
        phaseKey: 'remnant',
        ageLabelTh: formatEvoAgeLabel(tauMsGyr * 1.22),
        tEffK: Math.min(35000, 26000 + m * 1200),
        radiusSolar: Math.max(0.006, 0.011 - m * 0.0005),
        fuelBadgeTh: 'ไร้ฟิวชัน • ไม่สามารถสังเคราะห์ธาตุหนักกว่าเหล็กได้',
        fuelChain: [],
        coreLayers: [
          { symbol: 'WD', color: '#e2e8f0', frac: 1.0 },
        ],
        noteTh: 'แกน C–O เสื่อมสถานะอิเล็กตรอนค่อย ๆ เย็นลง ไม่เกิดซูเปอร์โนวาและไม่สามารถสังเคราะห์ธาตุหนักกว่าเหล็กได้',
        isRemnant: true,
      }),
    ];
  } else if (regime.regimeId === 'massive-ns') {
    const zams = zamsProperties(m);
    const l0 = Math.min(1.8e6, zams.luminositySolar);
    const rZams = m > 15
      ? Math.max(zams.radiusSolar, 4.7 * (m / 15) ** 0.68, radiusSolarFromLT(l0, Math.min(41000, 34000 + (m - 15) * 450)))
      : zams.radiusSolar;
    const tZams = CONSTANTS.T_EFF_SUN * (l0 / (rZams * rZams)) ** 0.25;
    const tEnd = tZams * 0.82;
    const lEnd = Math.min(2.2e6, l0 * 1.5);
    const rEnd = radiusSolarFromLT(lEnd, tEnd);

    const tYsg = 7200;
    const lYsg = Math.min(2.3e6, l0 * 1.8);
    const rYsg = Math.max(rEnd * 1.2, radiusSolarFromLT(lYsg, tYsg));

    const tRsg = 3600;
    const lRsg = Math.min(2.4e6, Math.max(lYsg * 1.12, l0 * 2.0));
    const rRsg = Math.max(rYsg * 1.2, radiusSolarFromLT(lRsg, tRsg));

    const tIron = 3550;
    const lIron = Math.min(2.45e6, Math.max(lRsg * 1.05, l0 * 2.1));
    const rIron = Math.max(rRsg, radiusSolarFromLT(lIron, tIron));

    stages = [
      buildEvoStage({
        id: 'ms-zams',
        labelTh: '1. แถบลำดับหลักร้อนสว่าง (O/B ZAMS)',
        phaseKey: 'zams',
        ageLabelTh: '0 Myr',
        tEffK: tZams,
        radiusSolar: rZams,
        fuelBadgeTh: 'ฟิวชัน H → He (วัฏจักร CNO)',
        fuelChain: ['H', 'He'],
        coreLayers: [
          { symbol: 'H', color: '#60a5fa', frac: 1.0 },
          { symbol: 'He', color: '#bae6fd', frac: 0.42 },
        ],
        noteTh: `ดาวมวล ${m.toFixed(1)} M☉ เผาผลาญเชื้อเพลิงเร็วมาก มีอายุบนแถบลำดับหลักเพียง ${formatEvoAgeLabel(tauMsGyr)}`,
      }),
      buildEvoStage({
        id: 'ms-end',
        labelTh: `2. หมดไฮโดรเจนแกนกลาง (${formatEvoAgeLabel(tauMsGyr)})`,
        phaseKey: 'end-ms',
        ageLabelTh: formatEvoAgeLabel(tauMsGyr),
        tEffK: tEnd,
        radiusSolar: rEnd,
        fuelBadgeTh: 'เปลือก H • แกน He เริ่มหดตัว',
        fuelChain: ['H', 'He'],
        coreLayers: [
          { symbol: 'H', color: '#38bdf8', frac: 1.0 },
          { symbol: 'H', color: '#fde047', frac: 0.44 },
          { symbol: 'He', color: '#cbd5e1', frac: 0.28 },
        ],
        noteTh: 'อุณหภูมิผิวลดลงและรัศมีขยายตัวมากกว่า 1.5 เท่าอย่างรวดเร็ว',
      }),
      buildEvoStage({
        id: 'ysg',
        labelTh: '3. ดาวยักษ์ใหญ่เหลือง (Yellow Supergiant)',
        phaseKey: 'yellow-sg',
        ageLabelTh: formatEvoAgeLabel(tauMsGyr * 1.05),
        tEffK: tYsg,
        radiusSolar: rYsg,
        fuelBadgeTh: 'ฟิวชัน He → C/O ในแกน',
        fuelChain: ['H', 'He', 'C/O'],
        coreLayers: [
          { symbol: 'H', color: '#fde047', frac: 1.0 },
          { symbol: 'He', color: '#fb923c', frac: 0.54 },
          { symbol: 'C/O', color: '#94a3b8', frac: 0.28 },
        ],
        noteTh: 'กำลังส่องสว่างเกือบคงที่ขณะเคลื่อนผ่านแถบเหลืองและขยายขนาดหลายร้อยเท่า',
      }),
      buildEvoStage({
        id: 'rsg',
        labelTh: '4. ดาวยักษ์ใหญ่แดง (Red Supergiant)',
        phaseKey: 'red-sg',
        ageLabelTh: formatEvoAgeLabel(tauMsGyr * 1.09),
        tEffK: tRsg,
        radiusSolar: rRsg,
        fuelBadgeTh: 'ฟิวชัน C/O → Ne/Mg ในแกน',
        fuelChain: ['H', 'He', 'C/O', 'Ne/Mg'],
        coreLayers: [
          { symbol: 'H', color: '#dc2626', frac: 1.0 },
          { symbol: 'He', color: '#f97316', frac: 0.68 },
          { symbol: 'C/O', color: '#facc15', frac: 0.44 },
          { symbol: 'Ne/Mg', color: '#94a3b8', frac: 0.24 },
        ],
        noteTh: 'เปลือกชั้นนอกพองตัวมหึมาหลายร้อย R☉ อุณหภูมิผิวเย็นลงเป็นสีแดงส้ม',
      }),
      buildEvoStage({
        id: 'iron-core',
        labelTh: '5. แกนเหล็ก (Onion-Shell Fusion)',
        phaseKey: 'iron-core',
        ageLabelTh: formatEvoAgeLabel(tauMsGyr * 1.11),
        tEffK: tIron,
        radiusSolar: rIron,
        fuelBadgeTh: 'ฟิวชันชั้นหัวหอมถึงแกนเหล็ก (Fe) — ฟิวชันเหล็กไม่คายพลังงาน',
        fuelChain: ['H', 'He', 'C/O', 'Ne/Mg', 'Si', 'Fe'],
        coreLayers: [
          { symbol: 'H', color: '#ef4444', frac: 1.0 },
          { symbol: 'He', color: '#f97316', frac: 0.84 },
          { symbol: 'C/O', color: '#eab308', frac: 0.68 },
          { symbol: 'Ne/Mg', color: '#22c55e', frac: 0.52 },
          { symbol: 'Si', color: '#38bdf8', frac: 0.36 },
          { symbol: 'Fe', color: '#64748b', frac: 0.22 },
        ],
        noteTh: 'โครงสร้างชั้นหัวหอมครบถึงแกนเหล็ก ฟิวชันเหล็กไม่คายพลังงานจึงเสียสมดุลความดัน',
      }),
      buildEvoStage({
        id: 'cc-sn-ns',
        labelTh: '6. ซูเปอร์โนวาแบบแกนกลางยุบตัว → ดาวนิวตรอน (Neutron Star)',
        phaseKey: 'remnant',
        ageLabelTh: `${formatEvoAgeLabel(tauMsGyr * 1.11)} + วิกฤตยุบตัว`,
        tEffK: tIron,
        radiusSolar: rIron,
        fuelBadgeTh: 'แกนเหล็กยุบตัว → ซูเปอร์โนวา Type II (สังเคราะห์ธาตุหนักกว่าเหล็ก) → ดาวนิวตรอน',
        fuelChain: ['Fe', 'SN II', 'r-process'],
        coreLayers: [
          { symbol: 'NS', color: '#38bdf8', frac: 1.0 },
        ],
        noteTh: 'การระเบิดซูเปอร์โนวาแบบแกนกลางยุบตัวสร้างธาตุหนักกว่าเหล็กและทิ้งซากดาวนิวตรอนความหนาแน่นสูง',
        isRemnant: true,
        offHrDiagram: true,
        remnantKind: 'neutron-star',
        remnantMetricsTh: 'รัศมี R ≈ 10–12 km • มวลแกน ~1.4–2.1 M☉ • อยู่นอกแผนภาพ H–R (ไม่มีสมดุลรังสีแบบดาวปกติ)',
      }),
    ];
  } else {
    const zams = zamsProperties(m);
    const l0 = Math.min(1.8e6, zams.luminositySolar);
    const tCap = m <= 30 ? 41000 : Math.min(43500, 41000 + (m - 30) * 250);
    const rZams = Math.max(zams.radiusSolar, 4.7 * (m / 15) ** 0.68, radiusSolarFromLT(l0, tCap));
    const tZams = CONSTANTS.T_EFF_SUN * (l0 / (rZams * rZams)) ** 0.25;
    const tBsg = Math.max(12000, tZams * 0.55);
    const lBsg = Math.min(2.2e6, l0 * 1.5);
    const rBsg = Math.max(rZams * 1.5, radiusSolarFromLT(lBsg, tBsg));

    const tSg = 4800;
    const lSg = Math.min(2.35e6, Math.max(lBsg * 1.08, l0 * 1.9));
    const rSg = Math.max(rBsg * 1.25, radiusSolarFromLT(lSg, tSg));

    const tIron = 4500;
    const lIron = Math.min(2.45e6, Math.max(lSg * 1.04, l0 * 2.1));
    const rIron = Math.max(rSg * 1.05, radiusSolarFromLT(lIron, tIron));

    stages = [
      buildEvoStage({
        id: 'bh-zams',
        labelTh: '1. ดาวชนิด O บนแถบลำดับหลัก',
        phaseKey: 'zams',
        ageLabelTh: '0 Myr',
        tEffK: tZams,
        radiusSolar: rZams,
        fuelBadgeTh: 'ฟิวชัน H → He (CNO รุนแรง)',
        fuelChain: ['H', 'He'],
        coreLayers: [
          { symbol: 'H', color: '#3b82f6', frac: 1.0 },
          { symbol: 'He', color: '#93c5fd', frac: 0.48 },
        ],
        noteTh: `ดาวมวลสูงมาก (${m.toFixed(1)} M☉) สว่างจ้าด้วยรังสี UV และอายุสั้นเพียง ${formatEvoAgeLabel(tauMsGyr)}`,
      }),
      buildEvoStage({
        id: 'bh-bsg',
        labelTh: '2. ดาวยักษ์ใหญ่สีน้ำเงิน (Blue Supergiant)',
        phaseKey: 'blue-sg',
        ageLabelTh: formatEvoAgeLabel(tauMsGyr * 0.95),
        tEffK: tBsg,
        radiusSolar: rBsg,
        fuelBadgeTh: 'เปลือก H • แกน He หดตัวร้อนจัด',
        fuelChain: ['H', 'He'],
        coreLayers: [
          { symbol: 'H', color: '#0ea5e9', frac: 1.0 },
          { symbol: 'H', color: '#fde047', frac: 0.46 },
          { symbol: 'He', color: '#cbd5e1', frac: 0.30 },
        ],
        noteTh: 'ลมดาวฤกษ์แรงจัดพัดมวลออกจากผิวดาวอย่างต่อเนื่องขณะแกนกลางเริ่มเผาฮีเลียม',
      }),
      buildEvoStage({
        id: 'bh-sg',
        labelTh: '3. ดาวยักษ์ใหญ่เหลือง/แดง (Supergiant)',
        phaseKey: 'supergiant',
        ageLabelTh: formatEvoAgeLabel(tauMsGyr * 1.06),
        tEffK: tSg,
        radiusSolar: rSg,
        fuelBadgeTh: 'ฟิวชัน He → C/O → Ne/Mg',
        fuelChain: ['H', 'He', 'C/O', 'Ne/Mg'],
        coreLayers: [
          { symbol: 'H', color: '#f97316', frac: 1.0 },
          { symbol: 'He', color: '#fbbf24', frac: 0.68 },
          { symbol: 'C/O', color: '#22c55e', frac: 0.42 },
          { symbol: 'Ne/Mg', color: '#94a3b8', frac: 0.24 },
        ],
        noteTh: 'รัศมีขยายตัวมหาศาลและเกิดการสูญเสียมวลชั้นนอกอย่างรุนแรง',
      }),
      buildEvoStage({
        id: 'bh-iron',
        labelTh: '4. แกนเหล็กชั้นหัวหอม (Fe Core)',
        phaseKey: 'iron-core',
        ageLabelTh: formatEvoAgeLabel(tauMsGyr * 1.10),
        tEffK: tIron,
        radiusSolar: rIron,
        fuelBadgeTh: 'ฟิวชันชั้นหัวหอมถึงแกนเหล็ก (Fe) — ฟิวชันเหล็กไม่คายพลังงาน',
        fuelChain: ['H', 'He', 'C/O', 'Ne/Mg', 'Si', 'Fe'],
        coreLayers: [
          { symbol: 'H', color: '#ef4444', frac: 1.0 },
          { symbol: 'He', color: '#f97316', frac: 0.84 },
          { symbol: 'C/O', color: '#eab308', frac: 0.68 },
          { symbol: 'Ne/Mg', color: '#22c55e', frac: 0.52 },
          { symbol: 'Si', color: '#38bdf8', frac: 0.36 },
          { symbol: 'Fe', color: '#64748b', frac: 0.22 },
        ],
        noteTh: 'แกนเหล็กไม่สามารถผลิตพลังงานจากฟิวชันได้อีกต่อไป เตรียมยุบตัวฉับพลัน',
      }),
      buildEvoStage({
        id: 'bh-sn',
        labelTh: '5. ซูเปอร์โนวาแบบแกนกลางยุบตัว (Core-Collapse SN)',
        phaseKey: 'supernova',
        ageLabelTh: formatEvoAgeLabel(tauMsGyr * 1.10),
        tEffK: tIron,
        radiusSolar: rIron,
        fuelBadgeTh: 'ระเบิดซูเปอร์โนวา (สังเคราะห์ธาตุหนักกว่าเหล็ก)',
        fuelChain: ['Fe', 'SN', 'r-process'],
        coreLayers: [
          { symbol: 'SN', color: '#f43f5e', frac: 1.0 },
          { symbol: 'Fe', color: '#0f172a', frac: 0.38 },
        ],
        noteTh: 'พลังงานจากการยุบตัวสังเคราะห์ธาตุหนักกว่าเหล็กและกระจายออกสู่อวกาศระหว่างดาว',
        offHrDiagram: true,
        remnantKind: 'supernova',
        remnantMetricsTh: 'การระเบิดแกนกลางยุบตัว (Core-Collapse SN) • ชั่วคราวไม่อยู่ในสมดุลอุทกสถิต • อยู่นอกแผนภาพ H–R',
      }),
      buildEvoStage({
        id: 'bh-remnant',
        labelTh: '6. หลุมดำ (Black Hole)',
        phaseKey: 'remnant',
        ageLabelTh: `${formatEvoAgeLabel(tauMsGyr * 1.10)} + ยุบตัวสมบูรณ์`,
        tEffK: tIron,
        radiusSolar: rIron,
        fuelBadgeTh: 'แกนยุบตัวเกินขีดจำกัดนิวตรอน → หลุมดำ (ธาตุหนักถูกสังเคราะห์ในซูเปอร์โนวาก่อนหน้า)',
        fuelChain: ['BH'],
        coreLayers: [
          { symbol: 'BH', color: '#0f172a', frac: 1.0 },
        ],
        noteTh: 'มวลแกนที่หลงเหลือเกินขีดจำกัดของดาวนิวตรอน จึงยุบตัวเป็นหลุมดำอย่างสมบูรณ์ ส่วนธาตุหนักกว่าเหล็กถูกสังเคราะห์ขึ้นระหว่างการระเบิดซูเปอร์โนวาก่อนหน้า',
        isRemnant: true,
        offHrDiagram: true,
        remnantKind: 'black-hole',
        remnantMetricsTh: 'รัศมีชวาร์ซชิลด์ Rₛ ≈ 30 km (สำหรับแกน ~10 M☉) • ไม่มีโฟโตสเฟียร์ • อยู่นอกแผนภาพ H–R',
      }),
    ];
  }

  return Object.freeze({
    massSolar: m,
    regime,
    tauMsGyr,
    stages: Object.freeze(stages),
  });
}
