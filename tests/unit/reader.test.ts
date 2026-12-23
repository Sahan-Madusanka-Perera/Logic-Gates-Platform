import { describe, expect, it } from 'vitest';
import { parseExpression, toText, tryParse } from '@/lib/logic/expression';
import { type Problem, problemText, readProblem } from '@/lib/logic/reader';

const read = (src: string): Problem => {
  const r = readProblem(src);
  if (!r.ok) throw new Error(`${src}: ${r.message}`);
  return r.problem;
};
const asText = (src: string) => {
  const p = read(src);
  return p.kind === 'prove' ? `${toText(p.left)} = ${toText(p.right)}` : p.kind === 'simplify' ? toText(p.expr) : 'cells';
};

describe('words around the question', () => {
  it.each([
    ['F = (A+B)(A+C) simplify', '(A + B).(A + C)'],
    ['A + AB, simplify this', 'A + A.B'],
    ['Using Boolean algebra, prove (A+B)(A+C) = A+BC', '(A + B).(A + C) = A + B.C'],
    ['Using laws: simplify AB + AB', 'A.B + A.B'],
  ])('%s', (src, expected) => {
    expect(asText(src)).toBe(expected);
  });
});

describe('gate words and symbols students type', () => {
  it.each([
    ['A NAND B', "(A.B)'"],
    ['A nor B', "(A + B)'"],
    ['A Xnor B', "(A ⊕ B)'"],
    ['a and b or not c', "a.b + c'"],
    ['not(A.B)', "(A.B)'"],
    ['NAND(A, B, C)', "(A.B.C)'"],
    ['A ⊙ B', "(A ⊕ B)'"],
    ['A&&B||!C', "A.B + C'"],
    ['{A+B}[C]', '(A + B).C'],
    ['A‘B', "A'.B"],
    ['Ā.B', "A'.B"],
    ['A\u0305B', "A'.B"],
    ['A₁ + B₂', 'A1 + B2'],
    ['A×B', 'A.B'],
  ])('%s', (src, expected) => {
    expect(toText(parseExpression(src))).toBe(expected);
  });

  it('keeps four variables that happen to spell a gate name, and says so', () => {
    const p = read('BAND');
    expect(p.kind === 'simplify' && toText(p.expr)).toBe('B.A.N.D');
    expect(p.notes.join()).toContain('put spaces around it');
  });

  it('reads a NAND chain from left to right, and says so', () => {
    expect(asText('A NAND B NAND C')).toBe("((A.B)'.C)'");
    expect(read('A NAND B NAND C').notes.join()).toContain('left to right');
  });

  it.each(['A-B', '2A', 'A,B', 'A++B', '(A+B', 'À', 'A NAND', 'NAND(A)'])('rejects %s with a reason', (src) => {
    const r = tryParse(src);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.message.length).toBeGreaterThan(12);
  });
});

describe('whole questions', () => {
  it.each([
    ["Prove that A + A'B = A + B", "A + A'.B = A + B"],
    ["Simplify AB + AB' using Boolean laws.", "A.B + A.B'"],
    ['F = AB + C;', 'A.B + C'],
    ["Y = (A + B)'", "(A + B)'"],
    ['Output = A.B', 'A.B'],
    ['A = A + AB', 'A = A + A.B'],
    ['F = 1', '1'],
    ['A x B', 'A.B'],
    ["A + a'B", "A + A'.B"],
  ])('%s', (src, expected) => {
    expect(asText(src)).toBe(expected);
  });

  it.each([
    ['F(A,B,C) = Σm(0,1,3)', [1, 1, 0, 1, 0, 0, 0, 0]],
    ['F(ABC) = ∑(0, 1, 3)', [1, 1, 0, 1, 0, 0, 0, 0]],
    ['sum m(1,2,4,7)', [0, 1, 1, 0, 1, 0, 0, 1]],
    ['ΠM(1, 2)', [1, 0, 0, 1]],
    ['m1 + m3', [0, 1, 0, 1]],
    ['M0.M2', [0, 1, 0, 1]],
    ['0110 1001', [0, 1, 1, 0, 1, 0, 0, 1]],
    ['1x01', [1, null, 0, 1]],
    ['F(A,B) = Σm(0, 3) + d(1)', [1, null, 0, 1]],
  ])('%s', (src, outputs) => {
    const p = read(src);
    expect(p.kind !== 'prove' && p.outputs).toEqual(outputs);
  });

  it('uses the order of the inputs given in the question', () => {
    const p = read('F(C, A) = Σm(1)');
    expect(p.variables).toEqual(['C', 'A']);
    expect(p.kind === 'simplify' && toText(p.expr)).toBe("C'.A");
  });

  it.each(['', 'A =', '= A', 'AB = C = D', 'F(A,B) = Σm(5)', 'F(A,B) = C', 'Σm()', 'Σm(1) + d(1)', 'hello world', 'AB + CD + EF + GH'])('explains what is wrong with "%s"', (src) => {
    const r = readProblem(src);
    expect(r.ok).toBe(false);
  });

  it('writes a problem as text that reads back the same', () => {
    for (const src of ["A.B + A'.C", 'F(A,B,C) = Σm(1,2) + d(3)', 'ΠM(0,1,2,3)', "A.B = (A' + B')'", '01101001', 'F(C,A) = Σm(1)']) {
      const p = read(src);
      const again = read(problemText(p));
      expect(again.kind).toBe(p.kind);
      expect(again.variables).toEqual(p.variables);
      if (p.kind !== 'prove' && again.kind !== 'prove') expect(again.outputs).toEqual(p.outputs);
    }
  });
});
