import { useState } from 'react';

/**
 * The value, or while it is null the last value it had. A dialog opened for a row (`target`)
 * closes by setting the target to null, but its content still shows while it fades out; with this
 * it keeps the old title and text instead of going blank or switching wording mid-fade.
 */
export function useLastValue<T>(value: T | null): T | null {
  const [last, setLast] = useState(value);
  // Updating state while rendering is React's pattern for "remember a prop": it re-renders at once.
  if (value !== null && value !== last) setLast(value);
  return value ?? last;
}
