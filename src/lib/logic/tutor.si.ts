import { LAW_SI } from './lawNames.si';
import { type Expr, toText } from './expression';
import type { Form, KMapSolution, SolvedGroup } from './kmapSolve';
import type { SolveStep, StepKind, WayId } from './lawSolver';

/** The tutor's sentences in Sinhala. Each function mirrors the English one in tutor.ts. */

const m = (e: Expr) => `[[${toText(e)}]]`;
export const joinSi = (xs: readonly string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} සහ ${xs[xs.length - 1]}`);

export const whatSi = (pairs: readonly string[], more: number) => `${joinSi(pairs)}${more > 0 ? `, සහ එවැනි තවත් ${more}ක්` : ''}.`;

export function reasonSi(kind: StepKind, from: Expr): string {
  const and = from.type === 'and';
  switch (kind) {
    case 'double-bar':
      return 'NOT දෙවරක් යෙදූ විට ඔබ නැවත මුල් තැනටම එයි. ස්විචයක් දාලා ආයෙත් නිවනවා වගේ.';
    case 'invert-constant':
      return 'NOT මගින් 0 සහ 1 මාරු වේ.';
    case 'swallow':
      return and ? 'AND ට ආදාන සියල්ල 1 විය යුතුයි. මෙහි එකක් හැම විටම 0යි. ඒ නිසා අනෙක්වා කුමක් වුවත් පිළිතුර 0.' : 'OR ට එක 1ක් ඇති. මෙහි දැනටමත් 1ක් ඇත. ඒ නිසා අනෙක්වා කුමක් වුවත් පිළිතුර 1.';
    case 'drop-constant':
      return and ? '1න් ගුණ කිරීමෙන් කිසිවක් වෙනස් නොවේ. ඒ නිසා එය ඉවත් කළ හැකිය.' : '0 එකතු කිරීමෙන් කිසිවක් වෙනස් නොවේ. ඒ නිසා එය ඉවත් කළ හැකිය.';
    case 'complement':
      return and ? 'යම් දෙයක් සහ එහි විරුද්ධ දේ දෙකම එකවර 1 විය නොහැක. ඒ නිසා AND කළ විට 0.' : 'යම් දෙයක් හෝ එහි විරුද්ධ දේ, දෙකෙන් එකක් හැම විටම 1 වේ. ඒ නිසා OR කළ විට 1.';
    case 'repeat':
      return 'එකම දේ දෙවරක් කීමත් එක් වරක් කීමත් එකමයි.';
    case 'contains':
      return and
        ? 'කෙටි කොටස 0 නම් පිළිතුර දැනටමත් 0යි. එය 1 නම් දිගු වරහනත් 1යි. ඒ නිසා දිගු වරහනෙන් කිසිවක් වෙනස් නොවේ.'
        : 'කෙටි පදය 1 නම් පිළිතුර දැනටමත් 1යි. එය 0 නම් දිගු පදයත් 0යි. ඒ නිසා දිගු පදයෙන් කිසිවක් වෙනස් නොවේ.';
    case 'drop-complement':
      return and
        ? 'වරහන වැදගත් වන්නේ පිටත කොටස 1 වූ විට පමණයි. එවිට වරහන ඇතුළේ ඇති එහි විරුද්ධ දේ 0 වේ. 0 එකතු කිරීමෙන් වෙනසක් නැති නිසා එය ඉවත් කරන්න.'
        : 'දිගු පදය වැදගත් වන්නේ කෙටි පදය 0 වූ විට පමණයි. එවිට එහි විරුද්ධ දේ 1 වේ. 1න් ගුණ කිරීමෙන් වෙනසක් නැති නිසා එය ඉවත් කරන්න.';
    case 'break-bar': {
      const inside = from.type === 'not' ? from.operand : from;
      return inside.type === 'and' ? 'දිගු bar එක කඩා ලකුණ මාරු කරන්න: AND එක OR වේ. “දෙකම නොවේ” යනු අවම වශයෙන් එකක්වත් නැති බවයි.' : 'දිගු bar එක කඩා ලකුණ මාරු කරන්න: OR එක AND වේ. “දෙකෙන් එකක්වත් නැත” යනු පළමුවැන්නත් නැත, දෙවැන්නත් නැත යන්නයි.';
    }
    case 'xor-constant':
      return 'XOR අසන්නේ “දෙක වෙනස්ද?” කියායි. 0 සමඟ සැසඳූ විට එම අගයමත්, 1 සමඟ සැසඳූ විට විරුද්ධ අගයත් ලැබේ.';
    case 'xor-same':
      return 'XOR අසන්නේ “දෙක වෙනස්ද?” කියායි. යමක් තමාටම වඩා වෙනස් විය නොහැක. ඒ නිසා පිළිතුර 0.';
    case 'xor-complement':
      return 'XOR අසන්නේ “දෙක වෙනස්ද?” කියායි. යමක් එහි විරුද්ධ දේට වඩා හැම විටම වෙනස්. ඒ නිසා පිළිතුර 1.';
    case 'xor-expand':
      return 'XOR 1 වන්නේ ආදාන වෙනස් විටයි: පළමුවැන්න 1 සහ දෙවැන්න 0, නැත්නම් අනෙක් අතට.';
    case 'multiply-out':
      return and ? 'සාමාන්‍ය ගණිතයේ මෙන් වරහන විවෘත කරන්න: පිටත ඇති කොටස ඇතුළේ ඇති එක් එක් කොටස සමඟ යයි.' : 'මෙය සාමාන්‍ය ගණිතයේ නැත: OR ද AND එකක් මත බෙදිය හැකිය. ඒ නිසා පිටත කොටස එක් එක් වරහනට ඇතුළු වේ.';
    case 'factor':
      return and ? 'වරහන් දෙකේ පොදු කොටසක් ඇත. පොදු කොටස එක් වරක් ලියා, වෙනස් කොටස් එකට තබන්න.' : 'පදවල පොදු කොටසක් ඇත. ගණිතයේ ab + ac = a(b + c) මෙන් එය පිටතට ගන්න.';
    case 'times-one':
      return and ? '0 එකතු කිරීමෙන් කිසිවක් වෙනස් නොවේ. තේරුමක් නැති දෙයක් වගේ පෙනුණත්, ඊළඟ පේළියේ අඩු අකුර ගෙන ඒමට මේ 0 යොදා ගනී.' : '1න් ගුණ කිරීමෙන් කිසිවක් වෙනස් නොවේ. තේරුමක් නැති දෙයක් වගේ පෙනුණත්, ඊළඟ පේළියේ අඩු අකුර ගෙන ඒමට මේ 1 යොදා ගනී.';
    case 'split-one':
      return and ? 'අකුරක් සහ එහි විරුද්ධ දේ AND කළ විට 0යි. ඒ නිසා 0 මෙසේ ලිවිය හැකිය. අඩු වන අකුර තෝරන්න.' : 'අකුරක් සහ එහි විරුද්ධ දේ OR කළ විට 1යි. ඒ නිසා 1 මෙසේ ලිවිය හැකිය. අඩු වන අකුර තෝරන්න.';
    case 'write-twice':
      return 'නැවත ලිවීමෙන් කිසිවක් වෙනස් නොවන නිසා පදයක් ඕනෑම වාර ගණනක් ලිවිය හැකිය. මෙය වෙනස් යුගල දෙකකට අවශ්‍යයි.';
  }
}

const STAGES_SI: [StepKind[], string][] = [
  [['xor-expand', 'xor-constant', 'xor-same', 'xor-complement'], 'XOR ඉවත් කරමු'],
  [['break-bar'], 'දිගු bar කඩමු'],
  [['times-one', 'split-one'], 'අඩු අකුරු එකතු කරමු'],
  [['multiply-out'], 'වරහන් විවෘත කරමු'],
  [['write-twice'], 'යුගල දෙකකට ගැළපෙන පදයක් නැවත ලියමු'],
  [['factor'], 'පොදු කොටස පිටතට ගනිමු'],
  [['contains', 'drop-complement'], 'අනවශ්‍ය කොටස් ඉවත් කරමු'],
];

export function planSi(steps: readonly SolveStep[]): string {
  if (steps.length <= 1) return steps.length === 1 ? `මෙයට එක් නීතියක් ඇති: ${lawSi(steps[0]?.law ?? '')}.` : '';
  const order = STAGES_SI.map(([kinds, text]) => ({ at: steps.findIndex((s) => !s.backwards && kinds.includes(s.kind)), text }))
    .filter((s) => s.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((s) => s.text);
  if (order.length === 0) return 'සැලැස්ම: එක් වරකට එක් කුඩා දෙයක් බැගින් සුළු කරමු.';
  return `සැලැස්ම: ${order.length === 1 ? order[0] : `මුලින් ${order.slice(0, -1).join(', ඊළඟට ')}, අවසානයේ ${order[order.length - 1]}`}.`;
}

const lawSi = (law: string) => (LAW_SI as Record<string, string>)[law] ?? 'NOT/XOR රීතිය';

export const WAY_TEXT_SI: Record<WayId, { title: string; when: string }> = {
  laws: { title: 'කෙටි මඟ සොයන්න', when: 'එක් එක් පේළිය බලා, එය කෙටි කරන ඕනෑම නීතියක් යොදන්න.' },
  'multiply-out': { title: 'මුලින්ම සියලු වරහන් විවෘත කරන්න', when: 'වැඩිපුර ලියන්න වෙනවා, නමුත් උපක්‍රම සොයන්න අවශ්‍ය නැත.' },
  'basic-laws': { title: 'සමතිරික්ත න්‍යාය නැතිව', when: 'මූලික නීති පමණක් යොදයි. සමතිරික්ත න්‍යායම ඔප්පු කරන්නැයි ඇසූ විට හොඳයි.' },
  'standard-form': { title: 'හැම පදයක්ම සම්පූර්ණව ලියන්න', when: 'එක් එක් පදයට සියලු අකුරු දී, පසුව පද යුගල කරන්න. ඕනෑම ප්‍රකාශනයකට වැඩ කරයි. කානෝ සිතියමක් කරන්නෙත් මෙයයි.' },
};

export function groupSi(g: SolvedGroup, form: Form): string {
  const kind = form === 'sop' ? 1 : 0;
  if (g.same.length === 0) return `මේ කාණ්ඩය මුළු සිතියමම වේ. සියලු අකුරු වෙනස් වන නිසා පිළිතුර ${kind}.`;
  const bits: string[] = [];
  if (g.wraps) bits.push('එය දාරය වටා එතේ, මන්ද සිතියමේ වම සහ දකුණ (උඩ සහ යට) දාර එකිනෙකට ස්පර්ශ වන නිසයි.');
  if (g.onlyHere.length > 0) bits.push(`මෙය අනිවාර්යයි: ${joinSi(g.onlyHere.slice(0, 3).map(String))} ${g.onlyHere.length === 1 ? 'කෝෂයේ' : 'කෝෂවල'} ඇති ${kind} වෙනත් විශාල කාණ්ඩයකට ගත නොහැක.`);
  else bits.push(`ඉතිරි වූ ${kind} හැකි තරම් අඩු අකුරු ගණනකින් ආවරණය කරයි.`);
  if (g.changes.length > 0) bits.push(`ඇතුළේ ${joinSi(g.changes)} වෙනස් වේ, ඒ නිසා ${g.changes.length === 1 ? 'එය' : 'ඒවා'} ඉවත් වේ.`);
  else bits.push('මෙය තනි කෝෂයකි, ඒ නිසා කිසිවක් ඉවත් නොවේ.');
  bits.push(`${joinSi(g.same.map((s) => `${s.name} = ${s.value}`))} වෙනස් නොවී පවතී. ඒ නිසා ලැබෙන පදය ${m(g.term)}.`);
  if (g.dontCares > 0) bits.push(`විශාල වීමට don’t-care ${g.dontCares}ක් ${kind} ලෙස ගෙන ඇත.`);
  return `කෝෂ ${g.cells.length}ක කාණ්ඩයකි. ${bits.join(' ')}`;
}

export function introduceSi(s: KMapSolution): string {
  const kind = s.form === 'sop' ? 1 : 0;
  const answer = s.answers[0];
  if (!answer || answer.groups.length === 0) return `සිතියමේ ${kind} කිසිවක් නැත. ඒ නිසා F හැම විටම ${kind === 1 ? 0 : 1}.`;
  const forced = answer.groups.filter((g) => g.onlyHere.length > 0).length;
  const n = answer.groups.length;
  const lead = s.form === 'sop' ? 'SOP පිළිතුරකට 1 කාණ්ඩ කරන්න.' : 'POS පිළිතුරකට 0 කාණ්ඩ කරන්න. 0 ලෙසම පවතින අකුර එලෙසම ලියන්න, 1 ලෙසම පවතින අකුරට bar එකක් දමන්න.';
  if (n === 1) return `${lead} එක් කාණ්ඩයක් ඇති.`;
  if (forced === n) return `${lead} කාණ්ඩ ${n}ක් අවශ්‍යයි. සියල්ලම අනිවාර්යයි, ඒ නිසා ඇත්තේ එකම සරලම පිළිතුරකි.`;
  return `${lead} කාණ්ඩ ${n}ක් අවශ්‍යයි. ${forced > 0 ? `මුලින් අනිවාර්ය කාණ්ඩ${forced === 1 ? 'ය' : ` ${forced}`} ගෙන, පසුව ඉතිරිය ආවරණය කරන්න.` : 'මෙහි අනිවාර්ය කාණ්ඩයක් නැත, ඒ නිසා තෝරා ගැනීමක් ඇත.'}`;
}
