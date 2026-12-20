import { motion } from 'motion/react';
import { useId } from 'react';
import { Link } from 'react-router';
import { spring } from '@/lib/motion';
import { cn } from '@/lib/utils';

export type NavTab = { to: string; label: string; current: boolean };

/**
 * Tabs that are links (Library, Search, Studio, Admin): each tab is its own URL, so the back
 * button and shared links work. The chosen tab gets `aria-current="page"`; the light pill behind
 * it slides to the new tab (motion layoutId), the same look as ChipGroup.
 */
export function NavTabs({ label, tabs }: { label: string; tabs: NavTab[] }) {
  const pillId = useId();
  return (
    <nav aria-label={label} className="flex max-w-full gap-1 overflow-x-auto">
      {tabs.map((tab) => (
        <Link
          key={tab.to}
          to={tab.to}
          aria-current={tab.current ? 'page' : undefined}
          className={cn(
            'relative inline-flex h-8 shrink-0 items-center rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors',
            tab.current ? 'text-background' : 'bg-secondary hover:bg-accent',
          )}
        >
          {tab.current && (
            <motion.span
              layoutId={pillId}
              transition={spring}
              className="absolute inset-0 rounded-full bg-foreground"
            />
          )}
          <span className="relative">{tab.label}</span>
        </Link>
      ))}
    </nav>
  );
}
