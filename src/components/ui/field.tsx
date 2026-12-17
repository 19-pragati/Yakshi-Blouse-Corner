import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { AlertCircle } from 'lucide-react'
import { cn } from '@/lib/format'

const control = 'w-full bg-white/70 border border-line rounded-[2px] px-4 text-[0.95rem] text-ink placeholder:text-ink-muted/70 transition-colors focus:border-wine-700 focus:bg-white focus:outline-none focus-visible:outline-2 focus-visible:outline-wine-700 aria-[invalid=true]:border-danger'

interface FieldShellProps { label: string; hint?: ReactNode; error?: string | null; required?: boolean; id: string; children: ReactNode; className?: string; optionalLabel?: boolean }

export function FieldShell({ label, hint, error, required, id, children, className, optionalLabel }: FieldShellProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
        {required ? <span className="text-danger" aria-hidden> *</span> : optionalLabel ? <span className="font-normal text-ink-muted"> (optional)</span> : null}
      </label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="text-xs text-ink-muted">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="flex items-start gap-1.5 text-sm text-danger" role="alert">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />{error}
        </p>
      )}
    </div>
  )
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode; error?: string | null; shellClassName?: string; optionalLabel?: boolean }

export const TextField = forwardRef<HTMLInputElement, InputProps>(({ label, hint, error, required, id, className, shellClassName, optionalLabel, ...props }, ref) => {
  const auto = useId(); const fid = id ?? auto
  return (
    <FieldShell label={label} hint={hint} error={error} required={required} id={fid} className={shellClassName} optionalLabel={optionalLabel}>
      <input ref={ref} id={fid} required={required} aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${fid}-error` : hint ? `${fid}-hint` : undefined} className={cn(control, "h-12 min-w-0", className)} {...props} />
    </FieldShell>
  )
})
TextField.displayName = 'TextField'

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: ReactNode; error?: string | null; shellClassName?: string; optionalLabel?: boolean }

export const TextAreaField = forwardRef<HTMLTextAreaElement, TextareaProps>(({ label, hint, error, required, id, className, shellClassName, optionalLabel, ...props }, ref) => {
  const auto = useId(); const fid = id ?? auto
  return (
    <FieldShell label={label} hint={hint} error={error} required={required} id={fid} className={shellClassName} optionalLabel={optionalLabel}>
      <textarea ref={ref} id={fid} required={required} aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${fid}-error` : hint ? `${fid}-hint` : undefined} className={cn(control, 'min-h-28 py-3 leading-relaxed', className)} {...props} />
    </FieldShell>
  )
})
TextAreaField.displayName = 'TextAreaField'

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { label: string; hint?: ReactNode; error?: string | null; shellClassName?: string; optionalLabel?: boolean }

export const SelectField = forwardRef<HTMLSelectElement, SelectProps>(({ label, hint, error, required, id, className, shellClassName, children, optionalLabel, ...props }, ref) => {
  const auto = useId(); const fid = id ?? auto
  return (
    <FieldShell label={label} hint={hint} error={error} required={required} id={fid} className={shellClassName} optionalLabel={optionalLabel}>
      <select ref={ref} id={fid} required={required} aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${fid}-error` : hint ? `${fid}-hint` : undefined}
        className={cn(control, 'h-12 appearance-none bg-[url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%278%27%3E%3Cpath d=%27M1 1l5 5 5-5%27 stroke=%27%23292524%27 fill=%27none%27 stroke-width=%271.5%27/%3E%3C/svg%3E")] bg-[length:12px_8px] bg-[right_1rem_center] bg-no-repeat pr-10', className)} {...props}>
        {children}
      </select>
    </FieldShell>
  )
})
SelectField.displayName = 'SelectField'

export function Checkbox({ label, description, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; description?: ReactNode }) {
  const id = useId()
  return (
    <div className={cn('flex items-start gap-3', className)}>
      <input id={props.id ?? id} type="checkbox" className="mt-0.5 size-5 shrink-0 accent-wine-700 cursor-pointer" {...props} />
      <label htmlFor={props.id ?? id} className="cursor-pointer text-sm leading-snug">
        {label}
        {description && <span className="mt-0.5 block text-xs text-ink-muted">{description}</span>}
      </label>
    </div>
  )
}
