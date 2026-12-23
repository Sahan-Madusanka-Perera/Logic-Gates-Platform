import { Link } from 'react-router';
import { useTitle } from '@/app/useTitle';
import { ExprView } from '@/components/expr/ExprView';
import { TruthTable, type TTColumn } from '@/components/truth-tables/TruthTable';
import { LAW_SHEET } from '@/content/lawSheet';
import { indexToBits } from '@/lib/logic/gates';
import { LAW_ALIASES, LAW_FORMS } from '@/lib/logic/laws';
import { outputsOf, parseExpression, variablesOf } from '@/lib/logic/expression';
import type { Bit } from '@/lib/logic/types';

const sides = (form: string) => form.split(' = ').map((s) => parseExpression(s)) as [ReturnType<typeof parseExpression>, ReturnType<typeof parseExpression>];

function LawTable({ form }: { form: string }) {
  const [left, right] = sides(form);
  const vars = variablesOf(left);
  const l = outputsOf(left, vars);
  const r = outputsOf(right, vars);
  const columns: TTColumn[] = [
    ...vars.map((name) => ({ key: name, header: name, name, kind: 'input' as const })),
    { key: 'left', header: <ExprView expr={left} />, name: 'Left side', kind: 'output' },
    { key: 'right', header: <ExprView expr={right} />, name: 'Right side', kind: 'output' },
  ];
  return <TruthTable compact columns={columns} rows={l.map((b, i) => ({ icn: i + 1, cells: { ...Object.fromEntries(vars.map((v, k) => [v, indexToBits(i, vars.length)[k] as Bit])), left: b, right: r[i] as Bit } }))} />;
}

export default function LawsPage() {
  useTitle('The Boolean laws');
  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-6 sm:px-6 md:pt-10">
      <h1 className="text-4xl sm:text-5xl">The Boolean laws</h1>
      <p className="mt-2 max-w-[62ch] text-lg text-ink-2">Every simplifying question in the exam uses only these. Learn what each one says in words first, and the symbols will follow.</p>

      <aside className="mt-6 max-w-[68ch] border-l-4 border-hi pl-4">
        <h2 className="text-xl">Is it 9 laws or 11?</h2>
        <p className="mt-1">
          Both are right. This site uses the <strong>9 names</strong> in the teacher notes. Some books split two of them. They call <ExprView expr="A.0" /> = 0 and <ExprView expr="A + 1" /> = 1 the <strong>Null law</strong> (here part of the Identity law), and count the two kinds of Redundancy separately, which makes <strong>11</strong>. Nothing is missing either way.
        </p>
      </aside>

      <ol className="mt-8 divide-y divide-rule border-y border-rule">
        {LAW_SHEET.map(({ law, says, spot }, i) => (
          <li key={law} className="grid gap-x-8 gap-y-3 py-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div>
              <h2 className="text-2xl">
                {i + 1}. {law}
              </h2>
              {LAW_ALIASES[law] && <p className="text-ink-3">Also called the {LAW_ALIASES[law]}</p>}
              {law === 'Redundancy law' && <p className="text-ink-3">Also called the absorption law</p>}
              <p className="mt-2">{says}</p>
              <p className="mt-2 text-ink-2">
                <strong>When to use it:</strong> {spot}
              </p>
            </div>
            <div>
              <ul className="space-y-1 text-xl">
                {LAW_FORMS[law].map((f) => {
                  const [l, r] = sides(f);
                  return (
                    <li key={f}>
                      <ExprView expr={l} /> = <ExprView expr={r} />
                    </li>
                  );
                })}
              </ul>
              <details className="mt-3">
                <summary className="cursor-pointer font-semibold text-accent">Prove it with a truth table</summary>
                <div className="mt-3 space-y-3">
                  {LAW_FORMS[law].map((f) => (
                    <LawTable key={f} form={f} />
                  ))}
                  <p className="text-ink-2">The last two columns match on every row. That is the proof.</p>
                </div>
              </details>
            </div>
          </li>
        ))}
      </ol>

      <section className="mt-8">
        <h2 className="text-2xl">Two facts that are not laws</h2>
        <p className="mt-2 max-w-[68ch]">
          NOT 0 is 1 and NOT 1 is 0. And XOR is short for a longer expression: <ExprView expr="A ⊕ B" /> = <ExprView expr="A.B' + A'.B" />. When a question has XOR in it, write it out like this first, then use the laws. The solver calls this step the “NOT/XOR rule”.
        </p>
      </section>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/solve" className="btn btn-primary">
          See the laws used on your question
        </Link>
        <Link to="/learn/boolean-laws" className="btn btn-secondary">
          Open the lesson on laws
        </Link>
      </div>
    </div>
  );
}
