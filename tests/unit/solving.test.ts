import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { equivalent, evaluateExpr, type Expr, outputsOf, parseExpression, toText, variablesOf } from '@/lib/logic/expression';
import { cellIndex, checkGroup } from '@/lib/logic/kmap';
import { solveKMap } from '@/lib/logic/kmapSolve';
import { isTwoLevelForm, prove, solveSimplification, type SolveStep, waysToSolve } from '@/lib/logic/lawSolver';
import { tutorWays } from '@/lib/solver/worker';
import { canonicalKey, checkStep } from '@/lib/logic/laws';
import { minimalPOS, minimalSOP } from '@/lib/logic/minimize';
import { xorForm, alsoCalled, explainGroup, explainStep, introduceMap, planFor } from '@/lib/logic/tutor';
import type { Bit } from '@/lib/logic/types';
import { universalForm } from '@/lib/logic/universal';

const P = parseExpression;

/** Every line follows from the one before by the law it names, as the student checker sees it. */
function expectLines(start: Expr, steps: SolveStep[]) {
  let prev = start;
  for (const s of steps) {
    expect(equivalent(prev, s.expr).equivalent, `${toText(prev)} → ${toText(s.expr)}`).toBe(true);
    if (canonicalKey(prev) !== canonicalKey(s.expr)) expect(checkStep(prev, s.expr, s.law), `${toText(prev)} → ${toText(s.expr)} (${s.law})`).toEqual({ ok: true });
    const said = explainStep(s);
    expect(said.what.length).toBeGreaterThan(5);
    expect(said.why.length).toBeGreaterThan(10);
    prev = s.expr;
  }
  return prev;
}

const NAMES = ['A', 'B', 'C', 'D'];
const exprOf = (n: number): fc.Arbitrary<Expr> =>
  fc.letrec<{ e: Expr }>((tie) => ({
    e: fc.oneof(
      { maxDepth: 3, withCrossShrink: true },
      fc.constantFrom(...NAMES.slice(0, n)).map((name): Expr => ({ type: 'var', name })),
      tie('e').map((operand): Expr => ({ type: 'not', operand })),
      fc.tuple(fc.constantFrom('and' as const, 'or' as const), fc.array(tie('e'), { minLength: 2, maxLength: 3 })).map(([type, operands]): Expr => ({ type, operands })),
      fc.tuple(tie('e'), tie('e')).map((operands): Expr => ({ type: 'xor', operands })),
    ),
  })).e;

describe('proofs', () => {
  it.each([
    ["A + A'B", 'A + B'],
    ['(A+B)(A+C)', 'A + BC'],
    ["AB + A'C + BC", "AB + A'C"],
    ["(A⊕B)'", "AB + A'B'"],
    ['A NAND B NAND (C NAND C)', "(AB)'.C'  + AB + C "],
    ["A'B' + A'B + AB'", "(AB)'"],
    ['A', 'A + AB'],
    ['AB + BC + CA', '(A+B)(B+C)(C+A)'],
    ["PQ'R + PQR' + PQR", 'P(Q + R)'],
    ["(X + Y')(Y + Z')(Z + X')", "XYZ + X'Y'Z'"],
  ])('%s = %s', (l, r) => {
    const left = P(l);
    const right = P(r);
    const proof = prove(left, right);
    if (!equivalent(left, right).equivalent) {
      expect(proof.equal).toBe(false);
      return;
    }
    expect(proof).toMatchObject({ equal: true, kind: 'direct' });
    if (!proof.equal || proof.kind !== 'direct') return;
    const [from, to] = proof.from === 'left' ? [left, right] : [right, left];
    expect(canonicalKey(expectLines(from, proof.steps))).toBe(canonicalKey(to));
  });

  it('lays out a six-term, four-variable proof in at most eight lines without nested brackets', () => {
    const left = P("w'x'yz + w'xyz + w'xyz' + wxy'z' + wxyz' + wxyz");
    const proof = prove(left, P("w'yz + wxz' + xy"));
    expect(proof).toMatchObject({ equal: true, kind: 'direct', from: 'left' });
    if (proof.equal && proof.kind === 'direct') {
      expectLines(left, proof.steps);
      expect(proof.steps.length).toBeLessThanOrEqual(8);
    }
  });

  it('gives a row where two different expressions disagree', () => {
    const p = prove(P('A + B'), P('A.B'));
    expect(p.equal).toBe(false);
    if (!p.equal) {
      expect(evaluateExpr(P('A + B'), p.counterexample)).toBe(p.left);
      expect(evaluateExpr(P('A.B'), p.counterexample)).toBe(p.right);
      expect(p.left).not.toBe(p.right);
    }
  });

  it('notices when only the order changed', () => {
    expect(prove(P('A + B.C'), P('C.B + A'))).toEqual({ equal: true, kind: 'same' });
  });

  it.each([
    ['A + AB', 'A', 4],
    ['A(A + B)', 'A', 4],
    ["A + A'B", 'A + B', 3],
    ["A(A' + B)", 'AB', 3],
    ["AB + A'C + BC", "AB + A'C", 8],
  ])('proves %s = %s without the Redundancy law', (l, r, lines) => {
    const proof = prove(P(l), P(r), { withoutRedundancy: true });
    expect(proof).toMatchObject({ equal: true, kind: 'direct' });
    if (!proof.equal || proof.kind !== 'direct') return;
    expect(proof.steps.some((s) => s.law === 'Redundancy law')).toBe(false);
    expectLines(proof.from === 'left' ? P(l) : P(r), proof.steps);
    expect(proof.steps.length).toBeLessThanOrEqual(lines);
  });

  it('proves random true statements', () => {
    fc.assert(
      fc.property(fc.integer({ min: 2, max: 3 }).chain(exprOf), fc.boolean(), (e, sop) => {
        const vars = variablesOf(e);
        const target = (sop ? minimalSOP : minimalPOS)(outputsOf(e, vars), vars);
        const proof = prove(e, target);
        expect(proof.equal).toBe(true);
        if (proof.equal && proof.kind === 'direct') expectLines(proof.from === 'left' ? e : target, proof.steps);
        if (proof.equal && proof.kind === 'meet') expect(canonicalKey(expectLines(e, proof.left))).toBe(canonicalKey(expectLines(target, proof.right)));
      }),
      { numRuns: 40 },
    );
  });
});

describe('several ways to one answer', () => {
  it.each(["AB + A'C + BC", '(A+B)(A+C)', "A(A'+B)", 'A⊕B⊕AB', "ABC + AB'C + ABC'", "((AB)'(CD)')'"])('%s', (src) => {
    const start = P(src);
    const ways = waysToSolve(start);
    expect(ways.length).toBeGreaterThan(1);
    expect(new Set(ways.map((w) => w.id)).size).toBe(ways.length);
    for (const w of ways) {
      expect(w.solution.complete).toBe(true);
      expectLines(start, w.solution.steps);
      if (w.id === 'basic-laws') expect(w.solution.steps.some((s) => s.law === 'Redundancy law')).toBe(false);
      expect(planFor(w.solution.steps)).not.toBe('');
    }
    expect(ways[0]?.solution.steps.length).toBe(Math.min(...ways.map((w) => w.solution.steps.length)));
  });

  it('ends at an SOP or a POS when asked', () => {
    for (const src of ["(A+B)(A'+C)(B+C)", "A(B+C)'", "AB + A'C"]) {
      for (const [target, outer] of [['sop', 'or'], ['pos', 'and']] as const) {
        const s = solveSimplification(P(src), { target });
        expect(s.complete).toBe(true);
        expect(isTwoLevelForm(s.steps[s.steps.length - 1]?.expr ?? P(src), outer)).toBe(true);
      }
    }
  });

  it('still simplifies the bars when the number of letters is already the lowest', () => {
    const s = solveSimplification(P("(A' + B')'"));
    expect(toText(s.steps[s.steps.length - 1]?.expr as Expr)).toBe('A.B');
  });

  it('gives other names for laws that books call differently', () => {
    expect(alsoCalled({ kind: 'swallow', law: 'Identity law' })).toContain('Null');
    expect(alsoCalled({ kind: 'contains', law: 'Redundancy law' })).toContain('Absorption');
  });
});

describe('K-map answers', () => {
  const outputs = (n: number) => fc.array(fc.constantFrom<Bit | null>(0, 1, 0, 1, 0, 1, null), { minLength: 2 ** n, maxLength: 2 ** n });

  it('every answer is right on every row that matters, uses only legal groups, and explains them', () => {
    fc.assert(
      fc.property(fc.integer({ min: 2, max: 4 }).chain((n) => outputs(n).map((v) => ({ n, v }))), fc.constantFrom('sop' as const, 'pos' as const), ({ n, v }, form) => {
        const vars = NAMES.slice(0, n);
        const kind: Bit = form === 'sop' ? 1 : 0;
        const s = solveKMap(vars, v, form);
        expect(s.answers.length).toBeGreaterThan(0);
        expect(introduceMap(s).length).toBeGreaterThan(10);
        for (const a of s.answers) {
          const got = outputsOf(a.expr, vars);
          v.forEach((want, i) => want !== null && expect(got[i]).toBe(want));
          const filled = v.map((x) => x ?? kind) as Bit[];
          for (const g of a.groups) {
            expect(checkGroup(s.layout, filled, g.cells, kind).valid).toBe(true);
            expect(g.cells.some((c) => v[cellIndex(s.layout, c)] === kind)).toBe(true);
            expect(explainGroup(g, form)).toContain(`A group of ${g.cells.length}`.replace(`A group of ${2 ** n}`, g.same.length ? `A group of ${2 ** n}` : 'whole map'));
          }
        }
        expect(new Set(s.answers.map((a) => a.groups.length)).size).toBe(1);
      }),
      { numRuns: 150 },
    );
  });

  it('finds both answers of a map with a choice', () => {
    const s = solveKMap(['A', 'B', 'C'], [0, 1, 1, 1, 1, 1, 1, 0], 'sop');
    expect(s.answers).toHaveLength(2);
    expect(s.answers[0]?.groups.every((g) => g.onlyHere.length === 0)).toBe(true);
  });

  it('joins the four corners', () => {
    const s = solveKMap(NAMES, Array.from({ length: 16 }, (_, i): Bit => ([0, 2, 8, 10].includes(i) ? 1 : 0)), 'sop');
    expect(toText(s.answers[0]?.expr as Expr)).toBe("B'.D'");
    expect(s.answers[0]?.groups[0]?.wraps).toBe(true);
  });

  it('uses don’t-cares only when they help', () => {
    const s = solveKMap(['A', 'B'], [1, null, 0, 0], 'sop');
    expect(toText(s.answers[0]?.expr as Expr)).toBe("A'");
    expect(toText(solveKMap(['A', 'B'], [1, 0, 0, null], 'sop').answers[0]?.expr as Expr)).toBe("A'.B'");
  });
});

describe('NAND-only and NOR-only forms', () => {
  it('keeps the function and uses one kind of gate', () => {
    fc.assert(
      fc.property(exprOf(3), (e) => {
        const vars = variablesOf(e);
        const out = outputsOf(e, vars);
        for (const [gate, form, inner] of [['NAND', minimalSOP(out, vars), 'and'], ['NOR', minimalPOS(out, vars), 'or']] as const) {
          const u = universalForm(form, gate);
          if (!u) continue;
          for (const line of [...u.lines, u.circuitExpr]) expect(equivalent(form, line).equivalent).toBe(true);
          // Every gate is a barred AND (or OR): no bare NOT, AND or OR is left.
          const only = (x: Expr): boolean => x.type === 'var' || (x.type === 'not' && x.operand.type === inner && x.operand.operands.every(only));
          expect(only(u.circuitExpr)).toBe(true);
        }
      }),
      { numRuns: 100 },
    );
  });
});

describe('the answer a tutor would show', () => {
  it('notices when the answer is really one XOR or XNOR gate', () => {
    const f = (src: string) => {
      const e = P(src);
      const x = xorForm(outputsOf(e, variablesOf(e)), variablesOf(e));
      return x && toText(x);
    };
    expect(f("A.B' + A'.B")).toBe('A ⊕ B');
    expect(f("A.B + A'.B'")).toBe('(A ⊕ B)\'');
    expect(f("A'.B'.C + A'.B.C' + A.B'.C' + A.B.C")).toBe('A ⊕ B ⊕ C');
    expect(f('A + B')).toBeNull();
  });

  it('prefers a short route to SOP over dozens of lines to a slightly shorter POS', () => {
    const start = P("((A + B)' + (C.D)')' + A'.B.(C + D')");
    const { ways, shorter } = tutorWays(start, 'fewest');
    const best = ways[0]?.solution;
    expect(best?.complete).toBe(true);
    expect(best?.steps.length).toBeLessThanOrEqual(12);
    expectLines(start, best?.steps ?? []);
    expect(shorter && toText(shorter)).toBe("(A + B).(C + D').(A' + D)");
  });

  it('keeps the form with the fewest letters when it is easy to reach', () => {
    const { ways, shorter } = tutorWays(P('A.C + A.D'), 'fewest');
    expect(toText(ways[0]?.solution.steps.at(-1)?.expr ?? P('0'))).toBe('A.(C + D)');
    expect(shorter).toBeNull();
  });
});
