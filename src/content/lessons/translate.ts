import type { Lang } from '@/i18n';
import { LESSONS_SI } from '@/content/si/lessons';
import type { Lesson, LessonBlock } from './types';

/** The texts of a block, in reading order. */
export function textsOf(b: LessonBlock): string[] {
  switch (b.kind) {
    case 'text':
      return [b.md];
    case 'callout':
      return [b.title, b.md];
    case 'figure':
    case 'switch':
      return b.caption ? [b.caption] : [];
    case 'worked':
      return [b.title, ...b.steps];
    default:
      return [];
  }
}

function withTexts(b: LessonBlock, take: () => string): LessonBlock {
  switch (b.kind) {
    case 'text':
      return { ...b, md: take() };
    case 'callout':
      return { ...b, title: take(), md: take() };
    case 'figure':
    case 'switch':
      return b.caption ? { ...b, caption: take() } : b;
    case 'worked':
      return { ...b, title: take(), steps: b.steps.map(() => take()) };
    default:
      return b;
  }
}

/** A lesson in the chosen language. Only words change: ids, activities and expressions are the same. */
export function lessonIn(lesson: Lesson, lang: Lang): Lesson {
  if (lang === 'en') return lesson;
  const si = LESSONS_SI[lesson.module];
  return {
    ...lesson,
    intro: si.intro,
    recap: si.recap,
    sections: lesson.sections.map((s) => {
      const said = si.sections[s.id];
      if (!said) return s;
      let i = 0;
      const originals = s.blocks.flatMap(textsOf);
      const next = () => {
        const t = said.say[i] ?? originals[i] ?? '';
        i++;
        return t;
      };
      return { ...s, title: said.title, blocks: s.blocks.map((b) => withTexts(b, next)) };
    }),
  };
}
