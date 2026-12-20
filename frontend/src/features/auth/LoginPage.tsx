import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { authApi } from '@/api/endpoints/auth';
import { Button } from '@/components/ui/button';
import { FormAlert } from '@/components/FormAlert';
import { TextField } from '@/components/FormField';
import { safeNext } from '@/lib/safeNext';
import { loginSchema, type LoginValues } from '@/lib/schemas';
import { useAuthStore } from '@/stores/auth';

export function LoginPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const form = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });
  const login = useMutation({
    mutationFn: authApi.login,
    onSuccess: (session) => {
      useAuthStore.getState().setSession(session);
      navigate(safeNext(params.get('next')), { replace: true });
    },
  });
  const { errors } = form.formState;

  return (
    <>
      <h1 className="mb-4 text-2xl font-bold tracking-tight">Log in</h1>
      <form
        onSubmit={form.handleSubmit((v) => login.mutate(v))}
        noValidate
        className="flex flex-col gap-4"
      >
        {/* Server messages: wrong password (401), suspended (403), locked after 5 tries (429). */}
        <FormAlert error={login.error} />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...form.register('email')}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...form.register('password')}
        />
        <Button type="submit" size="lg" className="w-full" loading={login.isPending}>
          Log in
        </Button>
      </form>
      <div className="mt-4 flex justify-between text-sm">
        <Link
          to="/forgot-password"
          className="text-muted-foreground underline hover:text-foreground"
        >
          Forgot password?
        </Link>
        <Link to="/register" className="text-muted-foreground underline hover:text-foreground">
          Create an account
        </Link>
      </div>
    </>
  );
}
