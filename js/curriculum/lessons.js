/**
 * Structured Thai Astronomy Lessons with KaTeX Derivations, Common Exam Traps & Lab Presets.
 * Organized into 3 tiers: ipst (พื้นฐาน/รอบแรก), camp1 (ระดับประยุกต์), tao (ระดับท้าทาย / TAO).
 */

export const STUDY_LESSONS = Object.freeze([
  // ---------------- LEVEL 1: BASIC / พื้นฐาน ----------------
  {
    id: 'ipst-blackbody-wien',
    level: 'ipst',
    titleTh: 'การแผ่รังสีวัตถุดำ กฎของวีน และสีของดาวฤกษ์',
    subtitleTh: 'เหตุใดดาวสีน้ำเงินจึงร้อนกว่าดาวสีแดง และความยาวคลื่นยอดสูงสุดเปลี่ยนอย่างไร',
    summaryTh:
      'ดาวฤกษ์แผ่รังสีคล้ายวัตถุดำ (Blackbody) ที่อุณหภูมิยังผล $T_{\\mathrm{eff}}$ (หน่วย $\\mathrm{K}$) โดยดาวที่มีอุณหภูมิสูงกว่าจะมียอดคลื่นพลังงาน $\\lambda_{\\max}$ เลื่อนไปทางความยาวคลื่นสั้นลง (สีน้ำเงิน/UV) ตามกฎการกระจัดของวีน (Wien’s Displacement Law)',
    derivations: [
      {
        labelTh: 'กฎการกระจัดของวีน (Wien’s Displacement Law)',
        tex: String.raw`\lambda_{\max} T_{\mathrm{eff}} = b = 2.8978 \times 10^{-3}\ \mathrm{m\cdot K}`,
      },
      {
        labelTh: 'เทียบสัดส่วนกับดวงอาทิตย์ ($T_\\odot = 5772\\ \\mathrm{K}$)',
        tex: String.raw`\lambda_{\max} \approx 502\ \mathrm{nm} \times \left(\frac{5772\ \mathrm{K}}{T_{\mathrm{eff}}}\right)`,
      },
    ],
    examTraps: [
      'ระวังหน่วย $\\mathrm{nm}$ vs $\\mathrm{m}$: ค่าคงที่ $b = 2.898 \\times 10^{-3}\\ \\mathrm{m\\cdot K} = 2.898 \\times 10^6\\ \\mathrm{nm\\cdot K}$ ก่อนแทนค่าต้องแปลงหน่วยให้ตรงกันเสมอ',
      'ยอดคลื่น $\\lambda_{\\max}$ ของดาวร้อนจัด (เช่น $T = 12{,}000\\ \\mathrm{K}$) อยู่ในช่วงรังสีอัลตราไวโอเลต ($241\\ \\mathrm{nm} < 380\\ \\mathrm{nm}$) แต่ตาเรายังเห็นดาวเป็นสีน้ำเงิน-ขาว เพราะกราฟฝั่งแสงสีน้ำเงินสูงกว่าฝั่งสีแดงมาก',
    ],
    labPreset: {
      labelTh: 'ทดลองเทียบสเปกตรัม Rigel vs ดวงอาทิตย์บนกราฟ',
      view: 'planck',
      level: 'ipst',
      starId: 'rigel',
      tempK: 12100,
      radiusSolar: 78.9,
      distancePc: 264,
      extinctionAv: 0,
    },
  },
  {
    id: 'ipst-stefan-hr',
    level: 'ipst',
    titleTh: 'กฎสเตฟาน–โบลต์ซมันน์ รัศมีดาว และแผนภาพ H–R',
    subtitleTh: 'กำลังส่องสว่างขึ้นกับพื้นที่ผิว $4\\pi R^2$ และ $T_{\\mathrm{eff}}^4$ พร้อมวิธีอ่านแกน H–R',
    summaryTh:
      'กำลังส่องสว่างจริง (Luminosity, $L$) คือพลังงานทั้งหมดที่ดาวแผ่ออกต่อวินาทีในหน่วย $\\mathrm{W}$ หรือ $L_\\odot$ ซึ่งแปรผันตรงกับ $R^2 T_{\\mathrm{eff}}^4$ บนแผนภาพแฮร์ตสปรัง–รัสเซลล์ (H–R Diagram) จึงสามารถวาดเส้นรัศมีคงที่เฉียงลงจากซ้ายไปขวาได้',
    derivations: [
      {
        labelTh: 'ฟลักซ์ผิวและกำลังส่องสว่าง (Stefan–Boltzmann Law)',
        tex: String.raw`F = \sigma T_{\mathrm{eff}}^4, \qquad L = 4\pi R^2 \sigma T_{\mathrm{eff}}^4`,
      },
      {
        labelTh: 'สมการสัดส่วนไร้หน่วยสำหรับทำโจทย์',
        tex: String.raw`\frac{L}{L_\odot} = \left(\frac{R}{R_\odot}\right)^2 \left(\frac{T_{\mathrm{eff}}}{5772\ \mathrm{K}}\right)^4`,
      },
    ],
    examTraps: [
      'กับดักอันดับ 1 บนแผนภาพ H–R: แกนนอน $T_{\\mathrm{eff}}$ เรียงจาก **ร้อน (ซ้าย)** ไปหา **เย็น (ขวา)** สวนทางกับกราฟคณิตศาสตร์ทั่วไป',
      'อย่าสับสนระหว่าง **ฟลักซ์ ($f$, ขึ้นกับระยะทาง $d$)** กับ **กำลังส่องสว่างจริง ($L$, สมบัติแท้ของดาวที่ไม่ขึ้นกับระยะทาง)**',
    ],
    labPreset: {
      labelTh: 'ทดลองเทียบดาวยักษ์แดง Arcturus บนแผนภาพ H–R',
      view: 'hr',
      level: 'ipst',
      starId: 'arcturus',
      tempK: 4286,
      radiusSolar: 25.4,
      distancePc: 11.26,
      extinctionAv: 0,
    },
  },
  {
    id: 'ipst-parallax-flux',
    level: 'ipst',
    titleTh: 'พารัลแลกซ์ตรีโกณมิติและกฎกำลังสองผกผัน',
    subtitleTh: 'นิยามหน่วยพาร์เซก ($\\mathrm{pc}$) และความสว่างที่ผู้สังเกตวัดได้ ณ ระยะ $d$',
    summaryTh:
      'พารัลแลกซ์ประจำปี $p$ คือครึ่งหนึ่งของมุมส่ายปรากฏในรอบปี เมื่อใช้ฐานระยะทางโลก–ดวงอาทิตย์ $1\\ \\mathrm{AU}$ จะได้ระยะทาง $d = 1/p$ โดยนิยามให้ $1\\ \\mathrm{pc}$ ตรงกับ $p = 1\\ \\mathrm{arcsec}$ ($\\approx 3.2616\\ \\mathrm{ly}$)',
    derivations: [
      {
        labelTh: 'นิยามพาร์เซกและฟลักซ์สังเกต',
        tex: String.raw`d\,(\mathrm{pc}) = \frac{1}{p\,(\mathrm{arcsec})}, \qquad f = \frac{L}{4\pi d^2}`,
      },
    ],
    examTraps: [
      'กับดักหน่วยพารัลแลกซ์: สูตร $d = 1/p$ ใช้ได้เฉพาะเมื่อ $p$ มีหน่วยเป็น **พิลิปดา (arcsec)** และ $d$ เป็น **พาร์เซก ($\\mathrm{pc}$)** เท่านั้น — ห้ามแทน $p$ เป็นมิลลิพิลิปดา ($\\mathrm{mas}$) หรือเรเดียนโดยตรง',
      'หากดาวสองดวงมีกำลังส่องสว่าง $L$ เท่ากัน แต่ดวงแรกอยู่ไกลกว่า $3$ เท่า ฟลักซ์ที่ได้รับจะลดลง $3^2 = 9$ เท่า',
    ],
    labPreset: {
      labelTh: 'ทดลองปรับพารัลแลกซ์ Proxima Centauri',
      view: 'lab',
      level: 'ipst',
      starId: 'proxima-centauri',
      tempK: 3042,
      radiusSolar: 0.154,
      distancePc: 1.302,
      extinctionAv: 0,
    },
  },

  // ---------------- LEVEL 2: CAMP 1 / ระดับประยุกต์ ----------------
  {
    id: 'camp1-pogson-bc',
    level: 'camp1',
    titleTh: 'สเกลโชติมาตรของพอกสันและค่าแก้โบโลเมตริก ($BC$)',
    subtitleTh: 'ความสัมพันธ์ลอการิทึมระหว่างฟลักซ์ โชติมาตรปรากฏ โชติมาตรสัมบูรณ์ และกำลังส่องสว่าง',
    summaryTh:
      'ระบบโชติมาตรของพอกสัน (Pogson) กำหนดว่าดาวที่โชติมาตรต่างกัน $5\\ \\mathrm{mag}$ มีอัตราส่วนฟลักซ์ต่างกัน $100$ เท่าพอดี ส่วนการแปลงจากแถบคลื่นแสงขาว ($M_V$) ไปเป็นพลังงานรวมทุกช่วงคลื่น ($M_{\\mathrm{bol}}$) ต้องบวกค่าแก้โบโลเมตริก $BC$',
    derivations: [
      {
        labelTh: 'สมการพอกสันและอัตราส่วนฟลักซ์',
        tex: String.raw`m_1 - m_2 = -2.5\log_{10}\!\left(\frac{f_1}{f_2}\right) \iff \frac{f_1}{f_2} = 10^{-0.4(m_1 - m_2)}`,
      },
      {
        labelTh: 'โชติมาตรโบโลเมตริกและ $BC$ มาตรฐาน IAU 2015',
        tex: String.raw`M_{\mathrm{bol}} = M_V + BC = 4.74 - 2.5\log_{10}\!\left(\frac{L}{L_\odot}\right)`,
      },
    ],
    examTraps: [
      'ค่า $BC = M_{\\mathrm{bol}} - M_V$ มักมีเครื่องหมาย **ลบเสมอ** (เพราะ $L_{\\mathrm{bol}} \\ge L_V$ จึงสว่างกว่าในสเกลโชติมาตรซึ่งเลขยิ่งน้อยยิ่งสว่าง)',
      'สำหรับดาวฤกษ์คู่ ($m_1, m_2$ รวมแสงเป็นดาวเดียว): ห้ามนำ $m_1 + m_2$ มาบวกกันตรง ๆ! ต้องแปลงเป็นฟลักซ์ $f_{\\mathrm{tot}} = f_1 + f_2$ ก่อนแล้วจึงแปลงกลับเป็น $m_{\\mathrm{tot}}$',
    ],
    labPreset: {
      labelTh: 'ทดลองแถบคลื่น U-B-V ของ Spica (ดาวร้อน $BC \\approx -2.49$)',
      view: 'planck',
      level: 'camp1',
      starId: 'spica',
      tempK: 25300,
      radiusSolar: 7.47,
      distancePc: 77,
      extinctionAv: 0,
    },
  },
  {
    id: 'camp1-extinction-distance',
    level: 'camp1',
    titleTh: 'โมดูลัสระยะทางและการสูญสิ้นแสงจากฝุ่น ($A_V$ & Reddening)',
    subtitleTh: 'ทำไมการลืมหัก $A_V = R_V E(B-V)$ จึงทำให้ประเมินระยะทางไกลเกินจริง',
    summaryTh:
      'ฝุ่นระหว่างดาว (Interstellar Medium, ISM) กระเจิงแสงสีน้ำเงินมากกว่าสีแดง ทำให้ดาวดู **จางลง** ($m_V$ เพิ่มขึ้นด้วย $A_V$) และ **แดงขึ้น** ($B - V$ เพิ่มขึ้นด้วยค่าเกินสี $E(B-V)$) โดยในทางช้างเผือกใช้ $R_V = 3.1$',
    derivations: [
      {
        labelTh: 'โมดูลัสระยะทางรวมการสูญสิ้นแสง',
        tex: String.raw`m_V - M_V = 5\log_{10}(d_{\mathrm{pc}}) - 5 + A_V, \qquad A_V = R_V E(B-V)`,
      },
      {
        labelTh: 'ระยะทางจริงเทียบกับระยะทางลวงหากลืมคิด $A_V$',
        tex: String.raw`d_{\mathrm{true}} = 10^{(m_V - M_V - A_V + 5)/5}, \qquad \frac{d_{\mathrm{naive}}}{d_{\mathrm{true}}} = 10^{A_V / 5}`,
      },
    ],
    examTraps: [
      'ข้อหลอกยอดฮิตในข้อสอบ: ให้ $m_V, M_V$ และ $E(B-V)$ มา หากลืมลบ $A_V = 3.1 E(B-V)$ จะได้ระยะทาง $d_{\\mathrm{naive}}$ มากกว่าความจริงถึง $10^{A_V/5}$ เท่า (เช่น $A_V = 1.5\\ \\mathrm{mag}$ คลาดเคลื่อนเกือบ $2$ เท่า!)',
      'ค่า $M_V$ ที่แท้จริงของดาวไม่เปลี่ยนเมื่อผ่านฝุ่น มีเพียง $m_V$ และ $(B-V)_{\\mathrm{obs}}$ เท่านั้นที่เพิ่มขึ้น',
    ],
    labPreset: {
      labelTh: 'ทดลองม่านฝุ่นระหว่างดาว $A_V$ ในห้องทดลอง 3',
      view: 'lab',
      level: 'camp1',
      starId: 'deneb',
      tempK: 8525,
      radiusSolar: 203,
      distancePc: 802,
      extinctionAv: 1.24,
    },
  },
  {
    id: 'camp1-mass-lum-sun',
    level: 'camp1',
    titleTh: 'ความสัมพันธ์มวล–กำลังส่องสว่างและวิวัฒนาการของดวงอาทิตย์',
    subtitleTh: 'อายุขัย $\\tau_{\\mathrm{MS}}$ และชะตากรรมอุณหภูมิโลกเมื่อดวงอาทิตย์ขยายเป็นดาวยักษ์แดง',
    summaryTh:
      'บนแถบลำดับหลัก (Main Sequence) กำลังส่องสว่างเพิ่มขึ้นเร็วมากตามมวล ($L \\propto M^{3.5\\text{–}4}$) ทำให้อายุขัย $\\tau_{\\mathrm{MS}} \\propto M / L$ ของดาวมวลมากสั้นลงอย่างมหาศาล เมื่อไฮโดรเจนแกนกลางหมด ดวงอาทิตย์จะเคลื่อนตัวออกจากแถบลำดับหลักสู่กิ่งดาวยักษ์แดง',
    derivations: [
      {
        labelTh: 'ความสัมพันธ์มวล–กำลังส่องสว่างและอายุขัย',
        tex: String.raw`\frac{L}{L_\odot} \approx \left(\frac{M}{M_\odot}\right)^{\alpha}, \qquad \tau_{\mathrm{MS}} \approx 10\ \mathrm{Gyr}\left(\frac{M}{M_\odot}\right)\left(\frac{L_\odot}{L}\right)`,
      },
    ],
    examTraps: [
      'แม้ดาวมวล $10\\,M_\\odot$ จะมีเชื้อเพลิงมากกว่าดวงอาทิตย์ $10$ เท่า แต่เผาผลาญเร็วกว่าเป็นพันเท่า อายุขัยจึงเหลือเพียงไม่กี่สิบล้านปีเท่านั้น',
      'ลองเปิดปุ่ม "อนาคตดวงอาทิตย์" บนแผนภาพ H–R เพื่อดูว่าที่ยอดดาวยักษ์แดง ($L \\approx 2{,}200\\,L_\\odot$) อุณหภูมิสมดุลโลก $T_{\\mathrm{eq}}$ พุ่งทะลุ $1{,}700\\ \\mathrm{K}$',
    ],
    labPreset: {
      labelTh: 'ดูเส้นทางอนาคตดวงอาทิตย์บนแผนภาพ H–R',
      view: 'hr',
      level: 'camp1',
      starId: 'sun',
      tempK: 5772,
      radiusSolar: 1.0,
      distancePc: 10,
      extinctionAv: 0,
    },
  },

  // ---------------- LEVEL 3: ระดับท้าทาย / ระดับท้าทาย ----------------
  {
    id: 'tao-planck-equilibrium',
    level: 'tao',
    titleTh: 'ฟังก์ชันพลังค์เชิงวิเคราะห์และอุณหภูมิสมดุลดาวเคราะห์',
    subtitleTh: 'การหาอัตราส่วนฟลักซ์สองความยาวคลื่นและสมดุลพลังงานรังสี $(1 - A)$',
    summaryTh:
      'ในโจทย์ ระดับท้าทาย มักให้เทียบค่า $B_\\lambda(\\lambda, T)$ ที่สองความยาวคลื่นโดยไม่ใช้การประมาณของ Rayleigh–Jeans หรือ Wien รวมถึงการคำนวณอุณหภูมิสมดุล $T_{\\mathrm{eq}}$ ของดาวเคราะห์จากสมดุลพลังงานดูดกลืนกับแผ่ออก',
    derivations: [
      {
        labelTh: 'ฟังก์ชันการแผ่รังสีของพลังค์',
        tex: String.raw`B_\lambda(\lambda, T) = \frac{2hc^2}{\lambda^5}\frac{1}{\exp\!\left(\frac{hc}{\lambda k_B T}\right) - 1}`,
      },
      {
        labelTh: 'อุณหภูมิสมดุลดาวเคราะห์ที่หมุนเร็ว (Isothermal Rapid Rotator)',
        tex: String.raw`\pi R_p^2 (1 - A)\frac{L_\star}{4\pi d^2} = 4\pi R_p^2 \sigma T_{\mathrm{eq}}^4 \implies T_{\mathrm{eq}} = \left[\frac{L_\star (1 - A)}{16\pi\sigma d^2}\right]^{1/4}`,
      },
    ],
    examTraps: [
      'กับดักสุดคลาสสิกของ $T_{\\mathrm{eq}}$: ลืมคูณตัวประกอบ $(1 - A)$ เมื่อให้ค่า Bond Albedo $A$ มา หรือสับสนตัวหาร $16\\pi$ (ทั้งลูก) กับ $4\\pi$ (ซีกกลางวันรับแดดด้านเดียวสำหรับ Tidally Locked)',
      'เมื่อ $\\frac{hc}{\\lambda k_B T}$ มีค่าใกล้เคียง $1\\text{–}5$ ห้ามตัด $-1$ ในตัวส่วนของสมการพลังค์ทิ้ง',
    ],
    labPreset: {
      labelTh: 'ทดสอบตัวเทียบความยาวคลื่น Planck ในโหมดระดับท้าทาย',
      view: 'planck',
      level: 'tao',
      starId: 'vega',
      tempK: 9602,
      radiusSolar: 2.362,
      distancePc: 7.68,
      extinctionAv: 0,
    },
  },
  {
    id: 'tao-cluster-turnoff',
    level: 'tao',
    titleTh: 'การหาอายุกระจุกดาวจากจุดเลี้ยวออก (Main-Sequence Turnoff)',
    subtitleTh: 'ไอโซโครน (Isochrone) และความสัมพันธ์ระหว่างมวลจุด Turnoff กับอายุกระจุกดาว',
    summaryTh:
      'ดาวทุกดวงในกระจุกดาวเกิดพร้อมกันและอยู่ระยะห่างเท่ากัน เมื่อเวลาผ่านไป ดาวมวลมากจะหมดเชื้อเพลิงและเลี้ยวออกจากแถบลำดับหลักก่อน ทิ้งให้เห็นจุดเลี้ยวออก (Turnoff Point) ซึ่งอายุขัย $\\tau_{\\mathrm{MS}}(M_{\\mathrm{TO}})$ ของดาวตรงจุดนี้จะเท่ากับอายุกระจุกดาวพอดี',
    derivations: [
      {
        labelTh: 'อายุกระจุกดาวจากจุด Turnoff',
        tex: String.raw`t_{\mathrm{cluster}} \approx \tau_{\mathrm{MS}}(M_{\mathrm{TO}}) \approx 10\ \mathrm{Gyr}\left(\frac{M_{\mathrm{TO}}}{M_\odot}\right)\left(\frac{L_\odot}{L_{\mathrm{TO}}}\right)`,
      },
    ],
    examTraps: [
      'กระจุกดาวที่ **อายุน้อย** จะมีจุด Turnoff อยู่สูงทางซ้ายบน ($M_{\\mathrm{TO}}$ สูง, สีน้ำเงิน) ส่วนกระจุกดาวทรงกลม **อายุมาก** จุด Turnoff จะต่ำลงมาแถว $0.8\\text{–}1.0\\,M_\\odot$',
      'อย่าลืมหัก $E(B-V)$ และ $A_V$ ก่อนจับคู่ Main Sequence Fitting เพื่อหาระยะทางกระจุกดาว',
    ],
    labPreset: {
      labelTh: 'เปิดแผนภาพ H–R ปรับอายุกระจุกดาว & จุด Turnoff',
      view: 'hr',
      level: 'tao',
      starId: 'sun',
      tempK: 5772,
      radiusSolar: 1.0,
      distancePc: 10,
      extinctionAv: 0,
    },
  },
  {
    id: 'tao-sb2-eclipsing-binary',
    level: 'tao',
    titleTh: 'ระบบดาวคู่สเปกโทรสโกปี (SB2) และดาวคู่อุปราคา',
    subtitleTh: 'การหามวล $M_1\\sin^3 i,\\ M_2\\sin^3 i$, มุมเอียง $i$ และอัตราส่วนอุณหภูมิ $T_2/T_1$',
    summaryTh:
      'เมื่อรวมกราฟความเร็วเชิงรัศมี (Radial Velocity Curve) กับกราฟแสงดาวคู่อุปราคา (Eclipsing Light Curve) จะสามารถปลดล็อกทั้งอัตราส่วนมวล $q = M_2/M_1 = K_1/K_2$, มวลจริงผ่าน $\\sin^3 i$, รัศมี $R_1, R_2$ จากเวลาสัมผัส $t_1\\text{–}t_4$ และอัตราส่วนอุณหภูมิจากความลึกของอุปราคา',
    derivations: [
      {
        labelTh: 'การกู้คืนมวลจาก SB2 (Circular Orbit)',
        tex: String.raw`M_1\sin^3 i = \frac{P}{2\pi G}(K_1 + K_2)^2 K_2, \qquad \frac{M_2}{M_1} = \frac{K_1}{K_2}`,
      },
      {
        labelTh: 'อัตราส่วนอุณหภูมิจากความลึกอุปราคาแบบบังมิด (Total Eclipse)',
        tex: String.raw`\frac{\Delta F_{\mathrm{pri}}}{\Delta F_{\mathrm{sec}}} \approx \left(\frac{T_1}{T_2}\right)^4 \implies \frac{T_2}{T_1} \approx \left(\frac{\Delta F_{\mathrm{sec}}}{\Delta F_{\mathrm{pri}}}\right)^{1/4}`,
      },
    ],
    examTraps: [
      'จากกราฟ RV เพียงอย่างเดียวไม่สามารถหามุมเอียง $i$ ได้ จึงได้เพียงผลคูณ $M\\sin^3 i$ (ต้องอาศัยการเกิดอุปราคาเพื่อยืนยันว่า $i \\approx 90^\\circ$)',
      'ใน Total Eclipse อัตราส่วน $\\Delta F_{\\mathrm{sec}}/\\Delta F_{\\mathrm{pri}}$ ให้ค่า $(T_2/T_1)^4$ โดยตรงโดยไม่ขึ้นกับรัศมี เพราะพื้นที่ส่วนที่ถูกบังเป็นพื้นที่แผ่นจานของดาวดวงเล็กเท่ากันทั้งสองจังหวะ',
    ],
    labPreset: {
      labelTh: 'ทดลองห้องทดลองดาวคู่ SB2 & Light Curve (ระดับท้าทาย)',
      view: 'lab',
      level: 'tao',
      starId: 'sirius-a',
      tempK: 9940,
      radiusSolar: 1.711,
      distancePc: 2.637,
      extinctionAv: 0,
    },
  },
]);
