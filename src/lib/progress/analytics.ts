import { MODULES_SI } from '@/content/si/beginner';
import { MISTAKES_SI } from '@/content/si/mistakes';
import { type Lang, sayIn } from '@/i18n';
import { MODULES, type ModuleId, moduleById } from '@/content/curriculum';
import { MISCONCEPTIONS } from '@/content/misconceptions';
import type { AttemptRecord, ProgressState } from './types';

export type MasteryLevel = 'not-started' | 'started' | 'practising' | 'secure' | 'mastered';

export const MASTERY_LABEL: Record<MasteryLevel, string> = {
  'not-started': 'Not started',
  started: 'Started',
  practising: 'Practising',
  secure: 'Secure',
  mastered: 'Mastered',
};

/** Plain-language definitions shown next to every progress indicator. */
export const MASTERY_EXPLAINED: Record<MasteryLevel, string> = {
  'not-started': 'You have not opened this lesson or answered its questions yet.',
  started: 'You have opened the lesson or answered fewer than 4 questions on it.',
  practising: 'You are answering questions, but fewer than 80% of your last 10 answers were correct, or you have tried fewer than 3 different questions.',
  secure: 'At least 80% of your last 10 answers (minimum 5) were correct, across 3 or more different questions, without showing the solution.',
  mastered: 'Secure, and you have passed the lesson\'s mastery check (80% or more).',
};

export const MASTERY_LABEL_SI: Record<MasteryLevel, string> = {
  'not-started': 'පටන් ගෙන නැත',
  started: 'පටන් ගත්තා',
  practising: 'පුහුණු වෙමින්',
  secure: 'හොඳින් දනී',
  mastered: 'ප්‍රගුණයි',
};

export const MASTERY_EXPLAINED_SI: Record<MasteryLevel, string> = {
  'not-started': 'ඔබ තවම මේ පාඩම විවෘත කර හෝ එහි ප්‍රශ්නවලට පිළිතුරු දී නැත.',
  started: 'ඔබ පාඩම විවෘත කර ඇත, නැත්නම් ප්‍රශ්න 4කට වඩා අඩුවෙන් පිළිතුරු දී ඇත.',
  practising: 'ඔබ ප්‍රශ්න කරමින් සිටී. නමුත් අවසන් පිළිතුරු 10න් 80%කට වඩා අඩුවෙන් හරි ගොස් ඇත, නැත්නම් වෙනස් ප්‍රශ්න 3කට වඩා අඩුවෙන් කර ඇත.',
  secure: 'විසඳුම නොබලා, වෙනස් ප්‍රශ්න 3ක් හෝ වැඩි ගණනක, අවසන් පිළිතුරු 10න් (අවම 5) 80%ක් වත් හරියි.',
  mastered: 'හොඳින් දනී, පාඩමේ දැනුම පරීක්ෂාවත් (80% හෝ වැඩි) සමත්.',
};

export interface ModuleStats {
  module: ModuleId;
  attempts: number;
  correct: number;
  recent: AttemptRecord[];
  recentCorrect: number;
  distinct: number;
  opened: boolean;
  completed: boolean;
  masteryPassed: boolean;
  activities: number;
  level: MasteryLevel;
}

const counts = (a: AttemptRecord) => a.correct && !a.revealed;

export function moduleStats(s: ProgressState, module: ModuleId): ModuleStats {
  const all = s.attempts.filter((a) => a.module === module);
  const recent = all.slice(-10);
  const recentCorrect = recent.filter(counts).length;
  const distinct = new Set(all.map((a) => a.qid)).size;
  const lesson = s.lessons[module];
  const masteryPassed = lesson?.mastery?.passed === true;
  const secure = recent.length >= 5 && recentCorrect / recent.length >= 0.8 && distinct >= 3;
  let level: MasteryLevel = 'not-started';
  if (lesson || all.length > 0) level = 'started';
  if (all.length >= 4) level = 'practising';
  if (secure) level = masteryPassed ? 'mastered' : 'secure';
  return {
    module,
    attempts: all.length,
    correct: all.filter(counts).length,
    recent,
    recentCorrect,
    distinct,
    opened: Boolean(lesson),
    completed: Boolean(lesson?.completedAt),
    masteryPassed,
    activities: lesson?.activities.length ?? 0,
    level,
  };
}

export function allModuleStats(s: ProgressState): ModuleStats[] {
  return MODULES.map((m) => moduleStats(s, m.id));
}

/** Misconceptions seen in the learner's recent wrong answers. */
export function recentMisconceptions(s: ProgressState, window = 30): { id: string; count: number }[] {
  const tally = new Map<string, number>();
  for (const a of s.attempts.slice(-window)) {
    if (!a.correct && a.misconception) tally.set(a.misconception, (tally.get(a.misconception) ?? 0) + 1);
  }
  return [...tally.entries()].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count);
}

export interface Recommendation {
  id: string;
  title: string;
  reason: string;
  to: string;
  action: string;
}

/** Explainable next steps. Every recommendation says why it was made. */
export function recommendations(s: ProgressState, limit = 3, lang: Lang = 'en'): Recommendation[] {
  const say = sayIn(lang);
  const titleOf = (id: ModuleId) => say(moduleById(id).title, MODULES_SI[id].title);
  const out: Recommendation[] = [];
  const stats = allModuleStats(s);

  for (const { id, count } of recentMisconceptions(s)) {
    if (count < 2) break;
    const m = MISCONCEPTIONS.find((x) => x.id === id);
    if (!m) continue;
    out.push({
      id: `mc-${id}`,
      title: say(`Fix a pattern: ${m.title}`, `නැවත නැවත වන වරදක්: ${MISTAKES_SI[m.id]?.title ?? m.title}`),
      reason: say(`${count} of your recent wrong answers match this mistake: ${m.signal}`, `ඔබේ මෑත වැරදි පිළිතුරු ${count}ක් මේ වරදට ගැළපේ.`),
      to: `/learn/common-mistakes#${m.id}`,
      action: say('Review and practise', 'බලා පුහුණු වන්න'),
    });
  }

  for (const st of stats) {
    if (st.recent.length >= 4 && st.recentCorrect / st.recent.length < 0.6) {
      const mod = moduleById(st.module);
      out.push({
        id: `weak-${st.module}`,
        title: say(`Revise: ${mod.title}`, `නැවත බලන්න: ${titleOf(mod.id)}`),
        reason: say(
          `You answered ${st.recentCorrect} of your last ${st.recent.length} questions on this topic correctly. Re-read the worked examples, then try again.`,
          `මේ මාතෘකාවේ අවසන් ප්‍රශ්න ${st.recent.length}න් හරි ගියේ ${st.recentCorrect}කි. විසඳූ උදාහරණ නැවත කියවා, ආයෙත් උත්සාහ කරන්න.`,
        ),
        to: `/learn/${st.module}`,
        action: say('Revise lesson', 'පාඩම බලන්න'),
      });
    }
  }

  for (const [module, conf] of Object.entries(s.confidence)) {
    const st = stats.find((x) => x.module === module);
    if (!st || !conf) continue;
    if (conf.value >= 3 && st.recent.length >= 4 && st.recentCorrect / st.recent.length < 0.6) {
      out.push({
        id: `conf-${module}`,
        title: say(`Check your confidence: ${moduleById(module as ModuleId).title}`, `විශ්වාසය පරීක්ෂා කරන්න: ${titleOf(module as ModuleId)}`),
        reason: say(
          `You said you felt confident about this topic, but ${st.recent.length - st.recentCorrect} of your last ${st.recent.length} answers were wrong. Confidence and results don't match yet.`,
          `මේ මාතෘකාව ගැන විශ්වාසයි කියා ඔබ කිව්වා. නමුත් අවසන් පිළිතුරු ${st.recent.length}න් ${st.recent.length - st.recentCorrect}ක් වැරදියි.`,
        ),
        to: `/practice/session?module=${module}`,
        action: say('Practise this topic', 'පුහුණු වන්න'),
      });
    }
  }

  for (const st of stats) {
    if (st.completed && !st.masteryPassed) {
      out.push({
        id: `mastery-${st.module}`,
        title: say(`Take the mastery check: ${moduleById(st.module).title}`, `දැනුම පරීක්ෂාව කරන්න: ${titleOf(st.module)}`),
        reason: say('You finished this lesson but have not passed its short mastery check yet.', 'පාඩම අවසන්, නමුත් එහි කෙටි දැනුම පරීක්ෂාව තවම සමත් වී නැත.'),
        to: `/learn/${st.module}#mastery`,
        action: say('Take mastery check', 'පරීක්ෂාව කරන්න'),
      });
      break;
    }
  }

  const next = stats.find((st) => !st.completed);
  if (next) {
    const mod = moduleById(next.module);
    out.push({
      id: `next-${next.module}`,
      title: next.opened ? say(`Continue: ${mod.title}`, `දිගටම කරන්න: ${titleOf(mod.id)}`) : say(`Next lesson: ${mod.title}`, `ඊළඟ පාඩම: ${titleOf(mod.id)}`),
      reason: next.opened
        ? say(`You started lesson ${mod.number} but have not finished it.`, `ඔබ ${mod.number} වන පාඩම පටන් ගත්තා, නමුත් තවම අවසන් කර නැත.`)
        : s.diagnostic?.recommendedStart === next.module
          ? say('Your diagnostic quiz suggested starting here.', 'ආරම්භක පරීක්ෂණයෙන් යෝජනා වුණේ මෙතැනින් පටන් ගන්නයි.')
          : say(`This is the next lesson in the learning path (lesson ${mod.number} of ${MODULES.length}).`, `මෙය පිළිවෙළේ ඊළඟ පාඩමයි (පාඩම ${mod.number} / ${MODULES.length}).`),
      to: `/learn/${next.module}`,
      action: next.opened ? say('Continue', 'දිගටම කරන්න') : say('Start lesson', 'පාඩම පටන් ගන්න'),
    });
  }

  if (!s.diagnostic && s.attempts.length === 0) {
    out.push({
      id: 'diagnostic',
      title: say('Find your starting point', 'පටන් ගන්න ඕනෑ තැන සොයන්න'),
      reason: say('A 12-question diagnostic shows which topics you already know, so you can skip ahead.', 'ප්‍රශ්න 12ක පරීක්ෂණයකින් ඔබ දැනටමත් දන්නා මාතෘකා පෙන්වයි. ඒවා මග හැර ඉදිරියට යා හැකිය.'),
      to: '/diagnostic',
      action: say('Take diagnostic', 'පරීක්ෂණය කරන්න'),
    });
  }

  if (out.length === 0) {
    out.push({
      id: 'exam',
      title: say('Try a timed practice paper', 'කාලය මනින පුහුණු ප්‍රශ්න පත්‍රයක් කරන්න'),
      reason: say('You have completed the learning path. Mixed, timed questions test whether you can use everything together.', 'ඔබ සියලු පාඩම් අවසන් කළා. මිශ්‍ර ප්‍රශ්නවලින් සියල්ල එකට යෙදිය හැකිදැයි බලන්න.'),
      to: '/exam',
      action: say('Start practice paper', 'පටන් ගන්න'),
    });
  }

  const seen = new Set<string>();
  return out.filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true))).slice(0, limit);
}

export function overallProgress(s: ProgressState): { completed: number; total: number; mastered: number } {
  const stats = allModuleStats(s);
  return { completed: stats.filter((x) => x.completed).length, total: stats.length, mastered: stats.filter((x) => x.level === 'mastered').length };
}

export function attemptsToday(s: ProgressState, day: string): number {
  return s.attempts.filter((a) => {
    const d = new Date(a.at);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return key === day;
  }).length;
}
