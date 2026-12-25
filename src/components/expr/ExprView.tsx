import { Fragment, type ReactNode, useMemo } from 'react';
import { type Expr, toText, tryParse } from '@/lib/logic/expression';
import { canonicalKey } from '@/lib/logic/laws';
import { useProgress } from '@/lib/progress/store';

const PREC: Record<Expr['type'], number> = { or: 1, xor: 2, and: 3, not: 4, var: 5, const: 5 };

function Var({ name }: { name: string }) {
  const m = /^([A-Za-z]+)(\d+)$/.exec(name);
  if (m) {
    return (
      <span>
        {m[1]}
        <sub className="text-[0.7em]">{m[2]}</sub>
      </span>
    );
  }
  return <span>{name}</span>;
}

/** A part of an expression to go over with the highlighter: a whole piece, or some of the terms of a longer sum or product. */
interface Mark {
  whole: string;
  type: Expr['type'];
  parts: string[];
  used: boolean;
}

const markOf = (e: Expr): Mark => ({ whole: canonicalKey(e), type: e.type, parts: e.type === 'and' || e.type === 'or' ? e.operands.map(canonicalKey) : [], used: false });

function render(e: Expr, andStyle: 'dot' | 'juxtapose', parentPrec = 0, marks: Mark[] = []): ReactNode {
  const open = marks.filter((m) => !m.used);
  if (open.length > 0) {
    const k = canonicalKey(e);
    const whole = open.find((m) => m.whole === k);
    if (whole) {
      whole.used = true;
      return <mark className="marked text-inherit">{render(e, andStyle, parentPrec)}</mark>;
    }
  }
  const chosen = new Set<number>();
  if (e.type === 'and' || e.type === 'or') {
    const ks = e.operands.map(canonicalKey);
    for (const m of open) {
      if (m.type !== e.type || m.parts.length >= ks.length) continue;
      const found: number[] = [];
      for (const part of m.parts) {
        const at = ks.findIndex((x, i) => x === part && !found.includes(i) && !chosen.has(i));
        if (at < 0) break;
        found.push(at);
      }
      if (found.length !== m.parts.length) continue;
      m.used = true;
      for (const i of found) chosen.add(i);
    }
  }
  const part = (o: Expr, i: number, prec: number) => (chosen.has(i) ? <mark className="marked text-inherit">{render(o, andStyle, prec)}</mark> : render(o, andStyle, prec, marks));
  const wrap = (nodes: ReactNode[], prec: number, explicit?: boolean) =>
    prec < parentPrec || (explicit && prec < 4) ? (
      <>
        <span className="expr-paren">(</span>
        {nodes.slice(0, -1)}
        {/* Kept together, so that a closing bracket never starts a line on its own. */}
        <span className="whitespace-nowrap">
          {nodes[nodes.length - 1]}
          <span className="expr-paren">)</span>
        </span>
      </>
    ) : (
      nodes
    );
  switch (e.type) {
    case 'var':
      return <Var name={e.name} />;
    case 'const':
      return <span>{e.value}</span>;
    case 'not':
      // A bar groups whatever is under it, so no brackets are needed inside.
      return <span className="expr-bar">{render(e.operand, andStyle, 0, marks)}</span>;
    case 'and': {
      const multi = e.operands.some((o) => o.type === 'var' && o.name.length > 1);
      const sep = andStyle === 'juxtapose' && !multi ? null : <span className="expr-dot">.</span>;
      return wrap(
        e.operands.map((o, i) => (
          <Fragment key={i}>
            {i > 0 && sep}
            {part(o, i, PREC.and + (o.type === 'and' ? 1 : 0))}
          </Fragment>
        )),
        PREC.and,
        e.paren,
      );
    }
    case 'or':
    case 'xor':
      return wrap(
        e.operands.map((o, i) => (
          <Fragment key={i}>
            {i > 0 && (
              <>
                <span className="expr-op">{e.type === 'or' ? '+' : '⊕'}</span>
                <wbr />
              </>
            )}
            {part(o, i, PREC[e.type] + 1)}
          </Fragment>
        )),
        PREC[e.type],
        e.paren,
      );
  }
}

interface ExprViewProps {
  expr: Expr | string;
  multi?: string[];
  className?: string;
  /** Override the user's AND notation preference. */
  andStyle?: 'dot' | 'juxtapose';
  /** Parts to go over with the highlighter. */
  mark?: readonly Expr[];
  /** Let a long expression continue on the next line. */
  wrap?: boolean;
}

/**
 * Renders an expression with overbars (nested bars stack). Screen readers get a
 * spoken form, e.g. "NOT (A OR B) AND C".
 */
export function ExprView({ expr, multi, className, andStyle, mark, wrap }: ExprViewProps) {
  const pref = useProgress().settings.andNotation;
  const parsed = useMemo(() => {
    if (typeof expr !== 'string') return expr;
    const r = tryParse(expr, { variables: multi });
    return r.ok ? r.expr : null;
  }, [expr, multi]);
  if (!parsed) return <span className={className}>{String(expr)}</span>;
  // Equations like "F = A.B" are handled by RichText; here we render one expression.
  return (
    <span className={`expr ${wrap ? 'expr-wrap' : ''} ${className ?? ''}`}>
      <span aria-hidden="true">{render(parsed, andStyle ?? pref, 0, mark?.map(markOf))}</span>
      <span className="sr-only">{speak(parsed)}</span>
    </span>
  );
}

export function speak(e: Expr): string {
  switch (e.type) {
    case 'var':
      return e.name;
    case 'const':
      return String(e.value);
    case 'not':
      return e.operand.type === 'var' || e.operand.type === 'const' ? `NOT ${speak(e.operand)}` : `NOT (${speak(e.operand)})`;
    case 'and':
    case 'or':
    case 'xor': {
      const word = e.type.toUpperCase();
      return e.operands.map((o) => (o.type === 'var' || o.type === 'const' || o.type === 'not' ? speak(o) : `(${speak(o)})`)).join(` ${word} `);
    }
  }
}

/** Plain text form for copy/paste and inputs. */
export function exprText(e: Expr): string {
  return toText(e);
}
