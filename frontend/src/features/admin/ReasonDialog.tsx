import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { FormAlert } from '@/components/FormAlert';
import { TextareaField } from '@/components/FormField';
import { Modal } from '@/components/Modal';
import { reasonSchema, type ReasonValues } from '@/lib/schemas';
import { useLastValue } from '@/lib/useLastValue';
import { useReasonAction, type ReasonAction } from './useModeration';

type Target = { id: string; title: string; action: ReasonAction };

const TEXT: Record<ReasonAction, { title: string; button: string; help: string }> = {
  reject: {
    title: 'Reject release',
    button: 'Reject',
    help: 'The artist gets this reason by email and can fix the release.',
  },
  takedown: {
    title: 'Take down release',
    button: 'Take down',
    help: 'The album leaves the catalogue and its tracks stop streaming. The artist gets this reason by email.',
  },
};

/** Reject or take down a release with a reason of 10-500 characters (US-08). */
export function ReasonDialog({ target, onClose }: { target: Target | null; onClose: () => void }) {
  const shown = useLastValue(target); // keeps its wording while it fades out
  return (
    <Modal open={target !== null} onClose={onClose} title={shown ? TEXT[shown.action].title : ''}>
      {shown && <ReasonForm key={shown.id + shown.action} target={shown} onDone={onClose} />}
    </Modal>
  );
}

function ReasonForm({ target, onDone }: { target: Target; onDone: () => void }) {
  const text = TEXT[target.action];
  const form = useForm<ReasonValues>({
    resolver: zodResolver(reasonSchema),
    defaultValues: { reason: '' },
  });
  const act = useReasonAction(target.id, target.action, onDone);
  return (
    <form
      onSubmit={form.handleSubmit((v) => act.mutate(v.reason))}
      noValidate
      className="flex flex-col gap-4"
    >
      <p className="text-sm text-muted-foreground">
        <strong className="text-foreground">{target.title}</strong>. {text.help}
      </p>
      <FormAlert error={act.error} />
      <TextareaField
        label="Reason"
        rows={4}
        error={form.formState.errors.reason?.message}
        hint="10 to 500 characters."
        {...form.register('reason')}
      />
      <Button type="submit" loading={act.isPending} variant="destructive" className="self-end">
        {text.button}
      </Button>
    </form>
  );
}
