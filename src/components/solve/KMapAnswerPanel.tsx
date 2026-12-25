import { useMemo, useState } from 'react';
import { ExprView } from '@/components/expr/ExprView';
import { GROUP_COLORS, KMapGrid } from '@/components/kmap/KMapGrid';
import { RichInline } from '@/components/RichText';
import { useLang, useSay } from '@/i18n';
import { cellIndex } from '@/lib/logic/kmap';
import { type Form, solveKMap } from '@/lib/logic/kmapSolve';
import { explainGroup, introduceMap } from '@/lib/logic/tutor';
import type { Bit } from '@/lib/logic/types';

interface Props {
  variables: string[];
  values: readonly (Bit | null)[];
  name?: string;
  initialForm?: Form;
}

/** A solved K-map: every group with the reason for it, and every equally simple answer. */
export function KMapAnswerPanel({ variables, values, name = 'F', initialForm = 'sop' }: Props) {
  const lang = useLang();
  const say = useSay();
  const [form, setForm] = useState<Form>(initialForm);
  const [turned, setTurned] = useState(false);
  const [which, setWhich] = useState(0);
  const [focus, setFocus] = useState<number | null>(null);
  const solved = useMemo(() => solveKMap(variables, values, form, turned), [variables, values, form, turned]);
  const index = Math.min(which, solved.answers.length - 1);
  const answer = solved.answers[index];
  if (!answer) return null;
  const n = solved.answers.length;
  const step = (d: number) => setFocus((f) => (f === null ? (d > 0 ? 0 : answer.groups.length - 1) : f + d < 0 || f + d >= answer.groups.length ? null : f + d));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="tabs w-full max-w-sm" role="group" aria-label={say('Kind of answer', 'පිළිතුරේ ආකාරය')}>
          {(['sop', 'pos'] as const).map((f) => (
            <button
              key={f}
              type="button"
              className="tab"
              aria-pressed={form === f}
              onClick={() => {
                setForm(f);
                setWhich(0);
                setFocus(null);
              }}
            >
              {f === 'sop' ? say('Group 1s (SOP)', '1 කාණ්ඩ (SOP)') : say('Group 0s (POS)', '0 කාණ්ඩ (POS)')}
            </button>
          ))}
        </div>
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={turned} onChange={(e) => setTurned(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
          {say(
            `My book has ${variables.slice(0, variables.length === 2 ? 1 : 2).join('')} ${variables.length === 2 ? 'across the top' : 'down the side'}`,
            `මගේ පොතේ ${variables.slice(0, variables.length === 2 ? 1 : 2).join('')} ඇත්තේ ${variables.length === 2 ? 'උඩින්' : 'පැත්තෙන්'}`,
          )}
        </label>
      </div>

      <div className="grid gap-6 lg:grid-cols-[auto_minmax(0,1fr)]">
        <div className="space-y-3">
          <KMapGrid layout={solved.layout} values={(cell) => values[cellIndex(solved.layout, cell)] ?? null} blank="X" groups={answer.groups.map((g) => g.cells)} focus={focus} showIndex />
          {answer.groups.length > 1 && (
            <div className="flex justify-center gap-2">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => step(-1)}>
                {say('Previous group', 'කලින් කාණ්ඩය')}
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => step(1)}>
                {say('Next group', 'ඊළඟ කාණ්ඩය')}
              </button>
            </div>
          )}
        </div>

        <div className="min-w-0 space-y-4">
          <p>{introduceMap(solved, lang)}</p>
          {answer.groups.length > 0 && (
            <ol className="divide-y divide-rule border-y border-rule">
              {answer.groups.map((g, i) => (
                <li key={i}>
                  <button type="button" aria-pressed={focus === i} onClick={() => setFocus(focus === i ? null : i)} className={`flex w-full gap-3 px-2 py-3 text-left ${focus === i ? 'bg-surface-2' : 'hover:bg-surface-2'}`}>
                    <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-bold" style={{ background: GROUP_COLORS[i % GROUP_COLORS.length], color: 'var(--g-ink)' }}>
                      {i + 1}
                    </span>
                    <span>
                      <RichInline text={explainGroup(g, form, lang)} />
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          )}
          <p className="text-xl">
            <span className="font-semibold">{say('Simplest', 'සරලම')} {form === 'sop' ? 'SOP' : 'POS'}: </span>
            <span className="marked">
              {name} = <ExprView expr={answer.expr} wrap />
            </span>
          </p>
          {answer.groups.length > 1 && <p className="text-ink-2">{form === 'sop' ? say('Join the groups with + (OR).', 'කාණ්ඩ + (OR) මගින් එකතු කරන්න.') : say('Join the groups with AND: each group is one bracket.', 'එක් එක් කාණ්ඩය එක් වරහනකි. ඒවා AND මගින් සම්බන්ධ කරන්න.')}</p>}
          {n > 1 && (
            <div className="space-y-2">
              <p>
                <strong>{say(`This map has ${n >= 24 ? 'many' : n} equally simple answers.`, n >= 24 ? 'මේ සිතියමට එක සමාන සරල පිළිතුරු බොහෝ ඇත.' : `මේ සිතියමට එක සමාන සරල පිළිතුරු ${n}ක් ඇත.`)}</strong> {say('Any one of them is correct, so do not worry if yours looks different.', 'ඕනෑම එකක් හරි. ඔබේ පිළිතුර වෙනස් නම් කලබල වන්න එපා.')}
              </p>
              <div className="flex flex-wrap gap-2" role="group" aria-label={say('Equally simple answers', 'එක සමාන සරල පිළිතුරු')}>
                {solved.answers.slice(0, 6).map((a, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={i === index}
                    onClick={() => {
                      setWhich(i);
                      setFocus(null);
                    }}
                    className={`min-h-11 rounded-lg border-[1.5px] px-3 py-1.5 text-left ${i === index ? 'border-ink bg-surface-2' : 'border-line-strong bg-surface hover:bg-surface-2'}`}
                  >
                    <ExprView expr={a.expr} wrap />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      <p className="text-ink-2">{say('The small number in each cell is its row number (minterm number), counted from 0.', 'එක් එක් කෝෂයේ ඇති කුඩා අංකය එහි පේළි අංකයයි (minterm අංකය). 0 සිට ගණන් කරයි.')}</p>
    </div>
  );
}
