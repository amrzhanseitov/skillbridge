import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

/** 1440px frame with the Figma 64px side padding (1312px content), narrower gutters on small screens. */
export function PageContainer({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('mx-auto w-full max-w-[1440px] px-4 sm:px-8 lg:px-16', className)} {...rest} />;
}
