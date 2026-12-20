import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { authApi } from '@/api/endpoints/auth';
import { Button } from '@/components/ui/button';
import { FormAlert } from '@/components/FormAlert';
import { TextField } from '@/components/FormField';
import { forgotPasswordSchema, type ForgotPasswordValues } from '@/lib/schemas';

export function ForgotPasswordPage() {
  const form = useForm<ForgotPasswordValues>({ resolver: zodResolver(forgotPasswordSchema) });
  const forgot = useMutation({
    mutationFn: (v: ForgotPasswordValues) => authApi.forgotPassword(v.email),
  });

  return (
    <>
      <h1 className="mb-4 text-2xl font-bold tracking-tight">Forgot password</h1>
      {forgot.isSuccess ? (
        // The API answers 202 whether or not the account exists, so the message cannot say which.
        <p role="status">
          If an account exists for that email, we sent a link to reset the password. It is valid for
          1 hour.
        </p>
      ) : (
        <form
          onSubmit={form.handleSubmit((v) => forgot.mutate(v))}
          noValidate
          className="flex flex-col gap-4"
        >
          <FormAlert error={forgot.error} />
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            error={form.formState.errors.email?.message}
            {...form.register('email')}
          />
          <Button type="submit" size="lg" className="w-full" loading={forgot.isPending}>
            Send reset link
          </Button>
        </form>
      )}
      <Link
        to="/login"
        className="mt-4 inline-block text-sm text-muted-foreground underline hover:text-foreground"
      >
        Back to log in
      </Link>
    </>
  );
}
