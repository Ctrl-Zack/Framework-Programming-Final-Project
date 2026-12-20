import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { MailCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { authApi } from '@/api/endpoints/auth';
import { Button } from '@/components/ui/button';
import { FormAlert } from '@/components/FormAlert';
import { TextField } from '@/components/FormField';
import { registerSchema, type RegisterValues } from '@/lib/schemas';

export function RegisterPage() {
  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { artistName: '' },
  });
  const register = useMutation({
    // An empty artist name is left out, so the account is a listener (ARCHITECTURE 7.1).
    mutationFn: ({ artistName, ...rest }: RegisterValues) =>
      authApi.register(artistName ? { ...rest, artistName } : rest),
  });
  const { errors } = form.formState;

  // Registration does not log in: the user verifies the email first, then logs in (ADR-049).
  if (register.isSuccess) return <CheckEmail email={register.data.user.email} />;

  return (
    <>
      <h1 className="mb-4 text-2xl font-bold tracking-tight">Create an account</h1>
      <form
        onSubmit={form.handleSubmit((v) => register.mutate(v))}
        noValidate
        className="flex flex-col gap-4"
      >
        {/* Server messages, for example "Email already registered" (409). */}
        <FormAlert error={register.error} />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...form.register('email')}
        />
        <TextField
          label="Username"
          autoComplete="username"
          hint="3-20 letters, digits or underscores"
          error={errors.username?.message}
          {...form.register('username')}
        />
        <TextField
          label="Display name"
          autoComplete="nickname"
          error={errors.displayName?.message}
          {...form.register('displayName')}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="8-64 characters with upper and lower case, a digit and a symbol"
          error={errors.password?.message}
          {...form.register('password')}
        />
        <TextField
          label="Artist name (optional)"
          hint="Fill this in to sign up as an artist and publish music"
          error={errors.artistName?.message}
          {...form.register('artistName')}
        />
        <Button type="submit" size="lg" className="w-full" loading={register.isPending}>
          Sign up
        </Button>
      </form>
      <p className="mt-4 text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link to="/login" className="underline hover:text-foreground">
          Log in
        </Link>
      </p>
    </>
  );
}

function CheckEmail({ email }: { email: string }) {
  return (
    <div className="text-center" role="status">
      <MailCheck size={40} className="mx-auto mb-3 text-primary" aria-hidden />
      <h1 className="mb-2 text-2xl font-bold tracking-tight">Check your email</h1>
      <p className="text-muted-foreground">
        We sent a verification link to <strong className="text-foreground">{email}</strong>. Open it
        to verify your account, then log in.
      </p>
      <Link
        to="/login"
        className="mt-6 inline-block rounded-md bg-primary px-4 py-2 font-semibold text-background"
      >
        Go to log in
      </Link>
    </div>
  );
}
