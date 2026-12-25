import { useEffect, useMemo, useRef, useState } from 'react';
import { ExprView } from '@/components/expr/ExprView';
import { IconCheck, IconReset, IconTrash, IconUndo, IconWarn } from '@/components/icons';
import { useSay } from '@/i18n';
import { type Cell, allCells, analyzeCover, cellIndex, cellKey, checkGroup, groupTerm, type GroupIssue, type KMapGroupKind, kmapLayout } from '@/lib/logic/kmap';
import { toText } from '@/lib/logic/expression';
import { minimumCover } from '@/lib/logic/minimize';
import type { Bit } from '@/lib/logic/types';
import { GROUP_COLORS, KMapGrid } from './KMapGrid';

interface Props {
  variables: string[];
  values: Bit[];
  /** Lab mode: the learner can change cell values. */
  editable?: boolean;
  onValuesChange?: (v: Bit[]) => void;
  initialKind?: KMapGroupKind;
  onInteract?: () => void;
  /** Called when the learner reaches an optimal grouping. */
  onOptimal?: () => void;
}

/** The cells a prime implicant covers. */
function implicantCells(cells: Cell[], layout: ReturnType<typeof kmapLayout>, imp: { value: number; mask: number }): Cell[] {
  return cells.filter((c) => (cellIndex(layout, c) & ~imp.mask) === (imp.value & ~imp.mask));
}

/**
 * Grouping trainer: select cells, make a group, and get feedback that quotes
 * the notes' grouping rules. The cover is analysed by the engine (uncovered
 * cells, groups that could be larger, redundant groups, the optimal answer).
 */
export function KMapTrainer({ variables, values, editable, onValuesChange, initialKind = 1, onInteract, onOptimal }: Props) {
  const say = useSay();
  /** The notes' rule that a group breaks, in Sinhala (checkGroup gives the English). */
  const issueSi = (i: GroupIssue): string =>
    i.rule === 2
      ? `කාණ්ඩයක තිබිය හැක්කේ ${kind} පමණි. තෝරාගත් කෝෂවල ${kind === 1 ? 0 : 1} ද ඇත.`
      : i.rule === 3
        ? `කාණ්ඩයක කෝෂ 1, 2, 4, 8 හෝ 16ක් තිබිය යුතුයි (2 හි බලයක්). මෙහි ඇත්තේ ${selected.size}කි.`
        : i.rule === 9
          ? 'කෝෂවලින් තිරස් හෝ සිරස් සමචතුරස්‍රයක් හෝ සෘජුකෝණාස්‍රයක් සෑදිය යුතුයි, විකර්ණව සෑදිය නොහැක. කාණ්ඩයට දාර වටා එතිය හැකිය.'
          : 'අවම වශයෙන් එක් කෝෂයක් තෝරන්න.';
  const layout = useMemo(() => kmapLayout(variables), [variables]);
  const cells = useMemo(() => allCells(layout), [layout]);
  const [kind, setKind] = useState<KMapGroupKind>(initialKind);
  const [tool, setTool] = useState<'group' | 'edit'>(editable ? 'edit' : 'group');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [groups, setGroups] = useState<Cell[][]>([]);
  const [issues, setIssues] = useState<GroupIssue[]>([]);
  const [revealed, setRevealed] = useState(false);
  const notified = useRef(false);

  const analysis = useMemo(() => analyzeCover(layout, values, groups, kind), [layout, values, groups, kind]);
  const target = values.filter((v) => v === kind).length;
  const fn = kind === 1 ? 'SOP' : 'POS';

  useEffect(() => {
    if (analysis.isOptimal && groups.length > 0 && !revealed && !notified.current) {
      notified.current = true;
      onOptimal?.();
    }
  }, [analysis.isOptimal, groups.length, revealed, onOptimal]);

  const resetGroups = () => {
    setGroups([]);
    setSelected(new Set());
    setIssues([]);
    setRevealed(false);
    notified.current = false;
  };

  const onCell = (cell: Cell) => {
    onInteract?.();
    if (tool === 'edit' && onValuesChange) {
      const i = cellIndex(layout, cell);
      const next = [...values];
      next[i] = values[i] === 1 ? 0 : 1;
      onValuesChange(next);
      resetGroups();
      return;
    }
    const k = cellKey(cell);
    setIssues([]);
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  };

  const makeGroup = () => {
    const chosen = cells.filter((c) => selected.has(cellKey(c)));
    const result = checkGroup(layout, values, chosen, kind);
    onInteract?.();
    if (!result.valid) {
      setIssues(result.issues);
      return;
    }
    setGroups((g) => [...g, chosen]);
    setSelected(new Set());
    setIssues([]);
  };

  const reveal = () => {
    const onSet = values.flatMap((b, i) => (b === kind ? [i] : []));
    const best = minimumCover(onSet, variables.length).map((imp) => implicantCells(cells, layout, imp));
    setGroups(best);
    setSelected(new Set());
    setIssues([]);
    setRevealed(true);
    onInteract?.();
  };

  const selectedCount = selected.size;

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        <div className="inline-flex rounded-lg border border-line-strong bg-surface p-0.5 text-sm" role="radiogroup" aria-label={say('What to group', 'කාණ්ඩ කරන අගය')}>
          {([1, 0] as KMapGroupKind[]).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => {
                setKind(k);
                resetGroups();
              }}
              className={`rounded-md px-3 py-1.5 font-semibold ${kind === k ? 'bg-ink text-paper' : 'text-ink-2'}`}
            >
              {say(`Group ${k}s`, `${k} කාණ්ඩ`)} ({k === 1 ? 'SOP' : 'POS'})
            </button>
          ))}
        </div>
        {editable && (
          <div className="inline-flex rounded-lg border border-line-strong bg-surface p-0.5 text-sm" role="radiogroup" aria-label={say('Tool', 'මෙවලම')}>
            {(['edit', 'group'] as const).map((t) => (
              <button key={t} type="button" role="radio" aria-checked={tool === t} onClick={() => setTool(t)} className={`rounded-md px-3 py-1.5 font-semibold ${tool === t ? 'bg-ink text-paper' : 'text-ink-2'}`}>
                {t === 'edit' ? say('Edit cell values', 'අගයන් මාරු කරන්න') : say('Make groups', 'කාණ්ඩ සාදන්න')}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-4 p-4 lg:grid-cols-[auto_minmax(0,1fr)]">
        <div className="space-y-3">
          <p className="text-sm text-ink-2">
            {tool === 'edit' ? say('Tap a cell to switch it between 0 and 1.', 'කෝෂයක් ඔබා 0 සහ 1 අතර මාරු කරන්න.') : say(`Tap the ${kind}s you want in one group, then press “Make group”.`, `එක් කාණ්ඩයකට අවශ්‍ය ${kind} ඔබා, පසුව “කාණ්ඩය සාදන්න” ඔබන්න.`)}
          </p>
          <KMapGrid layout={layout} values={values} onCellClick={onCell} selected={selected} groups={groups} showIndex />
          {tool === 'group' && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary btn-sm" disabled={selectedCount === 0} onClick={makeGroup}>
                {say(`Make group (${selectedCount} cell${selectedCount === 1 ? '' : 's'})`, `කාණ්ඩය සාදන්න (කෝෂ ${selectedCount})`)}
              </button>
              <button type="button" className="btn btn-secondary btn-sm" disabled={groups.length === 0} onClick={() => setGroups((g) => g.slice(0, -1))}>
                <IconUndo size={16} /> {say('Undo group', 'කාණ්ඩය අවලංගු කරන්න')}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={groups.length === 0 && selectedCount === 0} onClick={resetGroups}>
                <IconReset size={16} /> {say('Start again', 'නැවත පටන් ගන්න')}
              </button>
            </div>
          )}
          {issues.length > 0 && (
            <div className="rounded-xl border border-bad bg-bad-soft p-3 text-sm" role="alert">
              <p className="flex items-center gap-2 font-semibold text-bad">
                <IconWarn size={18} /> {say('That is not a valid group', 'එය වලංගු කාණ්ඩයක් නොවේ')}
              </p>
              <ul className="mt-1 list-disc pl-5">
                {issues.map((i) => (
                  <li key={i.rule}>
                    <span className="font-semibold">{say('Rule', 'නීතිය')} {i.rule}:</span> {say(i.message, issueSi(i))}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="space-y-3" aria-live="polite">
          <h4 className="font-display text-lg">{say('Your groups', 'ඔබේ කාණ්ඩ')}</h4>
          {groups.length === 0 ? (
            <p className="text-sm text-ink-2">{say('No groups yet.', 'තවම කාණ්ඩ නැත.')} {target === 0 ? say(`There are no ${kind}s to group.`, `කාණ්ඩ කිරීමට ${kind} නැත.`) : say(`There ${target === 1 ? 'is' : 'are'} ${target} cell${target === 1 ? '' : 's'} with ${kind} to cover.`, `${kind} ඇති කෝෂ ${target}ක් ආවරණය කළ යුතුයි.`)}</p>
          ) : (
            <ol className="space-y-1.5">
              {groups.map((g, i) => (
                <li key={i} className="flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-sm font-bold" style={{ background: GROUP_COLORS[i % GROUP_COLORS.length], color: 'var(--g-ink)' }}>
                    {i + 1}
                  </span>
                  <span className="text-sm text-ink-2">
                    {say(`${g.length} cell${g.length === 1 ? '' : 's'}`, `කෝෂ ${g.length}`)} →
                  </span>
                  <ExprView expr={groupTerm(layout, g, kind)} className="text-lg" />
                  {analysis.notLargest.includes(i) && <span className="chip">{say('could be bigger', 'තව විශාල කළ හැක')}</span>}
                  {analysis.redundant.includes(i) && <span className="chip">{say('not needed', 'අනවශ්‍යයි')}</span>}
                  <button type="button" className="ml-auto rounded-md p-1.5 text-ink-3 hover:bg-surface-2" aria-label={say(`Remove group ${i + 1}`, `කාණ්ඩය ${i + 1} ඉවත් කරන්න`)} onClick={() => setGroups((gs) => gs.filter((_, j) => j !== i))}>
                    <IconTrash size={16} />
                  </button>
                </li>
              ))}
            </ol>
          )}

          {groups.length > 0 && (
            <div className="rounded-xl border border-line bg-surface-2 p-3 text-[0.95rem]">
              <p className="flex flex-wrap items-baseline gap-2">
                <span className="font-semibold">{fn}:</span>
                <span className="font-display">F =</span>
                <ExprView expr={analysis.expression} className="text-xl" />
              </p>
              <ul className="mt-2 space-y-1 text-sm">
                <li>
                  {analysis.uncovered.length === 0
                    ? say(`✓ Every ${kind} is covered.`, `✓ ${kind} සියල්ල ආවරණය වී ඇත.`)
                    : say(
                        `✗ ${analysis.uncovered.length} cell${analysis.uncovered.length === 1 ? '' : 's'} with ${kind} ${analysis.uncovered.length === 1 ? 'is' : 'are'} not in any group yet (rule 4: every ${kind} must be covered).`,
                        `✗ ${kind} ඇති කෝෂ ${analysis.uncovered.length}ක් තවම කාණ්ඩයක නැත (නීතිය 4: ${kind} සියල්ල ආවරණය විය යුතුයි).`,
                      )}
                </li>
                {analysis.notLargest.length > 0 && <li>
                    ✗ {say('Group', 'කාණ්ඩය')} {analysis.notLargest.map((i) => i + 1).join(', ')} {say('could be made bigger (rule 5: make groups as large as possible).', 'තව විශාල කළ හැකිය (නීතිය 5: කාණ්ඩ හැකි තරම් විශාල කරන්න).')}
                  </li>}
                {analysis.redundant.length > 0 && <li>
                    ✗ {say('Group', 'කාණ්ඩය')} {analysis.redundant.map((i) => i + 1).join(', ')} {say('only covers cells that are already in other groups, so it can be removed.', 'හි සියලු කෝෂ දැනටමත් වෙනත් කාණ්ඩවල ඇත, ඒ නිසා එය ඉවත් කළ හැකිය.')}
                  </li>}
                <li>
                  {say(
                    `Best possible: ${analysis.optimalGroups} group${analysis.optimalGroups === 1 ? '' : 's'}, ${analysis.optimalLiterals} variable${analysis.optimalLiterals === 1 ? '' : 's'} in total.`,
                    `හොඳම පිළිතුර: කාණ්ඩ ${analysis.optimalGroups}, මුළු අකුරු ගණන ${analysis.optimalLiterals}.`,
                  )}
                </li>
              </ul>
              {analysis.isOptimal && (
                <p className="mt-2 flex items-center gap-2 font-semibold text-ok">
                  <IconCheck size={18} /> {revealed ? say('This is a best grouping.', 'මෙය හොඳම කාණ්ඩ කිරීමකි.') : say('Excellent — this is a simplest possible answer.', 'ඉතා හොඳයි! මෙය සරලම පිළිතුරකි.')}
                </p>
              )}
            </div>
          )}
          {!analysis.isOptimal && target > 0 && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={reveal}>
              {say('Show a best grouping', 'හොඳම කාණ්ඩ පෙන්වන්න')}
            </button>
          )}
          {revealed && <p className="text-sm text-ink-2">{say('Shown:', 'පෙන්වා ඇත:')} {toText(analysis.expression)}. {say('Clear the groups and try to find it yourself on a new map.', 'කාණ්ඩ මකා, අලුත් සිතියමක ඔබම එය සොයා බලන්න.')}</p>}
        </div>
      </div>
    </div>
  );
}
