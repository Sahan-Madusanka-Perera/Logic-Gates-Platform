import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTitle } from '@/app/useTitle';
import { ExprView } from '@/components/expr/ExprView';
import { ExpressionInput } from '@/components/expr/ExpressionInput';
import { SimplifyChecker } from '@/components/lab/SimplifyChecker';
import { RichInline } from '@/components/RichText';
import { CircuitPanel, gateCount } from '@/components/solve/CircuitPanel';
import { KMapAnswerPanel } from '@/components/solve/KMapAnswerPanel';
import { Working } from '@/components/solve/Working';
import { TruthTable, type TTColumn } from '@/components/truth-tables/TruthTable';
import { canonicalPOS, canonicalSOP } from '@/lib/logic/canonical';
import { equivalent, evaluateExpr, type Expr, literalCount, outputsOf, toText } from '@/lib/logic/expression';
import { solveKMap } from '@/lib/logic/kmapSolve';
import { type Proof, simplestForm, type Target } from '@/lib/logic/lawSolver';
import { minimalPOS, minimalSOP } from '@/lib/logic/minimize';
import { type Problem, problemText, readProblem } from '@/lib/logic/reader';
import { planFor, WAY_TEXT, xorForm } from '@/lib/logic/tutor';
import type { Bit } from '@/lib/logic/types';
import { indexToBits } from '@/lib/logic/gates';
import { proveEqual, solveWays } from '@/lib/solver/client';
import type { ProofAnswer, SolveAnswer } from '@/lib/solver/worker';

const EXAMPLES: { q: string; say: string }[] = [
  { q: "A.B + A'.C + B.C", say: 'Simplify an expression' },
  { q: "A + A'.B = A + B", say: 'Prove two sides are equal' },
  { q: 'F(A, B, C) = Σm(1, 2, 3, 5, 7)', say: 'Start from minterms' },
  { q: '(A NAND B) NAND (A NAND C)', say: 'Use gate names' },
];

const EXTRA_KEYS = [
  { k: ' = ', label: '=', aria: 'equals' },
  { k: 'Σm(', label: 'Σm(', aria: 'minterm list' },
  { k: ', ', label: ',', aria: 'comma' },
];

function Reading({ text }: { text: string }) {
  const r = useMemo(() => readProblem(text), [text]);
  if (!text.trim()) return <span className="text-ink-3">Type A&apos; for NOT A, AB or A.B for AND, and A + B for OR.</span>;
  if (!r.ok) {
    return (
      <span className="text-bad">
        <RichInline text={r.message} />
      </span>
    );
  }
  const p = r.problem;
  return (
    <span className="flex flex-wrap items-baseline gap-x-2">
      <span className="text-ink-3">I read this as</span>
      <span className="text-xl">
        {p.kind === 'prove' ? (
          <>
            <ExprView expr={p.left} wrap /> = <ExprView expr={p.right} wrap />
          </>
        ) : p.kind === 'simplify' && p.given === 'expression' ? (
          <>
            {p.name} = <ExprView expr={p.expr} wrap />
          </>
        ) : (
          problemText(p)
        )}
      </span>
    </span>
  );
}

function Notes({ notes }: { notes: string[] }) {
  if (notes.length === 0) return null;
  return (
    <ul className="space-y-1 border-l-4 border-hi pl-3 text-ink-2">
      {notes.map((n) => (
        <li key={n}>{n}</li>
      ))}
    </ul>
  );
}

const Busy = () => (
  <p className="py-6 text-ink-2" role="status">
    Working out the steps…
  </p>
);

function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="tabs no-print" role="group" aria-label="Ways to see the answer">
      {tabs.map((t) => (
        <button key={t.id} type="button" className="tab" aria-pressed={value === t.id} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- the truth table and the standard forms

const inputColumns = (variables: string[]): TTColumn[] => variables.map((name) => ({ key: name, header: name, name, kind: 'input' }));
const inputCells = (variables: string[], index: number) => Object.fromEntries(variables.map((name, k) => [name, indexToBits(index, variables.length)[k] as Bit]));

function Form({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-4 border-b border-rule py-2.5 last:border-0 sm:grid-cols-[11rem_minmax(0,1fr)]">
      <dt className="font-semibold">{label}</dt>
      <dd className="min-w-0 text-lg">{children}</dd>
    </div>
  );
}

function TablePanel({ problem }: { problem: Exclude<Problem, { kind: 'prove' }> }) {
  const { variables, outputs, name } = problem;
  const rows = (b: Bit | null) => outputs.flatMap((o, i) => (o === b ? [i] : []));
  const bits = problem.kind === 'simplify' ? problem.outputs : null;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
      <TruthTable
        columns={[...inputColumns(variables), { key: '=', header: name, name, kind: 'output' }]}
        rows={outputs.map((o, i) => ({ icn: i + 1, cells: { ...inputCells(variables, i), '=': o ?? 'X' } }))}
      />
      <dl>
        <Form label="Minterms (1s)">{rows(1).length ? `Σm(${rows(1).join(', ')})` : 'None. The output is never 1.'}</Form>
        <Form label="Maxterms (0s)">{rows(0).length ? `ΠM(${rows(0).join(', ')})` : 'None. The output is never 0.'}</Form>
        {rows(null).length > 0 && <Form label="Don’t-cares">d({rows(null).join(', ')})</Form>}
        {bits && (
          <>
            <Form label="Standard SOP">
              <ExprView expr={canonicalSOP(bits, variables)} wrap />
            </Form>
            <Form label="Standard POS">
              <ExprView expr={canonicalPOS(bits, variables)} wrap />
            </Form>
            <Form label="Simplest SOP">
              <ExprView expr={minimalSOP(bits, variables)} wrap />
            </Form>
            <Form label="Simplest POS">
              <ExprView expr={minimalPOS(bits, variables)} wrap />
            </Form>
          </>
        )}
        <p className="pt-3 text-ink-2">Minterm and maxterm numbers start at 0. The ICN in the table starts at 1, so minterm 0 is on row 1.</p>
      </dl>
    </div>
  );
}

// ---------------------------------------------------------------- simplifying

const TARGETS: { id: Target; label: string }[] = [
  { id: 'fewest', label: 'Simplest form' },
  { id: 'sop', label: 'SOP' },
  { id: 'pos', label: 'POS' },
];

function WayPicker({ ways, value, onChange }: { ways: { title: string; when: string; lines: number }[]; value: number; onChange: (i: number) => void }) {
  if (ways.length < 2) return null;
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 font-semibold">There are {ways.length} good ways to do this, and {ways.length === 2 ? 'both' : 'all'} are correct.</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {ways.map((w, i) => (
          <label key={w.title} className={`flex cursor-pointer gap-3 rounded-lg border-[1.5px] p-3 ${i === value ? 'border-ink bg-surface-2' : 'border-line-strong bg-surface hover:bg-surface-2'}`}>
            <input type="radio" name="way" checked={i === value} onChange={() => onChange(i)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]" />
            <span>
              <span className="font-semibold">
                {w.title} <span className="font-normal text-ink-3">({w.lines === 1 ? '1 line' : `${w.lines} lines`})</span>
              </span>
              <span className="block text-ink-2">{w.when}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type SimplifyTab = 'steps' | 'kmap' | 'table' | 'circuit' | 'try';

function SimplifyResult({ problem }: { problem: Extract<Problem, { kind: 'simplify' }> }) {
  const { expr, variables, outputs, name } = problem;
  const hasMap = variables.length >= 2 && variables.length <= 4;
  const [target, setTarget] = useState<Target>('fewest');
  const [tab, setTab] = useState<SimplifyTab>(problem.given !== 'expression' && hasMap ? 'kmap' : 'steps');
  const [found, setFound] = useState<(SolveAnswer & { target: Target }) | null>(null);
  const [which, setWhich] = useState(0);

  useEffect(() => {
    let live = true;
    void solveWays(expr, target).then((result) => {
      if (!live) return;
      setFound({ target, ...result });
      setWhich(0);
    });
    return () => {
      live = false;
    };
  }, [expr, target]);

  const ways = found?.target === target ? found.ways : null;
  const best = ways?.[0]?.solution;
  const forms = useMemo(() => ({ sop: minimalSOP(outputs, variables), pos: minimalPOS(outputs, variables) }), [outputs, variables]);
  const answer = !best ? null : best.complete ? (best.steps[best.steps.length - 1]?.expr ?? expr) : target === 'fewest' ? simplestForm(expr) : forms[target];
  const checked = useMemo(() => answer !== null && equivalent(answer, expr).equivalent, [answer, expr]);
  const way = ways?.[which];
  const xor = useMemo(() => xorForm(outputs, variables), [outputs, variables]);
  const already = best?.complete === true && best.steps.length === 0;
  const before = literalCount(expr);
  const after = answer ? literalCount(answer) : before;
  const gates = answer ? [gateCount(expr, variables), gateCount(answer, variables)] as const : null;

  return (
    <section className="space-y-6" aria-label="Answer">
      <div className="space-y-3 border-b-2 border-ink pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl">Answer</h2>
          <div className="tabs no-print w-full sm:w-auto sm:min-w-[22rem]" role="group" aria-label="Write the answer as">
            {TARGETS.map((t) => (
              <button key={t.id} type="button" className="tab" aria-pressed={target === t.id} onClick={() => setTarget(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
        {answer ? (
          <>
            <p className="text-3xl leading-snug" data-testid="answer">
              <span className="marked">
                {name} = <ExprView expr={answer} wrap />
              </span>
            </p>
            <p className="text-ink-2">
              {checked && (variables.length > 0 ? `Checked on all ${2 ** variables.length} rows of the truth table. ` : '')}
              {already ? 'It was already as simple as it can be. ' : after < before ? `From ${before} letters down to ${after}. ` : ''}
              {gates && gates[1] < gates[0] && `The circuit goes from ${gates[0]} gates to ${gates[1]}.`}
            </p>
            {xor && !toText(answer).includes('⊕') && (
              <p className="max-w-[68ch] border-l-4 border-hi pl-3">
                <strong>Worth knowing:</strong> this is the same as <ExprView expr={xor} />, so {xor.type === 'not' ? 'an XNOR' : 'an XOR'} gate can do the whole job.
              </p>
            )}
            {found?.shorter && (
              <p className="max-w-[68ch] text-ink-2">
                There is a form with even fewer letters: <ExprView expr={found.shorter} wrap />. Reaching it with laws takes far too many lines for an exam, so use a K-map if a question wants it.
              </p>
            )}
          </>
        ) : (
          // Long questions take a few seconds, so the K-map answer comes first.
          <div>
            <p className="text-xl">
              Simplest SOP: <ExprView expr={forms.sop} wrap />
            </p>
            <Busy />
          </div>
        )}
      </div>

      <Tabs<SimplifyTab>
        tabs={[
          { id: 'steps', label: 'Steps' },
          ...(hasMap ? [{ id: 'kmap' as const, label: 'K-map' }] : []),
          ...(variables.length > 0 ? [{ id: 'table' as const, label: 'Truth table' }] : []),
          ...(variables.length > 0 ? [{ id: 'circuit' as const, label: 'Circuit' }] : []),
          ...(already || variables.length === 0 ? [] : [{ id: 'try' as const, label: 'Try it yourself' }]),
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'steps' &&
        (!ways || !best || !answer ? (
          <Busy />
        ) : already ? (
          <div className="max-w-[68ch] space-y-3">
            <p>
              <strong>Nothing to do here.</strong> No law makes this any shorter. In the exam, that is an answer too: write the expression again and say it is already in its simplest form.
            </p>
            {target === 'fewest' && <p>If your question asks for SOP or POS, choose it above. It may look different and still be correct.</p>}
          </div>
        ) : !best.complete || !way ? (
          <p className="max-w-[68ch]">
            This one is too long for me to write out law by law, but the answer above is checked and correct. {hasMap ? 'The K-map tab shows how to reach it.' : 'The truth table tab shows every row.'}
          </p>
        ) : (
          <div className="space-y-5">
            <WayPicker ways={ways.map((w) => ({ ...WAY_TEXT[w.id], lines: w.solution.steps.length }))} value={which} onChange={setWhich} />
            <p className="max-w-[68ch] text-lg">{planFor(way.solution.steps)}</p>
            <Working
              key={`${target}-${which}`}
              start={expr}
              steps={way.solution.steps}
              label="Working"
              startNote={problem.given === 'expression' ? 'The question' : problem.given === 'maxterms' ? 'Write a bracket for each 0 in the table (standard POS)' : 'Write a term for each 1 in the table (standard SOP)'}
              ending="Nothing left to simplify, so stop here."
            />
          </div>
        ))}
      {tab === 'kmap' && hasMap && <KMapAnswerPanel key={target} variables={variables} values={outputs} name={name} initialForm={target === 'pos' ? 'pos' : 'sop'} />}
      {tab === 'table' && <TablePanel problem={problem} />}
      {tab === 'circuit' && answer && <CircuitPanel given={expr} answer={answer} sop={forms.sop} pos={forms.pos} variables={variables} name={name} />}
      {tab === 'try' && (
        <div className="space-y-3">
          <p className="max-w-[68ch]">Write one line at a time and name the law you used. I check every line, and I can give you a hint.</p>
          <SimplifyChecker start={toText(expr)} />
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- don't-cares

function CellsResult({ problem }: { problem: Extract<Problem, { kind: 'cells' }> }) {
  const { variables, outputs, name } = problem;
  const hasMap = variables.length >= 2 && variables.length <= 4;
  const [tab, setTab] = useState<'kmap' | 'table' | 'circuit'>('kmap');
  const forms = useMemo(() => (hasMap ? { sop: solveKMap(variables, outputs, 'sop').answers[0]?.expr, pos: solveKMap(variables, outputs, 'pos').answers[0]?.expr } : null), [variables, outputs, hasMap]);
  if (!forms?.sop || !forms.pos) return <p>Don’t-cares need a K-map with 2 to 4 inputs.</p>;
  return (
    <section className="space-y-6" aria-label="Answer">
      <div className="space-y-3 border-b-2 border-ink pb-5">
        <h2 className="text-2xl">Answer</h2>
        <p className="text-3xl leading-snug" data-testid="answer">
          <span className="marked">
            {name} = <ExprView expr={forms.sop} wrap />
          </span>
        </p>
        <p className="max-w-[68ch] text-ink-2">
          An X is a <strong>don’t-care</strong>: that row never happens, so you may treat it as 0 or 1, whichever makes a bigger group. Some teachers’ notes leave don’t-cares out of the syllabus, so ask your teacher whether you need them.
        </p>
      </div>
      <Tabs
        tabs={[
          { id: 'kmap', label: 'K-map' },
          { id: 'table', label: 'Truth table' },
          { id: 'circuit', label: 'Circuit' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'kmap' && <KMapAnswerPanel variables={variables} values={outputs} name={name} />}
      {tab === 'table' && <TablePanel problem={problem} />}
      {tab === 'circuit' && <CircuitPanel given={null} answer={forms.sop} sop={forms.sop} pos={forms.pos} variables={variables} name={name} />}
    </section>
  );
}

// ---------------------------------------------------------------- proving

function ProofSteps({ proof, left, right }: { proof: Extract<Proof, { equal: true }>; left: Expr; right: Expr }) {
  switch (proof.kind) {
    case 'same':
      return (
        <p className="max-w-[68ch]">
          Both sides are the same thing in a different order. The Commutative law lets you swap the order, and the Associative law lets you move the brackets, so there is nothing else to prove.
        </p>
      );
    case 'table-only':
      return <p className="max-w-[68ch]">The two sides are equal on every row, but I could not write a short proof with laws. Use the truth table: it is a complete proof too.</p>;
    case 'direct': {
      const fromLeft = proof.from === 'left';
      return (
        <div className="space-y-4">
          <p className="max-w-[68ch] text-lg">
            {fromLeft ? 'Start with the left side and change it until it becomes the right side.' : 'Start with the right side, because it is easier to change, and work until it becomes the left side. That is allowed.'} {planFor(proof.steps)}
          </p>
          <Working start={fromLeft ? left : right} steps={proof.steps} label="Working" startNote={fromLeft ? 'Left side' : 'Right side'} ending={`This is the ${fromLeft ? 'right' : 'left'} side, so the two sides are equal.`} />
        </div>
      );
    }
    case 'meet':
      return (
        <div className="space-y-5">
          <p className="max-w-[68ch] text-lg">Simplify each side on its own. If both end at the same line, they are equal.</p>
          <h3 className="text-xl">Left side</h3>
          <Working start={left} steps={proof.left} label="Working for the left side" startNote="Left side" />
          <h3 className="text-xl">Right side</h3>
          <Working start={right} steps={proof.right} label="Working for the right side" startNote="Right side" ending="Both sides reach the same line, so they are equal." />
        </div>
      );
  }
}

function ProofTable({ left, right, variables }: { left: Expr; right: Expr; variables: string[] }) {
  const l = outputsOf(left, variables);
  const r = outputsOf(right, variables);
  const wrong = l.flatMap((b, i) => (b === r[i] ? [] : [i]));
  return (
    <div className="space-y-3">
      <p className="max-w-[68ch]">
        {wrong.length === 0 ? 'The last two columns match on every row. That is a full proof on its own, and it is the way to prove a law itself.' : `The two sides differ on ${wrong.length === 1 ? '1 row' : `${wrong.length} rows`}.`}
      </p>
      <TruthTable
        columns={[
          ...inputColumns(variables),
          { key: 'left', header: <ExprView expr={left} />, name: 'Left side', kind: 'output' },
          { key: 'right', header: <ExprView expr={right} />, name: 'Right side', kind: 'output' },
          { key: 'same', header: 'Same?', name: 'Same?', kind: 'output' },
        ]}
        rows={l.map((b, i) => ({ icn: i + 1, cells: { ...inputCells(variables, i), left: b, right: r[i] as Bit, same: b === r[i] ? <span className="font-semibold text-ok">Yes</span> : <span className="font-semibold text-bad">No</span> } }))}
      />
    </div>
  );
}

function ProveResult({ problem }: { problem: Extract<Problem, { kind: 'prove' }> }) {
  const { left, right, variables } = problem;
  const same = useMemo(() => equivalent(left, right), [left, right]);
  const [tab, setTab] = useState<'steps' | 'table'>(same.equivalent ? 'steps' : 'table');
  const [found, setFound] = useState<ProofAnswer | null>(null);
  const [which, setWhich] = useState(0);
  useEffect(() => {
    if (!same.equivalent) return;
    let live = true;
    void proveEqual(left, right).then((p) => live && setFound(p));
    return () => {
      live = false;
    };
  }, [left, right, same]);

  const proofs = found?.proof.equal ? [found.proof, ...(found.basic?.equal ? [found.basic] : [])] : [];
  const lines = (p: Proof) => (p.equal && p.kind === 'direct' ? p.steps.length : p.equal && p.kind === 'meet' ? p.left.length + p.right.length : 0);
  const first = found?.proof;
  const isLaw = first?.equal && first.kind === 'direct' && first.steps.length === 1;
  const proof = proofs[which];

  return (
    <section className="space-y-6" aria-label="Answer">
      <div className="space-y-2 border-b-2 border-ink pb-5">
        <h2 className="text-2xl">{same.equivalent ? 'Yes, they are equal' : 'No, they are not equal'}</h2>
        <p className="text-2xl leading-snug">
          <span className={same.equivalent ? 'marked' : ''}>
            <ExprView expr={left} wrap /> {same.equivalent ? '=' : '≠'} <ExprView expr={right} wrap />
          </span>
        </p>
        {same.equivalent ? (
          <p className="text-ink-2">{variables.length > 0 && `Checked on all ${2 ** variables.length} rows of the truth table.`}</p>
        ) : (
          <p className="max-w-[68ch]">
            When{' '}
            {variables
              .map((v) => `${v} = ${same.counterexample[v] ?? 0}`)
              .join(', ')}
            , the left side is {evaluateExpr(left, same.counterexample)} and the right side is {evaluateExpr(right, same.counterexample)}. One row like this is enough to show it cannot be proved. Check that you copied the question correctly, especially where each bar starts and ends.
          </p>
        )}
      </div>
      {variables.length > 0 && (
        <Tabs
          tabs={[...(same.equivalent ? [{ id: 'steps' as const, label: 'Proof with laws' }] : []), { id: 'table' as const, label: 'Truth table' }]}
          value={tab}
          onChange={setTab}
        />
      )}
      {tab === 'steps' && same.equivalent && (
        <div className="space-y-5">
          {!found || !proof?.equal ? (
            <Busy />
          ) : (
            <>
              {isLaw && first.equal && first.kind === 'direct' && (
                <p className="max-w-[68ch] border-l-4 border-hi pl-3">
                  This equation <strong>is</strong> the {first.steps[0]?.law}. If the question asks you to prove the law, one line is not enough: use the truth table{proofs.length > 1 ? ', or the longer proof below' : ''}.
                </p>
              )}
              <WayPicker
                ways={proofs.map((p, i) => ({ title: i === 0 ? 'Shortest proof' : WAY_TEXT['basic-laws'].title, when: i === 0 ? 'Uses any law that helps.' : WAY_TEXT['basic-laws'].when, lines: lines(p) }))}
                value={which}
                onChange={setWhich}
              />
              <ProofSteps key={which} proof={proof} left={left} right={right} />
            </>
          )}
        </div>
      )}
      {tab === 'table' && variables.length > 0 && <ProofTable left={left} right={right} variables={variables} />}
    </section>
  );
}

// ---------------------------------------------------------------- the page

const HELP: [string, string][] = [
  ['NOT A', "A'   ~A   !A   ¬A   NOT A"],
  ['A AND B', 'AB   A.B   A*B   A AND B'],
  ['A OR B', 'A + B   A | B   A OR B'],
  ['A XOR B', 'A ⊕ B   A ^ B   A XOR B'],
  ['NAND, NOR, XNOR', 'A NAND B   A NOR B   NAND(A, B, C)'],
  ['A bar over a group', "(A + B)'"],
  ['Something to prove', 'left side = right side'],
  ['Minterms or maxterms', 'F(A,B,C) = Σm(1,2,4)   ΠM(0,3)'],
  ['Don’t-cares', 'F(A,B,C) = Σm(1,2) + d(5)'],
  ['A truth table’s output column', '0110 1001   (top row first)'],
];

export default function SolvePage() {
  useTitle('Solver');
  const [params, setParams] = useSearchParams();
  const asked = params.get('q') ?? '';
  const [text, setText] = useState(asked);
  const [tried, setTried] = useState(false);
  const results = useRef<HTMLDivElement>(null);
  useEffect(() => setText(asked), [asked]);
  // A question that arrives in the link (from the home page, or shared) opens at its answer.
  const arrived = useRef(asked !== '');
  useEffect(() => {
    if (!arrived.current) return;
    const t = window.setTimeout(() => results.current?.scrollIntoView({ block: 'start' }), 80);
    return () => window.clearTimeout(t);
  }, []);
  const reading = useMemo(() => (asked ? readProblem(asked) : null), [asked]);
  const problem = reading?.ok ? reading.problem : null;

  const solve = (q: string) => {
    setText(q);
    setTried(true);
    if (!readProblem(q).ok) return;
    setParams({ q });
    window.setTimeout(() => results.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 80);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-6 md:pt-10">
      <h1 className="text-4xl sm:text-5xl">Solver</h1>
      <p className="mt-2 max-w-[60ch] text-lg text-ink-2">Type any Boolean question. You get the answer, every step with its reason, the K-map, the truth table and the circuit.</p>

      <form
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          solve(text);
        }}
      >
        <ExpressionInput value={text} onChange={setText} variables={['A', 'B', 'C', 'D']} label="Your question" placeholder="AB + A'C + BC" onSubmit={() => solve(text)} preview={<Reading text={text} />} extraKeys={EXTRA_KEYS} />
        <button type="submit" className="btn btn-primary w-full text-lg sm:w-auto sm:px-10">
          Solve it
        </button>
        {tried && !text.trim() && (
          <p role="alert" className="text-bad">
            Type a question first, or pick one below.
          </p>
        )}
      </form>

      <details className="mt-4">
        <summary className="cursor-pointer font-semibold text-accent">What can I type?</summary>
        <dl className="mt-2">
          {HELP.map(([what, how]) => (
            <div key={what} className="grid gap-x-4 border-b border-rule py-2 sm:grid-cols-[16rem_minmax(0,1fr)]">
              <dt>{what}</dt>
              <dd className="whitespace-pre-wrap font-mono">{how}</dd>
            </div>
          ))}
        </dl>
      </details>

      <div ref={results} className="mt-10 scroll-mt-20 space-y-6">
        {problem ? (
          <>
            <Notes notes={problem.notes} />
            {problem.kind === 'simplify' && <SimplifyResult key={asked} problem={problem} />}
            {problem.kind === 'cells' && <CellsResult key={asked} problem={problem} />}
            {problem.kind === 'prove' && <ProveResult key={asked} problem={problem} />}
          </>
        ) : (
          <section aria-labelledby="examples">
            <h2 id="examples" className="text-2xl">
              Try one of these
            </h2>
            <ul className="mt-3 divide-y divide-rule border-y border-rule">
              {EXAMPLES.map((e) => (
                <li key={e.q}>
                  <button type="button" onClick={() => solve(e.q)} className="grid w-full gap-x-6 gap-y-0.5 px-2 py-3 text-left hover:bg-surface-2 sm:grid-cols-[16rem_minmax(0,1fr)]">
                    <span className="text-ink-2">{e.say}</span>
                    <span className="font-mono font-semibold text-accent">{e.q}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="text-ink-2">
          Not sure what a law says? See{' '}
          <Link to="/laws" className="font-semibold text-accent underline underline-offset-2">
            all the laws on one page
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
