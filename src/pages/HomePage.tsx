import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useTitle } from '@/app/useTitle';
import { ExprView } from '@/components/expr/ExprView';
import { IconArrowRight, IconCheck } from '@/components/icons';
import { MODULES } from '@/content/curriculum';
import { MODULES_SI } from '@/content/si/beginner';
import { lawIn, useLang, useSay } from '@/i18n';
import { QUESTIONS } from '@/data/questions';
import { allModuleStats, overallProgress, recommendations } from '@/lib/progress/analytics';
import { useProgress } from '@/lib/progress/store';

const TRY = ["AB + AB'", "(A + B)'(A' + B)", 'F(A,B,C) = Σm(1,3,5,7)'];

/** A finished answer, so that a visitor sees what the solver gives before typing. */
const SAMPLE: { expr: string; law: string }[] = [
  { expr: "A.B + A.B'", law: 'Question' },
  { expr: "A.(B + B')", law: 'Distributive law' },
  { expr: 'A.1', law: 'Complement law' },
  { expr: 'A', law: 'Identity law' },
];

function AskBox() {
  const say = useSay();
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const go = (e: FormEvent) => {
    e.preventDefault();
    navigate(q.trim() ? `/solve?q=${encodeURIComponent(q.trim())}` : '/solve');
  };
  return (
    <form onSubmit={go} className="space-y-3">
      <label htmlFor="ask" className="block text-lg font-semibold">
        {say('Stuck on a question? Type it here.', 'ප්‍රශ්නයක හිර වුණාද? මෙහි ටයිප් කරන්න.')}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="ask"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="AB + A'C + BC"
          autoCapitalize="characters"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-lg border-2 border-transparent bg-surface px-4 py-3 font-mono text-xl text-ink placeholder:text-ink-3 focus:border-hi focus:outline-none focus:ring-4 focus:ring-hi/50"
        />
        <button type="submit" className="btn bg-hi px-7 text-lg text-[#1d1400] hover:brightness-95">
          {say('Solve it', 'විසඳන්න')}
        </button>
      </div>
      <p className="flex flex-wrap items-center gap-x-4 text-cover-ink-2">
        <span>{say('For example:', 'උදාහරණ:')}</span>
        {TRY.map((t) => (
          <Link key={t} to={`/solve?q=${encodeURIComponent(t)}`} className="inline-flex min-h-9 items-center font-mono text-cover-ink underline underline-offset-4">
            {t}
          </Link>
        ))}
      </p>
    </form>
  );
}

const TOOLS = [
  { to: '/kmap', name: 'K-map', does: 'Fill in a map and see the best groups, with the reason for each one.', nameSi: 'කානෝ සිතියම (K-map)', doesSi: 'සිතියම පුරවා, හොඳම කාණ්ඩ සහ එක් එක් කාණ්ඩයට හේතුව බලන්න.' },
  { to: '/lab/builder', name: 'Circuit builder', does: 'Drag gates, join wires, switch the inputs and check your circuit.', nameSi: 'පරිපථ සාදන්න', doesSi: 'ද්වාර තබා, වයර් සම්බන්ධ කර, ආදාන මාරු කර ඔබේ පරිපථය පරීක්ෂා කරන්න.' },
  { to: '/laws', name: 'The laws', does: 'All the Boolean laws on one page, in words and in symbols.', nameSi: 'නීති', doesSi: 'සියලු බූලීය නීති එක පිටුවක, වචනවලින් සහ සංකේතවලින්.' },
  { to: '/practice', name: 'Practice', does: `${QUESTIONS.length} questions, by topic or by level, with worked answers.`, nameSi: 'පුහුණුව', doesSi: `ප්‍රශ්න ${QUESTIONS.length}ක්, මාතෘකාව හෝ මට්ටම අනුව, විසඳුම් සමඟ. (දැනට ඉංග්‍රීසියෙන්)` },
  { to: '/exam', name: 'Exam paper', does: 'A mixed paper with a timer and a full review at the end.', nameSi: 'විභාග ප්‍රශ්න පත්‍රය', doesSi: 'කාලය මනින මිශ්‍ර ප්‍රශ්න පත්‍රයක්, අවසානයේ සම්පූර්ණ විමසුමක් සමඟ. (දැනට ඉංග්‍රීසියෙන්)' },
];

export default function HomePage() {
  useTitle('');
  const lang = useLang();
  const say = useSay();
  const progress = useProgress();
  const stats = allModuleStats(progress);
  const overall = overallProgress(progress);
  const started = progress.attempts.length > 0 || Object.keys(progress.lessons).length > 0;
  const recs = recommendations(progress, 3, lang);
  const next = MODULES.find((m) => !stats.find((s) => s.module === m.id)?.completed);

  return (
    <div>
      <section className="bg-cover text-cover-ink">
        <div className="mx-auto grid max-w-6xl items-center gap-x-12 gap-y-8 px-4 py-10 sm:px-6 md:py-14 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className="space-y-7">
            <div className="space-y-3">
              <h1 className="text-[2.6rem] leading-[1.05] sm:text-6xl">{say('Logic gates, from zero to the exam', 'තාර්කික ද්වාර, මුල සිට විභාගය දක්වා')}</h1>
              <p className="max-w-[52ch] text-lg text-cover-ink-2">{say('For A/L ICT students from every stream. If you have never studied ICT, start at the beginning. If you have a hard question, ask it now.', 'හැම විෂය ධාරාවකම උසස් පෙළ ICT සිසුන් සඳහා. ICT කවදාවත් ඉගෙන ගෙන නැත්නම් මුල සිටම පටන් ගන්න. අමාරු ප්‍රශ්නයක් තිබේ නම් දැන්ම අසන්න.')}</p>
            </div>
            <AskBox />
          </div>
          <figure className="hidden lg:block">
            <ol className="book text-ink" aria-label={say('An example solution', 'උදාහරණ විසඳුමක්')}>
              {SAMPLE.map((s, i) => (
                <li key={s.expr} className="flex items-baseline justify-between gap-4">
                  <span className="book-n" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className="text-2xl">
                    {i > 0 && <span className="mr-2 text-ink-3">=</span>}
                    <span className={i === SAMPLE.length - 1 ? 'marked' : ''}>
                      <ExprView expr={s.expr} />
                    </span>
                  </span>
                  <span className={i === 0 ? 'text-ink-3' : 'font-semibold text-accent'}>{i === 0 ? say('Question', 'ප්‍රශ්නය') : lawIn(s.law, lang)}</span>
                </li>
              ))}
            </ol>
          </figure>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-14 px-4 pb-16 pt-10 sm:px-6">
        {started ? (
          <section aria-labelledby="your-progress" className="grid gap-8 md:grid-cols-2">
            <div className="space-y-3">
              <h2 id="your-progress" className="text-3xl">
                {say('Carry on', 'ඉදිරියට යමු')}
              </h2>
              <p>
                {say(`You have finished ${overall.completed} of ${overall.total} lessons.`, `පාඩම් ${overall.total}න් ${overall.completed}ක් අවසන්.`)}
              </p>
              <div className="h-3 max-w-sm overflow-hidden rounded-sm bg-surface-3" aria-hidden="true">
                <div className="h-full bg-ok" style={{ width: `${(100 * overall.completed) / overall.total}%` }} />
              </div>
              <Link to={next ? `/learn/${next.id}` : '/practice'} className="btn btn-primary">
                {say('Continue learning', 'දිගටම ඉගෙන ගන්න')} <IconArrowRight size={18} />
              </Link>
            </div>
            <div>
              <h3 className="text-xl">{say('What to do next', 'ඊළඟට කළ යුතු දේ')}</h3>
              <ul className="mt-2 divide-y divide-rule border-y border-rule">
                {recs.map((r) => (
                  <li key={r.id} className="py-2.5">
                    <Link to={r.to} className="font-semibold text-accent underline-offset-2 hover:underline">
                      {r.title}
                    </Link>
                    <p className="text-ink-2">{r.reason}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : (
          <section aria-labelledby="where" className="space-y-4">
            <h2 id="where" className="text-3xl">
              {say('Where are you now?', 'ඔබ දැන් ඉන්නේ කොතැනද?')}
            </h2>
            <ul className="grid gap-4 md:grid-cols-3">
              {[
                { to: '/start', title: say('I know nothing about this', 'මම මේ ගැන කිසිවක් දන්නේ නැහැ'), text: say('Ten minutes, in everyday words. No ICT needed.', 'විනාඩි දහයක්, එදිනෙදා වචනවලින්. ICT දැනුමක් අවශ්‍ය නැත.'), go: say('Start from zero', 'මුල සිටම පටන් ගනිමු') },
                { to: '/learn', title: say('I am learning it in class', 'මම පන්තියේ ඉගෙන ගන්නවා'), text: say('14 short lessons in the same order as the notes.', 'සටහන්වල පිළිවෙළටම කෙටි පාඩම් 14ක්.'), go: say('Open the lessons', 'පාඩම් බලන්න') },
                { to: '/diagnostic', title: say('I have studied it already', 'මම මේක ඉගෙන ගෙන තියෙනවා'), text: say('12 questions to find out what you should revise.', 'නැවත බැලිය යුතු දේ සොයා ගැනීමට ප්‍රශ්න 12ක්. (දැනට ඉංග්‍රීසියෙන්)'), go: say('Test my knowledge', 'මගේ දැනුම බලන්න') },
              ].map((c, i) => (
                <li key={c.to} className={`flex flex-col gap-2 rounded-lg border-[1.5px] p-5 ${i === 0 ? 'border-hi-strong bg-hi-soft' : 'border-line-strong bg-surface'}`}>
                  <h3 className="text-xl">{c.title}</h3>
                  <p className="flex-1">{c.text}</p>
                  <Link to={c.to} className={`btn mt-2 ${i === 0 ? 'btn-primary' : 'btn-secondary'}`}>
                    {c.go}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="path-title" className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div>
            <h2 id="path-title" className="text-3xl">
              {say('The 14 lessons', 'පාඩම් 14')}
            </h2>
            <ol className="mt-3 divide-y divide-rule border-y border-rule">
              {MODULES.map((m) => {
                const st = stats.find((s) => s.module === m.id);
                return (
                  <li key={m.id}>
                    <Link to={`/learn/${m.id}`} className="flex min-h-12 items-center gap-4 px-1 py-2 hover:bg-surface-2">
                      <span className="w-7 shrink-0 text-right font-semibold tabular-nums text-ink-3">{m.number}</span>
                      <span className="min-w-0 flex-1 text-lg font-semibold">{say(m.title, MODULES_SI[m.id].title)}</span>
                      {st?.completed ? <IconCheck size={20} className="shrink-0 text-ok" aria-label={say('completed', 'අවසන්')} /> : <span className="shrink-0 text-ink-3">{say(`${m.minutes} min`, `විනාඩි ${m.minutes}`)}</span>}
                    </Link>
                  </li>
                );
              })}
            </ol>
          </div>
          <div>
            <h2 className="text-3xl">{say('Tools', 'මෙවලම්')}</h2>
            <ul className="mt-3 divide-y divide-rule border-y border-rule">
              {TOOLS.map((t) => (
                <li key={t.to}>
                  <Link to={t.to} className="block px-1 py-3 hover:bg-surface-2">
                    <span className="block text-lg font-semibold text-accent">{say(t.name, t.nameSi)}</span>
                    <span className="text-ink-2">{say(t.does, t.doesSi)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-ink-2">
              {say('Free, with no account, and it works offline after your first visit. The lessons follow a set of A/L teacher notes, and every question is original.', 'නොමිලේ, ගිණුමක් අවශ්‍ය නැත, පළමු වරට පසු offline ද වැඩ කරයි. පාඩම් උසස් පෙළ ගුරු සටහන් අනුව සකසා ඇත. හැම ප්‍රශ්නයක්ම අලුතින් ලියූ එකකි.')}{' '}
              <Link to="/about" className="font-semibold text-accent underline underline-offset-2">
                {say('Sources and coverage', 'මූලාශ්‍ර සහ ආවරණය')}
              </Link>
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
