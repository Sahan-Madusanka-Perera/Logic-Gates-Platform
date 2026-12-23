import { type Expr, andE, exprKey, flatten, literalCount, notE, orE, v } from './expression';
import type { Bit } from './types';

/**
 * An implicant: `value` holds the fixed bits, `mask` has a 1 for every
 * eliminated variable. Bit k (from the left) corresponds to variables[k].
 */
export interface Implicant {
  value: number;
  mask: number;
  covers: number[];
}

function popcount(x: number): number {
  let n = 0;
  for (let y = x; y; y &= y - 1) n++;
  return n;
}

/** Prime implicants of the on-set, optionally using don't-care rows to make them larger (Quine–McCluskey). */
export function primeImplicants(onSet: readonly number[], dontCares: readonly number[] = []): Implicant[] {
  if (onSet.length === 0) return [];
  const rows = [...new Set([...onSet, ...dontCares])].sort((a, b) => a - b);
  let current: Implicant[] = rows.map((m) => ({ value: m, mask: 0, covers: [m] }));
  const primes: Implicant[] = [];
  const key = (i: Implicant) => `${i.mask}:${i.value}`;
  while (current.length > 0) {
    const used = new Set<string>();
    const next = new Map<string, Implicant>();
    const byKey = new Map(current.map((i) => [key(i), i]));
    for (const a of current) {
      // The partner differs in one bit that `a` fixes at 0.
      for (let bit = 1; bit <= (rows[rows.length - 1] as number); bit <<= 1) {
        if (a.mask & bit || a.value & bit) continue;
        const b = byKey.get(`${a.mask}:${a.value | bit}`);
        if (!b) continue;
        used.add(key(a));
        used.add(key(b));
        const merged = { value: a.value, mask: a.mask | bit, covers: [...new Set([...a.covers, ...b.covers])].sort((x, y) => x - y) };
        next.set(key(merged), merged);
      }
    }
    for (const imp of current) if (!used.has(key(imp))) primes.push(imp);
    current = [...next.values()];
  }
  // A group made only of don't-cares covers nothing that is needed.
  const needed = new Set(onSet);
  return primes.filter((p) => p.covers.some((m) => needed.has(m)));
}

export function implicantLiterals(imp: Implicant, nVars: number): number {
  return nVars - popcount(imp.mask);
}

/**
 * Every exact minimum cover (fewest terms, then fewest literals), at most
 * `limit` of them. Some maps have several equally short answers, and an exam
 * answer may be any of them. The first is the one shown by default.
 */
export function allMinimumCovers(onSet: readonly number[], nVars: number, dontCares: readonly number[] = [], limit = 24): Implicant[][] {
  const target = [...new Set(onSet)];
  if (target.length === 0) return [[]];
  const primes = primeImplicants(onSet, dontCares);
  const covering = new Map(target.map((m) => [m, primes.filter((p) => p.covers.includes(m))]));
  const essential = new Set<Implicant>();
  for (const list of covering.values()) if (list.length === 1) essential.add(list[0] as Implicant);
  const done = new Set([...essential].flatMap((p) => p.covers));
  const need = target.filter((m) => !done.has(m));

  let bestTerms = Infinity;
  let bestLits = Infinity;
  let found: Implicant[][] = [];
  const seen = new Set<string>();
  const search = (picked: Implicant[], covered: Set<number>, lits: number) => {
    // Once the list is full, only a strictly better cover is worth finding.
    const full = found.length >= limit;
    if (picked.length > bestTerms || (picked.length === bestTerms && (lits > bestLits || (full && lits === bestLits)))) return;
    // Branch on the uncovered row with the fewest choices, to keep the search small.
    let first: number | null = null;
    for (const m of need) if (!covered.has(m) && (first === null || (covering.get(m) as Implicant[]).length < (covering.get(first) as Implicant[]).length)) first = m;
    if (first === null) {
      if (picked.length < bestTerms || lits < bestLits) {
        bestTerms = picked.length;
        bestLits = lits;
        found = [];
        seen.clear();
      }
      const k = picked.map((p) => `${p.mask}:${p.value}`).sort().join('|');
      if (!seen.has(k) && found.length < limit) {
        seen.add(k);
        found.push([...picked]);
      }
      return;
    }
    if (picked.length + 1 > bestTerms || (picked.length + 1 === bestTerms && full && lits + 1 > bestLits)) return;
    const options = [...(covering.get(first) as Implicant[])].sort((a, b) => b.covers.length - a.covers.length);
    for (const c of options) search([...picked, c], new Set([...covered, ...c.covers]), lits + implicantLiterals(c, nVars));
  };
  search([], new Set(), 0);
  return found.map((extra) => sortImplicants([...essential, ...extra], nVars));
}

/** One exact minimum cover: fewest terms, then fewest literals. */
export function minimumCover(onSet: number[], nVars: number, dontCares: readonly number[] = []): Implicant[] {
  return allMinimumCovers(onSet, nVars, dontCares, 1)[0] ?? [];
}

function sortImplicants(list: Implicant[], nVars: number): Implicant[] {
  return [...list].sort((a, b) => implicantLiterals(a, nVars) - implicantLiterals(b, nVars) || (a.covers[0] ?? 0) - (b.covers[0] ?? 0));
}

/** Product term for an implicant of the 1s. */
export function implicantToProduct(imp: Implicant, variables: string[]): Expr {
  const n = variables.length;
  const lits: Expr[] = [];
  variables.forEach((name, k) => {
    const bit = 1 << (n - 1 - k);
    if (imp.mask & bit) return;
    lits.push(imp.value & bit ? v(name) : notE(v(name)));
  });
  return lits.length === 0 ? { type: 'const', value: 1 } : andE(...lits);
}

/** Sum term for an implicant of the 0s (variable complemented where its bit is 1). */
export function implicantToSum(imp: Implicant, variables: string[]): Expr {
  const n = variables.length;
  const lits: Expr[] = [];
  variables.forEach((name, k) => {
    const bit = 1 << (n - 1 - k);
    if (imp.mask & bit) return;
    lits.push(imp.value & bit ? notE(v(name)) : v(name));
  });
  return lits.length === 0 ? { type: 'const', value: 0 } : orE(...lits);
}

export function minimalSOP(outputs: readonly Bit[], variables: string[]): Expr {
  const ones = outputs.flatMap((b, i) => (b === 1 ? [i] : []));
  if (ones.length === 0) return { type: 'const', value: 0 };
  if (ones.length === outputs.length) return { type: 'const', value: 1 };
  const cover = minimumCover(ones, variables.length);
  return orE(...cover.map((imp) => implicantToProduct(imp, variables)));
}

export function minimalPOS(outputs: readonly Bit[], variables: string[]): Expr {
  const zeros = outputs.flatMap((b, i) => (b === 0 ? [i] : []));
  if (zeros.length === 0) return { type: 'const', value: 1 };
  if (zeros.length === outputs.length) return { type: 'const', value: 0 };
  const cover = minimumCover(zeros, variables.length);
  return andE(...cover.map((imp) => implicantToSum(imp, variables)));
}

/** Smallest literal count among the minimal SOP and POS forms — the bar for "fully simplified". */
export function minimalLiteralCount(outputs: readonly Bit[], variables: string[]): number {
  return Math.min(literalCount(minimalSOP(outputs, variables)), literalCount(minimalPOS(outputs, variables)));
}

export interface LeftoverStep {
  /** The part of the expression that a law still shortens. */
  at: Expr;
  /** The law's name as used in the notes, when the notes name it. */
  law?: string;
  /** The general rule in plain text, e.g. "A.1 = A". */
  rule: string;
}

const CONSTANT_RULES: Record<'and' | 'or' | 'xor', Record<Bit, { law?: string; rule: string }>> = {
  // The notes group A.0 = 0 and A + 1 = 1 under the Identity law too (N p.21–22).
  and: { 1: { law: 'Identity law', rule: 'A.1 = A' }, 0: { law: 'Identity law', rule: 'A.0 = 0' } },
  or: { 0: { law: 'Identity law', rule: 'A + 0 = A' }, 1: { law: 'Identity law', rule: 'A + 1 = 1' } },
  // The notes do not name these; the step checker calls them the NOT/XOR rule.
  xor: { 0: { law: 'NOT/XOR rule', rule: 'A ⊕ 0 = A' }, 1: { law: 'NOT/XOR rule', rule: "A ⊕ 1 = A'" } },
};

/** How many bars an expression has once every bar over a bracket is broken with De Morgan's law. */
function barsWhenBroken(e: Expr, inverted = false): number {
  switch (e.type) {
    case 'const':
      return 0;
    case 'var':
      return inverted ? 1 : 0;
    case 'not':
      return barsWhenBroken(e.operand, !inverted);
    case 'xor':
      return barCount(e) + (inverted ? 1 : 0);
    default:
      return e.operands.reduce((n, o) => n + barsWhenBroken(o, inverted), 0);
  }
}

const barCount = (e: Expr): number =>
  e.type === 'var' || e.type === 'const' ? 0 : e.type === 'not' ? 1 + barCount(e.operand) : e.operands.reduce((n, o) => n + barCount(o), 0);

/** (A' + B')' is simpler as A.B, but (A + B)' is already one NOR gate, so its bar can stay. */
const breakingTheBarHelps = (e: Expr) => e.type === 'not' && (e.operand.type === 'and' || e.operand.type === 'or') && barsWhenBroken(e) < barCount(e);

function leftoverIn(e: Expr): LeftoverStep | null {
  switch (e.type) {
    case 'var':
    case 'const':
      return null;
    case 'not':
      if (e.operand.type === 'const') return { at: e, law: 'NOT/XOR rule', rule: e.operand.value === 0 ? "0' = 1" : "1' = 0" };
      if (e.operand.type === 'not') return { at: e, law: 'Double complement law', rule: "A'' = A" };
      if (breakingTheBarHelps(e)) return { at: e, law: "De Morgan's law", rule: e.operand.type === 'and' ? "(A.B)' = A' + B'" : "(A + B)' = A'.B'" };
      return leftoverIn(e.operand);
    default: {
      const c = e.operands.find((o) => o.type === 'const');
      if (c?.type === 'const') return { at: e, ...CONSTANT_RULES[e.type][c.value] };
      const keys = e.operands.map(exprKey);
      if (new Set(keys).size < keys.length) {
        return e.type === 'xor' ? { at: e, law: 'NOT/XOR rule', rule: 'A ⊕ A = 0' } : { at: e, law: 'Idempotent law', rule: e.type === 'and' ? 'A.A = A' : 'A + A = A' };
      }
      if (e.operands.some((o) => o.type === 'not' && keys.includes(exprKey(o.operand)))) {
        return e.type === 'xor' ? { at: e, law: 'NOT/XOR rule', rule: "A ⊕ A' = 1" } : { at: e, law: 'Complement law', rule: e.type === 'and' ? "A.A' = 0" : "A + A' = 1" };
      }
      for (const o of e.operands) {
        const found = leftoverIn(o);
        if (found) return found;
      }
      return null;
    }
  }
}

/**
 * A law that can still shorten an expression even when it already has the fewest
 * variable occurrences: a constant inside a larger expression (B.1 → B), a double
 * bar, or a repeated or complementary operand. Null when nothing is left to remove.
 * "Fully simplified" means the minimal literal count AND no leftover step.
 */
export function leftoverStep(expr: Expr): LeftoverStep | null {
  return leftoverIn(flatten(expr));
}
