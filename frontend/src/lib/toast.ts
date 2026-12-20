import { toast as sonner } from 'sonner';

export function toast(message: string, tone: 'info' | 'error' = 'info') {
  if (tone === 'error') sonner.error(message);
  else sonner(message);
}
