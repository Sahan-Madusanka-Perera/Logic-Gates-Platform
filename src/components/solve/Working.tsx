import { type ReactNode, useState } from 'react';
import { ExprView } from '@/components/expr/ExprView';
import { RichInline } from '@/components/RichText';
import { lawIn, useLang, useSay } from '@/i18n';
import { type Expr, toText } from '@/lib/logic/expression';
import type { SolveStep } from '@/lib/logic/lawSolver';
import { alsoCalled, explainStep } from '@/lib/logic/tutor';

interface Props {
  start: Expr;
  steps: readonly SolveStep[];
  label: string;
  /** Text before the first line, such as “Left side”. */
  startNote?: string;
  /** Shown under the last line once every line is visible. */
  ending?: ReactNode;
}

/** The working as plain text, to paste into a message or a document. */
const asText = (start: Expr, steps: readonly SolveStep[]) => [toText(start), ...steps.map((s) => `= ${toText(s.expr)}    (${s.law})`)].join('\n');

/**
 * Working set out as in an exercise book: one law per line, the law named at the
 * side, what changed marked with a highlighter, and the reason underneath.
 */
export function Working({ start, steps, label, startNote, ending }: Props) {
  const lang = useLang();
  const say = useSay();
  const [shown, setShown] = useState(steps.length);
  const [reasons, setReasons] = useState(true);
  const [copied, setCopied] = useState(false);
  const all = shown >= steps.length;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(asText(start, steps));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="no-print flex flex-wrap gap-2">
        {steps.length > 1 && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShown(all ? 1 : steps.length)}>
            {all ? say('One line at a time', 'පේළියෙන් පේළිය') : say('Show all lines', 'සියලු පේළි පෙන්වන්න')}
          </button>
        )}
        <button type="button" className="btn btn-secondary btn-sm" aria-pressed={!reasons} onClick={() => setReasons((r) => !r)}>
          {reasons ? say('Hide reasons', 'හේතු සඟවන්න') : say('Show reasons', 'හේතු පෙන්වන්න')}
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={copy}>
          <span aria-live="polite">{copied ? say('Copied', 'පිටපත් කළා') : say('Copy', 'පිටපත් කරන්න')}</span>
        </button>
      </div>
      <ol className="book" aria-label={label}>
        <li>
          <span className="book-n" aria-hidden="true">
            1
          </span>
          <p className="text-xl leading-relaxed">
            <ExprView expr={start} wrap />
          </p>
          <p className="text-ink-2">{startNote ?? say('The question', 'ප්‍රශ්නය')}</p>
        </li>
        {steps.slice(0, shown).map((s, i) => {
          const said = explainStep(s, lang);
          const other = alsoCalled(s);
          return (
            <li key={i}>
              <span className="book-n" aria-hidden="true">
                {i + 2}
              </span>
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5">
                <p className="min-w-0 text-xl leading-relaxed">
                  <span className="mr-2 text-ink-3">=</span>
                  <ExprView expr={s.expr} wrap mark={s.changes.map((c) => c.to)} />
                </p>
                <p className="font-semibold text-accent">
                  {lawIn(s.law, lang)}
                  {lang === 'si' ? s.law !== 'NOT/XOR rule' && <span className="font-normal text-ink-3"> ({s.law})</span> : other && reasons && <span className="font-normal text-ink-3"> (or {other})</span>}
                </p>
              </div>
              {reasons && (
                <p className="mt-0.5 max-w-[68ch] text-ink-2">
                  <RichInline text={said.what} /> {said.why}
                </p>
              )}
            </li>
          );
        })}
        {all && ending && (
          <li>
            <div className="font-semibold">{ending}</div>
          </li>
        )}
      </ol>
      {!all && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-primary" onClick={() => setShown((n) => n + 1)}>
            {say('Show the next line', 'ඊළඟ පේළිය පෙන්වන්න')}
          </button>
          <p className="text-ink-2">
            {say(`Try to write it yourself first. ${steps.length - shown} more to go.`, `මුලින් ඔබම ලියා බලන්න. තව පේළි ${steps.length - shown}යි.`)}
          </p>
        </div>
      )}
    </div>
  );
}
