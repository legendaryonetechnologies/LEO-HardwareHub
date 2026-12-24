import { useState } from 'react';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  className?: string;
  compact?: boolean;
  inverted?: boolean;
}

export function BrandLogo({ className, compact = false, inverted = false }: BrandLogoProps) {
  const [srcStage, setSrcStage] = useState<'local' | 'remote' | 'fallback'>('local');

  const handleError = () => {
    setSrcStage((prev) => (prev === 'local' ? 'remote' : 'fallback'));
  };

  if (srcStage === 'fallback') {
    return (
      <div
        className={cn(
          'inline-flex items-center justify-center rounded-md bg-accent px-2 py-1 font-display font-bold tracking-tight text-accent-ink',
          compact ? 'h-8 w-8 text-xs' : 'h-8 text-sm',
          className
        )}
        aria-label="Legendary One — LEO HardwareHub"
      >
        LO
      </div>
    );
  }

  return (
    <img
      src={srcStage === 'local' ? '/logo.png' : 'https://www.legendaryone.in/logo.png'}
      alt="Legendary One logo"
      onError={handleError}
      className={cn(
        'object-contain select-none shrink-0',
        compact ? 'h-8 w-8' : 'h-8 w-auto max-w-[130px]',
        inverted && 'brightness-110',
        className
      )}
    />
  );
}
