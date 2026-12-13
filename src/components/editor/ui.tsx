import { useId, useState, type ReactNode } from 'react'

export function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="border-b border-ink-600/70 px-4 py-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[13px] font-semibold text-fg">{title}</h3>
        {aside}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  )
}

/** Range input; calls onStart once per drag so the caller can record one undo step. */
export function Slider(props: {
  label: string; value: number; min: number; max: number; step?: number
  format?: (v: number) => string; onStart?: () => void; onChange: (v: number) => void
}) {
  const id = useId()
  const { label, value, min, max, step = 0.01, format = (v) => v.toFixed(2) } = props
  const p = ((value - min) / (max - min)) * 100
  return (
    <div>
      <div className="mb-1 flex justify-between">
        <label htmlFor={id} className="label">{label}</label>
        <span className="tnum text-xs text-fg">{format(value)}</span>
      </div>
      <input
        id={id} type="range" className="w-full" min={min} max={max} step={step} value={value}
        style={{ ['--p' as string]: `${p}%` }}
        onPointerDown={props.onStart} onKeyDown={(e) => e.key.startsWith('Arrow') && props.onStart?.()}
        onChange={(e) => props.onChange(Number(e.target.value))}
      />
    </div>
  )
}

/** Number field that commits on blur or Enter, so typing makes one undo step. */
export function NumField(props: { label: string; value: number; onCommit: (v: number) => void; step?: number; suffix?: string; disabled?: boolean }) {
  const id = useId()
  const [draft, setDraft] = useState<string | null>(null) // non-null only while typing
  const commit = () => {
    const v = Number(draft)
    if (draft !== null && draft.trim() !== '' && Number.isFinite(v) && v !== props.value) props.onCommit(v)
    setDraft(null)
  }
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="label mb-1 block">{props.label}</label>
      <div className="relative">
        <input
          id={id} className="field tnum pr-7" inputMode="decimal" value={draft ?? String(+props.value.toFixed(2))} disabled={props.disabled}
          onChange={(e) => setDraft(e.target.value)} onBlur={commit}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
        />
        {props.suffix && <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-fg-faint">{props.suffix}</span>}
      </div>
    </div>
  )
}

export function Segmented<T extends string | number>(props: {
  value: T; options: { value: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void; label: string
}) {
  return (
    <div role="radiogroup" aria-label={props.label} className="flex rounded-lg bg-ink-700 p-0.5">
      {props.options.map((o) => (
        <button
          key={String(o.value)} role="radio" aria-checked={o.value === props.value} title={o.title}
          onClick={() => props.onChange(o.value)}
          className={`flex h-7 flex-1 items-center justify-center rounded-md text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tally/70 ${
            o.value === props.value ? 'bg-white text-fg shadow-sm' : 'text-fg-muted hover:text-fg'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between rounded-md py-1 text-sm text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tally/70">
      {label}
      <span className={`relative h-5 w-9 rounded-full transition-colors ${checked ? 'bg-tally' : 'bg-ink-500'}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${checked ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
      </span>
    </button>
  )
}

export function ColorField({ label, value, onStart, onChange }: { label: string; value: string; onStart?: () => void; onChange: (v: string) => void }) {
  const id = useId()
  return (
    <div className="flex items-center justify-between">
      <label htmlFor={id} className="text-sm text-fg">{label}</label>
      <div className="flex items-center gap-2">
        <span className="tnum text-xs uppercase text-fg-muted">{value}</span>
        <input id={id} type="color" className="h-7 w-9" value={value} onFocus={onStart} onChange={(e) => onChange(e.target.value)} />
      </div>
    </div>
  )
}

export function Select<T extends string>(props: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const id = useId()
  return (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className="label mb-1 block">{props.label}</label>
      <select id={id} className="field" value={props.value} onChange={(e) => props.onChange(e.target.value as T)}>
        {props.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-ink-500 bg-ink-700 px-1.5 py-px text-[11px] text-fg-muted">{children}</kbd>
}
