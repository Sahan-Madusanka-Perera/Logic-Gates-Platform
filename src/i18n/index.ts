import { LAW_SI } from '@/lib/logic/lawNames.si';
import type { LawName } from '@/lib/logic/laws';
import { useProgress } from '@/lib/progress/store';

export type Lang = 'en' | 'si';

/** Pick the text for a language. Both are written side by side, so neither can be forgotten. */
export type Say = (en: string, si: string) => string;
export const sayIn =
  (lang: Lang): Say =>
  (en, si) =>
    lang === 'si' ? si : en;

export const useLang = (): Lang => useProgress().settings.lang;
export const useSay = (): Say => sayIn(useLang());

/** A law, or the NOT/XOR rule, by its name in the chosen language. */
export const lawIn = (law: string, lang: Lang): string => (lang === 'en' ? law : (LAW_SI[law as LawName] ?? law));
