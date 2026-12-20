import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, Link2, RefreshCw, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { blendsApi } from '@/api/endpoints/blends';
import { queryKeys } from '@/api/queryKeys';
import { FormAlert } from '@/components/FormAlert';
import { TextField } from '@/components/FormField';
import { Modal } from '@/components/Modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/lib/toast';

type Props = {
  blendId: string;
  open: boolean;
  onClose: () => void;
};

export function InviteBlendDialog({ blendId, open, onClose }: Props) {
  const [username, setUsername] = useState('');
  const [link, setLink] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const makeLink = useMutation({
    mutationFn: (revokePrevious: boolean) => blendsApi.createInvite(blendId, { revokePrevious }),
    onSuccess: (res) => {
      if (res.kind === 'link') {
        setLink(`${window.location.origin}/blend/join/${res.code}`);
        toast('Invite link ready');
      }
    },
  });

  const inviteUser = useMutation({
    mutationFn: () => blendsApi.createInvite(blendId, { username: username.trim() }),
    onSuccess: (res) => {
      if (res.kind === 'user') {
        setUsername('');
        void queryClient.invalidateQueries({ queryKey: queryKeys.blend(blendId) });
        toast(`Invited @${res.username}`);
      }
    },
  });

  const handleClose = () => {
    makeLink.reset();
    inviteUser.reset();
    onClose();
  };

  const copyLink = async () => {
    if (!link) return;
    try {
      await navigator.clipboard?.writeText(link);
      toast('Invite link copied');
    } catch {
      toast('Copy the invite link from the field below', 'error');
    }
  };

  const submitUser = (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim()) return;
    inviteUser.mutate();
  };

  return (
    <Modal open={open} onClose={handleClose} title="Invite friends">
      <Tabs defaultValue="link" className="gap-4">
        <TabsList>
          <TabsTrigger value="link">Invite link</TabsTrigger>
          <TabsTrigger value="username">By username</TabsTrigger>
        </TabsList>

        <TabsContent value="link" className="flex flex-col gap-3">
          <FormAlert error={makeLink.error} />
          <p className="text-sm text-muted-foreground">
            Anyone logged into Ritmo with this link can join until it expires in 7 days.
          </p>
          {link ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  aria-label="Invite link"
                  value={link}
                  className="font-mono text-xs"
                />
                <Button type="button" variant="secondary" onClick={() => void copyLink()}>
                  <Copy className="size-4" />
                  Copy link
                </Button>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="self-start"
                loading={makeLink.isPending}
                onClick={() => makeLink.mutate(true)}
              >
                <RefreshCw className="size-4" />
                Regenerate link
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              className="self-start"
              loading={makeLink.isPending}
              onClick={() => makeLink.mutate(false)}
            >
              <Link2 className="size-4" />
              Generate invite link
            </Button>
          )}
        </TabsContent>

        <TabsContent value="username">
          <form onSubmit={submitUser} className="flex flex-col gap-3">
            <FormAlert error={inviteUser.error} />
            <TextField
              label="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="pitakaset"
              required
            />
            <Button type="submit" loading={inviteUser.isPending} className="self-end">
              <UserPlus className="size-4" />
              Send invite
            </Button>
          </form>
        </TabsContent>
      </Tabs>
    </Modal>
  );
}
