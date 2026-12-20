import type { ReactNode } from 'react';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';

type Props = {
  icon?: ReactNode;
  title: string;
  /** One sentence on what fills this place, or what to do. */
  children?: ReactNode;
  /** A button or link that fixes the emptiness ("Find music"). */
  action?: ReactNode;
};

/** An empty list or page (SHADCN_PLAN 6): shadcn's Empty with an icon, a title and a hint. */
export function EmptyState({ icon, title, children, action }: Props) {
  return (
    <Empty className="border border-dashed">
      <EmptyHeader>
        {icon && <EmptyMedia variant="icon">{icon}</EmptyMedia>}
        <EmptyTitle>{title}</EmptyTitle>
        {children && <EmptyDescription>{children}</EmptyDescription>}
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  );
}
