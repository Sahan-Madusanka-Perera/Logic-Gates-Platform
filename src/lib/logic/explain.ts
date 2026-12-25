import { nodeById } from './circuit';
import { gateExpressions } from './convert';
import { toText } from './expression';
import { joinSi } from './tutor.si';
import type { Bit, Circuit, EvalStep, GateType } from './types';

type Lang = 'en' | 'si';

const article = (g: GateType) => (/^(AND|OR|XOR|XNOR)$/.test(g) ? 'an' : 'a');

/** Why a gate produced its output, in one sentence. */
export function gateReason(gate: GateType, ins: Bit[], out: Bit, lang: Lang = 'en'): string {
  if (lang === 'si') return gateReasonSi(gate, ins, out);
  const ones = ins.filter((b) => b === 1).length;
  const n = ins.length;
  switch (gate) {
    case 'NOT':
      return `NOT reverses its input: ${ins[0]} becomes ${out}.`;
    case 'BUFFER':
      return `A buffer passes its input straight through, so the output is ${out}.`;
    case 'AND':
      return ones === n ? `All inputs are 1, so AND gives 1.` : `At least one input is 0, so AND gives 0.`;
    case 'OR':
      return ones > 0 ? `At least one input is 1, so OR gives 1.` : `Every input is 0, so OR gives 0.`;
    case 'NAND':
      return ones === n ? `All inputs are 1, so AND would give 1 — NAND inverts it to 0.` : `At least one input is 0, so AND would give 0 — NAND inverts it to 1.`;
    case 'NOR':
      return ones > 0 ? `At least one input is 1, so OR would give 1 — NOR inverts it to 0.` : `Every input is 0, so OR would give 0 — NOR inverts it to 1.`;
    case 'XOR':
      return n === 2
        ? ins[0] !== ins[1]
          ? 'The inputs are different, so XOR gives 1.'
          : 'The inputs are the same, so XOR gives 0.'
        : `${ones} input${ones === 1 ? ' is' : 's are'} 1 — ${ones % 2 === 1 ? 'an odd' : 'an even'} number — so XOR gives ${out}.`;
    case 'XNOR':
      return n === 2
        ? ins[0] === ins[1]
          ? 'The inputs are the same, so XNOR gives 1.'
          : 'The inputs are different, so XNOR gives 0.'
        : `${ones} input${ones === 1 ? ' is' : 's are'} 1 — ${ones % 2 === 1 ? 'odd' : 'even'} — so XNOR gives ${out}.`;
  }
}

function gateReasonSi(gate: GateType, ins: Bit[], out: Bit): string {
  const ones = ins.filter((b) => b === 1).length;
  const all = ones === ins.length;
  switch (gate) {
    case 'NOT':
      return `NOT ආදානය ප්‍රතිලෝම කරයි: ${ins[0]} යන්න ${out} වේ.`;
    case 'BUFFER':
      return `බෆරයක් ආදානය එලෙසම පිට කරයි, ඒ නිසා ප්‍රතිදානය ${out}.`;
    case 'AND':
      return all ? 'ආදාන සියල්ල 1යි, ඒ නිසා AND = 1.' : 'අවම වශයෙන් එක් ආදානයක් 0යි, ඒ නිසා AND = 0.';
    case 'OR':
      return ones > 0 ? 'අවම වශයෙන් එක් ආදානයක් 1යි, ඒ නිසා OR = 1.' : 'ආදාන සියල්ල 0යි, ඒ නිසා OR = 0.';
    case 'NAND':
      return all ? 'ආදාන සියල්ල 1යි, ඒ නිසා AND = 1. NAND එය ප්‍රතිලෝම කර 0 දෙයි.' : 'අවම වශයෙන් එක් ආදානයක් 0යි, ඒ නිසා AND = 0. NAND එය ප්‍රතිලෝම කර 1 දෙයි.';
    case 'NOR':
      return ones > 0 ? 'අවම වශයෙන් එක් ආදානයක් 1යි, ඒ නිසා OR = 1. NOR එය ප්‍රතිලෝම කර 0 දෙයි.' : 'ආදාන සියල්ල 0යි, ඒ නිසා OR = 0. NOR එය ප්‍රතිලෝම කර 1 දෙයි.';
    case 'XOR':
    case 'XNOR':
      if (ins.length === 2) return `ආදාන දෙක ${ins[0] === ins[1] ? 'සමානයි' : 'වෙනස්'}, ඒ නිසා ${gate} = ${out}.`;
      return `1 වන ආදාන ගණන ${ones}යි. එය ${ones % 2 === 1 ? 'ඔත්තේ' : 'ඉරට්ටේ'} සංඛ්‍යාවකි, ඒ නිසා ${gate} = ${out}.`;
  }
}

export function nodeLabel(circuit: Circuit, id: string): string {
  const n = nodeById(circuit).get(id);
  if (!n) return id;
  if (n.kind === 'gate') return n.label ?? n.id;
  if (n.kind === 'const') return String(n.value);
  return n.label;
}

/** Rich-text explanation of one evaluation step (uses [[expr]] markup). */
export function describeStep(circuit: Circuit, step: EvalStep, exprs = gateExpressions(circuit), lang: Lang = 'en'): string {
  const label = nodeLabel(circuit, step.nodeId);
  const sources = step.sources.map((s, i) => {
    const node = nodeById(circuit).get(s);
    const name = nodeLabel(circuit, s);
    const sub = node?.kind === 'gate' && exprs[s] ? ` (= [[${toText(exprs[s])}]])` : '';
    return `${name}${sub} = ${step.inputValues[i]}`;
  });
  const own = exprs[step.nodeId];
  if (lang === 'si') return `**${label}** යනු ${step.gate} ද්වාරයකි${own ? `, එහි ප්‍රකාශනය [[${toText(own)}]]` : ''}. ආදාන: ${joinSi(sources)}. ${gateReason(step.gate, step.inputValues, step.output, 'si')} එවිට ${label} = **${step.output}**.`;
  return `**${label}** is ${article(step.gate)} ${step.gate} gate${own ? ` computing [[${toText(own)}]]` : ''}. Its input${sources.length > 1 ? 's are' : ' is'} ${sources.join(' and ')}. ${gateReason(step.gate, step.inputValues, step.output)} So ${label} = **${step.output}**.`;
}

/** A plain description of every connection, for screen readers and the "describe circuit" panel. */
export function describeCircuit(circuit: Circuit, lang: Lang = 'en'): string[] {
  const none = lang === 'si' ? 'කිසිවක් නැත (සම්බන්ධ කර නැත)' : 'nothing (unconnected)';
  const lines: string[] = [];
  const exprs = gateExpressions(circuit);
  for (const n of circuit.nodes) {
    if (n.kind === 'gate') {
      const ins = n.inputs.map((s) => (s ? nodeLabel(circuit, s) : none));
      const e = exprs[n.id];
      if (lang === 'si') lines.push(`${n.label ?? n.id}: ${n.gate} ද්වාරය, ආදාන ${ins.join(', ')}${e ? ` — ප්‍රකාශනය ${toText(e)}` : ''}.`);
      else lines.push(`${n.label ?? n.id}: ${n.gate} gate with input${ins.length > 1 ? 's' : ''} ${ins.join(', ')}${e ? ` — computes ${toText(e)}` : ''}.`);
    } else if (n.kind === 'output') {
      const from = n.source ? nodeLabel(circuit, n.source) : none;
      lines.push(lang === 'si' ? `ප්‍රතිදානය ${n.label} ලැබෙන්නේ ${from} වෙතින්.` : `Output ${n.label} comes from ${from}.`);
    }
  }
  return lines;
}
