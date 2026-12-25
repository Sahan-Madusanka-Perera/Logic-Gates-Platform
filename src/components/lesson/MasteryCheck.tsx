import { useMemo, useRef, useState } from 'react';
import { IconCheck, IconReset } from '@/components/icons';
import { QuestionCard } from '@/components/questions/QuestionCard';
import type { ModuleId } from '@/content/curriculum';
import { masteryQuestions } from '@/data/questions';
import { useSay } from '@/i18n';
import { recordMasteryCheck, setConfidence, useProgress } from '@/lib/progress/store';

export const CONFIDENCE = [
  { value: 1, label: 'Not yet', detail: 'I would need to look at the lesson again.', labelSi: 'තවම නැහැ', detailSi: 'පාඩම නැවත බලන්න ඕනෑ.' },
  { value: 2, label: 'A little', detail: 'I can do the easy questions.', labelSi: 'ටිකක්', detailSi: 'ලේසි ප්‍රශ්න කරන්න පුළුවන්.' },
  { value: 3, label: 'Fairly confident', detail: 'I can do most questions.', labelSi: 'හොඳට', detailSi: 'බොහෝ ප්‍රශ්න කරන්න පුළුවන්.' },
  { value: 4, label: 'Very confident', detail: 'I could explain it to a friend.', labelSi: 'ඉතා හොඳට', detailSi: 'යාළුවෙකුට පැහැදිලි කරන්න පුළුවන්.' },
] as const;

/** Self-rating. It is compared with real results on the Progress page, never used to unlock anything. */
export function ConfidenceCheck({ module }: { module: ModuleId }) {
  const say = useSay();
  const current = useProgress().confidence[module]?.value;
  return (
    <fieldset className="card space-y-3 p-4 sm:p-5">
      <legend className="sr-only">{say('How confident do you feel about this lesson?', 'මේ පාඩම ගැන ඔබට කොතරම් විශ්වාසද?')}</legend>
      <p className="font-display text-lg" aria-hidden="true">
        {say('How confident do you feel about this topic?', 'මේ මාතෘකාව ගැන ඔබට කොතරම් විශ්වාසද?')}
      </p>
      <div className="grid gap-2 sm:grid-cols-4">
        {CONFIDENCE.map((c) => (
          <label key={c.value} className={`flex cursor-pointer flex-col gap-0.5 rounded-xl border-2 p-3 text-sm ${current === c.value ? 'border-accent bg-accent-soft' : 'border-line hover:border-line-strong'}`}>
            <input type="radio" name={`confidence-${module}`} className="sr-only" checked={current === c.value} onChange={() => setConfidence(module, c.value)} />
            <span className="font-semibold">{say(c.label, c.labelSi)}</span>
            <span className="text-ink-2">{say(c.detail, c.detailSi)}</span>
          </label>
        ))}
      </div>
      {current && <p className="text-sm text-ink-2">{say('Saved. Your progress page compares this with how you actually do in practice.', 'සුරැකුවා. ප්‍රගති පිටුවේදී මෙය ඔබේ සැබෑ ප්‍රතිඵල සමඟ සසඳයි.')}</p>}
    </fieldset>
  );
}

/** Five questions across the lesson's levels. 80% (4 of 5) right first time is a pass. */
export function MasteryCheck({ module }: { module: ModuleId }) {
  const say = useSay();
  const qs = useMemo(() => masteryQuestions(module), [module]);
  const record = useProgress().lessons[module]?.mastery;
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<'intro' | 'running' | 'done'>('intro');
  const [index, setIndex] = useState(0);
  const score = useRef(0);
  const [final, setFinal] = useState<{ score: number; passed: boolean } | null>(null);

  const start = () => {
    score.current = 0;
    setIndex(0);
    setFinal(null);
    setRun((r) => r + 1);
    setPhase('running');
  };

  return (
    <section id="mastery" className="card scroll-mt-24 space-y-4 p-4 sm:p-6" aria-labelledby="mastery-title">
      <div>
        <p className="eyebrow">{say('Mastery check', 'දැනුම පරීක්ෂාව')}</p>
        <h2 id="mastery-title" className="font-display text-2xl">
          {say('Show what you know', 'දන්නා දේ පෙන්වන්න')}
        </h2>
        <p className="mt-1 text-ink-2">
          {say(
            `${qs.length} questions from easy to hard. Get at least ${Math.ceil(qs.length * 0.8)} right first time (without the worked solution) to pass. Hints are allowed.`,
            `ලේසි සිට අමාරු දක්වා ප්‍රශ්න ${qs.length}ක්. සමත් වීමට අවම වශයෙන් ${Math.ceil(qs.length * 0.8)}ක් පළමු වරම හරි විය යුතුයි (විසඳුම නොබලා). ඉඟි බැලිය හැකිය.`,
          )}
        </p>
        {record && (
          <p className="mt-2 text-sm">
            {say(`Last result: ${record.score} of ${record.total}`, `අවසන් ප්‍රතිඵලය: ${record.score} / ${record.total}`)}
            {record.passed ? say(' — passed ✓', ' — සමත් ✓') : ''}
          </p>
        )}
      </div>
      {phase === 'intro' && (
        <button type="button" className="btn btn-primary" onClick={start}>
          {record ? say('Take it again', 'නැවත කරන්න') : say('Start the mastery check', 'පරීක්ෂාව පටන් ගන්න')}
        </button>
      )}
      {phase === 'running' && qs[index] && (
        <QuestionCard
          key={`${run}-${index}`}
          question={qs[index]}
          mode="lesson"
          number={index + 1}
          total={qs.length}
          seed={`mastery-${run}`}
          onRecorded={(o) => {
            if (o.correct && !o.revealed) score.current += 1;
          }}
          nextLabel={index + 1 < qs.length ? say('Next question', 'ඊළඟ ප්‍රශ්නය') : say('See my result', 'ප්‍රතිඵලය බලන්න')}
          onNext={() => {
            if (index + 1 < qs.length) setIndex(index + 1);
            else {
              const passed = recordMasteryCheck(module, score.current, qs.length);
              setFinal({ score: score.current, passed });
              setPhase('done');
            }
          }}
        />
      )}
      {phase === 'done' && final && (
        <div className={`space-y-3 rounded-xl border p-4 ${final.passed ? 'border-ok bg-ok-soft' : 'border-line-strong bg-surface-2'}`} role="status">
          <p className="flex items-center gap-2 text-lg font-semibold">
            {final.passed && <IconCheck size={20} className="text-ok" />}
            {say(`${final.score} of ${qs.length} right first time — ${final.passed ? 'passed!' : 'not passed yet.'}`, `ප්‍රශ්න ${qs.length}න් ${final.score}ක් පළමු වරම හරි — ${final.passed ? 'සමත්!' : 'තවම සමත් නැත.'}`)}
          </p>
          <p className="text-[0.95rem]">
            {final.passed
              ? say('This topic now counts towards "secure" on your progress page. Keep it fresh with mixed practice.', 'මේ මාතෘකාව දැන් ඔබේ ප්‍රගති පිටුවට එකතු වේ. මිශ්‍ර ප්‍රශ්නවලින් දිගටම පුහුණු වන්න.')
              : say('Look again at the sections for the questions you missed, then try again. The questions are the same, so focus on why each answer is right.', 'වැරදුණු ප්‍රශ්නවලට අදාළ කොටස් නැවත බලා, ආයෙත් උත්සාහ කරන්න. ප්‍රශ්න එකම නිසා, එක් එක් පිළිතුර හරි වන්නේ ඇයිදැයි අවධානය දෙන්න.')}
          </p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={start}>
            <IconReset size={16} /> {say('Try again', 'නැවත උත්සාහ කරන්න')}
          </button>
        </div>
      )}
    </section>
  );
}
