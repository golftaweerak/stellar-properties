/**
 * Tiered Thai Study Notes & 18-Problem POSN/ระดับท้าทาย Olympiad Trainer UI.
 * Persists solved problems cleanly in localStorage.
 */

import { STUDY_LESSONS } from '../curriculum/lessons.js?v=75';
import { PROBLEMS, parseNumericInput, gradeNumericAnswer } from '../curriculum/problems.js?v=75';
import { DRILL_TIERS, generateDrillProblem } from '../curriculum/drill-generator.js?v=75';
import { renderLatex, renderInlineTex, renderRichMath, formatNumberTex } from '../math-render.js?v=75';
import { canUnlockMissionSolve } from '../data/glossary.js';
import {
  registerLabMissions,
  recordMissionComplete,
  markMissionAssisted,
  clearMissionAssisted,
  isMissionAssisted,
} from '../../share/sim-gamification.js?v=13';

const STORAGE_KEY = 'stellar_lab_progress_v1';
const DRILL_STATS_KEY = 'stellar_lab_drill_stats_v1';

const LEVEL_NAMES = Object.freeze({
  all: 'ทั้งหมด (18 ข้อ)',
  ipst: 'แนวคิดหลัก',
  camp1: 'ฝึกคำนวณ',
  tao: 'ท้าทาย',
});

function loadJson(key) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function saveJson(key, data) {
  try {
    window.localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function createTrainerUI({ getState, onApplyPreset }) {
  const uiState = {
    subView: 'lessons', // 'lessons' | 'problems' | 'drill'
    levelFilter: 'all',
    drillTier: 'ipst',
    drillSeed: 202612,
    drillProblem: null,
    drillShowHint: false,
    drillShowSolution: false,
    drillFeedback: '',
    progress: loadJson(STORAGE_KEY),
    drillStats: loadJson(DRILL_STATS_KEY),
    revealedHints: {},
    problemAttempts: {},
    drillAttempts: 0,
  };

  const els = {
    lessonsTab: document.getElementById('trainerLessonsTab'),
    problemsTab: document.getElementById('trainerProblemsTab'),
    drillTab: document.getElementById('trainerDrillTab'),
    filterBtns: [...document.querySelectorAll('.trainer-level-btn[data-tlevel]')],
    progressPill: document.getElementById('trainerProgressPill'),
    resetBtn: document.getElementById('trainerResetBtn'),
    lessonsWrap: document.getElementById('trainerLessonsWrap'),
    problemsWrap: document.getElementById('trainerProblemsWrap'),
    drillWrap: document.getElementById('trainerDrillWrap'),
  };

  function updateProgressBadge() {
    const solvedCount = PROBLEMS.filter((p) => uiState.progress[p.id]?.solved).length;
    if (els.progressPill) {
      renderInlineTex(els.progressPill, String.raw`\text{ภารกิจสำเร็จ}\ ${solvedCount}\ /\ ${PROBLEMS.length}\ \text{ข้อ}`);
    }
    const sbProg = document.getElementById('spLearnProgressOut');
    if (sbProg) sbProg.textContent = `${solvedCount} / ${PROBLEMS.length} ข้อ`;
  }

  function renderLessons() {
    if (!els.lessonsWrap) return;
    els.lessonsWrap.replaceChildren();

    const list = uiState.levelFilter === 'all'
      ? STUDY_LESSONS
      : STUDY_LESSONS.filter((l) => l.level === uiState.levelFilter);

    for (const lesson of list) {
      const card = document.createElement('article');
      card.className = 'lab-card lesson-card';

      const header = document.createElement('div');
      header.className = 'panel-heading';
      const title = document.createElement('h3');
      title.className = 'lab-card-title';
      renderRichMath(title, lesson.titleTh);
      const lvlBadge = document.createElement('span');
      lvlBadge.className = 'badge';
      lvlBadge.textContent = LEVEL_NAMES[lesson.level] ?? lesson.level;
      header.append(title, lvlBadge);

      const sub = document.createElement('p');
      sub.className = 'lab-card-desc';
      renderRichMath(sub, lesson.subtitleTh);

      const summary = document.createElement('p');
      summary.className = 'lesson-summary';
      renderRichMath(summary, lesson.summaryTh);

      const derivWrap = document.createElement('div');
      derivWrap.className = 'slider-group';
      for (const der of lesson.derivations) {
        const box = document.createElement('div');
        box.className = 'formula-card';
        const lbl = document.createElement('div');
        lbl.className = 'formula-title';
        renderRichMath(lbl, der.labelTh);
        const math = document.createElement('div');
        math.className = 'formula-math';
        renderLatex(math, der.tex, true);
        box.append(lbl, math);
        derivWrap.appendChild(box);
      }

      const trapBox = document.createElement('div');
      trapBox.className = 'trap-box';
      const trapTitle = document.createElement('strong');
      trapTitle.textContent = 'จุดหลอกที่พบบ่อยในข้อสอบ:';
      const trapList = document.createElement('ul');
      for (const trap of lesson.examTraps) {
        const li = document.createElement('li');
        renderRichMath(li, trap);
        trapList.appendChild(li);
      }
      trapBox.append(trapTitle, trapList);

      const btnRow = document.createElement('div');
      btnRow.className = 'reset-row';
      const presetBtn = document.createElement('button');
      presetBtn.type = 'button';
      presetBtn.className = 'icon-btn';
      presetBtn.setAttribute('data-preset-id', lesson.id);
      renderRichMath(presetBtn, lesson.labPreset.labelTh);
      presetBtn.addEventListener('click', () => onApplyPreset(lesson.labPreset));
      btnRow.appendChild(presetBtn);

      card.append(header, sub, summary, derivWrap, trapBox, btnRow);
      els.lessonsWrap.appendChild(card);
    }
  }

  function renderProblems() {
    if (!els.problemsWrap) return;
    els.problemsWrap.replaceChildren();

    const list = uiState.levelFilter === 'all'
      ? PROBLEMS
      : PROBLEMS.filter((p) => p.level === uiState.levelFilter);

    for (const prob of list) {
      const saved = uiState.progress[prob.id] ?? null;
      const card = document.createElement('article');
      card.className = 'lab-card problem-card';
      card.setAttribute('data-problem-id', prob.id);

      const header = document.createElement('div');
      header.className = 'panel-heading';
      const title = document.createElement('h3');
      title.className = 'lab-card-title';
      renderRichMath(title, prob.titleTh);
      const statusBadge = document.createElement('span');
      statusBadge.className = 'badge';
      statusBadge.textContent = saved?.solved ? '✓ ผ่านแล้ว' : LEVEL_NAMES[prob.level];
      header.append(title, statusBadge);

      const promptEl = document.createElement('div');
      promptEl.className = 'problem-prompt';
      renderRichMath(promptEl, prob.promptTh);

      card.append(header, promptEl);

      // Interactive input area (MCQ vs Numeric/Multipart)
      const partInputs = [];
      let selectedMcq = saved?.selectedMcq ?? null;

      if (prob.type === 'mcq') {
        const optWrap = document.createElement('div');
        optWrap.className = 'mcq-list';
        for (const opt of prob.options) {
          const label = document.createElement('label');
          label.className = 'mcq-option';
          const radio = document.createElement('input');
          radio.type = 'radio';
          radio.name = `prob-${prob.id}`;
          radio.value = opt.id;
          if (selectedMcq === opt.id) radio.checked = true;
          radio.addEventListener('change', () => {
            selectedMcq = opt.id;
          });
          const textSpan = document.createElement('span');
          renderRichMath(textSpan, `(${opt.id.toUpperCase()}) ${opt.labelTh}`);
          label.append(radio, textSpan);
          optWrap.appendChild(label);
        }
        card.appendChild(optWrap);
      } else {
        const partsWrap = document.createElement('div');
        partsWrap.className = 'field-grid';
        for (const part of prob.parts) {
          const lbl = document.createElement('label');
          lbl.className = 'field-label';
          const lblTitle = document.createElement('span');
          renderRichMath(lblTitle, part.labelTh);
          const input = document.createElement('input');
          input.type = 'text';
          input.className = 'field-input';
          input.placeholder = 'เช่น 2.05e4 หรือ 251.2';
          input.setAttribute('data-part-id', part.id);
          if (saved?.partValues?.[part.id] !== undefined) {
            input.value = String(saved.partValues[part.id]);
          }
          lbl.append(lblTitle, input);
          partsWrap.appendChild(lbl);
          partInputs.push({ part, input });
        }
        card.appendChild(partsWrap);
      }

      // Action buttons & reveal boxes
      const hintBox = document.createElement('div');
      hintBox.className = 'hint-box';
      hintBox.hidden = true;

      const feedbackBox = document.createElement('div');
      feedbackBox.className = 'problem-feedback';
      feedbackBox.setAttribute('aria-live', 'polite');
      if (saved?.lastFeedback) {
        renderRichMath(feedbackBox, saved.lastFeedback);
      }

      const solutionBox = document.createElement('div');
      solutionBox.className = 'solution-box';
      solutionBox.hidden = !saved?.solved;
      if (saved?.solved) {
        renderSolutionInto(solutionBox, prob);
      }

      const actions = document.createElement('div');
      actions.className = 'lab-subbar-group';

      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.className = 'icon-btn check-answer-btn';
      checkBtn.textContent = 'ตรวจคำตอบ';

      const hintBtn = document.createElement('button');
      hintBtn.type = 'button';
      hintBtn.className = 'chip-toggle';
      hintBtn.textContent = `ขอคำใบ้ (0/${prob.hints.length})`;

      const solBtn = document.createElement('button');
      solBtn.type = 'button';
      solBtn.className = 'chip-toggle';
      solBtn.textContent = 'เฉลยละเอียด';
      const syncProbSolLock = () => {
        const unlocked = Boolean(saved?.solved) || canUnlockMissionSolve({
          attempts: uiState.problemAttempts[prob.id] ?? 0,
          hintViewed: (uiState.revealedHints[prob.id] ?? 0) > 0,
        });
        solBtn.disabled = !unlocked;
        solBtn.title = unlocked ? 'ดูเฉลยละเอียด' : 'ลองตรวจคำตอบอย่างน้อย 1 ครั้ง หรือขอคำใบ้ก่อน';
      };
      syncProbSolLock();

      const presetBtn = document.createElement('button');
      presetBtn.type = 'button';
      presetBtn.className = 'chip-toggle';
      presetBtn.textContent = 'ทดลองบนกราฟ';
      presetBtn.addEventListener('click', () => onApplyPreset(prob.labPreset));

      hintBtn.addEventListener('click', () => {
        const curIdx = uiState.revealedHints[prob.id] ?? 0;
        const nextIdx = Math.min(prob.hints.length, curIdx + 1);
        uiState.revealedHints[prob.id] = nextIdx;
        hintBtn.textContent = `ขอคำใบ้ (${nextIdx}/${prob.hints.length})`;
        hintBox.hidden = false;
        hintBox.replaceChildren();
        for (let i = 0; i < nextIdx; i += 1) {
          const p = document.createElement('div');
          renderRichMath(p, `คำใบ้ ${i + 1}: ${prob.hints[i]}`);
          hintBox.appendChild(p);
        }
        syncProbSolLock();
      });

      solBtn.addEventListener('click', () => {
        if (solBtn.disabled) return;
        const willShow = solutionBox.hidden;
        if (willShow && !saved?.solved) {
          markMissionAssisted('stellar-properties', prob.id);
        }
        solutionBox.hidden = !solutionBox.hidden;
        if (!solutionBox.hidden && solutionBox.childElementCount === 0) {
          renderSolutionInto(solutionBox, prob);
        }
      });

      checkBtn.addEventListener('click', () => {
        uiState.problemAttempts[prob.id] = (uiState.problemAttempts[prob.id] ?? 0) + 1;
        syncProbSolLock();
        let solved = false;
        let lastFeedback = '';

        if (prob.type === 'mcq') {
          if (!selectedMcq) {
            renderRichMath(feedbackBox, 'กรุณาเลือกคำตอบก่อนกดตรวจครับ');
            return;
          }
          solved = selectedMcq === prob.answer;
          lastFeedback = solved
            ? 'ถูกต้อง! แนวคิดแม่นยำครับ'
            : 'ยังไม่ถูกต้อง ลองอ่านคำใบ้หรือทดลองปรับค่าบนกราฟดูอีกครั้ง';
          uiState.progress[prob.id] = { solved, selectedMcq, lastFeedback };
        } else {
          const partValues = {};
          let passedParts = 0;
          const details = [];
          for (const { part, input } of partInputs) {
            partValues[part.id] = input.value;
            const parsed = parseNumericInput(input.value);
            if (!Number.isFinite(parsed)) {
              details.push(`${part.labelTh}: ยังไม่กรอกตัวเลข`);
              continue;
            }
            const res = gradeNumericAnswer(parsed, part.answer, part.tolerancePct ?? 2);
            if (res.correct) {
              passedParts += 1;
              details.push(`${part.labelTh}: ถูก (คลาดเคลื่อน $${res.relErrorPct.toFixed(2)}\\%$)`);
            } else {
              details.push(`${part.labelTh}: คลาดเคลื่อน $${res.relErrorPct.toFixed(2)}\\%$ (เกณฑ์ $\\pm${part.tolerancePct ?? 2}\\%$)`);
            }
          }
          solved = passedParts === partInputs.length;
          lastFeedback = `ได้ ${passedParts}/${partInputs.length} ข้อย่อย — ${details.join(' | ')}`;
          uiState.progress[prob.id] = { solved, partValues, lastFeedback };
        }

        saveJson(STORAGE_KEY, uiState.progress);
        if (solved) {
          recordMissionComplete('stellar-properties', prob.id, {
            solvedBySelf: !isMissionAssisted('stellar-properties', prob.id),
          });
        }
        statusBadge.textContent = solved ? '✓ ผ่านแล้ว' : LEVEL_NAMES[prob.level];
        renderRichMath(feedbackBox, lastFeedback);
        if (solved) {
          solutionBox.hidden = false;
          if (solutionBox.childElementCount === 0) renderSolutionInto(solutionBox, prob);
        }
        updateProgressBadge();
      });

      actions.append(checkBtn, hintBtn, solBtn, presetBtn);
      card.append(actions, hintBox, feedbackBox, solutionBox);
      els.problemsWrap.appendChild(card);
    }
  }

  function renderSolutionInto(container, prob) {
    container.replaceChildren();
    const rubTitle = document.createElement('strong');
    rubTitle.textContent = 'เกณฑ์คะแนนย่อย (Partial-Credit Rubric) & เฉลย:';
    container.appendChild(rubTitle);

    const rubUl = document.createElement('ul');
    rubUl.className = 'rubric-list';
    for (const r of prob.rubric) {
      const li = document.createElement('li');
      renderRichMath(li, `[+${r.points} คะแนน] ${r.stepTh}`);
      rubUl.appendChild(li);
    }
    container.appendChild(rubUl);

    for (const step of prob.solutionSteps) {
      const p = document.createElement('div');
      p.className = 'solution-step';
      renderRichMath(p, step);
      container.appendChild(p);
    }

    if (prob.type !== 'mcq') {
      const ansLine = document.createElement('div');
      ansLine.className = 'solution-step';
      const formattedParts = prob.parts.map((pt) => `$${formatNumberTex(pt.answer, pt.unitTex, 4)}$`);
      renderRichMath(ansLine, `คำตอบมาตรฐานจากเครื่องคำนวณ: ${formattedParts.join(' , ')}`);
      container.appendChild(ansLine);
    }
  }

  function renderDrill() {
    if (!els.drillWrap) return;
    if (!uiState.drillProblem) {
      uiState.drillProblem = generateDrillProblem(uiState.drillTier, uiState.drillSeed);
    }
    const prob = uiState.drillProblem;
    els.drillWrap.replaceChildren();

    const card = document.createElement('article');
    card.className = 'lab-card problem-card';

    // Tier selector bar (4 tiers: พื้นฐาน, ระดับประยุกต์, ระดับประยุกต์, TAO)
    const tierRow = document.createElement('div');
    tierRow.className = 'lab-subbar-group';
    for (const tier of DRILL_TIERS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-toggle drill-tier-btn';
      btn.setAttribute('data-drill-tier', tier.id);
      btn.setAttribute('aria-pressed', String(uiState.drillTier === tier.id));
      btn.textContent = tier.labelTh;
      btn.addEventListener('click', () => {
        uiState.drillTier = tier.id;
        uiState.drillSeed += 97;
        uiState.drillProblem = generateDrillProblem(uiState.drillTier, uiState.drillSeed);
        uiState.drillShowHint = false;
        uiState.drillShowSolution = false;
        uiState.drillFeedback = '';
        renderDrill();
      });
      tierRow.appendChild(btn);
    }

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.id = 'drillNextBtn';
    nextBtn.className = 'icon-btn';
    nextBtn.textContent = 'สุ่มโจทย์ใหม่';
    nextBtn.addEventListener('click', () => {
      uiState.drillSeed = (uiState.drillSeed * 1664525 + 1013904223) >>> 0;
      uiState.drillProblem = generateDrillProblem(uiState.drillTier, uiState.drillSeed);
      uiState.drillShowHint = false;
      uiState.drillShowSolution = false;
      uiState.drillFeedback = '';
      renderDrill();
    });
    tierRow.appendChild(nextBtn);

    const header = document.createElement('div');
    header.className = 'panel-heading';
    const title = document.createElement('h3');
    title.className = 'lab-card-title';
    title.textContent = `ฝึกโจทย์แบบสุ่มตัวเลข • ${prob.topicTh}`;
    const tierBadge = document.createElement('span');
    tierBadge.className = 'badge';
    tierBadge.textContent = DRILL_TIERS.find((t) => t.id === prob.tier)?.labelTh ?? prob.tier;
    header.append(title, tierBadge);

    const promptEl = document.createElement('div');
    promptEl.className = 'problem-prompt';
    renderRichMath(promptEl, prob.promptTh);

    const inputRow = document.createElement('div');
    inputRow.className = 'field-grid';
    const lbl = document.createElement('label');
    lbl.className = 'field-label';
    const lblSpan = document.createElement('span');
    renderRichMath(lblSpan, prob.unitTex ? `คำตอบ ($${prob.unitTex}$)` : 'คำตอบ (อัตราส่วน)');
    const input = document.createElement('input');
    input.type = 'text';
    input.id = 'drillAnswerInput';
    input.name = 'drillAnswerInput';
    input.className = 'field-input';
    input.placeholder = 'กรอกคำตอบ เช่น 502.0 หรือ 2.05e4';
    lbl.append(lblSpan, input);

    const actionWrap = document.createElement('div');
    actionWrap.className = 'lab-subbar-group';
    actionWrap.style.alignSelf = 'end';

    const checkBtn = document.createElement('button');
    checkBtn.type = 'button';
    checkBtn.id = 'drillCheckBtn';
    checkBtn.className = 'icon-btn';
    checkBtn.textContent = 'ตรวจคำตอบ';

    const hintBtn = document.createElement('button');
    hintBtn.type = 'button';
    hintBtn.id = 'drillHintBtn';
    hintBtn.className = 'chip-toggle';
    hintBtn.setAttribute('aria-pressed', String(uiState.drillShowHint));
    hintBtn.textContent = 'ขอคำใบ้ (Hint)';

    const solBtn = document.createElement('button');
    solBtn.type = 'button';
    solBtn.id = 'drillSolutionBtn';
    solBtn.className = 'chip-toggle';
    solBtn.setAttribute('aria-pressed', String(uiState.drillShowSolution));
    solBtn.textContent = 'ดูเฉลยทีละขั้น';
    const syncDrillSolLock = () => {
      const unlocked = canUnlockMissionSolve({ attempts: uiState.drillAttempts, hintViewed: uiState.drillShowHint });
      solBtn.disabled = !unlocked;
      solBtn.title = unlocked ? 'ดูเฉลยทีละขั้น' : 'ลองตรวจคำตอบอย่างน้อย 1 ครั้ง หรือขอคำใบ้ก่อน';
    };
    syncDrillSolLock();

    actionWrap.append(checkBtn, hintBtn, solBtn);
    inputRow.append(lbl, actionWrap);

    const hintBox = document.createElement('div');
    hintBox.className = 'hint-box';
    hintBox.hidden = !uiState.drillShowHint;
    if (uiState.drillShowHint) {
      const hintLine = document.createElement('div');
      renderRichMath(hintLine, `คำใบ้: ${prob.hintTh}`);
      hintBox.appendChild(hintLine);
    }

    const feedbackBox = document.createElement('div');
    feedbackBox.id = 'drillFeedbackBox';
    feedbackBox.className = 'problem-feedback';
    feedbackBox.setAttribute('aria-live', 'polite');
    if (uiState.drillFeedback) renderRichMath(feedbackBox, uiState.drillFeedback);

    const solBox = document.createElement('div');
    solBox.className = 'solution-box';
    solBox.hidden = !uiState.drillShowSolution;
    if (uiState.drillShowSolution) {
      for (const s of prob.solutionSteps) {
        const p = document.createElement('div');
        p.className = 'solution-step';
        renderRichMath(p, s);
        solBox.appendChild(p);
      }
    }

    // Per-topic stats summary bar
    const statsRow = document.createElement('div');
    statsRow.id = 'drillStatsRow';
    statsRow.className = 'drill-stats-row';
    const statEntries = Object.entries(uiState.drillStats).filter(
      ([, st]) => st && typeof st === 'object' && typeof st.topicTh === 'string' && Number.isFinite(st.attempts) && Number.isFinite(st.correct),
    );
    if (statEntries.length === 0) {
      statsRow.textContent = 'สถิติรายหัวข้อ: ยังไม่มีประวัติการทำแบบฝึกหัด (บันทึกลง LocalStorage อัตโนมัติ)';
    } else {
      for (const [, st] of statEntries) {
        const chip = document.createElement('span');
        chip.className = 'badge';
        chip.textContent = `${st.topicTh}: ${st.correct}/${st.attempts}`;
        statsRow.appendChild(chip);
      }
    }

    hintBtn.addEventListener('click', () => {
      uiState.drillShowHint = !uiState.drillShowHint;
      hintBtn.setAttribute('aria-pressed', String(uiState.drillShowHint));
      hintBox.hidden = !uiState.drillShowHint;
      if (uiState.drillShowHint && hintBox.childElementCount === 0) {
        const hintLine = document.createElement('div');
        renderRichMath(hintLine, `คำใบ้: ${prob.hintTh}`);
        hintBox.appendChild(hintLine);
      }
      syncDrillSolLock();
    });

    solBtn.addEventListener('click', () => {
      if (solBtn.disabled) return;
      uiState.drillShowSolution = !uiState.drillShowSolution;
      solBtn.setAttribute('aria-pressed', String(uiState.drillShowSolution));
      solBox.hidden = !uiState.drillShowSolution;
      if (uiState.drillShowSolution && solBox.childElementCount === 0) {
        for (const s of prob.solutionSteps) {
          const p = document.createElement('div');
          p.className = 'solution-step';
          renderRichMath(p, s);
          solBox.appendChild(p);
        }
      }
    });

    checkBtn.addEventListener('click', () => {
      uiState.drillAttempts += 1;
      syncDrillSolLock();
      const parsed = parseNumericInput(input.value);
      if (!Number.isFinite(parsed)) {
        uiState.drillFeedback = 'กรุณากรอกตัวเลขที่ถูกต้อง (รองรับสัญกรณ์วิทยาศาสตร์ เช่น 2.05e4)';
        renderRichMath(feedbackBox, uiState.drillFeedback);
        return;
      }
      const res = gradeNumericAnswer(parsed, prob.answer, prob.tolerancePct);
      const rawPrev = uiState.drillStats[prob.topicId];
      const prev = (rawPrev && typeof rawPrev === 'object' && typeof rawPrev.topicTh === 'string' && Number.isFinite(rawPrev.attempts) && Number.isFinite(rawPrev.correct))
        ? rawPrev
        : { topicTh: prob.topicTh, attempts: 0, correct: 0 };
      prev.attempts += 1;
      if (res.correct) prev.correct += 1;
      uiState.drillStats[prob.topicId] = prev;
      saveJson(DRILL_STATS_KEY, uiState.drillStats);

      uiState.drillFeedback = res.correct
        ? `ถูกต้อง! (คลาดเคลื่อน $${res.relErrorPct.toFixed(2)}\\%$ — ผ่านเกณฑ์ $\\pm ${prob.tolerancePct}\\%$)`
        : `ยังไม่ถูกต้อง (คลาดเคลื่อน $${res.relErrorPct.toFixed(2)}\\%$ — คำตอบมาตรฐานคือ $${formatNumberTex(prob.answer, prob.unitTex, 4)}$)`;
      uiState.drillShowSolution = true;
      renderDrill();
    });

    card.append(tierRow, header, promptEl, inputRow, hintBox, feedbackBox, solBox, statsRow);
    els.drillWrap.appendChild(card);
  }

  function render() {
    els.lessonsTab?.setAttribute('aria-pressed', String(uiState.subView === 'lessons'));
    els.problemsTab?.setAttribute('aria-pressed', String(uiState.subView === 'problems'));
    els.drillTab?.setAttribute('aria-pressed', String(uiState.subView === 'drill'));
    for (const btn of els.filterBtns) {
      btn.setAttribute('aria-pressed', String(btn.dataset.tlevel === uiState.levelFilter));
    }
    if (els.lessonsWrap) els.lessonsWrap.hidden = uiState.subView !== 'lessons';
    if (els.problemsWrap) els.problemsWrap.hidden = uiState.subView !== 'problems';
    if (els.drillWrap) els.drillWrap.hidden = uiState.subView !== 'drill';

    updateProgressBadge();
    renderLessons();
    renderProblems();
    renderDrill();
  }

  function bindEvents() {
    els.lessonsTab?.addEventListener('click', () => {
      uiState.subView = 'lessons';
      render();
    });
    els.problemsTab?.addEventListener('click', () => {
      uiState.subView = 'problems';
      render();
    });
    els.drillTab?.addEventListener('click', () => {
      uiState.subView = 'drill';
      render();
    });
    for (const btn of els.filterBtns) {
      btn.addEventListener('click', () => {
        uiState.levelFilter = btn.dataset.tlevel;
        render();
      });
    }
    els.resetBtn?.addEventListener('click', () => {
      clearMissionAssisted('stellar-properties');
      uiState.progress = {};
      uiState.drillStats = {};
      uiState.revealedHints = {};
      uiState.problemAttempts = {};
      uiState.drillAttempts = 0;
      saveJson(STORAGE_KEY, {});
      saveJson(DRILL_STATS_KEY, {});
      render();
    });
  }

  // Open access: default to showing all lessons/problems cleanly without locking
  uiState.levelFilter = 'all';
  registerLabMissions('stellar-properties', PROBLEMS.length);
  bindEvents();

  return {
    render,
    syncLevelFilter() {
      // No-op in open-access mode; all topics are freely browsable
    },
  };
}
