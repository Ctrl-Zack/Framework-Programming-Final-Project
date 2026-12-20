import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { reportsApi, type ReportTarget } from '@/api/endpoints/reports';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { FormAlert } from '@/components/FormAlert';
import { toast } from '@/stores/ui';

// Mirrors the backend rules for POST /reports (US-08).
const reportSchema = z.object({
  reason: z.enum(['COPYRIGHT', 'OFFENSIVE', 'SPAM', 'OTHER']),
  details: z.string().trim().max(1000, 'At most 1,000 characters'),
});
type ReportValues = z.infer<typeof reportSchema>;

const REASONS: { value: ReportValues['reason']; label: string }[] = [
  { value: 'COPYRIGHT', label: 'Copyright' },
  { value: 'OFFENSIVE', label: 'Offensive' },
  { value: 'SPAM', label: 'Spam' },
  { value: 'OTHER', label: 'Other' },
];

type Props = {
  target: { type: ReportTarget; id: string; name: string } | null;
  onClose: () => void;
};

/** Report a track, album or mixtape to the admins. Open it by passing a target. */
export function ReportDialog({ target, onClose }: Props) {
  return (
    <Dialog open={target !== null} onClose={onClose} title="Report">
      {target && <ReportForm target={target} onDone={onClose} />}
    </Dialog>
  );
}

function ReportForm({
  target,
  onDone,
}: {
  target: NonNullable<Props['target']>;
  onDone: () => void;
}) {
  const form = useForm<ReportValues>({
    resolver: zodResolver(reportSchema),
    defaultValues: { reason: 'COPYRIGHT', details: '' },
  });
  const report = useMutation({
    mutationFn: (v: ReportValues) =>
      reportsApi.create({
        targetType: target.type,
        targetId: target.id,
        reason: v.reason,
        details: v.details || undefined,
      }),
    onSuccess: () => {
      toast('Thanks. An admin will look at your report.');
      onDone();
    },
  });

  return (
    <form
      onSubmit={form.handleSubmit((v) => report.mutate(v))}
      noValidate
      className="flex flex-col gap-4"
    >
      <p className="text-sm text-muted-foreground">
        Reporting {target.type.toLowerCase()} <strong className="text-paper">{target.name}</strong>
      </p>
      <FormAlert error={report.error} />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Reason</legend>
        {REASONS.map((r) => (
          <label key={r.value} className="flex items-center gap-2">
            <input type="radio" value={r.value} {...form.register('reason')} /> {r.label}
          </label>
        ))}
      </fieldset>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Details (optional)
        <textarea
          rows={4}
          {...form.register('details')}
          aria-invalid={form.formState.errors.details ? true : undefined}
          className="rounded-xl border border-paper/12 bg-ink/70 px-3 py-2 font-normal"
        />
      </label>
      {form.formState.errors.details && (
        <p className="text-sm text-danger">{form.formState.errors.details.message}</p>
      )}
      <Button type="submit" loading={report.isPending}>
        Send report
      </Button>
    </form>
  );
}
