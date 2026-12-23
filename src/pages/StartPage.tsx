import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { useTitle } from '@/app/useTitle';
import { ExprView } from '@/components/expr/ExprView';
import { GateIcon } from '@/components/gates/GateSymbol';
import { TruthTable } from '@/components/truth-tables/TruthTable';
import { WORDS } from '@/content/words';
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

function Switch({ label, value, onChange }: { label: string; value: Bit; onChange: (b: Bit) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value === 1}
      onClick={() => onChange(value === 1 ? 0 : 1)}
      className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-lg border-[1.5px] px-3 py-2 text-left font-semibold ${value === 1 ? 'border-hi-strong bg-hi-soft' : 'border-line-strong bg-surface hover:bg-surface-2'}`}
    >
      <span>{label}</span>
      <span className="shrink-0 font-mono">{value === 1 ? 'yes = 1' : 'no = 0'}</span>
    </button>
  );
}

function StoryCard({ story }: { story: Story }) {
  const [bits, setBits] = useState<Bit[]>(story.inputs.map(() => 0));
  const expr = parseExpression(story.expr);
  const out = evaluateExpr(expr, Object.fromEntries(story.inputs.map((x, i) => [x.name, bits[i] as Bit])));
  return (
    <li className="grid items-start gap-x-8 gap-y-4 py-6 md:grid-cols-2">
      <div>
        <h3 className="text-xl">{story.title}</h3>
        <div className="mt-3 space-y-2">
          {story.inputs.map((x, i) => (
            <Switch key={x.name} label={`${x.name}: ${x.ask}`} value={bits[i] as Bit} onChange={(b) => setBits((bs) => bs.map((o, k) => (k === i ? b : o)))} />
          ))}
        </div>
        <p className="mt-3 text-lg" role="status">
          <span className={out === 1 ? 'marked font-semibold' : 'font-semibold'}>{out === 1 ? story.yes : story.no}</span> Output = {out}
        </p>
      </div>
      <div className="flex items-start gap-4">
        <GateIcon gate={story.gate} size={84} inputs={story.inputs.length} />
        <div>
          <p className="text-lg font-semibold">This is {story.gate === 'NOT' ? 'a NOT' : story.gate === 'AND' ? 'an AND' : 'an OR'} gate</p>
          <p>{story.rule}</p>
          <p className="mt-1 text-xl">
            We write it <ExprView expr={story.expr} />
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
  useTitle('Start from zero');
  const outs = outputsOf(MIXED, ['A', 'B', 'C']);
  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-6 sm:px-6 md:pt-10">
      <h1 className="text-4xl sm:text-5xl">Start from zero</h1>
      <p className="mt-2 max-w-[62ch] text-lg text-ink-2">Arts, commerce or science, it makes no difference here. You need no ICT and no difficult maths. Read this page once, press the switches, and you will be ready for lesson 1.</p>

      <Section n={1} title="Everything is yes or no">
        <p className="max-w-[68ch]">
          A computer is full of tiny switches. Each one is on or off and nothing in between. Writing “on” and “off” takes time, so we write <strong>1</strong> for on, yes or true, and <strong>0</strong> for off, no or false. These are not amounts. A 1 is not “more” than a 0. It only means yes.
        </p>
      </Section>

      <Section n={2} title="You already know the three basic gates">
        <p className="max-w-[68ch]">A gate looks at some yes/no answers and gives one yes/no answer back. Press the switches and see.</p>
        <ul className="divide-y divide-rule border-y border-rule">
          {STORIES.map((s) => (
            <StoryCard key={s.gate} story={s} />
          ))}
        </ul>
      </Section>

      <Section n={3} title="Put them together">
        <p className="max-w-[68ch]">
          A school gate rule: you may enter if you have your <strong>uniform and ID card</strong>, or a <strong>letter</strong> from a parent. Give each question a letter: A is uniform, B is ID card, C is letter. Then the whole rule is one short line:
        </p>
        <p className="text-3xl">
          <span className="marked">
            F = <ExprView expr={MIXED} />
          </span>
        </p>
        <p className="max-w-[68ch]">
          Read it as “A and B, or C”. The dot means AND and the plus means OR. <strong>The plus is not adding.</strong> F is 1 when you may enter.
        </p>
        <p className="max-w-[68ch]">Now list every case. Three questions with two answers each make 2 × 2 × 2 = 8 rows. This is a truth table:</p>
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
          To write the rows without missing any, fill in the <strong>last</strong> column first: 0, 1, 0, 1 and so on. The next column goes 0, 0, 1, 1. The first goes 0, 0, 0, 0, 1, 1, 1, 1.
        </p>
      </Section>

      <Section n={4} title="What this whole unit is about">
        <p className="max-w-[68ch]">There are only four jobs, and every exam question is one of them or a mix:</p>
        <ol className="max-w-[68ch] list-decimal space-y-1 pl-6">
          <li>Turn a story, a circuit, an expression or a truth table into one of the others.</li>
          <li>Make an expression shorter, with laws or with a K-map, so the circuit needs fewer gates.</li>
          <li>Build a circuit from only NAND or only NOR gates.</li>
          <li>Explain how gates add numbers and remember a bit.</li>
        </ol>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link to="/learn/foundations" className="btn btn-primary text-lg">
            Go to lesson 1
          </Link>
          <Link to="/learn" className="btn btn-secondary">
            See all 14 lessons
          </Link>
        </div>
      </Section>

      <Section n={5} title="Words you will meet">
        <p className="max-w-[68ch]">Do not learn these by heart now. Come back when a word stops you.</p>
        <dl className="border-t border-rule">
          {WORDS.map((w) => (
            <div key={w.word} className="grid gap-x-6 border-b border-rule py-2.5 sm:grid-cols-[13rem_minmax(0,1fr)]">
              <dt className="font-semibold">
                <Link to={`/learn/${w.lesson}`} className="text-accent underline-offset-2 hover:underline">
                  {w.word}
                </Link>
              </dt>
              <dd>{w.means}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </div>
  );
}
