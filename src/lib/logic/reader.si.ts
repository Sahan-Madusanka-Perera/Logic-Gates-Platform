/** Sinhala for the messages of the expression parser (expression.ts). */
const EXACT: Record<string, string> = {
  "There is no minus in Boolean algebra. For NOT B, type B'": "බූලීය වීජ ගණිතයේ අඩු කිරීමක් නැත. NOT B සඳහා B' ලෙස ටයිප් කරන්න",
  "There is no divide in Boolean algebra. For NOT B, type B'": "බූලීය වීජ ගණිතයේ බෙදීමක් නැත. NOT B සඳහා B' ලෙස ටයිප් කරන්න",
  'Only one expression fits here, so leave out the "="': 'මෙහි දැමිය හැක්කේ එක් ප්‍රකාශනයක් පමණි. “=” ඉවත් කරන්න',
  'Only 0 and 1 exist here, so other numbers cannot be used': 'මෙහි ඇත්තේ 0 සහ 1 පමණි. වෙනත් සංඛ්‍යා යෙදිය නොහැක',
  "That accent is not a NOT bar. For NOT A, type A'": "ඒ ලකුණ NOT bar එකක් නොවේ. NOT A සඳහා A' ලෙස ටයිප් කරන්න",
  'Type an expression first': 'පළමුව ප්‍රකාශනයක් ටයිප් කරන්න',
  'NOT needs something to invert': 'NOT ට පසුව ප්‍රතිලෝම කිරීමට යමක් තිබිය යුතුය',
  'A comma is only used inside a gate, such as NAND(A, B)': 'කොමාවක් යොදන්නේ NAND(A, B) වැනි ද්වාරයක් ඇතුළේ පමණි',
  'A comma is only used inside a gate, such as NAND(A, B). Type one expression at a time': 'කොමාවක් යොදන්නේ NAND(A, B) වැනි ද්වාරයක් ඇතුළේ පමණි. එක් වරකට එක් ප්‍රකාශනයක් ටයිප් කරන්න',
  'A closing bracket ")" is missing': 'වරහන වැසීමට “)” අඩුයි',
  'The expression ends too early': 'ප්‍රකාශනය සම්පූර්ණ නැත',
  'Empty brackets': 'වරහන් ඇතුළේ කිසිවක් නැත',
  "A prime (') must come after a variable or bracket": "' ලකුණ තැබිය යුත්තේ අකුරකට හෝ වරහනකට පසුවයි",
  'There is a ")" without a matching "("': '“)” එකකට ගැළපෙන “(” එකක් නැත',
  'An operator is missing its left-hand side': 'මෙහෙයුම් ලකුණකට වම් පැත්තේ යමක් අඩුයි',
  'Something does not fit here': 'මෙතැන යමක් ගැළපෙන්නේ නැත',
};

const PATTERNS: [RegExp, (g: string) => string][] = [
  [/^"(.*)" is not a symbol this lab understands$/s, (g) => `“${g}” යනු මෙහි තේරුම් ගත හැකි ලකුණක් නොවේ`],
  [/^Something is missing after "(.*)"$/, (g) => `“${g}” ට පසුව යමක් අඩුයි`],
  [/^(.*)\( \) needs at least two inputs, separated by commas$/, (g) => `${g}( ) ට කොමාවලින් වෙන් කළ ආදාන දෙකක් වත් අවශ්‍යයි`],
];

export function parseErrorSi(message: string): string {
  const exact = EXACT[message];
  if (exact) return exact;
  for (const [re, say] of PATTERNS) {
    const g = re.exec(message)?.[1];
    if (g !== undefined) return say(g);
  }
  return message;
}
