import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { useTitle } from '@/app/useTitle';
import { ExprView } from '@/components/expr/ExprView';
import { GateIcon } from '@/components/gates/GateSymbol';
import { TruthTable } from '@/components/truth-tables/TruthTable';
import { WORDS_SI } from '@/content/si/beginner';
import { WORDS } from '@/content/words';
import { useLang, useSay } from '@/i18n';
import { evaluateExpr, outputsOf, parseExpression } from '@/lib/logic/expression';
import { indexToBits } from '@/lib/logic/gates';
import type { Bit, GateType } from '@/lib/logic/types';

interface Story {
  gate: GateType;
  expr: string;
  title: string;
  inputs: { name: string; ask: string }[];
  yes: string;
  no: string;
  rule: string;
}

const STORIES: Story[] = [
  {
    gate: 'AND',
    expr: 'A.B',
    title: 'At the ATM',
    inputs: [
      { name: 'A', ask: 'Card is in' },
      { name: 'B', ask: 'PIN is right' },
    ],
    yes: 'You get the money.',
    no: 'No money.',
    rule: 'AND gives 1 only when every input is 1.',
  },
  {
    gate: 'OR',
    expr: 'A + B',
    title: 'On the bus',
    inputs: [
      { name: 'A', ask: 'Front bell is pressed' },
      { name: 'B', ask: 'Back bell is pressed' },
    ],
    yes: 'The bus stops.',
    no: 'The bus keeps going.',
    rule: 'OR gives 1 when at least one input is 1.',
  },
  {
    gate: 'NOT',
    expr: "A'",
    title: 'The street lamp',
    inputs: [{ name: 'A', ask: 'It is daytime' }],
    yes: 'The lamp is on.',
    no: 'The lamp is off.',
    rule: 'NOT gives the opposite of its input.',
  },
];

interface StorySi {
  title: string;
  asks: string[];
  yes: string;
  no: string;
  rule: string;
}

const STORIES_SI: Partial<Record<GateType, StorySi>> = {
  AND: { title: 'ATM යන්ත්‍රය ළඟ', asks: ['කාඩ් එක ඇතුළු කර ඇත', 'PIN අංකය නිවැරදියි'], yes: 'මුදල් ලැබේ.', no: 'මුදල් නැත.', rule: 'AND 1 දෙන්නේ ආදාන සියල්ලම 1 වූ විට පමණි.' },
  OR: { title: 'බස් එකේ', asks: ['ඉදිරිපස සීනුව ඔබා ඇත', 'පිටුපස සීනුව ඔබා ඇත'], yes: 'බස් එක නවතී.', no: 'බස් එක දිගටම යයි.', rule: 'OR 1 දෙන්නේ අවම වශයෙන් එක් ආදානයක් 1 වූ විටයි.' },
  NOT: { title: 'පාරේ විදුලි පහන', asks: ['දැන් දවල්'], yes: 'පහන දැල්වී ඇත.', no: 'පහන නිවී ඇත.', rule: 'NOT දෙන්නේ ආදානයේ විරුද්ධ අගයයි.' },
};

function Switch({ label, value, onChange }: { label: string; value: Bit; onChange: (b: Bit) => void }) {
  const say = useSay();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value === 1}
      onClick={() => onChange(value === 1 ? 0 : 1)}
      className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-lg border-[1.5px] px-3 py-2 text-left font-semibold ${value === 1 ? 'border-hi-strong bg-hi-soft' : 'border-line-strong bg-surface hover:bg-surface-2'}`}
    >
      <span>{label}</span>
      <span className="shrink-0 font-mono">{value === 1 ? say('yes = 1', 'ඔව් = 1') : say('no = 0', 'නැත = 0')}</span>
    </button>
  );
}

function StoryCard({ story }: { story: Story }) {
  const lang = useLang();
  const say = useSay();
  const si = STORIES_SI[story.gate];
  const [bits, setBits] = useState<Bit[]>(story.inputs.map(() => 0));
  const expr = parseExpression(story.expr);
  const out = evaluateExpr(expr, Object.fromEntries(story.inputs.map((x, i) => [x.name, bits[i] as Bit])));
  return (
    <li className="grid items-start gap-x-8 gap-y-4 py-6 md:grid-cols-2">
      <div>
        <h3 className="text-xl">{say(story.title, si?.title ?? '')}</h3>
        <div className="mt-3 space-y-2">
          {story.inputs.map((x, i) => (
            <Switch key={x.name} label={`${x.name}: ${say(x.ask, si?.asks[i] ?? '')}`} value={bits[i] as Bit} onChange={(b) => setBits((bs) => bs.map((o, k) => (k === i ? b : o)))} />
          ))}
        </div>
        <p className="mt-3 text-lg" role="status">
          <span className={out === 1 ? 'marked font-semibold' : 'font-semibold'}>{out === 1 ? say(story.yes, si?.yes ?? '') : say(story.no, si?.no ?? '')}</span> {say('Output', 'ප්‍රතිදානය')} = {out}
        </p>
      </div>
      <div className="flex items-start gap-4">
        <GateIcon gate={story.gate} size={84} inputs={story.inputs.length} />
        <div>
          <p className="text-lg font-semibold">{say(`This is ${story.gate === 'NOT' ? 'a NOT' : story.gate === 'AND' ? 'an AND' : 'an OR'} gate`, `මෙය ${story.gate} ද්වාරයකි`)}</p>
          <p>{say(story.rule, si?.rule ?? '')}</p>
          <p className="mt-1 text-xl">
            {lang === 'si' ? 'ලියන්නේ මෙසේයි:' : 'We write it'} <ExprView expr={story.expr} />
          </p>
        </div>
      </div>
    </li>
  );
}

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="mt-12" aria-labelledby={`s${n}`}>
      <h2 id={`s${n}`} className="text-3xl">
        {n}. {title}
      </h2>
      <div className="mt-3 space-y-4">{children}</div>
    </section>
  );
}

const MIXED = parseExpression('A.B + C');

export default function StartPage() {
  const say = useSay();
  const si = useLang() === 'si';
  useTitle(say('Start from zero', 'මුල සිටම පටන් ගනිමු'));
  const outs = outputsOf(MIXED, ['A', 'B', 'C']);
  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-6 sm:px-6 md:pt-10">
      <h1 className="text-4xl sm:text-5xl">{say('Start from zero', 'මුල සිටම පටන් ගනිමු')}</h1>
      <p className="mt-2 max-w-[62ch] text-lg text-ink-2">{say('Arts, commerce or science, it makes no difference here. You need no ICT and no difficult maths. Read this page once, press the switches, and you will be ready for lesson 1.', 'කලා, වාණිජ හෝ විද්‍යා, කුමන ධාරාවක සිටියත් වෙනසක් නැත. ICT දැනුමක් හෝ අමාරු ගණිතයක් අවශ්‍ය නැත. මේ පිටුව එක් වරක් කියවා, ස්විච ඔබා බලන්න. එවිට පාඩම 1 ට ඔබ සූදානම්.')}</p>

      <Section n={1} title={say('Everything is yes or no', 'සියල්ල “ඔව්” හෝ “නැත”')}>
        <p className="max-w-[68ch]">
          {si ? (
            <>
              පරිගණකයක් ඇතුළේ ඉතා කුඩා ස්විච කෝටි ගණනක් ඇත. එකක් ක්‍රියාත්මකයි, නැත්නම් අක්‍රියයි. අතරමැදි තත්ත්වයක් නැත. මේ වචන ලියන්න කාලය යන නිසා, ක්‍රියාත්මක, ඔව්, සත්‍ය යන ඒවාට <strong>1</strong> ලෙසත්, අක්‍රිය, නැත, අසත්‍ය යන ඒවාට <strong>0</strong> ලෙසත් ලියමු. මේවා ප්‍රමාණ නොවේ. 1 යනු 0 ට වඩා “වැඩි” දෙයක් නොවේ. එහි තේරුම “ඔව්” යන්න පමණයි.
            </>
          ) : (
            <>
              A computer is full of tiny switches. Each one is on or off and nothing in between. Writing “on” and “off” takes time, so we write <strong>1</strong> for on, yes or true, and <strong>0</strong> for off, no or false. These are not amounts. A 1 is not “more” than a 0. It only means yes.
            </>
          )}
        </p>
      </Section>

      <Section n={2} title={say('You already know the three basic gates', 'මූලික ද්වාර තුන ඔබ දැනටමත් දන්නවා')}>
        <p className="max-w-[68ch]">{say('A gate looks at some yes/no answers and gives one yes/no answer back. Press the switches and see.', 'ද්වාරයක් “ඔව්/නැත” පිළිතුරු කිහිපයක් බලා, එක් “ඔව්/නැත” පිළිතුරක් දෙයි. ස්විච ඔබා බලන්න.')}</p>
        <ul className="divide-y divide-rule border-y border-rule">
          {STORIES.map((s) => (
            <StoryCard key={s.gate} story={s} />
          ))}
        </ul>
      </Section>

      <Section n={3} title={say('Put them together', 'දැන් ඒවා එකට යොදමු')}>
        <p className="max-w-[68ch]">
          {si ? (
            <>
              පාසල් ගේට්ටුවේ රීතියක්: <strong>නිල ඇඳුම සහ හැඳුනුම්පත</strong> තිබේ නම්, නැත්නම් දෙමාපියන්ගේ <strong>ලිපියක්</strong> තිබේ නම් ඇතුළු විය හැකිය. එක් එක් දෙයට අකුරක් දෙමු: A නිල ඇඳුම, B හැඳුනුම්පත, C ලිපිය. දැන් මුළු රීතියම එක කෙටි පේළියකි:
            </>
          ) : (
            <>
              A school gate rule: you may enter if you have your <strong>uniform and ID card</strong>, or a <strong>letter</strong> from a parent. Give each question a letter: A is uniform, B is ID card, C is letter. Then the whole rule is one short line:
            </>
          )}
        </p>
        <p className="text-3xl">
          <span className="marked">
            F = <ExprView expr={MIXED} />
          </span>
        </p>
        <p className="max-w-[68ch]">
          {si ? (
            <>
              මෙය කියවන්නේ “A සහ B, නැත්නම් C” ලෙසයි. තිත යනු AND, එකතු ලකුණ යනු OR. <strong>එකතු ලකුණෙන් සංඛ්‍යා එකතු කිරීමක් අදහස් නොවේ.</strong> ඇතුළු විය හැකි විට F = 1.
            </>
          ) : (
            <>
              Read it as “A and B, or C”. The dot means AND and the plus means OR. <strong>The plus is not adding.</strong> F is 1 when you may enter.
            </>
          )}
        </p>
        <p className="max-w-[68ch]">{say('Now list every case. Three questions with two answers each make 2 × 2 × 2 = 8 rows. This is a truth table:', 'දැන් හැම අවස්ථාවක්ම ලියමු. එකකට පිළිතුරු දෙක බැගින් ප්‍රශ්න තුනක් ඇති නිසා පේළි 2 × 2 × 2 = 8කි. මෙය සත්‍යතා වගුවකි:')}</p>
        <div className="max-w-md">
          <TruthTable
            columns={[
              { key: 'A', header: 'A', name: 'A', kind: 'input' },
              { key: 'B', header: 'B', name: 'B', kind: 'input' },
              { key: 'C', header: 'C', name: 'C', kind: 'input' },
              { key: 'F', header: 'F', name: 'F', kind: 'output' },
            ]}
            rows={outs.map((o, i) => {
              const b = indexToBits(i, 3);
              return { icn: i + 1, cells: { A: b[0] as Bit, B: b[1] as Bit, C: b[2] as Bit, F: o } };
            })}
          />
        </div>
        <p className="max-w-[68ch]">
          {si ? (
            <>
              පේළියක්වත් මඟ නොහැර ලිවීමට, මුලින් <strong>අවසාන</strong> තීරුව පුරවන්න: 0, 1, 0, 1 ලෙස. ඊට පෙර තීරුව 0, 0, 1, 1 ලෙස යයි. පළමු තීරුව 0, 0, 0, 0, 1, 1, 1, 1.
            </>
          ) : (
            <>
              To write the rows without missing any, fill in the <strong>last</strong> column first: 0, 1, 0, 1 and so on. The next column goes 0, 0, 1, 1. The first goes 0, 0, 0, 0, 1, 1, 1, 1.
            </>
          )}
        </p>
      </Section>

      <Section n={4} title={say('What this whole unit is about', 'මේ මුළු ඒකකයේම ඇත්තේ මොනවාද?')}>
        <p className="max-w-[68ch]">{say('There are only four jobs, and every exam question is one of them or a mix:', 'ඇත්තේ වැඩ හතරක් පමණයි. හැම විභාග ප්‍රශ්නයක්ම මේවායින් එකක්, නැත්නම් කිහිපයක එකතුවකි:')}</p>
        <ol className="max-w-[68ch] list-decimal space-y-1 pl-6">
          <li>{say('Turn a story, a circuit, an expression or a truth table into one of the others.', 'කතාවක්, පරිපථයක්, ප්‍රකාශනයක් හෝ සත්‍යතා වගුවක් තවත් ආකාරයකට හැරවීම.')}</li>
          <li>{say('Make an expression shorter, with laws or with a K-map, so the circuit needs fewer gates.', 'නීතිවලින් හෝ කානෝ සිතියමකින් ප්‍රකාශනයක් සුළු කිරීම. එවිට පරිපථයට අවශ්‍ය ද්වාර ගණන අඩු වේ.')}</li>
          <li>{say('Build a circuit from only NAND or only NOR gates.', 'NAND පමණක් හෝ NOR පමණක් යොදා පරිපථයක් සෑදීම.')}</li>
          <li>{say('Explain how gates add numbers and remember a bit.', 'ද්වාර සංඛ්‍යා එකතු කරන හැටි සහ බිටුවක් මතක තබා ගන්නා හැටි පැහැදිලි කිරීම.')}</li>
        </ol>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link to="/learn/foundations" className="btn btn-primary text-lg">
            {say('Go to lesson 1', 'පාඩම 1 ට යන්න')}
          </Link>
          <Link to="/learn" className="btn btn-secondary">
            {say('See all 14 lessons', 'පාඩම් 14ම බලන්න')}
          </Link>
        </div>
      </Section>

      <Section n={5} title={say('Words you will meet', 'ඔබට හමු වන වචන')}>
        <p className="max-w-[68ch]">{say('Do not learn these by heart now. Come back when a word stops you.', 'මේවා දැන් කටපාඩම් කරන්න එපා. තේරෙන්නේ නැති වචනයක් හමු වූ විට ආපසු එන්න.')}</p>
        <dl className="border-t border-rule">
          {WORDS.map((w) => (
            <div key={w.word} className="grid gap-x-6 border-b border-rule py-2.5 sm:grid-cols-[13rem_minmax(0,1fr)]">
              <dt className="font-semibold">
                <Link to={`/learn/${w.lesson}`} className="text-accent underline-offset-2 hover:underline">
                  {si ? `${WORDS_SI[w.word]?.word ?? ''} (${w.word})` : w.word}
                </Link>
              </dt>
              <dd>{say(w.means, WORDS_SI[w.word]?.means ?? w.means)}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </div>
  );
}
