import React from 'react';
import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="glow-card flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-card/50 px-6 py-12 text-center dark:border-white/[0.12] dark:bg-[#0d0e12]/70">
      <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border border-border/70 bg-muted/60 text-muted-foreground shadow-inner dark:border-white/[0.1] dark:bg-white/[0.04]">
        {icon}
      </div>
      <h4 className="text-sm font-semibold tracking-tight">{title}</h4>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">{description}</p>
      {actionLabel && onAction && (
        <Button size="sm" className="mt-4 rounded-full px-4" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
