import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

type Props = { page: number; totalPages: number; onPage: (page: number) => void };

/** Previous / next page under a list; hidden when everything fits on one page. */
export function Pagination({ page, totalPages, onPage }: Props) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-center gap-3 text-sm">
      <Button
        type="button"
        variant="ghost"
        size="icon-lg"
        className="rounded-full"
        onClick={() => onPage(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
      >
        <ChevronLeft />
      </Button>
      <span className="tabular-nums">
        Page {page} of {totalPages}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon-lg"
        className="rounded-full"
        onClick={() => onPage(page + 1)}
        disabled={page >= totalPages}
        aria-label="Next page"
      >
        <ChevronRight />
      </Button>
    </nav>
  );
}
