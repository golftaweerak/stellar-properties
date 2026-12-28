/**
 * Offline Astronomy Glossary & Mission/Quiz Solve Lock Helper (Stellar Properties v44)
 * Pure ES module (zero DOM dependencies).
 */

export const GLOSSARY_TERMS = {
  Teff: {
    titleTh: 'Teff — อุณหภูมิยังผลของดาวฤกษ์',
    bodyTh: 'อุณหภูมิพื้นผิวเสมือนของวัตถุดำที่แผ่พลังงานรวมต่อหน่วยพื้นที่เท่ากับดาวจริง (หน่วยเคลวิน K) กำหนดสีและสเปกตรัม OBAFGKM ของดาว'
  },
  Luminosity: {
    titleTh: 'Luminosity (L☉) — กำลังส่องสว่าง',
    bodyTh: 'พลังงานแสงรวมทั้งหมดที่ดาวแผ่ออกทุกทิศทางต่อวินาที คำนวณจากกฎสเตฟาน–โบลต์ซมันน์ L = 4πR²σT⁴ (1 L☉ ≈ 3.828 × 10²⁶ W)'
  },
  ApparentMag: {
    titleTh: 'Apparent Mag (m) — โชติมาตรปรากฏ',
    bodyTh: 'ความสว่างของดาวตามที่ผู้สังเกตบนโลกมองเห็น ขึ้นกับทั้งกำลังส่องสว่างจริง ระยะทาง และม่านฝุ่นระหว่างดาว (ค่าน้อยหมายถึงสว่างมาก)'
  },
  AbsoluteMag: {
    titleTh: 'Absolute Mag (M) — โชติมาตรสัมบูรณ์',
    bodyTh: 'โชติมาตรปรากฏของดาวหากนำมาวางไว้ที่ระยะมาตรฐาน 10 พาร์เซก (pc) ใช้เปรียบเทียบความสว่างที่แท้จริงระหว่างดาวแต่ละดวง'
  },
  ColorIndex: {
    titleTh: 'Color Index (B−V) — ดัชนีสี',
    bodyTh: 'ผลต่างโชติมาตรในฟิลเตอร์สีน้ำเงิน (B) ลบด้วยฟิลเตอร์สีเหลือง-เขียว (V) ดาวร้อนสีฟ้ามี B−V ต่ำหรือติดลบ ส่วนดาวเย็นสีแดงมี B−V สูง'
  },
  MainSequence: {
    titleTh: 'Main Sequence — แถบลำดับหลัก',
    bodyTh: 'แถบพาดทแยงหลักบนแผนภาพ H–R ของดาวฤกษ์ที่กำลังหลอมไฮโดรเจนเป็นฮีเลียมในแกนกลางอย่างเสถียร (คลาสกำลังส่องสว่าง V)'
  },
  Parsec: {
    titleTh: 'Parsec (pc) — พาร์เซก',
    bodyTh: 'หน่วยระยะทางทางดาราศาสตร์ที่ทำให้มุมพารัลแลกซ์เท่ากับ 1 พิลิปดา (d = 1/p) มีค่าประมาณ 3.2616 ปีแสง หรือ 206,265 หน่วยดาราศาสตร์'
  }
};

export function canUnlockMissionSolve({ attempts = 0, hintViewed = false } = {}) {
  return Number(attempts) >= 1 || Boolean(hintViewed);
}
