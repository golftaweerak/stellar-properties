import test from 'node:test';
import assert from 'node:assert/strict';

import { STUDY_LESSONS } from '../js/curriculum/lessons.js';
import {
  PROBLEMS,
  parseNumericInput,
  gradeNumericAnswer,
} from '../js/curriculum/problems.js';
import {
  DRILL_TIERS,
  generateDrillProblem,
} from '../js/curriculum/drill-generator.js';

test('Curriculum contains 9 structured Thai lessons (3 per level) with exam traps & presets', () => {
  assert.equal(STUDY_LESSONS.length, 9);
  for (const level of ['ipst', 'camp1', 'tao']) {
    const byLevel = STUDY_LESSONS.filter((l) => l.level === level);
    assert.equal(byLevel.length, 3, `Expected 3 lessons for ${level}`);
  }
  const ids = new Set();
  for (const lesson of STUDY_LESSONS) {
    assert.ok(!ids.has(lesson.id), `Duplicate lesson id: ${lesson.id}`);
    ids.add(lesson.id);
    assert.ok(lesson.derivations.length >= 1);
    assert.ok(lesson.examTraps.length >= 2);
    assert.ok(lesson.labPreset && lesson.labPreset.view);
  }
});

test('Problem bank has 18 unique problems (6 per level) with verified js/physics answers', () => {
  assert.equal(PROBLEMS.length, 18);
  const counts = { ipst: 0, camp1: 0, tao: 0 };
  const ids = new Set();

  for (const prob of PROBLEMS) {
    assert.ok(!ids.has(prob.id), `Duplicate problem id: ${prob.id}`);
    ids.add(prob.id);
    counts[prob.level] = (counts[prob.level] ?? 0) + 1;

    assert.ok(Array.isArray(prob.hints) && prob.hints.length >= 2, `${prob.id} needs >=2 hints`);
    assert.ok(Array.isArray(prob.rubric) && prob.rubric.length >= 1, `${prob.id} needs rubric`);
    assert.ok(Array.isArray(prob.solutionSteps) && prob.solutionSteps.length >= 1, `${prob.id} needs solutions`);

    if (prob.type === 'mcq') {
      assert.ok(Array.isArray(prob.options) && prob.options.length === 4);
      assert.ok(prob.options.some((o) => o.id === prob.answer));
    } else {
      assert.ok(Array.isArray(prob.parts) && prob.parts.length >= 1);
      for (const part of prob.parts) {
        assert.equal(typeof part.computeOfficialAnswer, 'function', `${prob.id}/${part.id} missing computeOfficialAnswer`);
        const computed = part.computeOfficialAnswer();
        assert.ok(Number.isFinite(computed), `${prob.id}/${part.id} computed answer not finite`);
        const relErr = Math.abs(computed - part.answer) / Math.max(1e-12, Math.abs(computed));
        assert.ok(
          relErr < 0.005,
          `${prob.id}/${part.id}: stored=${part.answer} vs physics=${computed} (relErr=${(relErr * 100).toFixed(3)}%)`,
        );
      }
    }
  }

  assert.deepEqual(counts, { ipst: 6, camp1: 6, tao: 6 });
});

test('Scientific notation numeric parser and ±2% tolerance grader', () => {
  assert.equal(parseNumericInput('251.19'), 251.19);
  assert.equal(parseNumericInput('-0.848'), -0.848);
  assert.equal(parseNumericInput('20,512'), 20512);
  assert.equal(parseNumericInput('2.05e4'), 20500);
  assert.equal(parseNumericInput('2.05E-3'), 0.00205);
  assert.equal(parseNumericInput('2.05 x 10^4'), 20500);
  assert.equal(parseNumericInput('2.05*10^-3'), 0.00205);
  assert.equal(parseNumericInput('2.05 × 10^{4}'), 20500);
  assert.ok(Number.isNaN(parseNumericInput('abc')));
  assert.ok(Number.isNaN(parseNumericInput('')));

  assert.equal(gradeNumericAnswer(101.9, 100, 2).correct, true);
  assert.equal(gradeNumericAnswer(98.1, 100, 2).correct, true);
  assert.equal(gradeNumericAnswer(102.5, 100, 2).correct, false);
  assert.equal(gradeNumericAnswer(-0.85, -0.848, 2).correct, true);
});

test('Parametric drill generator produces reproducible valid problems across all 4 tiers', () => {
  assert.deepEqual(
    DRILL_TIERS.map((t) => t.id),
    ['ipst', 'prep', 'camp12', 'tao'],
  );

  for (const tier of DRILL_TIERS) {
    for (let s = 1; s <= 5; s += 1) {
      const seed = 10000 + s * 7919;
      const p1 = generateDrillProblem(tier.id, seed);
      const p2 = generateDrillProblem(tier.id, seed);
      assert.equal(p1.tier, tier.id);
      assert.ok(Number.isFinite(p1.answer) && p1.answer > 0, `${tier.id} seed ${seed} bad answer ${p1.answer}`);
      assert.ok(p1.promptTh.length > 10 && p1.hintTh.length > 5 && p1.solutionSteps.length >= 1);
      assert.equal(p1.answer, p2.answer, 'Identical seed must reproduce identical answer');
      assert.equal(p1.promptTh, p2.promptTh);
    }
  }
});
