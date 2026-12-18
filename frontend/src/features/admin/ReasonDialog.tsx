import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { adminApi } from '@/api/endpoints/admin';
import { queryKeys } from '@/api/queryKeys';
import type { AlbumDetail } from '@/api/types';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { FormAlert } from '@/components/FormAlert';
import { reasonSchema, type ReasonValues } from '@/lib/schemas';
import { toast } from '@/stores/ui';

export type ReasonAction = 'reject' | 'takedown';
type Target = { id: string; title: string; action: ReasonAction };

const TEXT: Record<ReasonAction, { title: string; button: string; done: string; help: string }> = {
  reject: {
    title: 'Reject release',
    button: 'Reject',
    done: 'Rejected',
    help: 'The artist gets this reason by email and can fix the release.',
  },
  takedown: {
    title: 'Take down release',
    button: 'Take down',
    done: 'Taken down',
    help: 'The album leaves the catalogue and its tracks stop streaming. The artist gets this reason by email.',
  },
};

/** Reject or take down a release with a reason of 10-500 characters (US-08). */
export function ReasonDialog({ target, onClose }: { target: Target | null; onClose: () => void }) {
  return (
    <Dialog
      open={target !== null}
      onClose={onClose}
      title={target ? TEXT[target.action].title : ''}
    >
      {target && <ReasonForm target={target} onDone={onClose} />}
    </Dialog>
  );
}

function ReasonForm({ target, onDone }: { target: Target; onDone: () => void }) {
  const queryClient = useQueryClient();
  const text = TEXT[target.action];
  const form = useForm<ReasonValues>({
    resolver: zodResolver(reasonSchema),
    defaultValues: { reason: '' },
  });
  const act = useMutation({
    mutationFn: ({ reason }: ReasonValues) =>
      target.action === 'reject'
        ? adminApi.reject(target.id, reason)
        : adminApi.takedown(target.id, reason),
    onSuccess: (album: AlbumDetail) => {
      queryClient.setQueryData(queryKeys.album(album.id), album);
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin });
      toast(`${text.done}: ${album.title}`);
      onDone();
    },
  });
  const error = form.formState.errors.reason?.message;
  return (
    <form
      onSubmit={form.handleSubmit((v) => act.mutate(v))}
      noValidate
      className="flex flex-col gap-3"
    >
      <p className="text-sm">
        <strong>{target.title}</strong>. {text.help}
      </p>
      <FormAlert error={act.error} />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Reason
        <textarea
          rows={4}
          {...form.register('reason')}
          className="rounded-md border border-shelf-line bg-ink px-3 py-2 font-normal"
        />
        {error && <span className="text-danger">{error}</span>}
      </label>
      <Button type="submit" loading={act.isPending} className="bg-danger">
        {text.button}
      </Button>
    </form>
  );
}
