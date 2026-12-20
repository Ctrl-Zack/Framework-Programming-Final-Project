import { toast } from '@/lib/toast';
import { checkFiles } from './uploadLimits';

/** Checks the files, shows a toast per problem, and passes the good ones on. Also used for drops. */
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
