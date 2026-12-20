import { useRef, type ButtonHTMLAttributes, type Ref } from 'react';
import { cn } from '@/lib/utils';
import { GLASS_CONTROL, useGlassControl, type Tone } from './useGlassControl';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** clear (default), primary (Signal tint) or danger (red tint): ADR-081. */
  tone?: Tone;
  ref?: Ref<HTMLButtonElement>;
};

/**
 * A real <button> with a liquid glass body behind its label (ADR-075). (The library's own
 * <lg-button> moves its children into new wrappers, which React cannot update, so we add only the
 * glass body to our button: see useSurface.)
 */
export function GlassButton({
  className,
  children,
  type = 'button',
  tone = 'clear',
  ref,
  ...rest
}: Props) {
  const own = useRef<HTMLButtonElement>(null);
  useGlassControl(own);

  return (
    <button
      ref={(node) => {
        own.current = node;
        if (typeof ref === 'function') ref(node);
        else if (ref) ref.current = node;
      }}
      type={type}
      data-tone={tone}
      {...rest}
      className={cn(GLASS_CONTROL, 'disabled:cursor-not-allowed disabled:opacity-50', className)}
    >
      {/* Above the glass span. */}
      <span className="relative z-[1] inline-flex items-center gap-2">{children}</span>
    </button>
  );
}
