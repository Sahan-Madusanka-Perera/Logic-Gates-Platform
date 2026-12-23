import { useState } from 'react';
import { Link } from 'react-router';
import { useTitle } from '@/app/useTitle';
import { ExpressionInput } from '@/components/expr/ExpressionInput';
import { KMapGrid } from '@/components/kmap/KMapGrid';
import { KMapTrainer } from '@/components/kmap/KMapTrainer';
import { RichInline } from '@/components/RichText';
import { KMapAnswerPanel } from '@/components/solve/KMapAnswerPanel';
import { cellIndex, kmapLayout } from '@/lib/logic/kmap';
import { readProblem } from '@/lib/logic/reader';
import type { Bit } from '@/lib/logic/types';

type Value = Bit | null;
const LETTERS = ['A', 'B', 'C', 'D'];
const START: Value[] = [0, 1, 1, 1, 0, 1, 0, 1];

export default function KMapPage() {
  useTitle('K-map');
  const [variables, setVariables] = useState(LETTERS.slice(0, 3));
  const [values, setValues] = useState<Value[]>(START);
  const [text, setText] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const [useX, setUseX] = useState(false);
  const [mode, setMode] = useState<'answer' | 'self'>('answer');
  const layout = kmapLayout(variables);
  const count = (v: Value) => values.filter((x) => x === v).length;
  const xs = count(null);

  const setSize = (n: number) => {
    setVariables(LETTERS.slice(0, n));
    setValues(Array.from({ length: 2 ** n }, (): Value => 0));
    setMessage(null);
    setNotes([]);
  };

  const fill = () => {
    const r = readProblem(text);
    setNotes([]);
    if (!r.ok) {
      setMessage(r.message);
      return;
    }
    const p = r.problem;
    if (p.kind === 'prove') {
      setMessage('That is an equation to prove. Put one side of it here, or use the Solver to prove it.');
      return;
    }
    if (p.variables.length < 2 || p.variables.length > 4) {
      setMessage(`A K-map needs 2, 3 or 4 letters, and this has ${p.variables.length}.${p.variables.length > 4 ? ' The Solver can simplify it with laws.' : ''}`);
      return;
    }
    setMessage(null);
    setNotes(p.notes);
    setVariables([...p.variables]);
    setValues([...p.outputs]);
    if (p.kind === 'cells' && p.outputs.includes(null)) setUseX(true);
  };

  const tap = (i: number) => setValues((vs) => vs.map((v, k): Value => (k !== i ? v : v === 0 ? 1 : v === 1 && useX ? null : 0)));
  const all = (v: Value) => setValues((vs) => vs.map(() => v));

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-6 md:pt-10">
      <h1 className="text-4xl sm:text-5xl">K-map</h1>
      <p className="mt-2 max-w-[62ch] text-lg text-ink-2">Fill in the map in any way you like. You get the groups, the reason for each one, and every simplest answer.</p>

      <section className="mt-8 grid gap-8 lg:grid-cols-[auto_minmax(0,1fr)]" aria-labelledby="fill">
        <div className="space-y-3">
          <h2 id="fill" className="text-2xl">
            1. Fill in the map
          </h2>
          <div className="tabs" role="radiogroup" aria-label="Number of letters">
            {[2, 3, 4].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={variables.length === n} className="tab" onClick={() => setSize(n)}>
                {n} letters
              </button>
            ))}
          </div>
          <p>Tap a cell to change it: 0, 1{useX ? ', X' : ''}.</p>
          <KMapGrid layout={layout} values={(c) => values[cellIndex(layout, c)] ?? null} blank="X" onCellClick={(c) => tap(cellIndex(layout, c))} showIndex />
          <p className="text-ink-2" role="status">
            {count(1)} with 1, {count(0)} with 0{xs > 0 ? `, ${xs} with X` : ''}.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => all(0)}>
              All 0
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => all(1)}>
              All 1
            </button>
          </div>
        </div>
        <div className="space-y-4">
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              fill();
            }}
          >
            <ExpressionInput
              value={text}
              onChange={setText}
              variables={LETTERS}
              label="Or fill it from an expression or a list"
              placeholder="A'B + CD   or   Σm(0, 2, 5, 7)"
              onSubmit={fill}
              preview={<span className="text-ink-3">An expression, Σm(…), ΠM(…) or an output column such as 0110 1001.</span>}
              extraKeys={[
                { k: 'Σm(', label: 'Σm(', aria: 'minterm list' },
                { k: 'ΠM(', label: 'ΠM(', aria: 'maxterm list' },
                { k: ', ', label: ',', aria: 'comma' },
              ]}
            />
            <button type="submit" className="btn btn-primary">
              Fill the map
            </button>
            {message && (
              <p role="alert" className="text-bad">
                <RichInline text={message} />
              </p>
            )}
            {notes.map((n) => (
              <p key={n} className="border-l-4 border-hi pl-3 text-ink-2">
                {n}
              </p>
            ))}
          </form>
          <label className="flex max-w-[60ch] gap-3 border-t border-rule pt-4">
            <input
              type="checkbox"
              checked={useX}
              onChange={(e) => {
                setUseX(e.target.checked);
                if (!e.target.checked) setValues((vs) => vs.map((v): Value => v ?? 0));
              }}
              className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]"
            />
            <span>
              <span className="font-semibold">Use X (don’t-care) cells</span>
              <span className="block text-ink-2">Extra. The teacher notes mark this as not in the syllabus, but some tutors teach it.</span>
            </span>
          </label>
        </div>
      </section>

      <section className="mt-10 space-y-5 border-t-2 border-ink pt-6" aria-labelledby="group">
        <h2 id="group" className="text-2xl">
          2. Make the groups
        </h2>
        <div className="tabs max-w-lg" role="group" aria-label="Who makes the groups">
          <button type="button" className="tab" aria-pressed={mode === 'answer'} onClick={() => setMode('answer')}>
            Show me the answer
          </button>
          <button type="button" className="tab" aria-pressed={mode === 'self'} onClick={() => setMode('self')}>
            Let me try first
          </button>
        </div>
        {mode === 'answer' ? (
          <KMapAnswerPanel key={values.join('') + variables.join('')} variables={variables} values={values} />
        ) : xs > 0 ? (
          <p>Checking your own groups works with 0 and 1 only. Change the X cells first, or see the answer.</p>
        ) : (
          <KMapTrainer key={values.join('') + variables.join('')} variables={variables} values={values as Bit[]} />
        )}
      </section>

      <section className="mt-10 max-w-[68ch] space-y-3 border-t border-rule pt-6">
        <h2 className="text-2xl">The rules, in short</h2>
        <ol className="list-decimal space-y-1 pl-6">
          <li>Ring only 1s (for SOP) or only 0s (for POS). Never mix them.</li>
          <li>A ring holds 1, 2, 4, 8 or 16 cells, in a straight line or a rectangle. No diagonals.</li>
          <li>Make every ring as big as you can. A bigger ring means fewer letters.</li>
          <li>Rings may overlap, and they may go round the edges: the left side touches the right, and the top touches the bottom.</li>
          <li>Use as few rings as possible, but leave no 1 outside.</li>
          <li>In each ring, keep the letters that stay the same and drop the ones that change.</li>
        </ol>
        <p>
          <Link to="/learn/karnaugh-maps" className="font-semibold text-accent underline underline-offset-2">
            Open the lesson on K-maps
          </Link>
        </p>
      </section>
    </div>
  );
}
