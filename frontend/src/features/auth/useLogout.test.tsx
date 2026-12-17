import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it, vi } from 'vitest';
import { authApi } from '@/api/endpoints/auth';
import type { Me } from '@/api/types';
import { RequireAuth } from '@/components/RequireAuth';
import { useAuthStore } from '@/stores/auth';
import { useLogout } from './useLogout';

function LogoutButton() {
  const logout = useLogout();
  return <button onClick={logout}>Log out</button>;
}

describe('useLogout', () => {
  it('logging out on a guarded page goes home, not to /login', async () => {
    vi.spyOn(authApi, 'logout').mockResolvedValue(undefined);
    useAuthStore.setState({ status: 'authenticated', accessToken: 't', user: { id: 'u' } as Me });
    const router = createMemoryRouter(
      [
        { path: '/', element: <h1>Home</h1> },
        { path: '/login', element: <h1>Login</h1> },
        {
          path: '/library',
          element: (
            <RequireAuth>
              <LogoutButton />
            </RequireAuth>
          ),
        },
      ],
      { initialEntries: ['/library'] },
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('heading', { name: 'Home' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(authApi.logout).toHaveBeenCalledOnce();
    expect(useAuthStore.getState()).toMatchObject({ status: 'anonymous', accessToken: null });
  });
});
