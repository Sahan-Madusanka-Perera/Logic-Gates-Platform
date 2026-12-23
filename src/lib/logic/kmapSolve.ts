import { andE, type Expr, orE } from './expression';
import { allCells, type Cell, cellBits, cellIndex, type KMapLayout, groupTerm, kmapLayout } from './kmap';
import { allMinimumCovers, type Implicant, primeImplicants } from './minimize';
import type { Bit } from './types';

export type Form = 'sop' | 'pos';

export interface SolvedGroup {
  cells: Cell[];
  term: Expr;
  /** Row numbers that no other largest-possible group can cover, which is why this group must be used. */
  onlyHere: number[];
  /** Inputs that stay the same in every cell, with their value. */
  same: { name: string; value: Bit }[];
  /** Inputs that change inside the group, so they drop out. */
  changes: string[];
  /** The group joins opposite edges of the map. */
  wraps: boolean;
  /** Don't-care cells used to make the group larger. */
  dontCares: number;
}

export interface KMapAnswer {
  expr: Expr;
  /** Groups that must be used come first. */
  groups: SolvedGroup[];
}

export interface KMapSolution {
  layout: KMapLayout;
  form: Form;
  /** Every equally simple answer. The first is the one shown by default. */
  answers: KMapAnswer[];
}

const joinsEdges = (idx: number[], size: number) => {
  const set = new Set(idx);
  return size === 4 && set.has(0) && set.has(3) && set.size < 4;
};

/** Solve a 2–4 variable K-map completely: the groups, why each is needed, and every equally simple answer. */
export function solveKMap(variables: string[], values: readonly (Bit | null)[], form: Form, turned = false): KMapSolution {
  const layout = kmapLayout(variables, turned);
  const kind: Bit = form === 'sop' ? 1 : 0;
  const cells = allCells(layout);
  const rowsWith = (b: Bit | null) => values.flatMap((x, i) => (x === b ? [i] : []));
  const target = rowsWith(kind);
  const cares = rowsWith(null);
  const primes = primeImplicants(target, cares);

  const describe = (imp: Implicant): SolvedGroup => {
    const mine = cells.filter((c) => (cellIndex(layout, c) & ~imp.mask) === imp.value);
    const bits = mine.map((c) => cellBits(layout, c));
    const same = variables.flatMap((name, k) => (bits.every((b) => b[k] === bits[0]?.[k]) ? [{ name, value: bits[0]?.[k] as Bit }] : []));
    return {
      cells: mine,
      term: groupTerm(layout, mine, kind),
      onlyHere: imp.covers.filter((m) => target.includes(m) && primes.filter((p) => p.covers.includes(m)).length === 1),
      same,
      changes: variables.filter((name) => !same.some((s) => s.name === name)),
      wraps: joinsEdges(mine.map((c) => c.r), layout.rows) || joinsEdges(mine.map((c) => c.c), layout.cols),
      dontCares: mine.filter((c) => values[cellIndex(layout, c)] === null).length,
    };
  };

  const answers = allMinimumCovers(target, variables.length, cares).map((cover): KMapAnswer => {
    const groups = cover.map(describe);
    const terms = groups.map((g) => g.term);
    const expr: Expr = terms.length === 0 ? { type: 'const', value: kind === 1 ? 0 : 1 } : form === 'sop' ? orE(...terms) : andE(...terms);
    return { expr, groups: [...groups].sort((a, b) => Number(b.onlyHere.length > 0) - Number(a.onlyHere.length > 0) || b.cells.length - a.cells.length) };
  });
  return { layout, form, answers };
}
