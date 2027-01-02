/**
 * Lab 4 (Tier 4 / TAO): Interactive Observational Data Analysis Sandbox
 * with seeded Gaussian error bars, live Slope/Intercept fitting & OLS auto-fit.
 */

import { linearRegressionOLS, SANDBOX_DATASETS } from '../physics/sandbox.js?v=78';
import { parseNumericInput, gradeNumericAnswer } from '../curriculum/problems.js?v=78';
import { resizeCanvasHiDpi } from './blackbody-lab.js?v=78';
import { getVisualMode, applyNightVisionCanvasFilter } from './star-visual.js?v=78';
import { renderLatex, renderInlineTex, renderRichMath, drawCanvasMath } from '../math-render.js?v=78';

export function createDataSandboxLab({ getState }) {
  const labState = {
    datasetId: SANDBOX_DATASETS[0].id,
    slope: 5.5,
    intercept: 0.2,
  };

  const els = {
    select: document.getElementById('sandboxSelect'),
    subtitle: document.getElementById('sandboxSubtitle'),
    canvas: document.getElementById('sandboxCanvas'),
    slopeSlider: document.getElementById('sandboxSlopeSlider'),
    slopeOut: document.getElementById('sandboxSlopeOut'),
    interceptSlider: document.getElementById('sandboxInterceptSlider'),
    interceptOut: document.getElementById('sandboxInterceptOut'),
    autoFitBtn: document.getElementById('sandboxAutoFitBtn'),
    fitMath: document.getElementById('sandboxFitMath'),
    questionEl: document.getElementById('sandboxQuestion'),
    answerLabel: document.getElementById('sandboxAnswerLabel'),
    answerInput: document.getElementById('sandboxAnswerInput'),
    checkBtn: document.getElementById('sandboxCheckBtn'),
    hintBtn: document.getElementById('sandboxHintBtn'),
    feedback: document.getElementById('sandboxFeedback'),
    solutionMath: document.getElementById('sandboxSolutionMath'),
  };

  function getDataset() {
    return SANDBOX_DATASETS.find((d) => d.id === labState.datasetId) ?? SANDBOX_DATASETS[0];
  }

  function configureSlidersForDataset(ds) {
    const sCenter = ds.trueSlope;
    const sSpan = Math.max(2, Math.abs(sCenter) * 0.45);
    const iCenter = ds.trueIntercept;
    const iSpan = Math.max(1.5, Math.abs(iCenter) * 0.45);

    if (els.slopeSlider) {
      els.slopeSlider.min = (sCenter - sSpan).toFixed(2);
      els.slopeSlider.max = (sCenter + sSpan).toFixed(2);
      els.slopeSlider.step = Math.max(0.01, sSpan / 120).toFixed(3);
      labState.slope = Number.parseFloat((sCenter * 0.92).toFixed(2));
      els.slopeSlider.value = String(labState.slope);
    }

    if (els.interceptSlider) {
      els.interceptSlider.min = (iCenter - iSpan).toFixed(2);
      els.interceptSlider.max = (iCenter + iSpan).toFixed(2);
      els.interceptSlider.step = Math.max(0.01, iSpan / 120).toFixed(3);
      labState.intercept = Number.parseFloat((iCenter + iSpan * 0.25).toFixed(2));
      els.interceptSlider.value = String(labState.intercept);
    }
  }

  function computeCurrentRSquared(ds, slope, intercept) {
    const n = ds.points.length;
    const meanY = ds.points.reduce((a, p) => a + p.y, 0) / n;
    let ssTot = 0;
    let ssRes = 0;
    for (const pt of ds.points) {
      ssTot += (pt.y - meanY) ** 2;
      ssRes += (pt.y - (slope * pt.x + intercept)) ** 2;
    }
    return ssTot === 0 ? 1 : 1 - ssRes / ssTot;
  }

  function renderMeta() {
    const ds = getDataset();
    if (els.subtitle) renderRichMath(els.subtitle, ds.subtitleTh);
    if (els.questionEl) renderRichMath(els.questionEl, ds.questionTh);
    if (els.answerLabel) renderRichMath(els.answerLabel, ds.answerLabelTh);
    if (els.slopeOut) renderInlineTex(els.slopeOut, `${labState.slope.toFixed(3)}`);
    if (els.interceptOut) renderInlineTex(els.interceptOut, `${labState.intercept.toFixed(3)}`);

    const r2 = computeCurrentRSquared(ds, labState.slope, labState.intercept);
    const derived = ds.computeAnswerFromFit(labState.slope, labState.intercept);
    if (els.fitMath) {
      renderLatex(
        els.fitMath,
        String.raw`y = (${labState.slope.toFixed(3)})x + (${labState.intercept.toFixed(3)}), \qquad R^2 = ${r2.toFixed(4)}, \qquad \text{Derived} = ${derived.toFixed(3)}\ ${ds.answerUnitTex}`,
        true,
      );
    }
  }

  function drawCanvas() {
    const appState = getState();
    if (appState.view !== 'lab') return;
    const sized = resizeCanvasHiDpi(els.canvas);
    if (!sized) return;
    const { ctx, width, height } = sized;
    const ds = getDataset();
    const visualMode = getVisualMode();
    const isNight = visualMode === 'night-vision';
    const isLight = visualMode === 'light';

    ctx.clearRect(0, 0, width, height);
    if (isNight || isLight) {
      ctx.fillStyle = isNight ? '#060000' : '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }

    const isCompact = width < 460;
    const pad = { top: 26, right: 20, bottom: 44, left: 60 };
    const plotW = Math.max(120, width - pad.left - pad.right);
    const plotH = Math.max(120, height - pad.top - pad.bottom);

    const xs = ds.points.map((p) => p.x);
    const ysLow = ds.points.map((p) => p.y - p.yErr);
    const ysHigh = ds.points.map((p) => p.y + p.yErr);

    const xMinRaw = Math.min(0, ...xs);
    const xMaxRaw = Math.max(...xs);
    const xSpan = Math.max(1e-3, xMaxRaw - xMinRaw);
    const xMin = xMinRaw - 0.06 * xSpan;
    const xMax = xMaxRaw + 0.08 * xSpan;

    const lineAtEnds = [labState.slope * xMin + labState.intercept, labState.slope * xMax + labState.intercept];
    const yMinRaw = Math.min(...ysLow, ...lineAtEnds);
    const yMaxRaw = Math.max(...ysHigh, ...lineAtEnds);
    const ySpan = Math.max(1e-3, yMaxRaw - yMinRaw);
    const yMin = yMinRaw - 0.1 * ySpan;
    const yMax = yMaxRaw + 0.1 * ySpan;

    const toX = (x) => pad.left + ((x - xMin) / (xMax - xMin)) * plotW;
    const toY = (y) => pad.top + plotH - ((y - yMin) / (yMax - yMin)) * plotH;

    // Grid & ticks
    ctx.strokeStyle = isNight ? 'rgba(220, 38, 38, 0.22)' : (isLight ? 'rgba(15, 23, 42, 0.12)' : 'rgba(148, 163, 184, 0.14)');
    ctx.lineWidth = 1;
    ctx.font = '11px "JetBrains Mono", "Sarabun", "Kanit", monospace, sans-serif';
    ctx.fillStyle = isNight ? '#dc2626' : (isLight ? '#334155' : '#94a3b8');

    for (let i = 0; i <= 4; i += 1) {
      const f = i / 4;
      const yVal = yMin + f * (yMax - yMin);
      const y = toY(yVal);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillText(yVal.toFixed(1), pad.left - 8, y + 4);

      const xVal = xMin + f * (xMax - xMin);
      const x = toX(xVal);
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + plotH);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillText(xVal.toFixed(2), x, pad.top + plotH + 17);
    }

    // Axis titles
    ctx.font = isCompact ? '11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif' : '12px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
    ctx.textAlign = 'center';
    drawCanvasMath(ctx, ds.xLabel, pad.left + plotW / 2, height - 8);
    ctx.save();
    ctx.translate(14, pad.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    drawCanvasMath(ctx, ds.yLabel, 0, 0);
    ctx.restore();

    // Student fit line
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad.left, pad.top, plotW, plotH);
    ctx.clip();

    ctx.strokeStyle = isNight ? '#ef4444' : (isLight ? '#b45309' : '#fbbf24');
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(toX(xMin), toY(labState.slope * xMin + labState.intercept));
    ctx.lineTo(toX(xMax), toY(labState.slope * xMax + labState.intercept));
    ctx.stroke();

    // Data points + Gaussian error bars
    for (const pt of ds.points) {
      const px = toX(pt.x);
      const py = toY(pt.y);
      const pyTop = toY(pt.y + pt.yErr);
      const pyBot = toY(pt.y - pt.yErr);

      ctx.strokeStyle = isNight ? '#dc2626' : (isLight ? '#0369a1' : '#38bdf8');
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px, pyTop);
      ctx.lineTo(px, pyBot);
      ctx.moveTo(px - 4, pyTop);
      ctx.lineTo(px + 4, pyTop);
      ctx.moveTo(px - 4, pyBot);
      ctx.lineTo(px + 4, pyBot);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = isNight ? '#fca5a5' : (isLight ? '#0284c7' : '#e0f2fe');
      ctx.fill();
    }

    ctx.restore();
    if (isNight) {
      applyNightVisionCanvasFilter(ctx, els.canvas);
    }
  }

  function render() {
    renderMeta();
    drawCanvas();
  }

  function populateSelect() {
    if (!els.select) return;
    els.select.replaceChildren();
    for (const ds of SANDBOX_DATASETS) {
      const opt = document.createElement('option');
      opt.value = ds.id;
      opt.textContent = ds.titleTh;
      els.select.appendChild(opt);
    }
    els.select.value = labState.datasetId;
  }

  function bindEvents() {
    els.select?.addEventListener('change', () => {
      labState.datasetId = els.select.value;
      const ds = getDataset();
      configureSlidersForDataset(ds);
      if (els.answerInput) els.answerInput.value = '';
      if (els.feedback) els.feedback.textContent = '';
      if (els.solutionMath) {
        els.solutionMath.hidden = true;
        els.solutionMath.textContent = '';
      }
      render();
    });

    els.slopeSlider?.addEventListener('input', () => {
      labState.slope = Number.parseFloat(els.slopeSlider.value);
      render();
    });

    els.interceptSlider?.addEventListener('input', () => {
      labState.intercept = Number.parseFloat(els.interceptSlider.value);
      render();
    });

    els.autoFitBtn?.addEventListener('click', () => {
      const ds = getDataset();
      const ols = linearRegressionOLS(ds.points);
      labState.slope = ols.slope;
      labState.intercept = ols.intercept;
      if (els.slopeSlider) els.slopeSlider.value = String(ols.slope);
      if (els.interceptSlider) els.interceptSlider.value = String(ols.intercept);
      render();
    });

    els.hintBtn?.addEventListener('click', () => {
      const ds = getDataset();
      if (els.feedback) renderRichMath(els.feedback, `คำใบ้: ${ds.hintTh}`);
    });

    els.checkBtn?.addEventListener('click', () => {
      const ds = getDataset();
      const userVal = parseNumericInput(els.answerInput?.value ?? '');
      if (!Number.isFinite(userVal)) {
        if (els.feedback) els.feedback.textContent = 'กรุณากรอกตัวเลขที่ถูกต้อง (รองรับสัญกรณ์วิทยาศาสตร์ เช่น 5.67 หรือ 400)';
        return;
      }
      const res = gradeNumericAnswer(userVal, ds.officialAnswer, ds.tolerancePct);
      if (els.feedback) {
        const msg = res.correct
          ? `ถูกต้อง! (คลาดเคลื่อน $${res.relErrorPct.toFixed(2)}\\%$ ซึ่งอยู่ในเกณฑ์ $\\pm ${ds.tolerancePct}\\%$)`
          : `ยังไม่ตรงเกณฑ์ (คลาดเคลื่อน $${res.relErrorPct.toFixed(2)}\\%$ — ลองกด "Auto OLS Fit" เทียบเส้นตรงที่เหมาะสมที่สุด)`;
        renderRichMath(els.feedback, msg);
      }
      if (els.solutionMath) {
        els.solutionMath.hidden = false;
        renderLatex(els.solutionMath, ds.solutionTex, true);
      }
    });
  }

  const accordion = document.getElementById('sandboxAccordion');
  accordion?.addEventListener('toggle', () => {
    if (accordion.open) render();
  });

  populateSelect();
  configureSlidersForDataset(getDataset());
  bindEvents();

  return {
    render,
    handleResize: drawCanvas,
  };
}
