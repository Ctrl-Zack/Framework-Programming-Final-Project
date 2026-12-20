import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { blendsApi } from '@/api/endpoints/blends';
import { queryKeys } from '@/api/queryKeys';
import type { CreateBlendResult } from '@/api/types';
import { FormAlert } from '@/components/FormAlert';
import { TextField } from '@/components/FormField';
import { Modal } from '@/components/Modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/lib/toast';

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated?: (result: CreateBlendResult) => void;
};

export function CreateBlendDialog({ open, onClose, onCreated }: Props) {
  const [title, setTitle] = useState('');
  const [inviteUsername, setInviteUsername] = useState('');
  const [created, setCreated] = useState<CreateBlendResult | null>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const reset = () => {
    setTitle('');
    setInviteUsername('');
    setCreated(null);
    create.reset();
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const create = useMutation({
    mutationFn: () =>
      blendsApi.create({
        ...(title.trim() ? { title: title.trim() } : {}),
        ...(inviteUsername.trim() ? { inviteUsername: inviteUsername.trim() } : {}),
        createLink: true,
      }),
    onSuccess: (result) => {
      setCreated(result);
      void queryClient.invalidateQueries({ queryKey: queryKeys.myBlends });
      onCreated?.(result);
      toast('Blend created');
    },
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  const inviteUrl = created?.invite
    ? `${window.location.origin}/blend/join/${created.invite.code}`
    : null;

  const copyLink = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard?.writeText(inviteUrl);
      toast('Invite link copied');
    } catch {
      toast('Copy the invite link from the field below', 'error');
    }
  };

  return (
    <Modal open={open} onClose={handleClose} title={created ? 'Blend ready to share' : 'New Blend'}>
      {created ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Share this link with a friend (up to 10 members). Your Blend activates as soon as two
            people join.
          </p>
          {inviteUrl && (
            <div className="flex items-center gap-2">
              <Input
                readOnly
                aria-label="Invite link"
                value={inviteUrl}
                className="font-mono text-xs"
              />
              <Button type="button" variant="secondary" onClick={() => void copyLink()}>
                <Copy className="size-4" />
                Copy link
              </Button>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={handleClose}>
              Done
            </Button>
            <Button
              type="button"
              onClick={() => {
                const id = created.blend.id;
                handleClose();
                navigate(`/blend/${id}`);
              }}
            >
              Open Blend
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <FormAlert error={create.error} />
          <p className="text-sm text-muted-foreground">
            Match your listening taste with friends in a private playlist that refreshes daily.
          </p>
          <TextField
            label="Title (optional)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Weekend Drive"
            maxLength={100}
          />
          <TextField
            label="Invite username (optional)"
            value={inviteUsername}
            onChange={(e) => setInviteUsername(e.target.value)}
            placeholder="pitakaset"
            hint="We also generate a shareable link you can copy."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" loading={create.isPending}>
              <Sparkles className="size-4" />
              Create Blend
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
