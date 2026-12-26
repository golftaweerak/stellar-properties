/**
 * Stellar Mass-Luminosity Relation, Main-Sequence Lifetime,
 * Planetary Equilibrium Temperature & Binary Masses.
 * Pure ES6 module with zero DOM dependencies.
 */

import { CONSTANTS, assertFinite, assertPositiveFinite } from './constants.js?v=33';
import { bvFromTemp, bolometricCorrectionApprox } from './radiation.js?v=33';
import { bolometricMagnitudeFromL } from './photometry.js?v=33';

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
    labelTh: '4. ดาวยักษ์กึ่งยักษ์ (11.6 Gyr)',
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

  if (cls.kindId === 'white-dwarf') {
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
  if (cls.kindId === 'white-dwarf') {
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
