import { Link } from 'react-router';
import { useTitle } from '@/app/useTitle';
import { IconArrowRight, IconSpark, IconWarn } from '@/components/icons';
import { MODULES } from '@/content/curriculum';
import { MISCONCEPTIONS, misconceptionById } from '@/content/misconceptions';
import { MODULES_SI } from '@/content/si/beginner';
import { MISTAKES_SI } from '@/content/si/mistakes';
import { QUESTIONS, questionsForMisconception, questionsForModule } from '@/data/questions';
import { useSay } from '@/i18n';
import { LEVEL_NAMES, LEVEL_SI } from '@/lib/assessment/types';
import { attemptsToday, recentMisconceptions } from '@/lib/progress/analytics';
import { localDay, useProgress } from '@/lib/progress/store';

function ModeCard({ to, title, text, tag }: { to: string; title: string; text: string; tag?: string }) {
  const say = useSay();
  return (
    <Link to={to} className="card flex flex-col gap-2 p-5 hover:border-line-strong">
      <span className="flex items-center justify-between gap-2">
        <span className="font-display text-xl">{title}</span>
        {tag && <span className="chip">{tag}</span>}
      </span>
      <span className="text-sm text-ink-2">{text}</span>
      <span className="mt-auto inline-flex items-center gap-1 pt-1 text-sm font-semibold text-accent">
        {say('Start', 'පටන් ගන්න')} <IconArrowRight size={16} />
      </span>
    </Link>
  );
}

export default function PracticePage() {
  const say = useSay();
  const mistake = (m: { id: string; title: string }) => say(m.title, MISTAKES_SI[m.id]?.title ?? m.title);
  useTitle(say('Practice', 'පුහුණුව'));
  const progress = useProgress();
  const flagged = recentMisconceptions(progress).filter((m) => misconceptionById(m.id));
  const today = attemptsToday(progress, localDay());
  const goal = progress.settings.dailyGoal;

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-6 md:pt-10">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl">{say('Practice', 'පුහුණුව')}</h1>
          <p className="text-ink-2">{say(`${QUESTIONS.length} original questions. You get hints when you ask, and a worked solution whenever you need it.`, `ප්‍රශ්න ${QUESTIONS.length}ක්. ඉල්ලූ විට ඉඟි ලැබේ, ඕනෑම වෙලාවක විසඳුම බැලිය හැකිය. ප්‍රශ්න දැනට ඉංග්‍රීසියෙන්.`)}</p>
        </div>
        <div className="rounded-xl border border-line bg-surface px-4 py-3 text-sm" aria-label={say("Today's goal", 'අද ඉලක්කය')}>
          <p className="font-semibold">
            {say(`Today: ${today} / ${goal} questions`, `අද: ප්‍රශ්න ${today} / ${goal}`)}
          </p>
          <div className="mt-1.5 h-2 w-40 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(today, goal)} aria-label={say('Daily goal progress', 'අද ඉලක්කයේ ප්‍රගතිය')}>
            <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (today / goal) * 100)}%` }} />
          </div>
        </div>
      </header>

      <nav aria-label={say('More practice', 'තවත් පුහුණුව')} className="tabs mb-8 md:hidden">
        {[
          ['/exam', say('Exam paper', 'විභාග පත්‍රය')],
          ['/progress', say('My progress', 'මගේ ප්‍රගතිය')],
          ['/diagnostic', say('Find my level', 'මගේ මට්ටම')],
        ].map(([to, label]) => (
          <Link key={to} to={to as string} className="tab flex items-center justify-center text-center">
            {label}
          </Link>
        ))}
      </nav>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label={say('Practice modes', 'පුහුණු ආකාර')}>
        <ModeCard to="/practice/session?mode=rapid" title={say('Rapid fire', 'ඉක්මන් ප්‍රශ්න')} text={say('10 quick questions from every topic — gates, outputs and recall.', 'හැම මාතෘකාවකින්ම කෙටි ප්‍රශ්න 10ක්: ද්වාර, ප්‍රතිදාන සහ මතකය.')} tag={say('~5 min', 'විනාඩි 5')} />
        <ModeCard to="/practice/session?mode=mixed" title={say('Mixed practice', 'මිශ්‍ර පුහුණුව')} text={say('10 questions across all topics and levels, easier first.', 'සියලු මාතෘකා සහ මට්ටම්වලින් ප්‍රශ්න 10ක්, ලේසි ඒවා මුලින්.')} tag={say('~12 min', 'විනාඩි 12')} />
        <ModeCard to="/practice/session?mode=detective" title={say('Mistake detective', 'වරද සොයන්න')} text={say('Spot what went wrong in another student’s working.', 'වෙනත් සිසුවෙකුගේ පිළිතුරක වැරදුණු තැන සොයන්න.')} tag={say('7 questions', 'ප්‍රශ්න 7')} />
      </section>

      {flagged.length > 0 && (
        <section className="mt-10 space-y-3" aria-labelledby="flagged">
          <h2 id="flagged" className="flex items-center gap-2 font-display text-2xl">
            <IconWarn size={22} className="text-hi-strong" /> {say('Mistakes you have been making', 'ඔබට වැඩිපුර වන වැරදි')}
          </h2>
          <p className="text-sm text-ink-2">{say('Found in your last 30 answers. Each session uses questions where that mistake usually shows up.', 'ඔබේ අවසන් පිළිතුරු 30න් සොයාගත් ඒවා. එක් එක් වරදට අදාළ ප්‍රශ්න මෙහි ඇත.')}</p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {flagged.map((f) => {
              const m = misconceptionById(f.id);
              if (!m) return null;
              return (
                <li key={f.id}>
                  <Link to={`/practice/session?misconception=${m.id}`} className="card flex items-center gap-3 p-4 hover:border-line-strong">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{mistake(m)}</span>
                      <span className="text-sm text-ink-2">
                        {say(`Seen ${f.count} time${f.count === 1 ? '' : 's'} recently`, `මෑතකදී ${f.count} වරක්`)}
                      </span>
                    </span>
                    <IconArrowRight size={18} className="text-ink-3" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="mt-10 space-y-3" aria-labelledby="by-topic">
        <h2 id="by-topic" className="font-display text-2xl">
          {say('By topic', 'මාතෘකාව අනුව')}
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {MODULES.filter((m) => m.id !== 'common-mistakes').map((m) => (
            <li key={m.id}>
              <Link to={`/practice/session?module=${m.id}`} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 hover:border-line-strong">
                <span className="font-mono text-sm text-ink-3">{String(m.number).padStart(2, '0')}</span>
                <span className="min-w-0 flex-1 font-semibold">{say(m.title, MODULES_SI[m.id].title)}</span>
                <span className="text-xs text-ink-3">{say(`${questionsForModule(m.id).length} questions`, `ප්‍රශ්න ${questionsForModule(m.id).length}`)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10 space-y-3" aria-labelledby="by-level">
        <h2 id="by-level" className="font-display text-2xl">
          {say('By level', 'මට්ටම අනුව')}
        </h2>
        <p className="text-sm text-ink-2">{say('These are the lab’s own learning levels, not official exam categories.', 'මේවා මේ වෙබ් අඩවියේම මට්ටම්, නිල විභාග වර්ග නොවේ.')}</p>
        <ul className="grid gap-2 sm:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((l) => (
            <li key={l}>
              <Link to={`/practice/session?mode=level&level=${l}`} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 hover:border-line-strong">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-surface-2 font-mono font-semibold">{l}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{say(LEVEL_NAMES[l] ?? '', LEVEL_SI[l] ?? '')}</span>
                  <span className="text-xs text-ink-3">{say(`${QUESTIONS.filter((q) => q.level === l).length} questions`, `ප්‍රශ්න ${QUESTIONS.filter((q) => q.level === l).length}`)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10 space-y-3" aria-labelledby="by-mistake">
        <h2 id="by-mistake" className="flex items-center gap-2 font-display text-2xl">
          <IconSpark size={22} className="text-accent" /> {say('Target a common mistake', 'සුලබ වරදක් පුහුණු වන්න')}
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {MISCONCEPTIONS.map((m) => (
            <li key={m.id}>
              <Link to={`/practice/session?misconception=${m.id}`} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 hover:border-line-strong">
                <span className="min-w-0 flex-1 text-sm font-semibold">{mistake(m)}</span>
                <span className="text-xs text-ink-3">{say(`${questionsForMisconception(m.id).length} questions`, `ප්‍රශ්න ${questionsForMisconception(m.id).length}`)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
