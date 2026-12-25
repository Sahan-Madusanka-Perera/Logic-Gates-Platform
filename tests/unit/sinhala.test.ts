import { describe, expect, it } from 'vitest';
import { PRESET_CIRCUITS } from '@/content/circuits';
import { MODULE_IDS, MODULES } from '@/content/curriculum';
import { LAW_SHEET } from '@/content/lawSheet';
import { LESSONS } from '@/content/lessons';
import { lessonIn, textsOf } from '@/content/lessons/translate';
import { MISCONCEPTIONS } from '@/content/misconceptions';
import { PLAIN } from '@/content/plain';
import { LAW_SHEET_SI, MODULES_SI, PLAIN_SI, STAGE_SI } from '@/content/si/beginner';
import { LESSONS_SI } from '@/content/si/lessons';
import { MISTAKES_SI, PRESETS_SI } from '@/content/si/mistakes';
import { ParseError, parseExpression } from '@/lib/logic/expression';
import { LAW_SI } from '@/lib/logic/lawNames.si';
import { solveSimplification } from '@/lib/logic/lawSolver';
import { LAWS } from '@/lib/logic/laws';
import { readProblem } from '@/lib/logic/reader';
import { parseErrorSi } from '@/lib/logic/reader.si';
import { explainStep, planFor } from '@/lib/logic/tutor';

const sinhala = /[\u0D80-\u0DFF]/;
const expressions = (s: string) => [...s.matchAll(/\[\[(.+?)\]\]/g)].map((m) => m[1]).sort();

/** Translated: has Sinhala, and shows exactly the same expressions as the English. */
function same(si: string | undefined, en: string, where: string) {
  expect(si, where).toBeTruthy();
  expect(sinhala.test(si ?? '') || !/[a-z]{3}/.test(en.replace(/\[\[.+?\]\]/g, '')), `${where}: no Sinhala in "${si}"`).toBe(true);
  expect(expressions(si ?? ''), where).toEqual(expressions(en));
}

describe('Sinhala content', () => {
  it.each(MODULE_IDS)('covers every text of lesson %s, with the same expressions', (id) => {
    const lesson = LESSONS.find((l) => l.module === id);
    const si = LESSONS_SI[id];
    if (!lesson) throw new Error(id);
    same(si.intro, lesson.intro, `${id} intro`);
    expect(si.recap.length).toBe(lesson.recap.length);
    lesson.recap.forEach((r, i) => same(si.recap[i], r, `${id} recap ${i}`));
    expect(Object.keys(si.sections).sort()).toEqual(lesson.sections.map((s) => s.id).sort());
    for (const s of lesson.sections) {
      const texts = s.blocks.flatMap(textsOf);
      same(si.sections[s.id]?.title, s.title, `${id}/${s.id} title`);
      expect(si.sections[s.id]?.say.length, `${id}/${s.id}`).toBe(texts.length);
      texts.forEach((t, i) => same(si.sections[s.id]?.say[i], t, `${id}/${s.id} text ${i}`));
    }
    // Only words change: figures, quizzes and widgets are the same blocks in the same order.
    const shape = (l: typeof lesson) => l.sections.map((s) => s.blocks.map((b) => b.kind));
    expect(shape(lessonIn(lesson, 'si'))).toEqual(shape(lesson));
    expect(lessonIn(lesson, 'en')).toBe(lesson);
  });

  it('names every lesson, stage, law, mistake and ready-made circuit', () => {
    for (const m of MODULES) {
      same(MODULES_SI[m.id].title, m.title, m.id);
      same(MODULES_SI[m.id].tagline, m.tagline, m.id);
      same(PLAIN_SI[m.id].idea, PLAIN[m.id].idea, m.id);
      same(PLAIN_SI[m.id].before, PLAIN[m.id].before, m.id);
      expect(STAGE_SI[m.stage], m.stage).toMatch(sinhala);
    }
    for (const l of LAWS) expect(LAW_SI[l], l).toMatch(sinhala);
    for (const l of LAW_SHEET) {
      same(LAW_SHEET_SI[l.law]?.says, l.says, l.law);
      same(LAW_SHEET_SI[l.law]?.spot, l.spot, l.law);
    }
    for (const m of MISCONCEPTIONS) for (const k of ['title', 'wrong', 'plausible', 'problem', 'correct'] as const) same(MISTAKES_SI[m.id]?.[k], m[k], `${m.id} ${k}`);
    for (const p of PRESET_CIRCUITS) same(PRESETS_SI[p.id]?.title, p.title, p.id);
  });
});

describe('Sinhala messages', () => {
  it.each(['', 'A +', '+ A', '(A + B', 'A)', '()', "'", 'A - B', 'A / B', 'A + 2', 'A, B', 'NAND(A)', 'NAND(A, B), C', '¬', 'A é', 'A # B'])('explains a mistyped expression: "%s"', (text) => {
    let message = '';
    try {
      parseExpression(text);
    } catch (e) {
      if (e instanceof ParseError) message = e.message;
    }
    expect(message, 'the parser refuses it').not.toBe('');
    expect(parseErrorSi(message), message).toMatch(sinhala);
  });

  it.each([
    '',
    '= A',
    'A =',
    'A = B = C',
    'Σm(1, 99)',
    'Σm()',
    'F(A,B) = Σm(1, 9)',
    'Σm(1,2) + d(2)',
    'F(A,B) = 0110 1',
    'F(A,B) = A.C',
    'what is the answer please',
    'A + (B',
    'A + B = (C',
    'F(A,B,C,D,E,G,H) = A',
  ])('explains a question it cannot read: "%s"', (text) => {
    const en = readProblem(text);
    const si = readProblem(text, 'si');
    expect(si.ok).toBe(en.ok);
    if (!si.ok) expect(si.message, en.ok ? '' : en.message).toMatch(sinhala);
  });

  it.each(['F = A.B', '0110 1001', 'Σm(1,3)', 'a + A.b', 'A x B', 'ANSWER', 'A NAND B NAND C'])('gives its notes in Sinhala: "%s"', (text) => {
    const en = readProblem(text);
    const si = readProblem(text, 'si');
    if (!en.ok || !si.ok) return expect(si.ok).toBe(en.ok);
    expect(si.problem.notes.length).toBe(en.problem.notes.length);
    for (const n of si.problem.notes) expect(n).toMatch(sinhala);
  });

  it('explains every step of a solution in Sinhala', () => {
    const kinds = new Set<string>();
    for (const q of ["A''", 'A + A', "A.A'", "A + A'", 'A + 1', 'A.0', 'A + 0', 'A.1', 'A + A.B', "A + A'.B", "(A.B)'", "(A + B)'", "(A.B + C)'", 'A.(A + B)', "A.B + A.B'", "(A + B).(A + B')", 'A ⊕ B ⊕ A', "A.B + A'.C + B.C", "((A.B)'.C)' + A.C'", '(A + B).(A + C)', "NAND(A, NOR(B, C))", "A.B.C + A.B.C' + A.B'.C", "0'", "A ⊕ 1", 'XNOR(A, B)']) {
      const { steps } = solveSimplification(parseExpression(q));
      if (steps.length > 0) expect(planFor(steps, 'si'), q).toMatch(sinhala);
      for (const s of steps) {
        kinds.add(s.kind);
        const e = explainStep(s, 'si');
        expect(e.why, `${q} ${s.kind}`).toMatch(sinhala);
        expect(`${e.what} ${e.why}`, `${q} ${s.kind}`).not.toMatch(/undefined|\b(the|and|is|with)\b/);
      }
    }
    expect(kinds.size).toBeGreaterThan(8);
  });
});
