import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow-[0_1px_0_0_rgba(255,255,255,0.22)_inset,0_4px_14px_-4px_hsl(var(--primary)/0.6)] hover:bg-primary/90',
        destructive:
          'bg-destructive text-destructive-foreground shadow-[0_1px_0_0_rgba(255,255,255,0.18)_inset] hover:bg-destructive/90',
        outline:
          'border border-input bg-background/60 shadow-sm hover:border-foreground/20 hover:bg-accent hover:text-accent-foreground dark:border-white/[0.12] dark:bg-white/[0.03] dark:hover:border-white/25 dark:hover:bg-white/[0.07]',
        secondary:
          'bg-secondary text-secondary-foreground border border-transparent hover:bg-secondary/80 dark:border-white/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/[0.1]',
        ghost: 'hover:bg-accent hover:text-accent-foreground dark:hover:bg-white/[0.06]',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 rounded-lg px-3 text-xs',
        lg: 'h-10 rounded-xl px-6',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  }
);
Button.displayName = 'Button';
