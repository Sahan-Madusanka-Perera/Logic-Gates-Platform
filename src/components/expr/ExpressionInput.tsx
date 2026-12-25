import { type ReactNode, useId, useRef } from 'react';
import { tryParse } from '@/lib/logic/expression';
import { parseErrorSi } from '@/lib/logic/reader.si';
import { useSay } from '@/i18n';
import { ExprView } from './ExprView';

interface Props {
  value: string;
  onChange: (v: string) => void;
  variables?: string[];
  multi?: string[];
  label?: string;
  disabled?: boolean;
  onSubmit?: () => void;
  placeholder?: string;
  /** Replaces the “Read as” line, for pages that read more than one expression. */
  preview?: ReactNode;
  extraKeys?: { k: string; label: string; aria: string }[];
}

/**
 * Typed expression entry with a keypad for phones. Accepts A' or ~A for NOT,
 * . or nothing for AND, + for OR. The preview shows exactly how it was read.
 */
export function ExpressionInput({ value, onChange, variables = ['A', 'B', 'C'], multi, label, disabled, onSubmit, placeholder, preview, extraKeys = [] }: Props) {
  const id = useId();
  const say = useSay();
  const ref = useRef<HTMLInputElement>(null);
  const parsed = preview === undefined && value.trim() ? tryParse(value, { variables: multi }) : null;

  const insert = (text: string) => {
    const el = ref.current;
    if (!el) return onChange(value + text);
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const next = value.slice(0, start) + text + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + text.length, start + text.length);
    });
  };
  const backspace = () => {
    const el = ref.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    if (start === end && start === 0) return;
    const from = start === end ? start - 1 : start;
    onChange(value.slice(0, from) + value.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(from, from);
    });
  };

  const keys: { k: string; label: string; aria: string }[] = [
    ...variables.map((v) => ({ k: v, label: v, aria: v })),
    { k: "'", label: 'NOT ’', aria: 'NOT (prime)' },
    { k: '.', label: 'AND .', aria: 'AND' },
    { k: ' + ', label: 'OR +', aria: 'OR' },
    { k: ' ⊕ ', label: 'XOR ⊕', aria: 'XOR' },
    { k: '(', label: '(', aria: 'open bracket' },
    { k: ')', label: ')', aria: 'close bracket' },
    { k: '0', label: '0', aria: 'zero' },
    { k: '1', label: '1', aria: 'one' },
    ...extraKeys,
  ];

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-semibold">
        {label ?? say('Your expression', 'ඔබේ ප්‍රකාශනය')}
      </label>
      <input
        id={id}
        ref={ref}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onSubmit) {
            e.preventDefault();
            onSubmit();
          }
        }}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder={placeholder ?? "e.g. A'.B + A.B'"}
        aria-describedby={`${id}-preview`}
        className="w-full rounded-lg border-2 border-ink bg-surface px-4 py-3 font-mono text-xl outline-none placeholder:text-ink-3 focus:border-accent focus:ring-2 focus:ring-accent"
      />
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={say('Expression keypad', 'ප්‍රකාශන යතුරු පුවරුව')}>
        {keys.map((key) => (
          <button
            key={key.label}
            type="button"
            disabled={disabled}
            onClick={() => insert(key.k)}
            aria-label={say(`Insert ${key.aria}`, `${key.label} ඇතුළු කරන්න`)}
            className="h-11 min-w-11 rounded-lg border border-line-strong bg-surface px-2.5 text-base font-semibold hover:bg-surface-2"
          >
            {key.label}
          </button>
        ))}
        <button type="button" disabled={disabled} onClick={backspace} aria-label={say('Delete', 'මකන්න')} className="h-11 rounded-lg border border-line-strong bg-surface-2 px-3 text-base font-semibold">
          ⌫
        </button>
      </div>
      <div id={`${id}-preview`} className="min-h-8 text-base" aria-live="polite">
        {preview !== undefined ? (
          preview
        ) : parsed === null ? (
          <span className="text-ink-3">{say("Type A' (or ~A) for NOT A, A.B (or AB) for A AND B, A + B for OR.", "NOT A සඳහා A' (හෝ ~A), AND සඳහා A.B (හෝ AB), OR සඳහා A + B ටයිප් කරන්න.")}</span>
        ) : parsed.ok ? (
          <span className="flex flex-wrap items-baseline gap-2">
            <span className="text-ink-3">{say('Read as:', 'කියවූ හැටි:')}</span>
            <ExprView expr={parsed.expr} className="text-xl" />
          </span>
        ) : (
          <span className="text-bad">
            {say(`${parsed.error.message} (at character ${parsed.error.position + 1})`, `${parseErrorSi(parsed.error.message)} (${parsed.error.position + 1} වන අකුර ළඟ)`)}
          </span>
        )}
      </div>
    </div>
  );
}
