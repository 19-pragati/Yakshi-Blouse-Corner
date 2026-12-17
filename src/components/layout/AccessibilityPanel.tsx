import { usePrefs } from '@/lib/preferences'
import { Sheet } from '@/components/ui/sheet'
import { cn } from '@/lib/format'

export function AccessibilityPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const p = usePrefs()
  const sizes = [{ v: 'normal', label: 'A', name: 'Normal' }, { v: 'large', label: 'A+', name: 'Large' }, { v: 'xlarge', label: 'A++', name: 'Extra large' }] as const
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={p.t('accessibility')} side="right">
      <div className="flex flex-col gap-8 p-6">
        <fieldset>
          <legend className="mb-3 font-medium">{p.t('language')}</legend>
          <div className="grid grid-cols-2 gap-2">
            {([['en', 'English'], ['hi', 'हिन्दी']] as const).map(([v, label]) => (
              <label key={v} className={cn('flex h-12 cursor-pointer items-center justify-center border text-base', p.lang === v ? 'border-wine-700 bg-wine-700 text-ivory' : 'border-line hover:border-wine-700')}>
                <input type="radio" name="lang" className="sr-only" checked={p.lang === v} onChange={() => p.set({ lang: v })} />{label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-3 font-medium">{p.t('textSize')}</legend>
          <div className="grid grid-cols-3 gap-2">
            {sizes.map((s) => (
              <label key={s.v} className={cn('flex h-12 cursor-pointer items-center justify-center border font-display', p.textSize === s.v ? 'border-wine-700 bg-wine-700 text-ivory' : 'border-line hover:border-wine-700')}>
                <input type="radio" name="textsize" className="sr-only" checked={p.textSize === s.v} onChange={() => p.set({ textSize: s.v })} />
                <span aria-hidden className={s.v === 'normal' ? 'text-lg' : s.v === 'large' ? 'text-xl' : 'text-2xl'}>{s.label}</span>
                <span className="sr-only">{s.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Toggle label={p.t('highContrast')} description="Stronger text and borders, decorative patterns hidden." checked={p.highContrast} onChange={(v) => p.set({ highContrast: v })} />
        <Toggle label={p.t('reduceMotion')} description="Turns off animations and smooth scrolling." checked={p.reducedMotion} onChange={(v) => p.set({ reducedMotion: v })} />
        <p className="text-sm text-ink-muted">The whole shop works with a keyboard: use Tab to move, Enter to choose and Escape to close panels. Your choices are remembered on this device.</p>
      </div>
    </Sheet>
  )
}

function Toggle({ label, description, checked, onChange }: { label: string; description: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div><p className="font-medium" id={`${label}-l`}>{label}</p><p className="text-sm text-ink-muted">{description}</p></div>
      <button type="button" role="switch" aria-checked={checked} aria-labelledby={`${label}-l`} onClick={() => onChange(!checked)}
        className={cn('relative h-8 w-14 shrink-0 rounded-full border-2 transition-colors', checked ? 'border-wine-700 bg-wine-700' : 'border-ink-muted bg-white')}>
        <span className={cn('absolute top-0.5 size-6 rounded-full transition-transform', checked ? 'translate-x-6 bg-ivory' : 'translate-x-0.5 bg-ink-muted')} aria-hidden />
      </button>
    </div>
  )
}
