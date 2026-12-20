import * as React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

/** One tickable language (or option) with its own label, sample and state. */
export function CheckRow({
  checked,
  onToggle,
  label,
  sample,
  meta,
  disabled,
  className,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
  sample?: React.ReactNode;
  meta?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        'flex w-full items-center gap-3 rounded-[12px] border border-border bg-secondary px-3 py-2.5 text-start transition-colors',
        disabled ? 'cursor-not-allowed opacity-60' : 'hover:border-primary/50',
        className,
      )}
    >
      <span
        className={cn(
          'grid h-5 w-5 shrink-0 place-items-center rounded-[6px] border transition-colors',
          checked ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/60 bg-card',
        )}
      >
        {checked ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground">{label}</span>
        {sample ? <span className="block truncate text-xs text-muted-foreground">{sample}</span> : null}
      </span>
      {meta ? <span className="shrink-0 text-xs text-muted-foreground">{meta}</span> : null}
    </button>
  );
}

/** A switch row: title, one line of explanation, and the switch itself. */
export function ToggleRow({
  checked,
  onToggle,
  label,
  hint,
  icon,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
  hint?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-[12px] border border-border bg-secondary/60 px-3 py-2.5">
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          {icon}
          {label}
        </div>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onToggle}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
          checked ? 'bg-primary' : 'bg-muted-foreground/30',
        )}
      >
        <span
          className={cn(
            'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-6' : 'translate-x-1',
          )}
        />
      </button>
    </div>
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

/** A small set of mutually exclusive choices, shown as one control. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: Array<SegmentOption<T>>;
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('inline-flex items-center gap-0.5 rounded-full border border-border bg-secondary p-1', className)}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
            value === option.value
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}
