import { toast } from '@/lib/toast';
import { checkFiles } from './uploadLimits';

export function pickFiles(
  files: File[],
  accept: string[],
  maxBytes: number,
  maxFiles: number,
  onFiles: (files: File[]) => void,
) {
  const { ok, problems } = checkFiles(files, accept, maxBytes, maxFiles);
  for (const problem of problems) toast(problem, 'error');
  if (ok.length > 0) onFiles(ok);
}
