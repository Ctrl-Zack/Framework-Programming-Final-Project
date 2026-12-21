import { Search } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router';
import type { SearchSuggestion } from '@/api/types';
import { Artwork } from '@/components/Artwork';
import { Input } from '@/components/ui/input';
import { fadeRise } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { SUGGEST_MIN_LENGTH, suggestionDetail, suggestionPath } from './suggestions';
import { useSuggestions } from './useSuggestions';

const keyOf = (s: SearchSuggestion) => `${s.kind}-${s.id}`;

/**
 * The top bar search field with name suggestions underneath (ARIA combobox pattern).
 * Enter with no suggestion highlighted opens the full search page, as before.
 */
export function SearchBox() {
  const navigate = useNavigate();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  // The highlighted suggestion is kept by key, not by row number, so it cannot jump
  // to another name when a newer list arrives.
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const fetched = useSuggestions(text);
  const suggestions = text.trim().length >= SUGGEST_MIN_LENGTH ? fetched : [];
  const showList = open && suggestions.length > 0;
  const active = suggestions.findIndex((s) => keyOf(s) === activeKey); // -1 = none
  const highlight = (i: number) => setActiveKey(keyOf(suggestions[i]!));

  const close = () => {
    setOpen(false);
    setActiveKey(null);
  };
  const openSuggestion = (s: SearchSuggestion) => {
    close();
    setText('');
    inputRef.current?.blur();
    navigate(suggestionPath(s));
  };
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    close();
    const q = text.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const count = suggestions.length;
    if (e.key === 'ArrowDown' && count > 0) {
      e.preventDefault();
      setOpen(true);
      highlight((active + 1) % count);
    } else if (e.key === 'ArrowUp' && count > 0) {
      e.preventDefault();
      setOpen(true);
      highlight(active <= 0 ? count - 1 : active - 1);
    } else if (e.key === 'Enter' && showList && active >= 0) {
      e.preventDefault(); // open the highlighted suggestion instead of submitting
      openSuggestion(suggestions[active]!);
    } else if (e.key === 'Escape' && showList) {
      e.preventDefault(); // close the list but keep the text
      close();
    }
  };

  return (
    <form role="search" onSubmit={onSubmit} className="flex min-w-0 flex-1 justify-center">
      <label htmlFor="top-search" className="sr-only">
        Search tracks, albums, artists and mixtapes
      </label>
      <div className="relative w-full max-w-lg">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          ref={inputRef}
          id="top-search"
          name="q"
          type="search"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
            setActiveKey(null);
          }}
          onFocus={() => setOpen(true)}
          onBlur={close}
          onKeyDown={onKeyDown}
          placeholder="Search tracks, albums, artists, mixtapes"
          className="h-10 rounded-full border-transparent bg-secondary pl-10 transition-colors hover:bg-accent focus-visible:bg-accent"
        />
        <AnimatePresence>
          {showList && (
            <m.ul
              {...fadeRise}
              id={listId}
              role="listbox"
              aria-label="Suggestions"
              className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg"
            >
              {suggestions.map((s, i) => (
                <li
                  key={keyOf(s)}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  // mousedown would blur the input and close the list before the click lands
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => openSuggestion(s)}
                  onMouseEnter={() => highlight(i)}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5',
                    i === active && 'bg-accent',
                  )}
                >
                  <Artwork
                    src={s.imageUrl}
                    name={s.name}
                    shape={s.kind === 'artist' ? 'round' : 'square'}
                    className="size-10"
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{s.name}</span>{' '}
                    <span className="block truncate text-sm text-muted-foreground">
                      {suggestionDetail(s)}
                    </span>
                  </span>
                </li>
              ))}
            </m.ul>
          )}
        </AnimatePresence>
      </div>
    </form>
  );
}
