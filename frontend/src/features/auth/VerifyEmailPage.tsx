import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { authApi } from '@/api/endpoints/auth';
import { queryKeys } from '@/api/queryKeys';
import { FormAlert } from '@/components/FormAlert';
import { useAuthStore } from '@/stores/auth';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const loggedIn = useAuthStore((s) => s.user !== null);
  const verify = useQuery({
    queryKey: queryKeys.verifyEmail(token),
    enabled: token !== '',
    retry: false,
    staleTime: Infinity,
    queryFn: async () => {
      const result = await authApi.verifyEmail(token);
      if (useAuthStore.getState().status === 'authenticated') {
        useAuthStore.getState().setUser(await authApi.me());
      }
      return result;
    },
  });

  return (
    <>
      <h1 className="mb-4 text-2xl font-bold tracking-tight">Verify email</h1>
      {!token && <p>This link has no token. Open the link from the email again.</p>}
      {verify.isPending && token && <p role="status">Verifying…</p>}
      {verify.isError && <FormAlert error={verify.error} />}
      {verify.isSuccess && (
        <p role="status" className="text-success">
          Your email is verified.
        </p>
      )}
      <Link to={loggedIn ? '/' : '/login'} className="mt-6 inline-block underline">
        {loggedIn ? 'Go to Ritmo' : 'Log in'}
      </Link>
    </>
  );
}
