import { type Expr, literalCount, toText } from './expression';
import type { Form, KMapSolution, SolvedGroup } from './kmapSolve';
import type { SolveStep, StepKind, WayId } from './lawSolver';
import { groupSi, introduceSi, planSi, reasonSi, WAY_TEXT_SI, whatSi } from './tutor.si';

type Lang = 'en' | 'si';

/** Expression markup used by RichText. */
const m = (e: Expr | string) => `[[${typeof e === 'string' ? e : toText(e)}]]`;
const joinAnd = (xs: readonly string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export interface Explanation {
  /** What is done, in one sentence. */
  what: string;
  /** Why it is true, in everyday words. */
  why: string;
}

const isAnd = (e: Expr) => e.type === 'and';

/** The reason a law is true, said the way a tutor would say it at the board. */
function reason(kind: StepKind, from: Expr): string {
  const and = isAnd(from);
  switch (kind) {
    case 'double-bar':
      return 'NOT twice puts you back where you started, like flipping a switch and flipping it back.';
    case 'invert-constant':
      return 'NOT swaps 0 and 1.';
    case 'swallow':
      return and ? 'AND needs every input to be 1. One of them is stuck at 0, so the answer is 0 no matter what the others are.' : 'OR needs just one 1. There is already one here, so the answer is 1 no matter what the others are.';
    case 'drop-constant':
      return and ? 'A 1 never stops an AND, so it changes nothing and can go.' : 'A 0 adds nothing to an OR, so it can go.';
    case 'complement':
      return and ? 'Something and its opposite can never both be 1, so AND gives 0.' : 'Either something is 1 or its opposite is 1. One of them is always 1, so OR gives 1.';
    case 'repeat':
      return 'Saying the same thing twice is the same as saying it once.';
    case 'contains':
      return and
        ? 'If the short part is 0, the answer is already 0. If it is 1, the longer bracket is 1 as well. So the longer bracket never changes anything.'
        : 'If the short term is 1, the answer is already 1. If it is 0, the longer term is 0 as well. So the longer term never changes anything.';
    case 'drop-complement':
      return and
        ? 'The bracket only matters when the part outside is 1, and then its opposite inside the bracket is 0. A 0 adds nothing to an OR, so leave it out.'
        : 'The longer term only matters when the short one is 0, and then its opposite is 1. A 1 changes nothing in an AND, so leave it out.';
    case 'break-bar': {
      const inside = from.type === 'not' ? from.operand : from;
      return inside.type === 'and' ? 'Break the long bar and change the sign: AND becomes OR. “Not both” means at least one of them is missing.' : 'Break the long bar and change the sign: OR becomes AND. “Neither of them” means not the first and not the second.';
    }
    case 'xor-constant':
      return 'XOR asks “are they different?”. Compared with 0 you get the same value back, and compared with 1 you get the opposite.';
    case 'xor-same':
      return 'XOR asks “are they different?”. A thing is never different from itself, so the answer is 0.';
    case 'xor-complement':
      return 'XOR asks “are they different?”. A thing is always different from its opposite, so the answer is 1.';
    case 'xor-expand':
      return 'XOR is 1 when the inputs are different: the first is 1 and the second 0, or the other way round.';
    case 'multiply-out':
      return and ? 'Open the bracket as you do in ordinary maths: the outside part goes with each part inside.' : 'This one is not in ordinary maths: OR can be shared over an AND too, so the outside part goes into each bracket.';
    case 'factor':
      return and ? 'The brackets share a part. Write the shared part once and keep what is different together.' : 'The terms share a common factor. Take it out, as you do in maths with ab + ac = a(b + c).';
    case 'times-one':
      return and ? 'OR with 0 changes nothing. It looks pointless, but the next line uses the 0 to bring in a missing letter.' : 'Multiplying by 1 changes nothing. It looks pointless, but the next line uses the 1 to bring in a missing letter.';
    case 'split-one':
      return and ? 'A letter AND its opposite is 0, so you may write 0 this way. Pick the letter that is missing.' : 'A letter OR its opposite is 1, so you may write 1 this way. Pick the letter that is missing.';
    case 'write-twice':
      return 'You may write a term as many times as you like, because repeating it changes nothing. This one is needed for two different pairs.';
  }
}

/** The sign that a step's result shows, when the starting part does not show it (B becoming B.1, say). */
const shownForm = (kind: StepKind, c: { from: Expr; to: Expr }) => (kind === 'times-one' ? { ...c.to, type: c.to.type === 'and' ? 'or' : 'and' } as Expr : c.from);

/** Explain one line of a solution in plain words. */
export function explainStep(step: SolveStep, lang: Lang = 'en'): Explanation {
  const { changes, kind } = step;
  const first = changes[0];
  if (!first) return { what: step.note, why: '' };
  const seen = new Set<string>();
  const distinct = changes.filter((c) => {
    const k = `${toText(c.from)}=${toText(c.to)}`;
    return seen.has(k) ? false : (seen.add(k), true);
  });
  const pairs = distinct.slice(0, 4).map((c) => m(`${toText(c.from)} = ${toText(c.to)}`));
  const more = distinct.length > 4 ? `, and ${distinct.length - 4} more like them` : '';
  const what = lang === 'si' ? whatSi(pairs, distinct.length - 4) : `${joinAnd(pairs)}${more}.`;
  if (step.backwards) return { what, why: lang === 'si' ? 'හැම නීතියක්ම දෙපැත්තටම යෙදිය හැකිය. ඔබට අවශ්‍ය පේළිය ලබා ගැනීමට මෙහිදී එය දකුණේ සිට වමට යොදා ඇත.' : 'Every law works in both directions. Here it is read from right to left to build the line you need.' };
  // Splitting and factoring are judged by the sign around the part that changes.
  const source = kind === 'split-one' ? (first.from.type === 'const' ? ({ type: first.from.value === 0 ? 'and' : 'or', operands: [] } as Expr) : first.to.type === 'and' && toText(first.to).includes('+') ? ({ type: 'or', operands: [] } as Expr) : ({ type: 'and', operands: [] } as Expr)) : shownForm(kind, first);
  return { what, why: lang === 'si' ? reasonSi(kind, source) : reason(kind, source) };
}

/** Other names for the law in this step, as students meet them in other books. */
export function alsoCalled(step: Pick<SolveStep, 'kind' | 'law'>): string | null {
  switch (step.kind) {
    case 'swallow':
      return 'Null law or Dominance law';
    case 'contains':
    case 'drop-complement':
      return 'Absorption law';
    case 'complement':
      return 'Inverse law';
    case 'double-bar':
      return 'Involution law';
    default:
      return null;
  }
}

const STAGES: [StepKind[], string][] = [
  [['xor-expand', 'xor-constant', 'xor-same', 'xor-complement'], 'get rid of the XOR'],
  [['break-bar'], 'break the long bars'],
  [['times-one', 'split-one'], 'bring in the missing letters'],
  [['multiply-out'], 'open the brackets'],
  [['write-twice'], 'reuse a term that fits two pairs'],
  [['factor'], 'take out what terms share'],
  [['contains', 'drop-complement'], 'drop what is not needed'],
];

/** What the solution is going to do, before it does it. */
export function planFor(steps: readonly SolveStep[], lang: Lang = 'en'): string {
  if (lang === 'si') return planSi(steps);
  if (steps.length <= 1) return steps.length === 1 ? `One law is enough here: the ${steps[0]?.law}.` : '';
  const order = STAGES.map(([kinds, text]) => ({ at: steps.findIndex((s) => !s.backwards && kinds.includes(s.kind)), text }))
    .filter((s) => s.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((s) => s.text);
  if (order.length === 0) return 'The plan: tidy up one small thing at a time.';
  return `The plan: ${order.length === 1 ? order[0] : `first ${order.slice(0, -1).join(', then ')}, and then ${order[order.length - 1]}`}.`;
}

export const wayText = (id: WayId, lang: Lang = 'en') => (lang === 'si' ? WAY_TEXT_SI : WAY_TEXT)[id];

export const WAY_TEXT: Record<WayId, { title: string; when: string }> = {
  laws: { title: 'Look for shortcuts', when: 'Look at each line and use whichever law makes it shorter.' },
  'multiply-out': { title: 'Open every bracket first', when: 'More writing, but you never have to spot a trick.' },
  'basic-laws': { title: 'Without the Redundancy law', when: 'Uses only the basic laws. Good when a question asks you to prove the Redundancy law itself.' },
  'standard-form': { title: 'Write every term in full', when: 'Give every term all its letters, then pair up terms. It works for any expression, and it is what a K-map does.' },
};

// ---------------------------------------------------------------- K-map

/** Where a group is and what it gives. */
export function explainGroup(g: SolvedGroup, form: Form, lang: Lang = 'en'): string {
  if (lang === 'si') return groupSi(g, form);
  const kind = form === 'sop' ? 1 : 0;
  const size = g.cells.length;
  const bits: string[] = [];
  if (g.wraps) bits.push('It joins across the edge, because the left and right edges (and the top and bottom) of a K-map are next to each other.');
  if (g.onlyHere.length > 0) bits.push(`You must use it: no other large group reaches the ${kind}${g.onlyHere.length > 1 ? 's' : ''} in cell${g.onlyHere.length > 1 ? 's' : ''} ${joinAnd(g.onlyHere.slice(0, 3).map(String))}.`);
  else bits.push(`It covers the ${kind}s that are left with as few letters as possible.`);
  if (g.same.length === 0) return `This group is the whole map, so every letter changes and the answer is ${kind}.`;
  if (g.changes.length > 0) bits.push(`Inside it ${joinAnd(g.changes)} ${g.changes.length === 1 ? 'changes, so it drops' : 'change, so they drop'} out.`);
  else bits.push('It is a single cell, so nothing drops out.');
  const stay = joinAnd(g.same.map((s) => `${s.name} stays ${s.value}`));
  bits.push(`${stay}, which gives ${m(g.term)}.`);
  if (g.dontCares > 0) bits.push(`It uses ${plural(g.dontCares, 'don’t-care')} as ${kind} to get bigger.`);
  return `A group of ${size}. ${bits.join(' ')}`;
}

/** A sentence that sums up the map before the groups are drawn. */
export function introduceMap(s: KMapSolution, lang: Lang = 'en'): string {
  if (lang === 'si') return introduceSi(s);
  const kind = s.form === 'sop' ? 1 : 0;
  const answer = s.answers[0];
  if (!answer || answer.groups.length === 0) return `There are no ${kind}s on the map, so F is always ${kind === 1 ? 0 : 1}.`;
  const forced = answer.groups.filter((g) => g.onlyHere.length > 0).length;
  const n = answer.groups.length;
  const lead = s.form === 'sop' ? 'For an SOP answer, group the 1s.' : 'For a POS answer, group the 0s. A letter that stays 0 is written plain, and one that stays 1 gets a bar.';
  if (n === 1) return `${lead} One group is enough.`;
  if (forced === n) return `${lead} You need ${n} groups, and all of them are forced, so there is only one simplest answer.`;
  return `${lead} You need ${n} groups. ${forced > 0 ? `Start with the ${forced === 1 ? 'one that is' : `${forced} that are`} forced, then cover what is left.` : 'No group is forced here, so there is a choice.'}`;
}

/** A closing line comparing the start with the answer. */
export function lettersSaved(from: Expr, to: Expr): string {
  const a = literalCount(from);
  const b = literalCount(to);
  if (b >= a) return `The answer has ${plural(b, 'letter')}.`;
  return `You started with ${plural(a, 'letter')} and finished with ${b}.`;
}

/** When the outputs are exactly an XOR or XNOR of every input, a circuit needs only that gate. */
export function xorForm(outputs: readonly (0 | 1)[], variables: readonly string[]): Expr | null {
  if (variables.length < 2) return null;
  const odd = (i: number) => i.toString(2).replace(/0/g, '').length % 2;
  const xor: Expr = { type: 'xor', operands: variables.map((name) => ({ type: 'var', name })) };
  if (outputs.every((o, i) => o === odd(i))) return xor;
  return outputs.every((o, i) => o !== odd(i)) ? { type: 'not', operand: xor } : null;
}
