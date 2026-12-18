import { cn } from '@/lib/utils';

interface TickerLogoProps {
  className?: string;
}

export function TickerLogo({ className }: TickerLogoProps) {
  return (
    <img
      src="/ticker-logo.png"
      alt="Ticker"
      className={cn('object-cover select-none', className)}
      draggable={false}
    />
  );
}
