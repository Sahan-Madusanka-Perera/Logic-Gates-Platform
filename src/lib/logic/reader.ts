import { canonicalPOS, canonicalSOP } from './canonical';
import { compareVariables, type Expr, outputsOf, toText, tryParse, variablesOf } from './expression';
import { parseErrorSi } from './reader.si';
import { joinSi } from './tutor.si';
import type { Bit } from './types';

type Lang = 'en' | 'si';

/** A question a student typed, understood. Row outputs use null for a don't-care. */
export type Problem =
  | {
      kind: 'simplify';
      /** Name of the output, F unless the question names it. */
      name: string;
      variables: string[];
      expr: Expr;
      outputs: Bit[];
      given: 'expression' | 'minterms' | 'maxterms' | 'outputs';
      notes: string[];
    }
  /** Only a table of outputs, with don't-cares, so there is no single expression to apply laws to. */
  | { kind: 'cells'; name: string; variables: string[]; outputs: (Bit | null)[]; notes: string[] }
  | { kind: 'prove'; variables: string[]; left: Expr; right: Expr; notes: string[] };

export type Reading = { ok: true; problem: Problem } | { ok: false; message: string };

export const MAX_VARIABLES = 6;
const LETTERS = ['A', 'B', 'C', 'D'];

const fail = (message: string): Reading => ({ ok: false, message });
const list = (xs: readonly string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** Words around the maths: "Prove that …", "Simplify: …", "… using Boolean laws". */
function stripWords(src: string): string {
  return src
    .replace(/[\u00a0\u2009\u200b]/g, ' ')
    .trim()
    .replace(/^(?:using|by|with)\s+(?:the\s+)?(?:boolean|laws?|k-?maps?|karnaugh|de\s*morgan)[^,:]*[,:]\s*/i, '')
    .replace(/^(?:please\s+)?(?:prove|show|verify|simplify|minimi[sz]e|reduce|solve|find|draw|expand|factori[sz]e)\b(?:\s+that\b)?(?:\s+the\s+(?:following\s+)?(?:boolean\s+)?(?:expression|function|equation)s?)?\s*:?\s*/i, '')
    .replace(/\s+(?:using|by|with)\s+(?:the\s+)?(?:boolean|laws?|k-?maps?|karnaugh|algebra|de\s*morgan)\b.*$/i, '')
    .replace(/[\s,;:]+(?:please\s+)?(?:simplify|minimi[sz]e|reduce|solve|prove)(?:\s+(?:it|this))?$/i, '')
    .replace(/[;,.?\s]+$/, '')
    .trim();
}

const subscripts = (s: string) => s.replace(/[₀-₉]/g, (d) => String(d.charCodeAt(0) - 0x2080));
const numbers = (s: string) => (s.match(/\d+/g) ?? []).map(Number);

interface Rows {
  form: 'minterms' | 'maxterms';
  rows: number[];
  dontCares: number[];
}

/** Σm(0, 1, 3) + d(2), ΠM(4, 5), m0 + m1, M2.M3 — or null when the text is none of these. */
function readRows(text: string): Rows | null {
  const s = subscripts(text);
  const nums = String.raw`\(\s*((?:\d+[\s,]*)*)\)`;
  const care = String.raw`(?:\s*[+.·]?\s*(?:Σ|∑|Π|∏|sum\s*)?\s*[dDxX]\s*${nums})?`;
  const sum = new RegExp(String.raw`^(?:(?:Σ|∑|sum\s*(?:of\s*)?)\s*m?|m)\s*${nums}${care}$`).exec(s) ?? new RegExp(String.raw`^sum\s*(?:of\s*)?m?\s*${nums}${care}$`, 'i').exec(s);
  if (sum) return { form: 'minterms', rows: numbers(sum[1] ?? ''), dontCares: numbers(sum[2] ?? '') };
  const product = new RegExp(String.raw`^(?:(?:Π|∏|π|pi\s*|product\s*(?:of\s*)?)\s*[Mm]?|M)\s*${nums}${care}$`).exec(s);
  if (product) return { form: 'maxterms', rows: numbers(product[1] ?? ''), dontCares: numbers(product[2] ?? '') };
  if (/^m\s*\d+(?:\s*[+,]\s*m\s*\d+)*$/.test(s)) return { form: 'minterms', rows: numbers(s), dontCares: [] };
  if (/^M\s*\d+(?:\s*[.·,]?\s*M\s*\d+)*$/.test(s)) return { form: 'maxterms', rows: numbers(s), dontCares: [] };
  return null;
}

/** A row-by-row output column such as 0110 1001 (X or - for a don't-care). */
function readOutputs(text: string): (Bit | null)[] | null {
  if (!/^[01xX\-\s,]+$/.test(text)) return null;
  const cells = text.replace(/[\s,]/g, '');
  if (![4, 8, 16].includes(cells.length) || !/[01]/.test(cells)) return null;
  return [...cells].map((c) => (c === '0' ? 0 : c === '1' ? 1 : null));
}

/** Build a problem from the outputs of every row. */
export function problemFromOutputs(outputs: readonly (Bit | null)[], variables: string[], given: 'minterms' | 'maxterms' | 'outputs' = 'outputs', name = 'F', notes: string[] = []): Problem {
  if (outputs.some((o) => o === null)) return { kind: 'cells', name, variables, outputs: [...outputs], notes };
  const bits = outputs as Bit[];
  return { kind: 'simplify', name, variables, expr: given === 'maxterms' ? canonicalPOS(bits, variables) : canonicalSOP(bits, variables), outputs: bits, given, notes };
}

const renamed = (e: Expr, name: (n: string) => string): Expr => {
  switch (e.type) {
    case 'const':
      return e;
    case 'var':
      return { type: 'var', name: name(e.name) };
    case 'not':
      return { ...e, operand: renamed(e.operand, name) };
    default:
      return { ...e, operands: e.operands.map((o) => renamed(o, name)) };
  }
};

/** "Function header" on the left of an equals sign: F, Y, Output, F(A, B, C), F(ABC). */
function readHeader(text: string): { name: string; variables: string[] | null } | null {
  const call = /^([A-Za-z][A-Za-z0-9]*)\s*[([]\s*([A-Za-z][A-Za-z0-9,\s]*?)\s*[)\]]$/.exec(text);
  if (call) {
    const inside = subscripts(call[2] as string);
    const variables = inside.includes(',') ? inside.split(/\s*,\s*/).filter(Boolean) : (inside.match(/[A-Za-z]\d*/g) ?? []);
    if (variables.every((v) => /^[A-Za-z]\d*$/.test(v)) && new Set(variables).size === variables.length) return { name: call[1] as string, variables };
  }
  if (/^(?:[A-Za-z]\d*|out(?:put)?|result|ans(?:wer)?|function)$/i.test(text)) return { name: text.length > 1 && /[a-z]{2}/i.test(text) ? 'F' : text, variables: null };
  return null;
}

/**
 * Understand whatever a student types: an expression in any common notation,
 * an equation to prove, a list of minterms or maxterms, or a column of outputs.
 * Anything that was open to more than one reading is explained in `notes`, so a
 * misreading is never silent.
 */
export function readProblem(raw: string, lang: Lang = 'en'): Reading {
  const say = (en: string, si: string) => (lang === 'si' ? si : en);
  const text = stripWords(raw.normalize('NFC'));
  if (!text) return fail(say("Type a question first, for example [[A.B + A'.C]].", "පළමුව ප්‍රශ්නයක් ටයිප් කරන්න. උදාහරණය: [[A.B + A'.C]]."));

  const sides = text.split(/\s*(?:==+|=|≡|⇔|↔)\s*/);
  if (sides.some((s) => s === '') && sides.length > 1) {
    return fail(
      sides[0] === ''
        ? say('There is nothing before the “=”. Type both sides, or leave out the “=”.', '“=” ට පෙර කිසිවක් නැත. දෙපැත්තම ටයිප් කරන්න, නැත්නම් “=” ඉවත් කරන්න.')
        : say('There is nothing after the “=”. Type both sides, or leave out the “=”.', '“=” ට පසුව කිසිවක් නැත. දෙපැත්තම ටයිප් කරන්න, නැත්නම් “=” ඉවත් කරන්න.'),
    );
  }

  // A name on the left is only a label: F = …, F(A, B, C) = …
  let name = 'F';
  let order: string[] | null = null;
  const notes: string[] = [];
  if (sides.length > 1) {
    const header = readHeader(sides[0] as string);
    const rest = sides.slice(1).join(' + ');
    const used = tryParse(rest);
    const usedNames = used.ok ? variablesOf(used.expr) : [];
    const isLabel = header && (header.variables ? !usedNames.includes(header.name) : !usedNames.includes(header.name) && (sides.length === 2 || !used.ok || usedNames.length > 0));
    if (header && isLabel) {
      name = header.name;
      order = header.variables;
      sides.shift();
      if (!header.variables && /^[A-E]$/i.test(header.name) && sides.length === 1) notes.push(say(`I took ${header.name} as the name of the output, because it is alone before the “=”.`, `“=” ට පෙර තනිව ඇති නිසා ${header.name} ප්‍රතිදානයේ නම ලෙස ගත්තා.`));
    }
  }
  if (sides.length > 2) return fail(say(`There are ${sides.length - 1} equals signs here. Type one equation at a time, such as [[A + A'.B = A + B]].`, `මෙහි “=” ලකුණු ${sides.length - 1}ක් ඇත. එක් වරකට එක් සමීකරණයක් ටයිප් කරන්න. උදාහරණය: [[A + A'.B = A + B]].`));
  if (order && (order.length < 1 || order.length > MAX_VARIABLES)) return fail(say(`I can work with up to ${MAX_VARIABLES} inputs.`, `මට වැඩ කළ හැක්කේ ආදාන ${MAX_VARIABLES}ක් දක්වා පමණි.`));

  if (sides.length === 1) {
    const body = sides[0] as string;
    const rows = readRows(body);
    if (rows) return fromRows(rows, order, name, notes, lang);
    const outputs = readOutputs(body);
    if (outputs) {
      const n = Math.log2(outputs.length);
      if (order && order.length !== n) return fail(say(`${order.length} inputs need ${2 ** order.length} output values, one for each row. You typed ${outputs.length}.`, `ආදාන ${order.length}කට ප්‍රතිදාන අගයන් ${2 ** order.length}ක් අවශ්‍යයි, එක් පේළියකට එක බැගින්. ඔබ ටයිප් කළේ ${outputs.length}ක්.`));
      const variables = order ?? LETTERS.slice(0, n);
      notes.push(
        say(
          `I read this as the output column of a truth table with ${n} inputs, from row ${'0'.repeat(n)} to row ${'1'.repeat(n)}.`,
          `මෙය ආදාන ${n}ක සත්‍යතා වගුවක ප්‍රතිදාන තීරුව ලෙස කියෙව්වා, ${'0'.repeat(n)} පේළියේ සිට ${'1'.repeat(n)} පේළිය දක්වා.`,
        ),
      );
      return { ok: true, problem: problemFromOutputs(outputs, variables, 'outputs', name, notes) };
    }
  }

  const exprs: Expr[] = [];
  for (const side of sides) {
    const read = readExpression(side, notes, lang);
    if (!read.ok) return fail(sides.length > 1 ? `${exprs.length === 0 ? say('On the left side', 'වම් පැත්තේ') : say('On the right side', 'දකුණු පැත්තේ')}: ${read.message}` : read.message);
    exprs.push(read.expr);
  }

  // A and a in one question are almost always the same input, typed carelessly.
  const names = new Set(exprs.flatMap(variablesOf));
  const twice = [...names].filter((n) => n !== n.toUpperCase() && names.has(n.toUpperCase()));
  if (twice.length > 0) {
    notes.push(say(`I treated ${list(twice.map((n) => `${n} and ${n.toUpperCase()}`))} as the same input.`, `${joinSi(twice.map((n) => `${n}, ${n.toUpperCase()}`))} එකම ආදානය ලෙස ගත්තා.`));
    for (let i = 0; i < exprs.length; i++) exprs[i] = renamed(exprs[i] as Expr, (n) => (twice.includes(n) ? n.toUpperCase() : n));
  }

  let variables = [...new Set(exprs.flatMap(variablesOf))].sort(compareVariables);
  if (order) {
    const unknown = variables.filter((v) => !order.includes(v));
    if (unknown.length) return fail(say(`${list(unknown)} ${unknown.length === 1 ? 'is' : 'are'} not in the list of inputs (${order.join(', ')}).`, `${joinSi(unknown)} ආදාන ලැයිස්තුවේ (${order.join(', ')}) නැත.`));
    variables = order;
  }
  if (variables.length > MAX_VARIABLES) {
    return fail(
      say(
        `That reads as ${variables.length} different inputs (${variables.join(', ')}). I can work with up to ${MAX_VARIABLES}. If you typed words, leave them out and type only the expression.`,
        `මෙහි වෙනස් ආදාන ${variables.length}ක් ඇත (${variables.join(', ')}). මට වැඩ කළ හැක්කේ ${MAX_VARIABLES}ක් දක්වා පමණි. වචන ටයිප් කළා නම් ඒවා ඉවත් කර ප්‍රකාශනය පමණක් ටයිප් කරන්න.`,
      ),
    );
  }
  const [left, right] = exprs as [Expr, Expr | undefined];
  if (right) return { ok: true, problem: { kind: 'prove', variables, left, right, notes } };
  return { ok: true, problem: { kind: 'simplify', name, variables, expr: left, outputs: outputsOf(left, variables), given: 'expression', notes } };
}

function fromRows(rows: Rows, order: string[] | null, name: string, notes: string[], lang: Lang): Reading {
  const say = (en: string, si: string) => (lang === 'si' ? si : en);
  const word = rows.form === 'minterms' ? 'minterm' : 'maxterm';
  const top = Math.max(0, ...rows.rows, ...rows.dontCares);
  if (rows.rows.length === 0 && rows.dontCares.length === 0) {
    const such = rows.form === 'minterms' ? 'Σm(1, 3)' : 'ΠM(0, 2)';
    return fail(say(`List the ${word} numbers inside the brackets, such as ${such}.`, `${word} අංක වරහන් ඇතුළේ ලියන්න. උදාහරණය: ${such}.`));
  }
  const n = order?.length ?? Math.max(2, Math.ceil(Math.log2(top + 1)));
  if (top >= 2 ** n || n > MAX_VARIABLES) {
    return fail(
      order
        ? say(`With ${n} inputs the ${word} numbers go from 0 to ${2 ** n - 1}, so ${top} is too large.`, `ආදාන ${n}කදී ${word} අංක 0 සිට ${2 ** n - 1} දක්වා පමණි, ඒ නිසා ${top} විශාල වැඩියි.`)
        : say(`The number ${top} is too large. With 4 inputs the ${word} numbers go from 0 to 15.`, `${top} අංකය විශාල වැඩියි. ආදාන 4කදී ${word} අංක 0 සිට 15 දක්වා පමණි.`),
    );
  }
  const both = rows.rows.filter((r) => rows.dontCares.includes(r));
  if (both.length) return fail(say(`${list(both.map(String))} ${both.length === 1 ? 'is' : 'are'} in both lists. A row is either a ${word} or a don’t-care, not both.`, `${joinSi(both.map(String))} ලැයිස්තු දෙකේම ඇත. පේළියක් ${word} එකක් හෝ don’t-care එකක් විය හැකිය, දෙකම විය නොහැක.`));
  const variables = order ?? [...LETTERS, 'E', 'F'].slice(0, n);
  if (!order) {
    const first = `F(${LETTERS.slice(0, Math.min(4, n + 1)).join(',')}) = …`;
    notes.push(
      say(
        `You did not name the inputs, so I used ${list(variables)}: the largest number is ${top}, which needs ${n} inputs. For more inputs, write them first: ${first}`,
        `ඔබ ආදාන නම් කර නැති නිසා ${joinSi(variables)} ගත්තා: විශාලම අංකය ${top}, එයට ආදාන ${n}ක් අවශ්‍යයි. වැඩි ආදාන ගණනක් අවශ්‍ය නම් මුලින් ඒවා ලියන්න: ${first}`,
      ),
    );
  };
  const on: Bit = rows.form === 'minterms' ? 1 : 0;
  const outputs = Array.from({ length: 2 ** n }, (_, i): Bit | null => (rows.dontCares.includes(i) ? null : rows.rows.includes(i) ? on : on === 1 ? 0 : 1));
  return { ok: true, problem: problemFromOutputs(outputs, variables, rows.form, name, notes) };
}

type ExprReading = { ok: true; expr: Expr } | { ok: false; message: string };

function readExpression(src: string, notes: string[], lang: Lang): ExprReading {
  const say = (en: string, si: string) => (lang === 'si' ? si : en);
  let text = src;
  // "A x B" with a small x between capitals is a multiplication sign, not an input called x.
  if (/[A-Z0-9)'’]\s+x\s+[A-Z(~!]/.test(text) && !/[a-wyz]/.test(text.replace(/\b(?:and|or|not|xor|nand|nor|xnor)\b/g, ''))) {
    text = text.replace(/\s+x\s+/g, ' . ');
    notes.push(say('I read the small x as “times”, which means AND.', 'කුඩා x අකුර ගුණ කිරීමේ ලකුණක් (AND) ලෙස කියෙව්වා.'));
  }
  const named = [...new Set(text.match(/C_?(?:in|out)\b/g) ?? [])];
  if (named.length) text = text.replace(/C_(in|out)\b/g, 'C$1');
  const parsed = tryParse(text, { variables: ['Cin', 'Cout'] });
  if (!parsed.ok) {
    const at = parsed.error.position;
    const near = text.slice(Math.max(0, at - 6), at + 1).trim();
    return { ok: false, message: `${say(parsed.error.message, parseErrorSi(parsed.error.message))}${near && at < text.length ? say(` (near “${near}”)`, ` (“${near}” ළඟ)`) : ''}.` };
  }
  const run = text.match(/[A-Z]{3,}|[a-z]{3,}/g)?.find((w) => /nand|xnor|xor|nor|and|not/i.test(w) && !/^(?:nand|xnor|xor|nor|and|not)$/i.test(w));
  if (run) notes.push(
      say(
        `I read ${run} as ${run.length} inputs multiplied together (${[...run].join('.')}). If you meant a gate name, put spaces around it.`,
        `${run} යන්න AND කළ ආදාන ${run.length}ක් (${[...run].join('.')}) ලෙස කියෙව්වා. ද්වාර නමක් අදහස් කළා නම් දෙපසින් හිස්තැන් තබන්න.`,
      ),
    );
  const chain = /\b(nand|nor|xnor)\b[^()]*\b\1\b/i.exec(text)?.[1]?.toUpperCase();
  if (chain) notes.push(
      say(
        `I worked through the ${chain}s from left to right, two at a time. For one ${chain} gate with three inputs, type ${chain}(A, B, C).`,
        `${chain} වමේ සිට දකුණට, වරකට දෙක බැගින් කළා. ආදාන තුනක් ඇති එක් ${chain} ද්වාරයක් අවශ්‍ය නම් ${chain}(A, B, C) ලෙස ටයිප් කරන්න.`,
      ),
    );
  return { ok: true, expr: parsed.expr };
}

/** The problem as text that reads back to the same problem (for links and for editing). */
export function problemText(p: Problem): string {
  if (p.kind === 'prove') return `${toText(p.left)} = ${toText(p.right)}`;
  if (p.kind === 'simplify' && p.given === 'expression') return toText(p.expr);
  const rows = (b: Bit | null) => (p.outputs as (Bit | null)[]).flatMap((o, i) => (o === b ? [i] : [])).join(', ');
  const cares = p.outputs.some((o) => o === null) ? ` + d(${rows(null)})` : '';
  if (rows(1) === '') return `${p.name}(${p.variables.join(', ')}) = ΠM(${rows(0)})${cares}`;
  return `${p.name}(${p.variables.join(', ')}) = Σm(${rows(1)})${cares}`;
}
