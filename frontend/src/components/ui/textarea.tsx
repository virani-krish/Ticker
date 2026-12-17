import * as React from 'react';
import { cn } from '@/lib/utils';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    className={cn(
      'flex min-h-[76px] w-full resize-none rounded-xl border border-input bg-background/60 px-3.5 py-2.5 text-sm shadow-sm transition-all placeholder:text-muted-foreground/65 hover:border-foreground/25 focus-visible:border-primary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.09] dark:bg-white/[0.04] dark:hover:border-white/[0.18] dark:focus-visible:bg-white/[0.05]',
      className
    )}
    ref={ref}
    {...props}
  />
));
Textarea.displayName = 'Textarea';
