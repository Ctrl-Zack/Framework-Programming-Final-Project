import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
  /** On the right of the title, for example "New album". */
  action?: ReactNode;
};

/** The heading of a page without a coloured header (Search, Settings, Releases, admin pages). */
export function PageTitle({ children, action }: Props) {
  const title = <h1 className="text-3xl font-bold tracking-tight">{children}</h1>;
  if (!action) return title;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      {title}
      {action}
    </div>
  );
}
