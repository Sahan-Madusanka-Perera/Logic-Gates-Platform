import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useTitle } from '@/app/useTitle';
import { ExpressionInput } from '@/components/expr/ExpressionInput';
import { KMapGrid } from '@/components/kmap/KMapGrid';
import { KMapTrainer } from '@/components/kmap/KMapTrainer';
import { RichInline } from '@/components/RichText';
import { KMapAnswerPanel } from '@/components/solve/KMapAnswerPanel';
import { useLang, useSay } from '@/i18n';
import { cellIndex, kmapLayout } from '@/lib/logic/kmap';
import { readProblem } from '@/lib/logic/reader';
import type { Bit } from '@/lib/logic/types';

type Value = Bit | null;
const LETTERS = ['A', 'B', 'C', 'D'];
const START: Value[] = [0, 1, 1, 1, 0, 1, 0, 1];

const fits = (letters: number) => letters >= 2 && letters <= 4;

export default function KMapPage() {
  const lang = useLang();
  const say = useSay();
  useTitle(say('K-map', 'කානෝ සිතියම (K-map)'));
  const [variables, setVariables] = useState(LETTERS.slice(0, 3));
  const [values, setValues] = useState<Value[]>(START);
  const [text, setText] = useState('');
  const [asked, setAsked] = useState<string | null>(null);
  const [useX, setUseX] = useState(false);
  const [mode, setMode] = useState<'answer' | 'self'>('answer');
  const layout = kmapLayout(variables);
  const count = (v: Value) => values.filter((x) => x === v).length;
  const xs = count(null);
  // Read again when the language changes, so that messages follow it.
  const read = useMemo(() => (asked === null ? null : readProblem(asked, lang)), [asked, lang]);
  const message = !read
    ? null
    : !read.ok
      ? read.message
      : read.problem.kind === 'prove'
        ? say('That is an equation to prove. Put one side of it here, or use the Solver to prove it.', 'මෙය ඔප්පු කළ යුතු සමීකරණයකි. එහි එක් පැත්තක් මෙහි දමන්න, නැත්නම් “විසඳන්න” පිටුවෙන් ඔප්පු කරන්න.')
        : fits(read.problem.variables.length)
          ? null
          : say(
              `A K-map needs 2, 3 or 4 letters, and this has ${read.problem.variables.length}.${read.problem.variables.length > 4 ? ' The Solver can simplify it with laws.' : ''}`,
              `කානෝ සිතියමකට අකුරු 2, 3 හෝ 4ක් අවශ්‍යයි. මෙහි ඇත්තේ ${read.problem.variables.length}කි.${read.problem.variables.length > 4 ? ' “විසඳන්න” පිටුවෙන් එය නීතිවලින් සුළු කළ හැකිය.' : ''}`,
            );
  const notes = read?.ok && message === null ? read.problem.notes : [];

  const setSize = (n: number) => {
    setVariables(LETTERS.slice(0, n));
    setValues(Array.from({ length: 2 ** n }, (): Value => 0));
    setAsked(null);
  };

  const fill = () => {
    setAsked(text);
    const r = readProblem(text);
    if (!r.ok || r.problem.kind === 'prove' || !fits(r.problem.variables.length)) return;
    const p = r.problem;
    setVariables([...p.variables]);
    setValues([...p.outputs]);
    if (p.kind === 'cells' && p.outputs.includes(null)) setUseX(true);
  };

  const tap = (i: number) => setValues((vs) => vs.map((v, k): Value => (k !== i ? v : v === 0 ? 1 : v === 1 && useX ? null : 0)));
  const all = (v: Value) => setValues((vs) => vs.map(() => v));

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-6 md:pt-10">
      <h1 className="text-4xl sm:text-5xl">{say('K-map', 'කානෝ සිතියම (K-map)')}</h1>
      <p className="mt-2 max-w-[62ch] text-lg text-ink-2">{say('Fill in the map in any way you like. You get the groups, the reason for each one, and every simplest answer.', 'ඔබ කැමති ක්‍රමයකින් සිතියම පුරවන්න. කාණ්ඩ, එක් එක් කාණ්ඩයට හේතුව සහ සරලම පිළිතුරු සියල්ල ලැබේ.')}</p>

      <section className="mt-8 grid gap-8 lg:grid-cols-[auto_minmax(0,1fr)]" aria-labelledby="fill">
        <div className="space-y-3">
          <h2 id="fill" className="text-2xl">
            1. {say('Fill in the map', 'සිතියම පුරවන්න')}
          </h2>
          <div className="tabs" role="radiogroup" aria-label={say('Number of letters', 'අකුරු ගණන')}>
            {[2, 3, 4].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={variables.length === n} className="tab" onClick={() => setSize(n)}>
                {say(`${n} letters`, `අකුරු ${n}`)}
              </button>
            ))}
          </div>
          <p>
            {say('Tap a cell to change it:', 'කෝෂයක් ඔබා අගය මාරු කරන්න:')} 0, 1{useX ? ', X' : ''}.
          </p>
          <KMapGrid layout={layout} values={(c) => values[cellIndex(layout, c)] ?? null} blank="X" onCellClick={(c) => tap(cellIndex(layout, c))} showIndex />
          <p className="text-ink-2" role="status">
            {say(`${count(1)} with 1, ${count(0)} with 0${xs > 0 ? `, ${xs} with X` : ''}.`, `1 ඇති කෝෂ ${count(1)}, 0 ඇති කෝෂ ${count(0)}${xs > 0 ? `, X ඇති කෝෂ ${xs}` : ''}.`)}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => all(0)}>
              {say('All 0', 'සියල්ල 0')}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => all(1)}>
              {say('All 1', 'සියල්ල 1')}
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
              label={say('Or fill it from an expression or a list', 'නැත්නම් ප්‍රකාශනයකින් හෝ ලැයිස්තුවකින් පුරවන්න')}
              placeholder={say("A'B + CD   or   Σm(0, 2, 5, 7)", "A'B + CD   හෝ   Σm(0, 2, 5, 7)")}
              onSubmit={fill}
              preview={<span className="text-ink-3">{say('An expression, Σm(…), ΠM(…) or an output column such as 0110 1001.', 'ප්‍රකාශනයක්, Σm(…), ΠM(…) හෝ 0110 1001 වැනි ප්‍රතිදාන තීරුවක්.')}</span>}
              extraKeys={[
                { k: 'Σm(', label: 'Σm(', aria: 'minterm list' },
                { k: 'ΠM(', label: 'ΠM(', aria: 'maxterm list' },
                { k: ', ', label: ',', aria: 'comma' },
              ]}
            />
            <button type="submit" className="btn btn-primary">
              {say('Fill the map', 'සිතියම පුරවන්න')}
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
              <span className="font-semibold">{say('Use X (don’t-care) cells', 'X (don’t-care) කෝෂ යොදන්න')}</span>
              <span className="block text-ink-2">{say('Extra. The teacher notes mark this as not in the syllabus, but some tutors teach it.', 'අමතරයි. ගුරු සටහන්වල මෙය විෂය නිර්දේශයේ නැති ලෙස සලකුණු කර ඇත. නමුත් සමහර ගුරුවරුන් උගන්වයි.')}</span>
            </span>
          </label>
        </div>
      </section>

      <section className="mt-10 space-y-5 border-t-2 border-ink pt-6" aria-labelledby="group">
        <h2 id="group" className="text-2xl">
          2. {say('Make the groups', 'කාණ්ඩ සාදන්න')}
        </h2>
        <div className="tabs max-w-lg" role="group" aria-label={say('Who makes the groups', 'කාණ්ඩ සාදන්නේ කවුද')}>
          <button type="button" className="tab" aria-pressed={mode === 'answer'} onClick={() => setMode('answer')}>
            {say('Show me the answer', 'පිළිතුර පෙන්වන්න')}
          </button>
          <button type="button" className="tab" aria-pressed={mode === 'self'} onClick={() => setMode('self')}>
            {say('Let me try first', 'මුලින් මම උත්සාහ කරන්නම්')}
          </button>
        </div>
        {mode === 'answer' ? (
          <KMapAnswerPanel key={values.join('') + variables.join('')} variables={variables} values={values} />
        ) : xs > 0 ? (
          <p>{say('Checking your own groups works with 0 and 1 only. Change the X cells first, or see the answer.', 'ඔබේ කාණ්ඩ පරීක්ෂා කළ හැක්කේ 0 සහ 1 පමණක් ඇති විටයි. මුලින් X කෝෂ මාරු කරන්න, නැත්නම් පිළිතුර බලන්න.')}</p>
        ) : (
          <KMapTrainer key={values.join('') + variables.join('')} variables={variables} values={values as Bit[]} />
        )}
      </section>

      <section className="mt-10 max-w-[68ch] space-y-3 border-t border-rule pt-6">
        <h2 className="text-2xl">{say('The rules, in short', 'නීති කෙටියෙන්')}</h2>
        <ol className="list-decimal space-y-1 pl-6">
          <li>{say('Ring only 1s (for SOP) or only 0s (for POS). Never mix them.', '1 පමණක් (SOP) හෝ 0 පමණක් (POS) කාණ්ඩ කරන්න. මිශ්‍ර කරන්න එපා.')}</li>
          <li>{say('A ring holds 1, 2, 4, 8 or 16 cells, in a straight line or a rectangle. No diagonals.', 'කාණ්ඩයක කෝෂ 1, 2, 4, 8 හෝ 16ක් තිබිය යුතුයි. තිරස් හෝ සිරස් පේළියක් හෝ සෘජුකෝණාස්‍රයක් විය යුතුයි. විකර්ණව සෑදිය නොහැක.')}</li>
          <li>{say('Make every ring as big as you can. A bigger ring means fewer letters.', 'කාණ්ඩ හැකි තරම් විශාල කරන්න. කාණ්ඩය විශාල වන තරමට පදයේ අකුරු අඩු වේ.')}</li>
          <li>{say('Rings may overlap, and they may go round the edges: the left side touches the right, and the top touches the bottom.', 'කාණ්ඩ එක මත එක වැටිය හැකිය, දාර වටා එතිය හැකිය: වම් දාරය දකුණටත්, උඩ දාරය යටටත් ස්පර්ශ වේ.')}</li>
          <li>{say('Use as few rings as possible, but leave no 1 outside.', 'කාණ්ඩ ගණන හැකි තරම් අඩු කරන්න, නමුත් එක 1ක්වත් පිටත තබන්න එපා.')}</li>
          <li>{say('In each ring, keep the letters that stay the same and drop the ones that change.', 'එක් එක් කාණ්ඩයේ වෙනස් නොවන අකුරු තබාගෙන, වෙනස් වන අකුරු ඉවත් කරන්න.')}</li>
        </ol>
        <p>
          <Link to="/learn/karnaugh-maps" className="font-semibold text-accent underline underline-offset-2">
            {say('Open the lesson on K-maps', 'කානෝ සිතියම් පාඩම බලන්න')}
          </Link>
        </p>
      </section>
    </div>
  );
}
