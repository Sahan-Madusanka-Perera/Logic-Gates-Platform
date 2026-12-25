import { useMemo, useState } from 'react';
import { CircuitExplorer } from '@/components/circuits/CircuitExplorer';
import { ExprView } from '@/components/expr/ExprView';
import { PeelTutor } from '@/components/lab/PeelTutor';
import { useSay } from '@/i18n';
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
  const say = useSay();
  const options = useMemo(() => {
    const nand = universalForm(sop, 'NAND');
    const nor = universalForm(pos, 'NOR');
    const same = given !== null && toText(given) === toText(answer);
    return [
      ...(given && !same ? [{ id: 'given', label: 'As given', si: 'දුන් ආකාරයට', expr: given, lines: null }] : []),
      { id: 'answer', label: same ? 'The circuit' : 'Simplified', si: same ? 'පරිපථය' : 'සුළු කළ පසු', expr: answer, lines: null },
      ...(nand ? [{ id: 'nand', label: 'Only NAND', si: 'NAND පමණක්', expr: nand.circuitExpr, lines: nand.lines }] : []),
      ...(nor ? [{ id: 'nor', label: 'Only NOR', si: 'NOR පමණක්', expr: nor.circuitExpr, lines: nor.lines }] : []),
    ].map((o) => ({ ...o, circuit: build(o.expr, variables, name) }));
  }, [given, answer, sop, pos, variables, name]);
  const [chosen, setChosen] = useState('answer');
  const view = options.find((o) => o.id === chosen) ?? options[0];
  if (!view) return null;
  const count = (id: string) => gateNodes(options.find((o) => o.id === id)?.circuit ?? view.circuit).length;
  const gates = gateNodes(view.circuit).length;

  return (
    <div className="space-y-4">
      <div className="tabs" role="group" aria-label={say('Circuit to draw', 'අඳින පරිපථය')}>
        {options.map((o) => (
          <button key={o.id} type="button" className="tab" aria-pressed={o === view} onClick={() => setChosen(o.id)}>
            {say(o.label, o.si)}
          </button>
        ))}
      </div>
      <p>
        <strong>{say(`${gates} gate${gates === 1 ? '' : 's'}.`, `ද්වාර ${gates}ක්.`)}</strong>{' '}
        {view.id === 'answer' && options.some((o) => o.id === 'given') && count('given') > gates &&
          say(
            `The circuit as given needs ${count('given')}, so simplifying saves ${count('given') - gates}. Fewer gates means a cheaper, faster circuit that uses less power.`,
            `දුන් ආකාරයට පරිපථයට ද්වාර ${count('given')}ක් අවශ්‍යයි. සුළු කිරීමෙන් ${count('given') - gates}ක් ඉතිරි වේ. ද්වාර අඩු වූ විට පරිපථය ලාභයි, වේගවත්, විදුලිය අඩුවෙන් වැය වේ.`,
          )}
        {view.id === 'given' && say('This is the expression exactly as you typed it. A bar over a whole AND or OR is drawn as one NAND or NOR gate.', 'මෙය ඔබ ටයිප් කළ ප්‍රකාශනයමයි. සම්පූර්ණ AND හෝ OR එකක් උඩ bar එකක් තිබේ නම් එය එක් NAND හෝ NOR ද්වාරයක් ලෙස අඳී.')}
        {(view.id === 'nand' || view.id === 'nor') &&
          say(`A NOT is made by joining both inputs of a ${view.id === 'nand' ? 'NAND' : 'NOR'} gate together.`, `${view.id === 'nand' ? 'NAND' : 'NOR'} ද්වාරයක ආදාන දෙකම එකට සම්බන්ධ කළ විට NOT එකක් ලැබේ.`)}
      </p>
      {view.lines && view.lines.length > 1 && (
        <ol className="book" aria-label={say(`Changing to ${view.id === 'nand' ? 'NAND' : 'NOR'} gates`, `${view.id === 'nand' ? 'NAND' : 'NOR'} ද්වාරවලට හැරවීම`)}>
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
                {i === 0 && say(`Start from the simplest ${view.id === 'nand' ? 'SOP' : 'POS'}.`, `සරලම ${view.id === 'nand' ? 'SOP' : 'POS'} එකෙන් පටන් ගන්න.`)}
                {i === 1 && say('Put two long bars over everything. NOT twice changes nothing.', 'සියල්ල උඩින් දිගු bar දෙකක් දමන්න. NOT දෙවරක් යෙදීමෙන් කිසිවක් වෙනස් නොවේ.')}
                {i === 2 &&
                  say(
                    `Break the lower bar with De Morgan’s law. Every bracket is now a ${view.id === 'nand' ? 'NAND' : 'NOR'}, and so is the whole line.`,
                    `පහළ bar එක ද මෝගන් න්‍යායෙන් කඩන්න. දැන් හැම වරහනක්ම ${view.id === 'nand' ? 'NAND' : 'NOR'} එකකි, මුළු පේළියත් එසේමයි.`,
                  )}
              </p>
            </li>
          ))}
        </ol>
      )}
      <CircuitExplorer key={view.id} circuit={view.circuit} multi={variables.filter((v) => v.length > 1)} showTruthTable={false} />
      {given && given.type !== 'var' && given.type !== 'const' && (
        <details className="border-t border-rule pt-3">
          <summary className="cursor-pointer font-semibold text-accent">{say('How do I draw this myself?', 'මෙය මමම අඳින්නේ කොහොමද?')}</summary>
          <div className="pt-3">
            <PeelTutor expr={toText(given)} multi={variables.filter((v) => v.length > 1)} />
          </div>
        </details>
      )}
    </div>
  );
}
