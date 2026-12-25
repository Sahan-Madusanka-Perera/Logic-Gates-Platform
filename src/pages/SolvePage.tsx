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
import { planFor, wayText, xorForm } from '@/lib/logic/tutor';
import type { Bit } from '@/lib/logic/types';
import { lawIn, type Say, useLang, useSay } from '@/i18n';
import { indexToBits } from '@/lib/logic/gates';
import { proveEqual, solveWays } from '@/lib/solver/client';
import type { ProofAnswer, SolveAnswer } from '@/lib/solver/worker';

const EXAMPLES: { q: string; what: string; si: string }[] = [
  { q: "A.B + A'.C + B.C", what: 'Simplify an expression', si: 'ප්‍රකාශනයක් සුළු කිරීම' },
  { q: "A + A'.B = A + B", what: 'Prove two sides are equal', si: 'දෙපැත්ත සමාන බව ඔප්පු කිරීම' },
  { q: 'F(A, B, C) = Σm(1, 2, 3, 5, 7)', what: 'Start from minterms', si: 'ගුණිත පදවලින් (minterms) පටන් ගැනීම' },
  { q: '(A NAND B) NAND (A NAND C)', what: 'Use gate names', si: 'ද්වාර නම් යෙදීම' },
];

const EXTRA_KEYS = [
  { k: ' = ', label: '=', aria: 'equals' },
  { k: 'Σm(', label: 'Σm(', aria: 'minterm list' },
  { k: ', ', label: ',', aria: 'comma' },
];

function Reading({ text }: { text: string }) {
  const lang = useLang();
  const say = useSay();
  const r = useMemo(() => readProblem(text, lang), [text, lang]);
  if (!text.trim()) return <span className="text-ink-3">{say("Type A' for NOT A, AB or A.B for AND, and A + B for OR.", "NOT A සඳහා A', AND සඳහා AB හෝ A.B, OR සඳහා A + B ටයිප් කරන්න.")}</span>;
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
      <span className="text-ink-3">{say('I read this as', 'මම කියෙව්වේ මෙසේයි:')}</span>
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

function Busy() {
  const say = useSay();
  return (
    <p className="py-6 text-ink-2" role="status">
      {say('Working out the steps…', 'පියවර සකසමින්…')}
    </p>
  );
}

function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (t: T) => void }) {
  const say = useSay();
  return (
    <div className="tabs no-print" role="group" aria-label={say('Ways to see the answer', 'පිළිතුර බලන ආකාර')}>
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
  const say = useSay();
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
        <Form label={say('Minterms (1s)', 'ගුණිත පද (1)')}>{rows(1).length ? `Σm(${rows(1).join(', ')})` : say('None. The output is never 1.', 'නැත. ප්‍රතිදානය කවදාවත් 1 නොවේ.')}</Form>
        <Form label={say('Maxterms (0s)', 'එකතු පද (0)')}>{rows(0).length ? `ΠM(${rows(0).join(', ')})` : say('None. The output is never 0.', 'නැත. ප්‍රතිදානය කවදාවත් 0 නොවේ.')}</Form>
        {rows(null).length > 0 && <Form label={say('Don’t-cares', 'Don’t-care')}>d({rows(null).join(', ')})</Form>}
        {bits && (
          <>
            <Form label={say('Standard SOP', 'සම්මත SOP')}>
              <ExprView expr={canonicalSOP(bits, variables)} wrap />
            </Form>
            <Form label={say('Standard POS', 'සම්මත POS')}>
              <ExprView expr={canonicalPOS(bits, variables)} wrap />
            </Form>
            <Form label={say('Simplest SOP', 'සරලම SOP')}>
              <ExprView expr={minimalSOP(bits, variables)} wrap />
            </Form>
            <Form label={say('Simplest POS', 'සරලම POS')}>
              <ExprView expr={minimalPOS(bits, variables)} wrap />
            </Form>
          </>
        )}
        <p className="pt-3 text-ink-2">{say('Minterm and maxterm numbers start at 0. The ICN in the table starts at 1, so minterm 0 is on row 1.', 'ගුණිත පද සහ එකතු පද අංක 0 සිට පටන් ගනී. වගුවේ ICN පටන් ගන්නේ 1 සිටයි. ඒ නිසා minterm 0 ඇත්තේ 1 වන පේළියේයි.')}</p>
      </dl>
    </div>
  );
}

// ---------------------------------------------------------------- simplifying

const TARGETS: { id: Target; label: string; si: string }[] = [
  { id: 'fewest', label: 'Simplest form', si: 'සරලම ආකාරය' },
  { id: 'sop', label: 'SOP', si: 'SOP' },
  { id: 'pos', label: 'POS', si: 'POS' },
];

function WayPicker({ ways, value, onChange }: { ways: { title: string; when: string; lines: number }[]; value: number; onChange: (i: number) => void }) {
  const say = useSay();
  if (ways.length < 2) return null;
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 font-semibold">{say(`There are ${ways.length} good ways to do this, and ${ways.length === 2 ? 'both' : 'all'} are correct.`, `මෙය කළ හැකි හොඳ ක්‍රම ${ways.length}ක් ඇත. ${ways.length === 2 ? 'දෙකම' : 'සියල්ලම'} හරි.`)}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {ways.map((w, i) => (
          <label key={w.title} className={`flex cursor-pointer gap-3 rounded-lg border-[1.5px] p-3 ${i === value ? 'border-ink bg-surface-2' : 'border-line-strong bg-surface hover:bg-surface-2'}`}>
            <input type="radio" name="way" checked={i === value} onChange={() => onChange(i)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]" />
            <span>
              <span className="font-semibold">
                {w.title} <span className="font-normal text-ink-3">({say(w.lines === 1 ? '1 line' : `${w.lines} lines`, `පේළි ${w.lines}`)})</span>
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
  const lang = useLang();
  const say = useSay();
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
    <section className="space-y-6" aria-label={say('Answer', 'පිළිතුර')}>
      <div className="space-y-3 border-b-2 border-ink pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl">{say('Answer', 'පිළිතුර')}</h2>
          <div className="tabs no-print w-full sm:w-auto sm:min-w-[22rem]" role="group" aria-label={say('Write the answer as', 'පිළිතුර ලියන ආකාරය')}>
            {TARGETS.map((t) => (
              <button key={t.id} type="button" className="tab" aria-pressed={target === t.id} onClick={() => setTarget(t.id)}>
                {say(t.label, t.si)}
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
              {checked && (variables.length > 0 ? say(`Checked on all ${2 ** variables.length} rows of the truth table. `, `සත්‍යතා වගුවේ පේළි ${2 ** variables.length}ම පරීක්ෂා කළා. `) : '')}
              {already ? say('It was already as simple as it can be. ', 'මෙය දැනටමත් සරලම ආකාරයේ ඇත. ') : after < before ? say(`From ${before} letters down to ${after}. `, `අකුරු ${before} සිට ${after} දක්වා අඩු වුණා. `) : ''}
              {gates && gates[1] < gates[0] && say(`The circuit goes from ${gates[0]} gates to ${gates[1]}.`, `පරිපථයේ ද්වාර ${gates[0]} සිට ${gates[1]} දක්වා අඩු වේ.`)}
            </p>
            {xor && !toText(answer).includes('⊕') && (
              <p className="max-w-[68ch] border-l-4 border-hi pl-3">
                <strong>{say('Worth knowing:', 'දැනගෙන සිටීම හොඳයි:')}</strong> {say('this is the same as', 'මෙය සමාන වන්නේ')} <ExprView expr={xor} />
                {say(`, so ${xor.type === 'not' ? 'an XNOR' : 'an XOR'} gate can do the whole job.`, ` ටයි. ඒ නිසා එක් ${xor.type === 'not' ? 'XNOR' : 'XOR'} ද්වාරයකින් මුළු වැඩේම කළ හැකිය.`)}
              </p>
            )}
            {found?.shorter && (
              <p className="max-w-[68ch] text-ink-2">
                {say('There is a form with even fewer letters:', 'තවත් අඩු අකුරු ගණනක් ඇති ආකාරයක් තිබේ:')} <ExprView expr={found.shorter} wrap />.{' '}
                {say('Reaching it with laws takes far too many lines for an exam, so use a K-map if a question wants it.', 'නීතිවලින් එය ලබා ගැනීමට විභාගයකට වැඩි පේළි ගණනක් අවශ්‍යයි. ප්‍රශ්නයකින් එය ඉල්ලුවොත් කානෝ සිතියමක් යොදන්න.')}
              </p>
            )}
          </>
        ) : (
          // Long questions take a few seconds, so the K-map answer comes first.
          <div>
            <p className="text-xl">
              {say('Simplest SOP:', 'සරලම SOP:')} <ExprView expr={forms.sop} wrap />
            </p>
            <Busy />
          </div>
        )}
      </div>

      <Tabs<SimplifyTab>
        tabs={[
          { id: 'steps', label: say('Steps', 'පියවර') },
          ...(hasMap ? [{ id: 'kmap' as const, label: 'K-map' }] : []),
          ...(variables.length > 0 ? [{ id: 'table' as const, label: say('Truth table', 'සත්‍යතා වගුව') }] : []),
          ...(variables.length > 0 ? [{ id: 'circuit' as const, label: say('Circuit', 'පරිපථය') }] : []),
          ...(already || variables.length === 0 ? [] : [{ id: 'try' as const, label: say('Try it yourself', 'ඔබම කර බලන්න') }]),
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
              <strong>{say('Nothing to do here.', 'මෙහි කිරීමට දෙයක් නැත.')}</strong> {say('No law makes this any shorter. In the exam, that is an answer too: write the expression again and say it is already in its simplest form.', 'කිසිම නීතියකින් මෙය තවත් කෙටි කළ නොහැක. විභාගයේදී එයත් පිළිතුරකි: ප්‍රකාශනය නැවත ලියා, එය දැනටමත් සරලම ආකාරයේ ඇති බව ලියන්න.')}
            </p>
            {target === 'fewest' && <p>{say('If your question asks for SOP or POS, choose it above. It may look different and still be correct.', 'ප්‍රශ්නයෙන් SOP හෝ POS අසා ඇත්නම් උඩින් එය තෝරන්න. පෙනුම වෙනස් වුණත් එය හරි විය හැකිය.')}</p>}
          </div>
        ) : !best.complete || !way ? (
          <p className="max-w-[68ch]">
            {say('This one is too long for me to write out law by law, but the answer above is checked and correct.', 'මෙය නීතියෙන් නීතිය ලිවීමට දිග වැඩියි. නමුත් උඩ ඇති පිළිතුර පරීක්ෂා කර ඇත, එය නිවැරදියි.')}{' '}
            {hasMap ? say('The K-map tab shows how to reach it.', 'එය ලැබෙන හැටි K-map කොටසේ බලන්න.') : say('The truth table tab shows every row.', 'සත්‍යතා වගුව කොටසේ සියලු පේළි ඇත.')}
          </p>
        ) : (
          <div className="space-y-5">
            <WayPicker ways={ways.map((w) => ({ ...wayText(w.id, lang), lines: w.solution.steps.length }))} value={which} onChange={setWhich} />
            <p className="max-w-[68ch] text-lg">{planFor(way.solution.steps, lang)}</p>
            <Working
              key={`${target}-${which}`}
              start={expr}
              steps={way.solution.steps}
              label={say('Working', 'විසඳුම')}
              startNote={
                problem.given === 'expression'
                  ? say('The question', 'ප්‍රශ්නය')
                  : problem.given === 'maxterms'
                    ? say('Write a bracket for each 0 in the table (standard POS)', 'වගුවේ එක් එක් 0 සඳහා වරහනක් ලියන්න (සම්මත POS)')
                    : say('Write a term for each 1 in the table (standard SOP)', 'වගුවේ එක් එක් 1 සඳහා පදයක් ලියන්න (සම්මත SOP)')
              }
              ending={say('Nothing left to simplify, so stop here.', 'තවත් සුළු කිරීමට දෙයක් නැත. මෙතැනින් නවතින්න.')}
            />
          </div>
        ))}
      {tab === 'kmap' && hasMap && <KMapAnswerPanel key={target} variables={variables} values={outputs} name={name} initialForm={target === 'pos' ? 'pos' : 'sop'} />}
      {tab === 'table' && <TablePanel problem={problem} />}
      {tab === 'circuit' && answer && <CircuitPanel given={expr} answer={answer} sop={forms.sop} pos={forms.pos} variables={variables} name={name} />}
      {tab === 'try' && (
        <div className="space-y-3">
          <p className="max-w-[68ch]">{say('Write one line at a time and name the law you used. I check every line, and I can give you a hint.', 'වරකට එක් පේළියක් ලියා, යෙදූ නීතිය තෝරන්න. හැම පේළියක්ම මම පරීක්ෂා කරන්නම්. අවශ්‍ය නම් ඉඟියකුත් දෙන්නම්.')}</p>
          <SimplifyChecker start={toText(expr)} />
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- don't-cares

function CellsResult({ problem }: { problem: Extract<Problem, { kind: 'cells' }> }) {
  const { variables, outputs, name } = problem;
  const say = useSay();
  const hasMap = variables.length >= 2 && variables.length <= 4;
  const [tab, setTab] = useState<'kmap' | 'table' | 'circuit'>('kmap');
  const forms = useMemo(() => (hasMap ? { sop: solveKMap(variables, outputs, 'sop').answers[0]?.expr, pos: solveKMap(variables, outputs, 'pos').answers[0]?.expr } : null), [variables, outputs, hasMap]);
  if (!forms?.sop || !forms.pos) return <p>{say('Don’t-cares need a K-map with 2 to 4 inputs.', 'Don’t-care සඳහා ආදාන 2 සිට 4 දක්වා ඇති කානෝ සිතියමක් අවශ්‍යයි.')}</p>;
  return (
    <section className="space-y-6" aria-label={say('Answer', 'පිළිතුර')}>
      <div className="space-y-3 border-b-2 border-ink pb-5">
        <h2 className="text-2xl">{say('Answer', 'පිළිතුර')}</h2>
        <p className="text-3xl leading-snug" data-testid="answer">
          <span className="marked">
            {name} = <ExprView expr={forms.sop} wrap />
          </span>
        </p>
        <p className="max-w-[68ch] text-ink-2">
          {say(
            'An X is a don’t-care: that row never happens, so you may treat it as 0 or 1, whichever makes a bigger group. Some teachers’ notes leave don’t-cares out of the syllabus, so ask your teacher whether you need them.',
            'X යනු don’t-care අවස්ථාවකි: ඒ පේළිය කවදාවත් සිදු නොවේ. ඒ නිසා කාණ්ඩය විශාල වන ලෙස එය 0 හෝ 1 ලෙස ගත හැකිය. සමහර සටහන්වල don’t-care විෂය නිර්දේශයේ නැත. ඔබට අවශ්‍යදැයි ගුරුවරයාගෙන් අසන්න.',
          )}
        </p>
      </div>
      <Tabs
        tabs={[
          { id: 'kmap', label: 'K-map' },
          { id: 'table', label: say('Truth table', 'සත්‍යතා වගුව') },
          { id: 'circuit', label: say('Circuit', 'පරිපථය') },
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
  const lang = useLang();
  const say = useSay();
  switch (proof.kind) {
    case 'same':
      return (
        <p className="max-w-[68ch]">
          {say(
            'Both sides are the same thing in a different order. The Commutative law lets you swap the order, and the Associative law lets you move the brackets, so there is nothing else to prove.',
            'දෙපැත්තේම ඇත්තේ එකම දේ, වෙනස් පිළිවෙළකට. න්‍යාදේශ න්‍යායෙන් පිළිවෙළ මාරු කළ හැකිය, සංඝටන න්‍යායෙන් වරහන් මාරු කළ හැකිය. ඔප්පු කිරීමට වෙන කිසිවක් නැත.',
          )}
        </p>
      );
    case 'table-only':
      return <p className="max-w-[68ch]">{say('The two sides are equal on every row, but I could not write a short proof with laws. Use the truth table: it is a complete proof too.', 'හැම පේළියකම දෙපැත්ත සමානයි, නමුත් නීතිවලින් කෙටි ඔප්පු කිරීමක් ලිවීමට නොහැකි වුණා. සත්‍යතා වගුව යොදන්න: එයත් සම්පූර්ණ ඔප්පු කිරීමකි.')}</p>;
    case 'direct': {
      const fromLeft = proof.from === 'left';
      return (
        <div className="space-y-4">
          <p className="max-w-[68ch] text-lg">
            {fromLeft
              ? say('Start with the left side and change it until it becomes the right side.', 'වම් පැත්තෙන් පටන් ගෙන, එය දකුණු පැත්ත වන තුරු වෙනස් කරන්න.')
              : say('Start with the right side, because it is easier to change, and work until it becomes the left side. That is allowed.', 'දකුණු පැත්ත වෙනස් කිරීම පහසු නිසා එයින් පටන් ගෙන, වම් පැත්ත ලැබෙන තුරු කරගෙන යන්න. එසේ කිරීමට අවසර ඇත.')}{' '}
            {planFor(proof.steps, lang)}
          </p>
          <Working start={fromLeft ? left : right} steps={proof.steps} label={say('Working', 'විසඳුම')} startNote={fromLeft ? say('Left side', 'වම් පැත්ත') : say('Right side', 'දකුණු පැත්ත')} ending={say(`This is the ${fromLeft ? 'right' : 'left'} side, so the two sides are equal.`, `මෙය ${fromLeft ? 'දකුණු' : 'වම්'} පැත්තයි. ඒ නිසා දෙපැත්ත සමානයි.`)} />
        </div>
      );
    }
    case 'meet':
      return (
        <div className="space-y-5">
          <p className="max-w-[68ch] text-lg">{say('Simplify each side on its own. If both end at the same line, they are equal.', 'එක් එක් පැත්ත වෙන වෙනම සුළු කරන්න. දෙකම එකම පේළියකින් අවසන් වේ නම් ඒවා සමානයි.')}</p>
          <h3 className="text-xl">{say('Left side', 'වම් පැත්ත')}</h3>
          <Working start={left} steps={proof.left} label={say('Working for the left side', 'වම් පැත්තේ විසඳුම')} startNote={say('Left side', 'වම් පැත්ත')} />
          <h3 className="text-xl">{say('Right side', 'දකුණු පැත්ත')}</h3>
          <Working start={right} steps={proof.right} label={say('Working for the right side', 'දකුණු පැත්තේ විසඳුම')} startNote={say('Right side', 'දකුණු පැත්ත')} ending={say('Both sides reach the same line, so they are equal.', 'දෙපැත්තෙන්ම එකම පේළිය ලැබේ. ඒ නිසා ඒවා සමානයි.')} />
        </div>
      );
  }
}

function ProofTable({ left, right, variables }: { left: Expr; right: Expr; variables: string[] }) {
  const say = useSay();
  const l = outputsOf(left, variables);
  const r = outputsOf(right, variables);
  const wrong = l.flatMap((b, i) => (b === r[i] ? [] : [i]));
  return (
    <div className="space-y-3">
      <p className="max-w-[68ch]">
        {wrong.length === 0
          ? say('The last two columns match on every row. That is a full proof on its own, and it is the way to prove a law itself.', 'දෙපැත්තේ තීරු දෙක හැම පේළියකම සමානයි. එයම සම්පූර්ණ ඔප්පු කිරීමකි. නීතියක් ඔප්පු කරන්නේත් මෙසේයි.')
          : say(`The two sides differ on ${wrong.length === 1 ? '1 row' : `${wrong.length} rows`}.`, `පේළි ${wrong.length}කදී දෙපැත්ත වෙනස්.`)}
      </p>
      <TruthTable
        columns={[
          ...inputColumns(variables),
          { key: 'left', header: <ExprView expr={left} />, name: say('Left side', 'වම් පැත්ත'), kind: 'output' },
          { key: 'right', header: <ExprView expr={right} />, name: say('Right side', 'දකුණු පැත්ත'), kind: 'output' },
          { key: 'same', header: say('Same?', 'සමානද?'), name: say('Same?', 'සමානද?'), kind: 'output' },
        ]}
        rows={l.map((b, i) => ({ icn: i + 1, cells: { ...inputCells(variables, i), left: b, right: r[i] as Bit, same: b === r[i] ? <span className="font-semibold text-ok">{say('Yes', 'ඔව්')}</span> : <span className="font-semibold text-bad">{say('No', 'නැත')}</span> } }))}
      />
    </div>
  );
}

function notEqual({ left, right, variables }: Extract<Problem, { kind: 'prove' }>, row: Record<string, Bit>, say: Say): string {
  const at = variables.map((v) => `${v} = ${row[v] ?? 0}`).join(', ');
  const [l, r] = [evaluateExpr(left, row), evaluateExpr(right, row)];
  return say(
    `When ${at}, the left side is ${l} and the right side is ${r}. One row like this is enough to show it cannot be proved. Check that you copied the question correctly, especially where each bar starts and ends.`,
    `${at} විට වම් පැත්ත ${l}, දකුණු පැත්ත ${r}. මෙවැනි එක් පේළියක් ඇති, මෙය ඔප්පු කළ නොහැකි බව පෙන්වීමට. ප්‍රශ්නය හරියට පිටපත් කළාදැයි බලන්න. විශේෂයෙන් එක් එක් bar එක පටන් ගන්නා සහ අවසන් වන තැන බලන්න.`,
  );
}

const lawItselfSi = (law: string, longer: boolean) =>
  `මේ සමීකරණයම ${lawIn(law, 'si')} වේ. ප්‍රශ්නයෙන් ඒ නීතියම ඔප්පු කරන්නැයි ඇසුවොත් එක් පේළියක් මදි: සත්‍යතා වගුව යොදන්න${longer ? ', නැත්නම් පහත ඇති දිගු ඔප්පු කිරීම යොදන්න' : ''}.`;

function ProveResult({ problem }: { problem: Extract<Problem, { kind: 'prove' }> }) {
  const lang = useLang();
  const say = useSay();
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
    <section className="space-y-6" aria-label={say('Answer', 'පිළිතුර')}>
      <div className="space-y-2 border-b-2 border-ink pb-5">
        <h2 className="text-2xl">{same.equivalent ? say('Yes, they are equal', 'ඔව්, දෙපැත්ත සමානයි') : say('No, they are not equal', 'නැත, දෙපැත්ත සමාන නැත')}</h2>
        <p className="text-2xl leading-snug">
          <span className={same.equivalent ? 'marked' : ''}>
            <ExprView expr={left} wrap /> {same.equivalent ? '=' : '≠'} <ExprView expr={right} wrap />
          </span>
        </p>
        {same.equivalent ? (
          <p className="text-ink-2">{variables.length > 0 && say(`Checked on all ${2 ** variables.length} rows of the truth table.`, `සත්‍යතා වගුවේ පේළි ${2 ** variables.length}ම පරීක්ෂා කළා.`)}</p>
        ) : (
          <p className="max-w-[68ch]">
            {notEqual(problem, same.counterexample, say)}
          </p>
        )}
      </div>
      {variables.length > 0 && (
        <Tabs
          tabs={[...(same.equivalent ? [{ id: 'steps' as const, label: say('Proof with laws', 'නීතිවලින් ඔප්පු කිරීම') }] : []), { id: 'table' as const, label: say('Truth table', 'සත්‍යතා වගුව') }]}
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
                  {lang === 'si' ? (
                    lawItselfSi(first.steps[0]?.law ?? '', proofs.length > 1)
                  ) : (
                    <>
                      This equation <strong>is</strong> the {first.steps[0]?.law}. If the question asks you to prove the law, one line is not enough: use the truth table{proofs.length > 1 ? ', or the longer proof below' : ''}.
                    </>
                  )}
                </p>
              )}
              <WayPicker
                ways={proofs.map((p, i) => ({ title: i === 0 ? say('Shortest proof', 'කෙටිම ඔප්පු කිරීම') : wayText('basic-laws', lang).title, when: i === 0 ? say('Uses any law that helps.', 'උදව් වන ඕනෑම නීතියක් යොදයි.') : wayText('basic-laws', lang).when, lines: lines(p) }))}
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

const HELP: [string, string, string?][] = [
  ['NOT A', "A'   ~A   !A   ¬A   NOT A"],
  ['A AND B', 'AB   A.B   A*B   A AND B'],
  ['A OR B', 'A + B   A | B   A OR B'],
  ['A XOR B', 'A ⊕ B   A ^ B   A XOR B'],
  ['NAND, NOR, XNOR', 'A NAND B   A NOR B   NAND(A, B, C)'],
  ['A bar over a group', "(A + B)'", 'කාණ්ඩයක් උඩ bar එකක්'],
  ['Something to prove', "A + A'B = A + B", 'ඔප්පු කළ යුතු දෙයක්'],
  ['Minterms or maxterms', 'F(A,B,C) = Σm(1,2,4)   ΠM(0,3)', 'ගුණිත පද හෝ එකතු පද'],
  ['Don’t-cares', 'F(A,B,C) = Σm(1,2) + d(5)'],
  ['A truth table’s output column (top row first)', '0110 1001', 'සත්‍යතා වගුවක ප්‍රතිදාන තීරුව (උඩ පේළියේ සිට)'],
];

export default function SolvePage() {
  const lang = useLang();
  const say = useSay();
  useTitle(say('Solver', 'විසඳන්න'));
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
  const reading = useMemo(() => (asked ? readProblem(asked, lang) : null), [asked, lang]);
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
      <h1 className="text-4xl sm:text-5xl">{say('Solver', 'ප්‍රශ්න විසඳන්න')}</h1>
      <p className="mt-2 max-w-[60ch] text-lg text-ink-2">{say('Type any Boolean question. You get the answer, every step with its reason, the K-map, the truth table and the circuit.', 'ඕනෑම බූලීය ප්‍රශ්නයක් ටයිප් කරන්න. පිළිතුර, හේතුවත් සමඟ හැම පියවරක්ම, කානෝ සිතියම, සත්‍යතා වගුව සහ පරිපථය ලැබේ.')}</p>

      <form
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          solve(text);
        }}
      >
        <ExpressionInput value={text} onChange={setText} variables={['A', 'B', 'C', 'D']} label={say('Your question', 'ඔබේ ප්‍රශ්නය')} placeholder="AB + A'C + BC" onSubmit={() => solve(text)} preview={<Reading text={text} />} extraKeys={EXTRA_KEYS} />
        <button type="submit" className="btn btn-primary w-full text-lg sm:w-auto sm:px-10">
          {say('Solve it', 'විසඳන්න')}
        </button>
        {tried && !text.trim() && (
          <p role="alert" className="text-bad">
            {say('Type a question first, or pick one below.', 'පළමුව ප්‍රශ්නයක් ටයිප් කරන්න, නැත්නම් පහතින් එකක් තෝරන්න.')}
          </p>
        )}
      </form>

      <details className="mt-4">
        <summary className="cursor-pointer font-semibold text-accent">{say('What can I type?', 'ටයිප් කළ හැක්කේ මොනවාද?')}</summary>
        <dl className="mt-2">
          {HELP.map(([what, how, si]) => (
            <div key={what} className="grid gap-x-4 border-b border-rule py-2 sm:grid-cols-[16rem_minmax(0,1fr)]">
              <dt>{say(what, si ?? what)}</dt>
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
              {say('Try one of these', 'මේවායින් එකක් උත්සාහ කරන්න')}
            </h2>
            <ul className="mt-3 divide-y divide-rule border-y border-rule">
              {EXAMPLES.map((e) => (
                <li key={e.q}>
                  <button type="button" onClick={() => solve(e.q)} className="grid w-full gap-x-6 gap-y-0.5 px-2 py-3 text-left hover:bg-surface-2 sm:grid-cols-[16rem_minmax(0,1fr)]">
                    <span className="text-ink-2">{say(e.what, e.si)}</span>
                    <span className="font-mono font-semibold text-accent">{e.q}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="text-ink-2">
          {say('Not sure what a law says? See', 'නීතියකින් කියන දේ අමතකද?')}{' '}
          <Link to="/laws" className="font-semibold text-accent underline underline-offset-2">
            {say('all the laws on one page', 'සියලු නීති එක පිටුවක බලන්න')}
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
