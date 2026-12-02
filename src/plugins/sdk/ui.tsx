import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

// The small controls plugin windows are made of: a captioned field, a segmented choice, a whole number input.

const seg = 'h-8 px-2.5 text-xs aria-pressed:bg-primary aria-pressed:text-primary-foreground';

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <ToggleGroup
      value={[value]}
      onValueChange={(v) => {
        if (v[0]) onChange(v[0] as T);
      }}
      aria-label={label}
    >
      {options.map((o) => (
        <ToggleGroupItem key={o.value} value={o.value} className={seg}>
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <div className="text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">{label}</div>
      {children}
    </div>
  );
}

/**
 * A whole number field, centred, that lets you clear it while typing and commits only valid values. With
 * `placeholder`, an empty field means 0 (and 0 is shown as the placeholder).
 */
export function NumberField({
  value,
  min,
  max,
  onChange,
  label,
  placeholder,
  className,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  label: string;
  placeholder?: string;
  /** Over the field's own classes (it is narrow and centred by default). */
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Input
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={draft ?? (placeholder !== undefined && value === 0 ? '' : String(value))}
      placeholder={placeholder}
      aria-label={label}
      className={cn('h-8 w-24 text-center text-xs tabular-nums md:text-xs', className)}
      onChange={(e) => {
        const text = e.target.value;
        setDraft(text);
        if (text === '') {
          if (placeholder !== undefined) onChange(0);
          return;
        }
        const v = Math.round(Number(text));
        if (v >= min && v <= max) onChange(v);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}
