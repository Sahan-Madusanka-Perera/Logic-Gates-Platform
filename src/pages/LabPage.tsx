import { lazy, Suspense, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useTitle } from '@/app/useTitle';
import { CircuitExplorer } from '@/components/circuits/CircuitExplorer';
import { PRESET_CIRCUITS } from '@/content/circuits';

const CircuitBuilder = lazy(() => import('@/components/builder/CircuitBuilder'));

const TOOLS = [
  { id: undefined, to: '/lab', label: 'Ready-made circuits' },
  { id: 'builder', to: '/lab/builder', label: 'Build your own' },
];

function Explorer() {
  const [presetId, setPresetId] = useState(PRESET_CIRCUITS[0]?.id ?? '');
  const preset = PRESET_CIRCUITS.find((p) => p.id === presetId) ?? PRESET_CIRCUITS[0];
  if (!preset) return null;
  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <div>
        <label htmlFor="preset" className="mb-1 block text-sm font-semibold lg:hidden">
          Choose a circuit
        </label>
        <select id="preset" className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2.5 lg:hidden" value={presetId} onChange={(e) => setPresetId(e.target.value)}>
          {PRESET_CIRCUITS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
        <ul className="hidden space-y-1 lg:block" aria-label="Circuits">
          {PRESET_CIRCUITS.map((p) => (
            <li key={p.id}>
              <button
                onClick={() => setPresetId(p.id)}
                aria-current={p.id === presetId}
                className={`w-full rounded-lg px-3 py-2.5 text-left transition-colors ${p.id === presetId ? 'bg-accent-soft' : 'hover:bg-surface-2'}`}
              >
                <div className="font-semibold">{p.title}</div>
                <div className={`${p.id === presetId ? 'text-ink-2' : 'text-ink-3'}`}>{p.blurb}</div>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="min-w-0">
        <p className="mb-3 text-ink-2 lg:hidden">{preset.blurb}</p>
        <CircuitExplorer key={preset.id} circuit={preset.circuit} multi={preset.multi} />
      </div>
    </div>
  );
}

export default function LabPage() {
  const { tool } = useParams();
  useTitle('Circuits');
  const active = TOOLS.find((t) => t.id === tool) ?? TOOLS[0];
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 md:py-10">
      <h1 className="text-4xl sm:text-5xl">Circuits</h1>
      <p className="mt-2 max-w-[62ch] text-lg text-ink-2">
        {active?.id === 'builder' ? 'Add gates, join the wires, then switch the inputs to test it.' : 'Pick a circuit from the syllabus. Switch the inputs and watch the 0s and 1s move through the gates.'}
      </p>
      <nav aria-label="Circuit tools" className="tabs my-6 max-w-md">
        {TOOLS.map((t) => (
          <Link key={t.to} to={t.to} aria-current={t === active ? 'page' : undefined} className="tab flex items-center justify-center text-center">
            {t.label}
          </Link>
        ))}
      </nav>
      {active?.id === undefined && <Explorer />}
      <Suspense fallback={<p className="py-10 text-center text-ink-2">Loading…</p>}>{active?.id === 'builder' && <CircuitBuilder />}</Suspense>
    </div>
  );
}
