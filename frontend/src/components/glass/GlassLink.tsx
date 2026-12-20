import { useRef } from 'react';
import { Link, type LinkProps } from 'react-router';
import { cn } from '@/lib/utils';
import { GLASS_CONTROL, useGlassControl, type Tone } from './useGlassControl';

type Props = LinkProps & { tone?: Tone };

/** A link that looks like a glass button (Sign up, Public page, genres): ADR-081. */
export function GlassLink({ className, children, tone = 'clear', ...rest }: Props) {
  const own = useRef<HTMLAnchorElement>(null);
  useGlassControl(own);
  return (
    <Link ref={own} data-tone={tone} {...rest} className={cn(GLASS_CONTROL, className)}>
      <span className="relative z-[1] inline-flex items-center gap-2">{children}</span>
    </Link>
  );
}
