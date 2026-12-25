import { Link } from 'react-router';
import { useTitle } from '@/app/useTitle';
import { IconArrowRight, IconCheck } from '@/components/icons';
import { MODULES } from '@/content/curriculum';
import { lessonFor, activityIds } from '@/content/lessons';
import { MODULES_SI, STAGE_SI } from '@/content/si/beginner';
import { useSay } from '@/i18n';
import { allModuleStats, MASTERY_EXPLAINED, MASTERY_EXPLAINED_SI, MASTERY_LABEL, MASTERY_LABEL_SI } from '@/lib/progress/analytics';
import { useProgress } from '@/lib/progress/store';

export default function LearnPage() {
  const say = useSay();
  useTitle(say('Learning path', 'පාඩම්'));
  const progress = useProgress();
  const stats = allModuleStats(progress);
  const stages = [...new Set(MODULES.map((m) => m.stage))];
  const recommended = progress.diagnostic?.recommendedStart;

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-6 sm:px-6 md:pt-10">
      <header className="mb-8 space-y-2">
        <h1 className="text-4xl sm:text-5xl">{say('Learn', 'ඉගෙනීම')}</h1>
        <p className="text-ink-2">{say('14 lessons, in order. Each one builds on the one before, and nothing is locked.', 'පිළිවෙළට පාඩම් 14ක්. එක් එක් පාඩම කලින් පාඩම මත ගොඩනැගේ. කිසිවක් අගුළු දමා නැත.')}</p>
        <p className="flex flex-wrap gap-x-6 gap-y-1 font-semibold">
          <Link to="/start" className="text-accent underline underline-offset-2">
            {say('Never studied ICT? Start from zero', 'ICT ඉගෙන ගෙන නැද්ද? මුල සිටම පටන් ගනිමු')}
          </Link>
          <Link to="/laws" className="text-accent underline underline-offset-2">
            {say('All the laws on one page', 'සියලු නීති එක පිටුවක')}
          </Link>
        </p>
        {!progress.diagnostic && (
          <p className="text-sm">
            {say('Already know some of this?', 'මෙයින් කොටසක් දැනටමත් දන්නවාද?')}{' '}
            <Link to="/diagnostic" className="font-semibold text-accent underline underline-offset-2">
              {say('Take the diagnostic', 'දැනුම මැන බලන්න')}
            </Link>{' '}
            {say('to find your starting point.', 'පටන් ගත යුතු තැන සොයා ගන්න.')}
          </p>
        )}
      </header>
      <div className="space-y-10">
        {stages.map((stage) => (
          <section key={stage} aria-labelledby={`stage-${stage}`}>
            <h2 id={`stage-${stage}`} className="mb-3 font-display text-xl text-ink-2">
              {say(stage, STAGE_SI[stage] ?? stage)}
            </h2>
            <ol className="space-y-3">
              {MODULES.filter((m) => m.stage === stage).map((m) => {
                const st = stats.find((s) => s.module === m.id);
                const lesson = lessonFor(m.id);
                const total = lesson ? activityIds(lesson).length : 0;
                return (
                  <li key={m.id}>
                    <Link to={`/learn/${m.id}`} className="card flex items-start gap-4 p-4 hover:border-line-strong sm:p-5">
                      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-mono text-lg font-semibold ${st?.completed ? 'bg-ok-soft text-ok' : 'bg-surface-2 text-ink-2'}`}>
                        {st?.completed ? <IconCheck size={22} aria-label={say('completed', 'අවසන්')} /> : m.number}
                      </span>
                      <span className="min-w-0 flex-1 space-y-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-lg font-semibold">{say(m.title, MODULES_SI[m.id].title)}</span>
                          {recommended === m.id && <span className="chip border-accent text-accent">{say('Suggested start', 'යෝජිත ආරම්භය')}</span>}
                        </span>
                        <span className="block text-sm text-ink-2">{say(m.tagline, MODULES_SI[m.id].tagline)}</span>
                        <span className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-3">
                          <span>{say(`About ${m.minutes} min`, `විනාඩි ${m.minutes} පමණ`)}</span>
                          <span>
                            {st?.activities ?? 0}/{total} {say('activities', 'ක්‍රියාකාරකම්')}
                          </span>
                          {st && (
                            <span title={say(MASTERY_EXPLAINED[st.level], MASTERY_EXPLAINED_SI[st.level])}>
                              {say(MASTERY_LABEL[st.level], MASTERY_LABEL_SI[st.level])}
                              {st.masteryPassed ? ' · mastery check passed' : ''}
                            </span>
                          )}
                        </span>
                      </span>
                      <IconArrowRight size={20} className="mt-3 shrink-0 text-ink-3" />
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}
