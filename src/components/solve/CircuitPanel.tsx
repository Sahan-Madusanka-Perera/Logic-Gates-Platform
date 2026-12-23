import { useMemo, useState } from 'react';
import { CircuitExplorer } from '@/components/circuits/CircuitExplorer';
import { ExprView } from '@/components/expr/ExprView';
import { PeelTutor } from '@/components/lab/PeelTutor';
import { gateNodes } from '@/lib/logic/circuit';
import { exprToCircuit } from '@/lib/logic/convert';
import { type Expr, toText } from '@/lib/logic/expression';
import { universalForm } from '@/lib/logic/universal';

interface Props {
  given: Expr | null;
  answer: Expr;
  sop: Expr;
  pos: Expr;
  variables: string[];
  name: string;
}

const build = (expr: Expr, variables: string[], outputLabel: string) => exprToCircuit(expr, { fuseNegations: true, variables, outputLabel }).circuit;

export const gateCount = (expr: Expr, variables: string[]) => gateNodes(build(expr, variables, 'F')).length;

/** The circuit as given, simplified, and built from one kind of gate. */
export function CircuitPanel({ given, answer, sop, pos, variables, name }: Props) {
  const options = useMemo(() => {
    const nand = universalForm(sop, 'NAND');
    const nor = universalForm(pos, 'NOR');
    const same = given !== null && toText(given) === toText(answer);
    return [
      ...(given && !same ? [{ id: 'given', label: 'As given', expr: given, lines: null }] : []),
      { id: 'answer', label: same ? 'The circuit' : 'Simplified', expr: answer, lines: null },
      ...(nand ? [{ id: 'nand', label: 'Only NAND', expr: nand.circuitExpr, lines: nand.lines }] : []),
      ...(nor ? [{ id: 'nor', label: 'Only NOR', expr: nor.circuitExpr, lines: nor.lines }] : []),
    ].map((o) => ({ ...o, circuit: build(o.expr, variables, name) }));
  }, [given, answer, sop, pos, variables, name]);
  const [chosen, setChosen] = useState('answer');
  const view = options.find((o) => o.id === chosen) ?? options[0];
  if (!view) return null;
  const count = (id: string) => gateNodes(options.find((o) => o.id === id)?.circuit ?? view.circuit).length;
  const gates = gateNodes(view.circuit).length;

  return (
    <div className="space-y-4">
      <div className="tabs" role="group" aria-label="Circuit to draw">
        {options.map((o) => (
          <button key={o.id} type="button" className="tab" aria-pressed={o === view} onClick={() => setChosen(o.id)}>
            {o.label}
          </button>
        ))}
      </div>
      <p>
        <strong>
          {gates} gate{gates === 1 ? '' : 's'}.
        </strong>{' '}
        {view.id === 'answer' && options.some((o) => o.id === 'given') && count('given') > gates && `The circuit as given needs ${count('given')}, so simplifying saves ${count('given') - gates}. Fewer gates means a cheaper, faster circuit that uses less power.`}
        {view.id === 'given' && 'This is the expression exactly as you typed it. A bar over a whole AND or OR is drawn as one NAND or NOR gate.'}
        {(view.id === 'nand' || view.id === 'nor') && `A NOT is made by joining both inputs of a ${view.id === 'nand' ? 'NAND' : 'NOR'} gate together.`}
      </p>
      {view.lines && view.lines.length > 1 && (
        <ol className="book" aria-label={`Changing to ${view.id === 'nand' ? 'NAND' : 'NOR'} gates`}>
          {view.lines.map((line, i) => (
            <li key={i}>
              <span className="book-n" aria-hidden="true">
                {i + 1}
              </span>
              <p className="text-xl">
                {i > 0 && <span className="mr-2 text-ink-3">=</span>}
                <ExprView expr={line} wrap />
              </p>
              <p className="text-ink-2">
                {i === 0 && `Start from the simplest ${view.id === 'nand' ? 'SOP' : 'POS'}.`}
                {i === 1 && 'Put two long bars over everything. NOT twice changes nothing.'}
                {i === 2 && `Break the lower bar with De Morgan’s law. Every bracket is now a ${view.id === 'nand' ? 'NAND' : 'NOR'}, and so is the whole line.`}
              </p>
            </li>
          ))}
        </ol>
      )}
      <CircuitExplorer key={view.id} circuit={view.circuit} multi={variables.filter((v) => v.length > 1)} showTruthTable={false} />
      {given && given.type !== 'var' && given.type !== 'const' && (
        <details className="border-t border-rule pt-3">
          <summary className="cursor-pointer font-semibold text-accent">How do I draw this myself?</summary>
          <div className="pt-3">
            <PeelTutor expr={toText(given)} multi={variables.filter((v) => v.length > 1)} />
          </div>
        </details>
      )}
    </div>
  );
}
