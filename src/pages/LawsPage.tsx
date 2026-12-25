import { Link } from 'react-router';
import { useTitle } from '@/app/useTitle';
import { ExprView } from '@/components/expr/ExprView';
import { TruthTable, type TTColumn } from '@/components/truth-tables/TruthTable';
import { LAW_SHEET } from '@/content/lawSheet';
import { LAW_SHEET_SI } from '@/content/si/beginner';
import { lawIn, useLang, useSay } from '@/i18n';
import { indexToBits } from '@/lib/logic/gates';
import { LAW_ALIASES, LAW_FORMS } from '@/lib/logic/laws';
import { outputsOf, parseExpression, variablesOf } from '@/lib/logic/expression';
import type { Bit } from '@/lib/logic/types';

const sides = (form: string) => form.split(' = ').map((s) => parseExpression(s)) as [ReturnType<typeof parseExpression>, ReturnType<typeof parseExpression>];

function LawTable({ form }: { form: string }) {
  const say = useSay();
  const [left, right] = sides(form);
  const vars = variablesOf(left);
  const l = outputsOf(left, vars);
  const r = outputsOf(right, vars);
  const columns: TTColumn[] = [
    ...vars.map((name) => ({ key: name, header: name, name, kind: 'input' as const })),
    { key: 'left', header: <ExprView expr={left} />, name: say('Left side', 'වම් පැත්ත'), kind: 'output' },
    { key: 'right', header: <ExprView expr={right} />, name: say('Right side', 'දකුණු පැත්ත'), kind: 'output' },
  ];
  return <TruthTable compact columns={columns} rows={l.map((b, i) => ({ icn: i + 1, cells: { ...Object.fromEntries(vars.map((v, k) => [v, indexToBits(i, vars.length)[k] as Bit])), left: b, right: r[i] as Bit } }))} />;
}

export default function LawsPage() {
  const lang = useLang();
  const say = useSay();
  const si = lang === 'si';
  useTitle(say('The Boolean laws', 'බූලීය නීති'));
  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-6 sm:px-6 md:pt-10">
      <h1 className="text-4xl sm:text-5xl">{say('The Boolean laws', 'බූලීය නීති')}</h1>
      <p className="mt-2 max-w-[62ch] text-lg text-ink-2">{say('Every simplifying question in the exam uses only these. Learn what each one says in words first, and the symbols will follow.', 'විභාගයේ සුළු කිරීමේ හැම ප්‍රශ්නයකටම අවශ්‍ය වන්නේ මේවා පමණයි. එක් එක් නීතියෙන් කියන දේ මුලින් වචනවලින් තේරුම් ගන්න. එවිට සංකේත පහසුවෙන් මතක හිටියි.')}</p>

      <aside className="mt-6 max-w-[68ch] border-l-4 border-hi pl-4">
        <h2 className="text-xl">{say('Is it 9 laws or 11?', 'නීති 9ක්ද 11ක්ද?')}</h2>
        <p className="mt-1">
          {si ? (
            <>
              දෙකම හරි. මෙහි ඇත්තේ ගුරු සටහන්වල ඇති <strong>නම් 9</strong>යි. සමහර පොත් ඒවායින් දෙකක් වෙන් කරයි: <ExprView expr="A.0" /> = 0 සහ <ExprView expr="A + 1" /> = 1 ට <strong>Null law</strong> යැයි කියයි (මෙහි එය සර්වසාම්‍ය න්‍යායට අයත්), සමතිරික්ත න්‍යායේ ආකාර දෙකත් වෙන වෙනම ගණන් කරයි. එවිට <strong>11</strong>කි. කොහොම ගණන් කළත් කිසිවක් අඩු නැත.
            </>
          ) : (
            <>
              Both are right. This site uses the <strong>9 names</strong> in the teacher notes. Some books split two of them. They call <ExprView expr="A.0" /> = 0 and <ExprView expr="A + 1" /> = 1 the <strong>Null law</strong> (here part of the Identity law), and count the two kinds of Redundancy separately, which makes <strong>11</strong>. Nothing is missing either way.
            </>
          )}
        </p>
      </aside>

      <ol className="mt-8 divide-y divide-rule border-y border-rule">
        {LAW_SHEET.map(({ law, says, spot }, i) => (
          <li key={law} className="grid gap-x-8 gap-y-3 py-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div>
              <h2 className="text-2xl">
                {i + 1}. {lawIn(law, lang)}
              </h2>
              {si && <p lang="en" className="text-ink-3">{law}{LAW_ALIASES[law] ? ` / ${LAW_ALIASES[law]}` : law === 'Redundancy law' ? ' / absorption law' : ''}</p>}
              {!si && LAW_ALIASES[law] && <p className="text-ink-3">Also called the {LAW_ALIASES[law]}</p>}
              {!si && law === 'Redundancy law' && <p className="text-ink-3">Also called the absorption law</p>}
              <p className="mt-2">{say(says, LAW_SHEET_SI[law]?.says ?? says)}</p>
              <p className="mt-2 text-ink-2">
                <strong>{say('When to use it:', 'යොදන්නේ කවදාද:')}</strong> {say(spot, LAW_SHEET_SI[law]?.spot ?? spot)}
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
                <summary className="cursor-pointer font-semibold text-accent">{say('Prove it with a truth table', 'සත්‍යතා වගුවකින් ඔප්පු කරන්න')}</summary>
                <div className="mt-3 space-y-3">
                  {LAW_FORMS[law].map((f) => (
                    <LawTable key={f} form={f} />
                  ))}
                  <p className="text-ink-2">{say('The last two columns match on every row. That is the proof.', 'අවසාන තීරු දෙක හැම පේළියකම සමානයි. ඔප්පු කිරීම එයයි.')}</p>
                </div>
              </details>
            </div>
          </li>
        ))}
      </ol>

      <section className="mt-8">
        <h2 className="text-2xl">{say('Two facts that are not laws', 'නීති නොවන කරුණු දෙකක්')}</h2>
        <p className="mt-2 max-w-[68ch]">
          {si ? (
            <>
              NOT 0 = 1 සහ NOT 1 = 0. XOR යනු දිගු ප්‍රකාශනයක් කෙටියෙන් ලිවීමයි: <ExprView expr="A ⊕ B" /> = <ExprView expr="A.B' + A'.B" />. ප්‍රශ්නයක XOR තිබේ නම් මුලින් මෙසේ දිගට ලියා, පසුව නීති යොදන්න. විසඳුම්වල මේ පියවර “NOT/XOR රීතිය” ලෙස නම් කර ඇත.
            </>
          ) : (
            <>
              NOT 0 is 1 and NOT 1 is 0. And XOR is short for a longer expression: <ExprView expr="A ⊕ B" /> = <ExprView expr="A.B' + A'.B" />. When a question has XOR in it, write it out like this first, then use the laws. The solver calls this step the “NOT/XOR rule”.
            </>
          )}
        </p>
      </section>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/solve" className="btn btn-primary">
          {say('See the laws used on your question', 'ඔබේ ප්‍රශ්නයට නීති යෙදෙන හැටි බලන්න')}
        </Link>
        <Link to="/learn/boolean-laws" className="btn btn-secondary">
          {say('Open the lesson on laws', 'නීති පාඩම බලන්න')}
        </Link>
      </div>
    </div>
  );
}
