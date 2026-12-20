import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { authApi } from '@/api/endpoints/auth';
import { Button } from '@/components/ui/button';
import { FormAlert } from '@/components/FormAlert';
import { TextField } from '@/components/FormField';
import { resetPasswordSchema, type ResetPasswordValues } from '@/lib/schemas';
import { useAuthStore } from '@/stores/auth';

/** Opened from the link in the reset email (E2): /reset-password?token=... */
export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const form = useForm<ResetPasswordValues>({ resolver: zodResolver(resetPasswordSchema) });
  const reset = useMutation({
    mutationFn: (v: ResetPasswordValues) => authApi.resetPassword({ token, password: v.password }),
    // The server logs out every session of the account, so this browser's session ends too.
    onSuccess: () => useAuthStore.getState().clear(),
  });

  if (!token) return <p>This link has no token. Open the link from the email again.</p>;

  return (
    <>
      <h1 className="mb-4 text-2xl font-bold tracking-tight">Choose a new password</h1>
      {reset.isSuccess ? (
        <div role="status">
          <p className="text-success">Your password was changed.</p>
          <Link to="/login" className="mt-4 inline-block underline">
            Log in with the new password
          </Link>
        </div>
      ) : (
        <form
          onSubmit={form.handleSubmit((v) => reset.mutate(v))}
          noValidate
          className="flex flex-col gap-4"
        >
          {/* 400 when the link is invalid, used or older than 1 hour. */}
          <FormAlert error={reset.error} />
          <TextField
            label="New password"
            type="password"
            autoComplete="new-password"
            hint="8-64 characters with upper and lower case, a digit and a symbol"
            error={form.formState.errors.password?.message}
            {...form.register('password')}
          />
          <Button type="submit" size="lg" className="w-full" loading={reset.isPending}>
            Change password
          </Button>
        </form>
      )}
    </>
  );
}
