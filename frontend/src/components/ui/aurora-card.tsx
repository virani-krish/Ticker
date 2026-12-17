import React from 'react';
import { cn } from '@/lib/utils';

export type AuroraVariant = 'purple' | 'orange' | 'green' | 'blue' | 'custom';

interface AuroraCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: AuroraVariant;
  accentColor?: string;
  intensity?: 'light' | 'subtle' | 'hero';
  animate?: boolean;
}

function buildGlowBackground(variant: AuroraVariant, accentColor?: string): string {
  if (variant === 'orange') {
    return [
      'radial-gradient(ellipse 46% 36% at 78% 104%, #ffffff 0%, #fff3b0 24%, #ffd426 52%, transparent 82%)',
      'radial-gradient(ellipse 58% 46% at 76% 84%, rgba(255, 138, 12, 0.92) 0%, transparent 78%)',
      'radial-gradient(ellipse 44% 42% at 14% 94%, rgba(240, 48, 14, 0.92) 0%, rgba(185, 24, 6, 0.5) 54%, transparent 82%)',
    ].join(', ');
  }

  if (variant === 'green') {
    return [
      'radial-gradient(ellipse 44% 34% at 24% 102%, #ffffff 0%, #f4ffc4 26%, #d9ff1a 56%, transparent 82%)',
      'radial-gradient(ellipse 46% 34% at 82% 102%, #ffffff 0%, #c4fff9 28%, #00f5dc 58%, transparent 82%)',
      'radial-gradient(ellipse 56% 44% at 54% 84%, rgba(18, 235, 68, 0.88) 0%, transparent 80%)',
    ].join(', ');
  }

  if (variant === 'blue') {
    return [
      'radial-gradient(ellipse 46% 36% at 78% 102%, #ffffff 0%, #efe6ff 28%, #b39dff 56%, transparent 82%)',
      'radial-gradient(ellipse 36% 36% at 14% 98%, #e4fffb 0%, rgba(0, 212, 188, 0.85) 48%, transparent 82%)',
      'radial-gradient(ellipse 56% 46% at 74% 80%, rgba(20, 125, 255, 0.94) 0%, rgba(72, 36, 240, 0.52) 56%, transparent 82%)',
    ].join(', ');
  }

  if (variant === 'purple') {
    return [
      'radial-gradient(ellipse 46% 36% at 74% 102%, #ffffff 0%, #ffe6fa 26%, #ff85e2 56%, transparent 82%)',
      'radial-gradient(ellipse 40% 36% at 18% 98%, #dff6ff 0%, rgba(65, 92, 255, 0.88) 50%, transparent 82%)',
      'radial-gradient(ellipse 56% 44% at 76% 78%, rgba(255, 24, 122, 0.92) 0%, transparent 80%)',
    ].join(', ');
  }

  const color = accentColor || '#8b5cf6';
  return [
    `radial-gradient(ellipse 46% 36% at 80% 104%, #ffffff 0%, ${color} 46%, transparent 82%)`,
    `radial-gradient(ellipse 48% 42% at 18% 98%, ${color}ee 0%, transparent 80%)`,
    `radial-gradient(ellipse 62% 48% at 62% 82%, ${color}dd 0%, transparent 80%)`,
  ].join(', ');
}

function getRimColor(variant: AuroraVariant, accentColor?: string): string {
  if (variant === 'orange') return 'rgba(255, 195, 130, 0.55)';
  if (variant === 'green') return 'rgba(135, 255, 205, 0.55)';
  if (variant === 'blue') return 'rgba(155, 205, 255, 0.58)';
  if (variant === 'purple') return 'rgba(255, 165, 230, 0.55)';
  return accentColor ? `${accentColor}aa` : 'rgba(208, 179, 255, 0.55)';
}

export function AuroraCard({
  variant = 'purple',
  accentColor,
  intensity = 'subtle',
  animate = false,
  className,
  children,
  style,
  ...props
}: AuroraCardProps) {
  const glowBg = buildGlowBackground(variant, accentColor);
  const rimMid = getRimColor(variant, accentColor);

  return (
    <div
      style={style}
      className={cn(
        'glow-card group relative isolate overflow-hidden rounded-[22px] border border-border/70 bg-card/90 shadow-sm transition-all duration-300 dark:bg-[#07080b]',
        className
      )}
      {...props}
    >
      {/* Volumetric bottom aurora glow */}
      <div
        aria-hidden="true"
        style={{ background: glowBg }}
        className={cn(
          'pointer-events-none absolute -inset-3 z-0 blur-[18px] transition-all duration-500',
          intensity === 'hero'
            ? 'opacity-40 dark:opacity-100 saturate-[1.65] group-hover:saturate-[1.9]'
            : intensity === 'light'
              ? 'opacity-30 dark:opacity-80 saturate-[1.6] group-hover:dark:opacity-90'
              : 'opacity-35 dark:opacity-95 saturate-[1.65] group-hover:saturate-[1.9]',
          animate && 'aurora-drift'
        )}
      />

      {/* Dark upper vignette so top labels stay crisp while bottom aurora glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] hidden dark:block"
        style={{
          background:
            intensity === 'hero'
              ? 'linear-gradient(to bottom, #07080b 0%, rgba(7,8,11,0.86) 20%, rgba(7,8,11,0.40) 46%, rgba(7,8,11,0.10) 70%, transparent 88%)'
              : intensity === 'light'
                ? 'linear-gradient(to bottom, #090a0e 0%, rgba(9,10,14,0.84) 22%, rgba(9,10,14,0.48) 50%, rgba(9,10,14,0.14) 78%, transparent 96%)'
                : 'linear-gradient(to bottom, #07080b 0%, rgba(7,8,11,0.82) 18%, rgba(7,8,11,0.42) 48%, rgba(7,8,11,0.12) 74%, transparent 92%)',
        }}
      />

      {/* Subtle film grain texture */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 z-[2] hidden mix-blend-overlay dark:block',
          intensity === 'light' ? 'opacity-[0.075]' : 'opacity-[0.09]'
        )}
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
          backgroundSize: '180px 180px',
        }}
      />

      {/* Illuminated bottom rim border */}
      <div
        aria-hidden="true"
        className="aurora-rim pointer-events-none absolute inset-0 z-[3] hidden rounded-[inherit] p-px dark:block"
        style={{
          background:
            intensity === 'light'
              ? `linear-gradient(to bottom, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.10) 50%, ${rimMid} 84%, rgba(255,255,255,0.72) 100%)`
              : `linear-gradient(to bottom, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0.12) 48%, ${rimMid} 80%, rgba(255,255,255,0.90) 100%)`,
        }}
      />

      <div className="relative z-[4] h-full">{children}</div>
    </div>
  );
}
