import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/format'

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium tracking-wide transition-[background-color,color,border-color,transform,box-shadow] duration-300 ease-[var(--ease-silk)] disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] select-none',
  {
    variants: {
      variant: {
        primary: 'bg-wine-700 text-ivory hover:bg-wine-800 shadow-[0_8px_20px_-12px_rgb(114_47_55/0.8)]',
        secondary: 'border border-wine-700 text-wine-700 bg-transparent hover:bg-wine-700 hover:text-ivory',
        ghost: 'text-ink hover:bg-sand',
        gold: 'bg-gold-ink text-ivory hover:bg-[#5f4615]',
        light: 'bg-ivory text-wine-800 hover:bg-white',
        danger: 'bg-danger text-white hover:bg-[#861f1f]',
        link: 'text-wine-700 underline underline-offset-4 hover:text-wine-900 px-0 h-auto',
      },
      size: {
        sm: 'h-10 px-4 text-sm rounded-[2px]',
        md: 'h-12 px-6 text-sm rounded-[2px]',
        lg: 'h-14 px-8 text-base rounded-[2px]',
        icon: 'h-11 w-11 rounded-full',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, loading, children, disabled, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading}
        aria-busy={loading || undefined} {...props}>
        {asChild ? children : <>{loading && <Loader2 className="size-4 animate-spin" aria-hidden />}{children}</>}
      </Comp>
    )
  },
)
Button.displayName = 'Button'
