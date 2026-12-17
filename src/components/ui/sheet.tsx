import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/format'

// Accessible drawer / dialog: Radix handles focus trapping, Escape, aria-modal and focus return.
export function Sheet({ open, onOpenChange, side = 'right', title, description, children, className, footer, hideTitle }: {
  open: boolean; onOpenChange: (v: boolean) => void; side?: 'right' | 'left' | 'bottom' | 'center'
  title: string; description?: string; children: ReactNode; className?: string; footer?: ReactNode; hideTitle?: boolean
}) {
  const pos = {
    right: 'inset-y-0 right-0 h-full w-full max-w-md data-[state=open]:animate-[slideInRight_.45s_var(--ease-silk)]',
    left: 'inset-y-0 left-0 h-full w-full max-w-sm data-[state=open]:animate-[slideInLeft_.45s_var(--ease-silk)]',
    bottom: 'inset-x-0 bottom-0 max-h-[88dvh] w-full rounded-t-lg data-[state=open]:animate-[slideInUp_.45s_var(--ease-silk)]',
    center: 'left-1/2 top-1/2 max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 rounded-[2px] data-[state=open]:animate-[fadeIn_.3s_ease]',
  }[side]
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-wine-900/40 backdrop-blur-[2px] data-[state=open]:animate-[fadeIn_.3s_ease]" />
        <Dialog.Content className={cn('fixed z-50 flex flex-col bg-ivory shadow-2xl focus:outline-none', pos, className)}
          aria-describedby={description ? undefined : undefined}>
          <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
            <Dialog.Title className={cn('font-display text-2xl text-wine-900', hideTitle && 'sr-only')}>{title}</Dialog.Title>
            <Dialog.Close className="-mr-2 flex size-11 items-center justify-center rounded-full text-ink hover:bg-sand" aria-label="Close">
              <X className="size-5" aria-hidden />
            </Dialog.Close>
          </div>
          {description ? <Dialog.Description className="sr-only">{description}</Dialog.Description> : <Dialog.Description className="sr-only">{title}</Dialog.Description>}
          <div className="flex-1 overflow-y-auto overscroll-contain">{children}</div>
          {footer && <div className="border-t border-line bg-ivory px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
