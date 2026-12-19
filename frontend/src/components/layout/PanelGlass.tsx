import { cn } from '@/lib/cn';

/**
 * The frosted glass behind one panel of the frame (FRONTEND_ITERATIVE 4.5, layer 2). The panel
 * itself stays clear and must not start a stacking context (no z-index, transform or filter):
 * then this z-index -2 places the glass in the page's own layers, above the background (-3) and
 * under the 3D canvas (-1). Tapes are drawn sharp on the glass, and the panel's text is above all.
 * Put it in a `relative` element that does not scroll, or it scrolls away with the content.
 */
/** `raised`: the stronger level-2 glass (the player bar). */
export function PanelGlass({ raised = false }: { raised?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 -z-2 rounded-3xl',
        raised ? 'glass-raised' : 'glass',
      )}
    />
  );
}
