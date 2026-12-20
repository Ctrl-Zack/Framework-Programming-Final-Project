import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { reportsApi, type ReportTarget } from '@/api/endpoints/reports';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/Modal';
import { RadioChoices } from '@/components/ChoiceFields';
import { TextareaField } from '@/components/FormField';
import { FormAlert } from '@/components/FormAlert';
import { toast } from '@/lib/toast';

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
    <Modal open={target !== null} onClose={onClose} title="Report">
      {target && <ReportForm target={target} onDone={onClose} />}
    </Modal>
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
        Reporting {target.type.toLowerCase()}{' '}
        <strong className="text-foreground">{target.name}</strong>
      </p>
      <FormAlert error={report.error} />
      <Controller
        control={form.control}
        name="reason"
        render={({ field }) => (
          <RadioChoices
            legend="Reason"
            options={REASONS}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <TextareaField
        label="Details (optional)"
        rows={4}
        error={form.formState.errors.details?.message}
        {...form.register('details')}
      />
      <Button type="submit" loading={report.isPending}>
        Send report
      </Button>
    </form>
  );
}
