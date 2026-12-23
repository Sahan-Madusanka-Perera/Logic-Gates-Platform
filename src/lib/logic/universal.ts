import { type Expr, toText } from './expression';

export interface UniversalForm {
  /** The working, line by line: the SOP (or POS), a double bar over it, then the outer bar's partner broken. */
  lines: Expr[];
  /** The same function drawn with only NAND (or only NOR) gates: a NOT is a gate with its inputs joined. */
  circuitExpr: Expr;
}

const not = (e: Expr): Expr => (e.type === 'not' ? e.operand : { type: 'not', operand: e });
const bar = (e: Expr): Expr => ({ type: 'not', operand: e });

/**
 * Only NAND gates from an SOP, or only NOR gates from a POS, by the notes'
 * method (N p.53–55): put a double bar over the expression, then break the
 * lower bar with De Morgan's law. Null when there is nothing to build.
 */
export function universalForm(form: Expr, gate: 'NAND' | 'NOR'): UniversalForm | null {
  const outer = gate === 'NAND' ? 'or' : 'and';
  const inner = gate === 'NAND' ? 'and' : 'or';
  if (form.type === 'const' || form.type === 'var') return null;
  const isLiteral = (e: Expr) => e.type === 'var' || (e.type === 'not' && e.operand.type === 'var');
  const terms = form.type === outer ? form.operands : [form];
  if (!terms.every((t) => isLiteral(t) || (t.type === inner && t.operands.every(isLiteral)))) return null;

  // A NOT made from one universal gate: both inputs joined together.
  const inverter = (e: Expr): Expr => bar({ type: inner, operands: [e, e] });
  const literal = (e: Expr): Expr => (e.type === 'not' ? inverter(e.operand) : e);
  const gateOf = (t: Expr): Expr => (isLiteral(t) ? literal(not(t)) : bar({ type: inner, operands: (t as Extract<Expr, { operands: Expr[] }>).operands.map(literal) }));

  if (terms.length === 1) {
    const only = terms[0] as Expr;
    if (isLiteral(only)) return { lines: [form], circuitExpr: literal(only) };
    return { lines: [form, bar(bar(form))], circuitExpr: inverter(gateOf(only)) };
  }
  return {
    lines: [form, bar(bar(form)), bar({ type: inner, operands: terms.map(not) })],
    circuitExpr: bar({ type: inner, operands: terms.map(gateOf) }),
  };
}

/** Text form, for tests and links. */
export const universalText = (f: UniversalForm): string => f.lines.map((e) => toText(e)).join(' = ');
