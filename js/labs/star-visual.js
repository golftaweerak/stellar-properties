/**
 * Shared Stellar Physical Surface, 3-Tier Scale Ruler,
 * 90° Internal Cutaway Diagram & Live OBAFGKM Absorption Strip Renderer.
 * Zero-Build ES Module (Canvas 2D).
 */

import { blackbodyRgb } from '../physics/radiation.js?v=74';
import { computeAbsorptionLines } from '../physics/evolution.js?v=74';
import { renderStar3D } from '../../share/realworld/astro-bodies-3d.js?v=13';
import { mulberry32 } from '../../share/realworld/luminous-corona-kit.js?v=13';

function drawHaloText(ctx, text, x, y, fill, halo = 'rgba(6, 11, 25, 0.85)', maxWidth = undefined) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = halo;
  ctx.fillStyle = fill;
  if (maxWidth !== undefined) {
    ctx.strokeText(text, x, y, maxWidth);
    ctx.fillText(text, x, y, maxWidth);
  } else {
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
  }
  ctx.restore();
}

function getCutawayLayerSpecs(stType, isNight) {
  const layerSpecs = {
    'white-dwarf': [
      { f: 1.0, fill: isNight ? '#991b1b' : '#bae6fd', label: 'ชั้นบรรยากาศบาง H/He' },
      { f: 0.90, fill: isNight ? '#dc2626' : '#e0f2fe', label: 'แก่น C–O เสื่อมสถานะ (ไม่มีฟิวชัน)' },
    ],
    'fully-convective': [
      { f: 1.0, fill: isNight ? '#7f1d1d' : '#c2410c', label: 'พาความร้อนทั่วทั้งดวง' },
      { f: 0.65, fill: isNight ? '#dc2626' : '#ea580c', label: 'กระแสพาความร้อน' },
      { f: 0.24, fill: isNight ? '#fca5a5' : '#fde047', label: 'แก่นดาว (pp-chain)' },
    ],
    'solar-type': [
      { f: 1.0, fill: isNight ? '#991b1b' : '#ea580c', label: 'เขตพาความร้อน' },
      { f: 0.72, fill: isNight ? '#dc2626' : '#f59e0b', label: 'เขตแผ่รังสี' },
      { f: 0.28, fill: isNight ? '#fca5a5' : '#fef9c3', label: 'แก่นดาว (pp-chain)' },
    ],
    'massive-ms': [
      { f: 1.0, fill: isNight ? '#991b1b' : '#0284c7', label: 'เขตแผ่รังสี' },
      { f: 0.42, fill: isNight ? '#fca5a5' : '#e0f2fe', label: 'แก่นพาความร้อน (CNO)' },
    ],
    'blue-supergiant': [
      { f: 1.0, fill: isNight ? '#991b1b' : '#0369a1', label: 'เขตแผ่รังสีอุณหภูมิสูง' },
      { f: 0.22, fill: isNight ? '#fca5a5' : '#e0f2fe', label: 'แก่นฮีเลียม / ธาตุหนัก' },
    ],
    'giant-supergiant': [
      { f: 1.0, fill: isNight ? '#7f1d1d' : '#9a3412', label: 'เขตพาความร้อนขนาดใหญ่' },
      { f: 0.28, fill: isNight ? '#dc2626' : '#fb923c', label: 'เปลือกเผาไหม้ไฮโดรเจน' },
      { f: 0.14, fill: isNight ? '#fca5a5' : '#fef08a', label: 'แก่นฮีเลียม / ธาตุหนัก' },
    ],
  };
  return layerSpecs[stType] || layerSpecs['solar-type'];
}

function getGiantOrbitStatus(rAU) {
  if (rAU >= 1.52) return { text: 'ขยายเกินวงโคจรดาวอังคาร', color: '#fca5a5' };
  if (rAU >= 1.00) return { text: 'ขยายเกินวงโคจรโลก', color: '#fca5a5' };
  if (rAU >= 0.39) return { text: 'ขยายเกินวงโคจรดาวพุธ', color: '#fcd34d' };
  return { text: 'อยู่ในวงโคจรดาวพุธ', color: '#86efac' };
}

export function getVisualMode() {
  if (typeof document !== 'undefined' && document.documentElement) {
    if (document.documentElement.getAttribute('data-theme') === 'night-vision') {
      return 'night-vision';
    }
    if (document.documentElement.getAttribute('data-color-mode') === 'light') {
      return 'light';
    }
  }
  return 'dark';
}

export function applyNightVisionCanvasFilter(ctx, canvas) {
  if (!ctx || !canvas || canvas.width === 0 || canvas.height === 0) return;
  const tmp = document.createElement('canvas');
  tmp.width = canvas.width;
  tmp.height = canvas.height;
  tmp.getContext('2d').drawImage(canvas, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.filter = 'url(#nightVisionFilter)';
  ctx.drawImage(tmp, 0, 0);
  ctx.restore();
}

function sizeCanvas(canvas) {
  if (!canvas) return null;
  const parent = canvas.parentElement;
  const rect = parent ? parent.getBoundingClientRect() : canvas.getBoundingClientRect();
  const width = Math.max(80, Math.round(rect.width || canvas.clientWidth || 300));
  const height = Math.max(60, Math.round(rect.height || canvas.clientHeight || 120));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const bw = Math.round(width * dpr);
  const bh = Math.round(height * dpr);
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(bw / width, 0, 0, bh / height, 0, 0);
  return { ctx, width, height };
}

function drawSpaceBackdrop(ctx, w, h, mode) {
  if (mode === 'night-vision') {
    const g = ctx.createRadialGradient(w * 0.42, h * 0.5, 4, w * 0.42, h * 0.5, Math.max(w, h) * 0.72);
    g.addColorStop(0, '#190303');
    g.addColorStop(1, '#050000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  if (mode === 'light') {
    const g = ctx.createRadialGradient(w * 0.42, h * 0.5, 6, w * 0.42, h * 0.5, Math.max(w, h) * 0.78);
    g.addColorStop(0, '#1e293b');
    g.addColorStop(0.65, '#0f172a');
    g.addColorStop(1, '#090e1c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  const g = ctx.createRadialGradient(w * 0.4, h * 0.5, 4, w * 0.4, h * 0.5, Math.max(w, h) * 0.75);
  g.addColorStop(0, 'rgba(20, 34, 68, 0.92)');
  g.addColorStop(1, 'rgba(3, 6, 16, 0.98)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Crisp deterministic pinpoint starfield
  const rnd = mulberry32(41729);
  for (let i = 0; i < 42; i += 1) {
    const sx = rnd() * w;
    const sy = rnd() * h;
    const sr = i % 9 === 0 ? 1.15 : 0.65;
    ctx.fillStyle = i % 7 === 0 ? 'rgba(186,230,253,0.48)' : 'rgba(226,232,240,0.34)';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStarSurfaceTexture(ctx, cx, cy, R, rgb, style, isNight) {
  // Outer halo / corona
  const haloMul = style === 'uv-halo' ? 2.15 : style === 'convective-cells' ? 1.8 : 1.55;
  const halo = ctx.createRadialGradient(cx, cy, R * 0.65, cx, cy, R * haloMul);
  if (isNight) {
    halo.addColorStop(0, 'rgba(255, 82, 82, 0.52)');
    halo.addColorStop(0.55, 'rgba(185, 28, 28, 0.18)');
    halo.addColorStop(1, 'rgba(127, 29, 29, 0)');
  } else {
    halo.addColorStop(0, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.52)`);
    halo.addColorStop(0.55, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.16)`);
    halo.addColorStop(1, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);
  }
  ctx.beginPath();
  ctx.arc(cx, cy, R * haloMul, 0, Math.PI * 2);
  ctx.fillStyle = halo;
  ctx.fill();

  // Photosphere with limb darkening
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();

  const body = ctx.createRadialGradient(cx - R * 0.22, cy - R * 0.22, R * 0.08, cx, cy, R);
  if (isNight) {
    body.addColorStop(0, '#fca5a5');
    body.addColorStop(0.55, '#ef4444');
    body.addColorStop(1, '#7f1d1d');
  } else if (style === 'compact-intense') {
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.55, rgb.hex);
    body.addColorStop(1, '#93c5fd');
  } else {
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.28, rgb.hex);
    body.addColorStop(0.84, `rgb(${Math.round(rgb.r * 0.85)}, ${Math.round(rgb.g * 0.82)}, ${Math.round(rgb.b * 0.78)})`);
    body.addColorStop(1, `rgb(${Math.round(rgb.r * 0.45)}, ${Math.round(rgb.g * 0.36)}, ${Math.round(rgb.b * 0.32)})`);
  }
  ctx.fillStyle = body;
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

  // Surface texture details
  if (style === 'convective-cells') {
    const cells = [
      [-0.38, -0.22, 0.32], [0.28, -0.34, 0.28], [0.12, 0.24, 0.36],
      [-0.28, 0.36, 0.25], [0.46, 0.14, 0.24], [0.0, -0.05, 0.28],
    ];
    for (const [dx, dy, rr] of cells) {
      const gx = cx + dx * R;
      const gy = cy + dy * R;
      const cellG = ctx.createRadialGradient(gx, gy, 0, gx, gy, rr * R);
      cellG.addColorStop(0, isNight ? 'rgba(255, 160, 160, 0.38)' : 'rgba(255, 224, 150, 0.34)');
      cellG.addColorStop(0.75, 'rgba(120, 20, 10, 0.16)');
      cellG.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.beginPath();
      ctx.arc(gx, gy, rr * R, 0, Math.PI * 2);
      ctx.fillStyle = cellG;
      ctx.fill();
    }
  } else if (style === 'dim-red') {
    // Cool starspots
    const spots = [[-0.25, -0.1, 0.12], [0.22, 0.18, 0.15], [0.06, -0.32, 0.09]];
    ctx.fillStyle = isNight ? 'rgba(60, 4, 4, 0.55)' : 'rgba(80, 15, 10, 0.45)';
    for (const [dx, dy, rr] of spots) {
      ctx.beginPath();
      ctx.arc(cx + dx * R, cy + dy * R, rr * R, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'smooth-glow') {
    // Subtle solar granulation flecks
    ctx.fillStyle = isNight ? 'rgba(255, 180, 180, 0.12)' : 'rgba(255, 255, 255, 0.14)';
    for (let i = 0; i < 16; i += 1) {
      const ang = i * 2.399;
      const rad = Math.sqrt(i / 16) * R * 0.78;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad, Math.max(1.2, R * 0.08), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCutawayDiagram(ctx, w, h, structure, rgb, compact, isNight) {
  const cx = compact ? w * 0.36 : w * 0.30;
  const cy = h * 0.54;
  const R = Math.min(h * (compact ? 0.39 : 0.40), w * (compact ? 0.28 : 0.24));
  const stType = structure.structureType;

  // Full background disc
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = isNight ? '#7f1d1d' : rgb.hex;
  ctx.fill();

  // Subtle limb darkening over the 270° exterior
  const extGrad = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.25, R * 0.1, cx, cy, R);
  extGrad.addColorStop(0, isNight ? 'rgba(252,165,165,0.45)' : 'rgba(255,255,255,0.38)');
  extGrad.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = extGrad;
  ctx.fill();

  // 90° top-right cutaway wedge
  const layers = getCutawayLayerSpecs(stType, isNight);
  for (const ly of layers) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R * ly.f, -Math.PI * 0.5, 0);
    ctx.closePath();
    ctx.fillStyle = ly.fill;
    ctx.fill();
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = isNight ? 'rgba(5,0,0,0.45)' : 'rgba(15,23,42,0.35)';
    ctx.stroke();
  }

  // Cutaway border outline
  ctx.beginPath();
  ctx.moveTo(cx, cy - R);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx + R, cy);
  ctx.strokeStyle = isNight ? '#fca5a5' : '#f8fafc';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Energy transport icons inside wedge:
  // Convection swirl circle / Radiative wavy ray
  const drawSwirl = (sx, sy, sr) => {
    ctx.save();
    ctx.strokeStyle = isNight ? '#fca5a5' : '#fef3c7';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, -Math.PI * 0.2, Math.PI * 1.35);
    ctx.stroke();
    ctx.restore();
  };
  const drawWave = (x1, y1, x2, y2) => {
    ctx.save();
    ctx.strokeStyle = isNight ? '#fca5a5' : '#0f172a';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    const steps = 12;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const amp = Math.sin(t * Math.PI * 4) * 2.2;
      const px = x1 + dx * t + nx * amp;
      const py = y1 + dy * t + ny * amp;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  };

  if (stType === 'solar-type') {
    drawWave(cx + R * 0.20, cy - R * 0.20, cx + R * 0.48, cy - R * 0.48);
    drawSwirl(cx + R * 0.62, cy - R * 0.62, Math.max(4, R * 0.10));
  } else if (stType === 'fully-convective') {
    drawSwirl(cx + R * 0.42, cy - R * 0.42, Math.max(4, R * 0.14));
  } else if (stType === 'massive-ms') {
    drawSwirl(cx + R * 0.18, cy - R * 0.18, Math.max(3.5, R * 0.08));
    drawWave(cx + R * 0.36, cy - R * 0.36, cx + R * 0.66, cy - R * 0.66);
  } else if (stType === 'giant-supergiant') {
    drawSwirl(cx + R * 0.48, cy - R * 0.48, Math.max(4.5, R * 0.14));
  }

  // Labels on the right side (show ALL layers even in compact Sidebar mode!)
  const labelX = compact ? w * 0.54 : w * 0.50;
  const maxTextW = Math.max(40, w - labelX - 10);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const titleFont = compact ? '600 9.5px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif' : '600 11.5px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
  const subFont = compact ? '500 9px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif' : '500 10.5px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';

  ctx.font = titleFont;
  ctx.fillStyle = isNight ? '#fca5a5' : '#f8fafc';
  ctx.fillText('โครงสร้างภายในดาวฤกษ์', labelX, compact ? h * 0.19 : h * 0.20, maxTextW);

  ctx.font = subFont;
  const startY = compact ? h * 0.38 : h * 0.38;
  const stepY = compact ? Math.min(18, (h - startY - 12) / Math.max(1, layers.length - 0.5)) : 20;
  for (let i = 0; i < layers.length; i += 1) {
    const ly = layers[i];
    const rowY = startY + i * stepY;
    ctx.fillStyle = ly.fill;
    ctx.beginPath();
    ctx.arc(labelX + 5, rowY, compact ? 3.5 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 0.6;
    ctx.stroke();

    ctx.fillStyle = isNight ? '#f87171' : '#e2e8f0';
    ctx.fillText(ly.label, labelX + 13, rowY + 0.5, maxTextW - 13);
  }
}

export function drawStarPhysicalCanvas(canvas, {
  tempK,
  radiusSolar,
  lumSolar,
  structure,
  mode = 'surface',
  compact = false,
  yawDeg = 24,
  pitchDeg = 16,
  timeSec = 0,
}) {
  const sized = sizeCanvas(canvas);
  if (!sized) return;
  const { ctx, width: w, height: h } = sized;
  const visualMode = getVisualMode();
  const isNight = visualMode === 'night-vision';
  const rgb = blackbodyRgb(tempK);
  const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;

  ctx.clearRect(0, 0, w, h);
  drawSpaceBackdrop(ctx, w, h, visualMode);

  // WebGL2 3D boiling photosphere + corona + 3D cutaway wedge
  const star3D = renderStar3D(ctx, { x: 0, y: 0, w, h }, {
    tempK,
    radiusSolar,
    lumSolar,
    structure,
    mode,
    compact,
    yawDeg,
    pitchDeg,
    timeSec,
    visualMode,
    dpr,
  });

  if (star3D.rendered) {
    if (mode === 'cutaway') {
      const layers = getCutawayLayerSpecs(structure.structureType, isNight);
      const labelX = compact ? w * 0.54 : w * 0.50;
      const maxTextW = Math.max(40, w - labelX - 10);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = compact ? '600 9.5px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif' : '600 11.5px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
      drawHaloText(ctx, 'โครงสร้างภายในดาวฤกษ์', labelX, compact ? h * 0.19 : h * 0.20, isNight ? '#fca5a5' : '#f8fafc', 'rgba(6,11,25,0.85)', maxTextW);
      ctx.font = compact ? '500 9px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif' : '500 10.5px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
      const startY = h * 0.38;
      const stepY = compact ? Math.min(18, (h - startY - 12) / Math.max(1, layers.length - 0.5)) : 20;
      for (let i = 0; i < layers.length; i += 1) {
        const ly = layers[i];
        const rowY = startY + i * stepY;
        ctx.fillStyle = ly.fill;
        ctx.beginPath();
        ctx.arc(labelX + 5, rowY, compact ? 3.5 : 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 0.6;
        ctx.stroke();
        drawHaloText(ctx, ly.label, labelX + 13, rowY + 0.5, isNight ? '#f87171' : '#e2e8f0', 'rgba(6,11,25,0.85)', maxTextW - 13);
      }
      if (!compact) {
        ctx.textAlign = 'right';
        ctx.font = '500 9.5px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
        drawHaloText(ctx, 'ลากเพื่อหมุน 360°', w - 8, h - 10, 'rgba(148,163,184,0.82)');
      }
    } else if (radiusSolar > 15) {
      const rAU = radiusSolar / 215.032;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const lx = compact ? w * 0.54 : w * 0.51;
      const maxW = Math.max(40, w - lx - 12);
      ctx.font = compact ? '600 9.5px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif' : '600 11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
      drawHaloText(ctx, 'สเกลวงโคจร', lx, h * 0.22, isNight ? '#fca5a5' : '#f8fafc', 'rgba(6,11,25,0.85)', maxW);
      ctx.font = compact ? '500 9px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif' : '500 10.5px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
      drawHaloText(ctx, `R ≈ ${rAU.toFixed(2)} AU (×${radiusSolar.toFixed(0)} R⊙)`, lx, h * 0.41, isNight ? '#fca5a5' : '#e2e8f0', 'rgba(6,11,25,0.85)', maxW);
      drawHaloText(ctx, '--- พุธ 0.39 • โลก 1.0 • อังคาร 1.52 AU', lx, h * 0.60, isNight ? '#f87171' : '#cbd5e1', 'rgba(6,11,25,0.85)', maxW);
      const orbStatus = getGiantOrbitStatus(rAU);
      drawHaloText(ctx, orbStatus.text, lx, h * 0.79, isNight ? '#fca5a5' : orbStatus.color, 'rgba(6,11,25,0.85)', maxW);
    } else {
      const refLabel = radiusSolar < 0.05 ? 'โลก (1 R⊕)' : 'ดวงอาทิตย์ (1 R⊙)';
      const refRatio = radiusSolar < 0.05 ? radiusSolar / 0.00916 : radiusSolar;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.font = compact ? '500 9.5px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif' : '500 10.5px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
      const lblY = h - (compact ? 16 : 20);
      drawHaloText(ctx, refLabel, w * 0.72, lblY, isNight ? '#fca5a5' : '#e2e8f0', 'rgba(6,11,25,0.85)', w * 0.42);
      drawHaloText(ctx, `ดาวที่เลือก (×${refRatio.toFixed(2)})`, w * 0.28, lblY, isNight ? '#fca5a5' : '#e2e8f0', 'rgba(6,11,25,0.85)', w * 0.42);
      if (!compact) {
        ctx.textAlign = 'right';
        ctx.font = '500 9.5px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
        drawHaloText(ctx, 'ลากหมุน', w - 8, 8, 'rgba(148,163,184,0.82)');
      }
    }
    if (isNight) applyNightVisionCanvasFilter(ctx, canvas);
    return;
  }

  if (mode === 'cutaway') {
    drawCutawayDiagram(ctx, w, h, structure, rgb, compact, isNight);
    if (isNight) applyNightVisionCanvasFilter(ctx, canvas);
    return;
  }

  // Mode 1: Physical Surface + 3-Tier Automatic Scale Ruler
  const rSun = radiusSolar;
  const cx = compact ? w * 0.28 : w * 0.27;
  const cy = h * 0.47;
  const maxR = Math.min(h * 0.32, w * (compact ? 0.21 : 0.18));

  let refLabel;
  let refRatio;
  let starR;
  let refR;

  if (rSun < 0.05) {
    // Compare with Earth (1 R_earth ≈ 0.00916 R_sun)
    refLabel = 'โลก (1 R⊕)';
    refRatio = rSun / 0.00916;
    const maxLog = Math.max(1, refRatio);
    starR = Math.max(5, Math.min(maxR, (refRatio / maxLog) * maxR * 0.9));
    refR = Math.max(5, Math.min(maxR, (1 / maxLog) * maxR * 0.9));
  } else if (rSun <= 15) {
    // Compare with Sun (1 R_sun)
    refLabel = 'ดวงอาทิตย์ (1 R⊙)';
    refRatio = rSun;
    const norm = Math.max(1, rSun);
    starR = Math.max(6, Math.min(maxR, Math.pow(rSun / norm, 0.45) * maxR * 0.95));
    refR = Math.max(6, Math.min(maxR, Math.pow(1 / norm, 0.45) * maxR * 0.95));
  } else {
    // Giant / Supergiant: draw planetary orbit rings (Mercury 0.39, Earth 1.0, Mars 1.52 AU)
    const rAU = rSun / 215.032;
    const maxAU = Math.max(1.7, rAU * 1.18);
    const pxPerAU = (Math.min(h * 0.43, w * (compact ? 0.30 : 0.25))) / maxAU;
    const orbits = [
      { au: 0.39, name: 'พุธ 0.39 AU' },
      { au: 1.00, name: 'โลก 1.0 AU' },
      { au: 1.52, name: 'อังคาร 1.52 AU' },
    ];
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1;
    for (const orb of orbits) {
      const orR = orb.au * pxPerAU;
      if (orR < 4) continue;
      ctx.beginPath();
      ctx.arc(cx, cy, orR, 0, Math.PI * 2);
      ctx.strokeStyle = isNight ? 'rgba(252,165,165,0.42)' : 'rgba(148,163,184,0.52)';
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    starR = Math.max(7, rAU * pxPerAU);
    drawStarSurfaceTexture(ctx, cx, cy, starR, rgb, structure.cls.surfaceStyle, isNight);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const lx = compact ? w * 0.54 : w * 0.51;
    const maxW = Math.max(40, w - lx - 12);
    ctx.font = compact ? '600 9.5px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif' : '600 11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
    ctx.fillStyle = isNight ? '#fca5a5' : '#f8fafc';
    ctx.fillText(`สเกลวงโคจร`, lx, h * 0.22, maxW);
    ctx.font = compact ? '500 9px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif' : '500 10.5px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
    ctx.fillStyle = isNight ? '#fca5a5' : '#e2e8f0';
    ctx.fillText(`R ≈ ${rAU.toFixed(2)} AU (×${rSun.toFixed(0)} R⊙)`, lx, h * 0.41, maxW);
    ctx.fillStyle = isNight ? '#f87171' : '#cbd5e1';
    ctx.fillText('--- พุธ 0.39 • โลก 1.0 • อังคาร 1.52 AU', lx, h * 0.60, maxW);
    const orbStatus = getGiantOrbitStatus(rAU);
    ctx.fillStyle = isNight ? '#fca5a5' : orbStatus.color;
    ctx.fillText(orbStatus.text, lx, h * 0.79, maxW);
    if (isNight) applyNightVisionCanvasFilter(ctx, canvas);
    return;
  }

  drawStarSurfaceTexture(ctx, cx, cy, starR, rgb, structure.cls.surfaceStyle, isNight);

  // Reference body beside it (clean centered 2-star comparison, zero right-side text collision)
  const refX = compact ? w * 0.72 : w * 0.73;
  ctx.beginPath();
  ctx.arc(refX, cy, refR, 0, Math.PI * 2);
  ctx.fillStyle = isNight
    ? '#dc2626'
    : (rSun < 0.05 ? '#38bdf8' : '#fde047');
  ctx.fill();
  ctx.strokeStyle = isNight ? '#fca5a5' : 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = compact ? '500 9.5px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif' : '500 10.5px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
  ctx.fillStyle = isNight ? '#fca5a5' : '#e2e8f0';
  const lblY = h - (compact ? 16 : 20);
  ctx.fillText(refLabel, refX, lblY, w * 0.40);
  ctx.fillText(`ดาวที่เลือก (×${refRatio.toFixed(2)})`, cx, lblY, w * 0.40);

  if (isNight) applyNightVisionCanvasFilter(ctx, canvas);
}

/**
 * Draw continuous visible spectrum (390-700 nm) with physically weighted dark OBAFGKM absorption lines.
 */
export function drawAbsorptionStrip(canvas, tempK) {
  const sized = sizeCanvas(canvas);
  if (!sized) return;
  const { ctx, width: w, height: h } = sized;
  const visualMode = getVisualMode();
  const isNight = visualMode === 'night-vision';
  const isLight = visualMode === 'light';

  const padTop = 2;
  const stripH = Math.max(18, h - 18);
  ctx.clearRect(0, 0, w, h);

  // Rainbow gradient 390 -> 700 nm
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  if (isNight) {
    grad.addColorStop(0.0, '#1c0202');
    grad.addColorStop(0.25, '#590a0a');
    grad.addColorStop(0.5, '#991b1b');
    grad.addColorStop(0.75, '#dc2626');
    grad.addColorStop(1.0, '#7f1d1d');
  } else {
    grad.addColorStop(0.0, '#4c1d95');
    grad.addColorStop(0.16, '#2563eb');
    grad.addColorStop(0.32, '#06b6d4');
    grad.addColorStop(0.48, '#22c55e');
    grad.addColorStop(0.64, '#eab308');
    grad.addColorStop(0.80, '#f97316');
    grad.addColorStop(1.0, '#dc2626');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, padTop, w, stripH);

  const lines = computeAbsorptionLines(tempK);
  const xOfNm = (nm) => ((nm - 390) / (700 - 390)) * w;
  const drawDarkLine = (nm, strength, widthPx = 1.6) => {
    if (strength < 0.05) return;
    ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(0.95, 0.25 + strength * 0.72)})`;
    ctx.fillRect(xOfNm(nm) - widthPx * 0.5, padTop, widthPx, stripH);
  };

  // Balmer H series (peaks at ~9,600 K, Class A)
  drawDarkLine(656.3, lines.balmer, 2.2); // H-alpha
  drawDarkLine(486.1, lines.balmer * 0.92, 2.0); // H-beta
  drawDarkLine(434.0, lines.balmer * 0.85, 1.8); // H-gamma
  drawDarkLine(410.2, lines.balmer * 0.75, 1.6); // H-delta

  // He II & He I (hot O/B stars)
  drawDarkLine(468.6, lines.heII, 2.0);
  drawDarkLine(541.2, lines.heII * 0.8, 1.8);
  drawDarkLine(447.1, lines.heI, 1.8);
  drawDarkLine(587.6, lines.heI * 0.9, 1.8);
  drawDarkLine(667.8, lines.heI * 0.7, 1.6);

  // Ca II H & K + Na D + Fe metals (F/G/K)
  drawDarkLine(393.4, lines.caII, 2.6);
  drawDarkLine(396.8, lines.caII * 0.95, 2.4);
  drawDarkLine(589.0, lines.metals * 0.95, 2.0);
  drawDarkLine(518.4, lines.metals * 0.78, 1.6);
  drawDarkLine(438.4, lines.metals * 0.65, 1.4);
  drawDarkLine(527.0, lines.metals * 0.60, 1.4);

  // Broad TiO molecular bands (cool M stars)
  if (lines.tio > 0.08) {
    for (const [startNm, endNm] of [[495, 515], [545, 565], [615, 642], [668, 692]]) {
      ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(0.86, lines.tio * 0.82)})`;
      ctx.fillRect(xOfNm(startNm), padTop, Math.max(2, xOfNm(endNm) - xOfNm(startNm)), stripH);
    }
  }

  // Border
  ctx.strokeStyle = isNight ? 'rgba(220,38,38,0.5)' : (isLight ? 'rgba(15,23,42,0.22)' : 'rgba(255,255,255,0.22)');
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, padTop + 0.5, w - 1, stripH - 1);

  // Dominant spectral feature caption below strip (check TiO Class M BEFORE Ca II so Betelgeuse labels properly!)
  const caption = lines.heII > 0.35 ? 'He II / He I เด่น (Class O)'
    : lines.heI > 0.55 ? 'He I เด่น (Class B)'
      : lines.balmer > 0.65 ? 'Balmer Hα–Hδ เข้มสุด (Class A)'
        : lines.tio > 0.25 ? 'แถบโมเลกุล TiO เด่น (Class M)'
          : lines.caII > 0.55 ? 'Ca II H&K / โลหะเด่น (Class F–G–K)'
            : 'สเปกตรัมต่อเนื่อง + เส้นดูดกลืนโลหะ';

  ctx.font = '500 10px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
  ctx.fillStyle = isNight ? '#fca5a5' : (isLight ? '#334155' : '#94a3b8');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(caption, 2, padTop + stripH + 3);
  ctx.textAlign = 'right';
  ctx.fillText('390–700 nm', w - 2, padTop + stripH + 3);

  if (isNight) applyNightVisionCanvasFilter(ctx, canvas);
}
