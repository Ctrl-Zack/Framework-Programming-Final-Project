import { GlassSwitch } from '@/components/glass/GlassSwitch';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ImageUp } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { authApi } from '@/api/endpoints/auth';
import { meApi } from '@/api/endpoints/me';
import type { Me } from '@/api/types';
import { Button } from '@/components/Button';
import { Avatar } from '@/components/Cards';
import { Dialog } from '@/components/Dialog';
import { FilePicker, ProgressBar } from '@/components/FilePicker';
import { FormAlert } from '@/components/FormAlert';
import { TextField } from '@/components/TextField';
import { artistNameSchema, profileSchema, type ProfileValues } from '@/lib/schemas';
import { AVATAR_MAX_BYTES, IMAGE_TYPES } from '@/lib/uploadLimits';
import { useAuthStore } from '@/stores/auth';
import { useLite, useLiteStore } from '@/stores/lite';
import { toast } from '@/stores/ui';

/** Account settings (US-12). Each section saves on its own; Display (Lite mode) is stored in this browser. */
export function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  if (!user) return null; // RequireAuth renders this page only with a user
  return (
    <div className="flex max-w-2xl flex-col gap-10">
      <h1 className="text-3xl">Settings</h1>
      {!user.emailVerified && <VerifyNotice />}
      <ProfileSection user={user} />
      {/* Display before Email, so Lite mode is not lost at the bottom (audit F12). */}
      <DisplaySection />
      <EmailPrefsSection user={user} />
      {user.role === 'LISTENER' && <BecomeArtistSection />}
      <DangerSection />
    </div>
  );
}

/**
 * Lite mode switch (ADR-064). Applies at once, no reload; saved in this browser only. Without
 * WebGL, or after 3D failed in this visit, Lite mode is forced and the switch is disabled.
 */
function DisplaySection() {
  const lite = useLite();
  const { webgl, failed, choice, reducedMotion, setChoice } = useLiteStore();
  const forced = !webgl || failed;
  let note = '2D cassette pictures instead of 3D tapes. Every feature works the same.';
  if (!webgl) note = 'This browser cannot show 3D, so Lite mode is always on.';
  else if (failed) note = '3D stopped working in this visit, so Lite mode is on until you reload.';
  else if (choice === null && reducedMotion)
    note = 'On because your system asks for reduced motion. You can turn it off.';
  return (
    <Section title="Display">
      {/* A switch: it applies at once (ADR-081). The note is read with it. */}
      <GlassSwitch
        label="Lite mode"
        hint={note}
        checked={lite}
        disabled={forced}
        onChange={setChoice}
      />
    </Section>
  );
}

/** Every successful save returns the new `Me`; keep the session's copy in step. */
const saveUser = (me: Me) => useAuthStore.getState().setUser(me);

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-4">
      <h2 className="border-b border-shelf-line pb-2 text-xl">{title}</h2>
      {children}
    </section>
  );
}

function VerifyNotice() {
  const resend = useMutation({ mutationFn: authApi.resendVerification });
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border border-accent/40 bg-accent/10 p-3 text-sm">
      <p className="flex-1">
        Your email is not verified yet. Verify it to make mixtapes public or submit releases.
      </p>
      {resend.isSuccess ? (
        <span className="text-muted">Sent. Check your inbox.</span>
      ) : (
        <Button variant="ghost" onClick={() => resend.mutate()} loading={resend.isPending}>
          Resend email
        </Button>
      )}
      {/* 429 when asked again too soon: the API's message explains the wait. */}
      <FormAlert error={resend.error} />
    </div>
  );
}

function ProfileSection({ user }: { user: Me }) {
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { displayName: user.displayName, bio: user.bio ?? '' },
  });
  const save = useMutation({
    mutationFn: meApi.update,
    onSuccess: (me) => {
      saveUser(me);
      form.reset({ displayName: me.displayName, bio: me.bio ?? '' });
      toast('Profile saved');
    },
  });
  const { errors, isDirty } = form.formState;
  return (
    <Section title="Profile">
      <AvatarUpload user={user} />
      <form
        onSubmit={form.handleSubmit((v) => save.mutate(v))}
        noValidate
        className="flex flex-col gap-4"
      >
        <FormAlert error={save.error} />
        <dl className="flex flex-wrap gap-x-8 gap-y-1 text-sm text-muted">
          <div>
            <dt className="inline">Username </dt>
            <dd className="inline font-semibold text-paper">@{user.username}</dd>
          </div>
          <div>
            <dt className="inline">Email </dt>
            <dd className="inline font-semibold text-paper">{user.email}</dd>
          </div>
        </dl>
        <TextField
          label="Display name"
          error={errors.displayName?.message}
          {...form.register('displayName')}
        />
        <label className="flex flex-col gap-1 text-sm font-medium">
          Bio
          <textarea
            rows={3}
            {...form.register('bio')}
            className="rounded-xl border border-paper/12 bg-ink/70 px-3 py-2 font-normal"
          />
          {errors.bio && <span className="text-danger">{errors.bio.message}</span>}
        </label>
        <Button type="submit" loading={save.isPending} disabled={!isDirty} className="self-start">
          Save profile
        </Button>
      </form>
    </Section>
  );
}

function AvatarUpload({ user }: { user: Me }) {
  const [progress, setProgress] = useState<number | null>(null);
  const upload = useMutation({
    mutationFn: (file: File) => meApi.uploadAvatar(file, setProgress),
    onSuccess: (me) => {
      saveUser(me);
      toast('Avatar updated');
    },
    onError: (err) => toast(`Avatar upload failed: ${err.message}`, 'error'),
    onSettled: () => setProgress(null),
  });
  return (
    <div className="flex items-center gap-4">
      <Avatar name={user.displayName} url={user.avatarUrl} className="size-20 text-2xl" />
      {progress !== null ? (
        <div className="w-48">
          <ProgressBar value={progress} label="Avatar upload" />
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <FilePicker
            label={
              <>
                <ImageUp size={16} /> Change avatar
              </>
            }
            accept={IMAGE_TYPES}
            maxBytes={AVATAR_MAX_BYTES}
            onFiles={([f]) => upload.mutate(f!)}
          />
          <span className="text-xs text-muted">JPEG, PNG or WebP, up to 2 MB.</span>
        </div>
      )}
    </div>
  );
}

/** Email preferences save as soon as a switch changes. */
function EmailPrefsSection({ user }: { user: Me }) {
  const save = useMutation({
    mutationFn: (prefs: Partial<Me['emailPrefs']>) => meApi.update({ emailPrefs: prefs }),
    onSuccess: (me) => {
      saveUser(me);
      toast('Email preferences saved');
    },
  });
  // Switches: each one saves at once (ADR-081).
  const box = (key: keyof Me['emailPrefs'], label: string) => (
    <GlassSwitch
      label={label}
      checked={user.emailPrefs[key]}
      disabled={save.isPending}
      onChange={(on) => save.mutate({ [key]: on })}
    />
  );
  return (
    <Section title="Email">
      <FormAlert error={save.error} />
      {box('newReleases', 'New releases from artists I follow')}
      {/* The weekly report is about one's own releases, so only artists see it (audit F12). */}
      {user.artist && box('weeklyReport', 'Weekly report on my releases')}
    </Section>
  );
}

/** A listener becomes an artist (409 when already one, or the name is taken). Releases need a verified email later. */
function BecomeArtistSection() {
  const navigate = useNavigate();
  const form = useForm<{ artistName: string }>({
    resolver: zodResolver(artistNameSchema),
    defaultValues: { artistName: '' },
  });
  const become = useMutation({
    mutationFn: (v: { artistName: string }) => meApi.becomeArtist(v.artistName),
    onSuccess: (me) => {
      // The role is read from the database on each request, so the current token works for the studio.
      saveUser(me);
      toast(`Welcome, ${me.artist?.artistName}. Your studio is ready.`);
      navigate('/studio');
    },
  });
  return (
    <Section title="Become an artist">
      <p className="text-sm text-muted">
        Upload your own tracks and albums. Your artist name is public and becomes your page address.
      </p>
      <form
        onSubmit={form.handleSubmit((v) => become.mutate(v))}
        noValidate
        className="flex flex-col gap-3"
      >
        <FormAlert error={become.error} />
        <TextField
          label="Artist name"
          error={form.formState.errors.artistName?.message}
          {...form.register('artistName')}
        />
        <Button type="submit" loading={become.isPending} className="self-start">
          Become an artist
        </Button>
      </form>
    </Section>
  );
}

function DangerSection() {
  const [open, setOpen] = useState(false);
  return (
    <Section title="Delete account">
      <p className="text-sm text-muted">
        Deletes your account, mixtapes, likes and history. Artists also lose their tracks and
        albums. This cannot be undone.
      </p>
      <Button variant="danger" onClick={() => setOpen(true)} className="self-start">
        Delete my account
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Delete account">
        <DeleteAccountForm />
      </Dialog>
    </Section>
  );
}

function DeleteAccountForm() {
  const [password, setPassword] = useState('');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: () => meApi.deleteAccount(password),
    onSuccess: async () => {
      // Same order as logout: leave the guarded page, then forget the session.
      await navigate('/', { replace: true, flushSync: true });
      useAuthStore.getState().clear();
      queryClient.clear();
      toast('Your account was deleted.');
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (password) remove.mutate();
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <p>Enter your password to confirm.</p>
      {/* A wrong password is a 403 with "Wrong password". */}
      <FormAlert error={remove.error} />
      <TextField
        label="Password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <Button type="submit" loading={remove.isPending} variant="danger">
        Delete forever
      </Button>
    </form>
  );
}
