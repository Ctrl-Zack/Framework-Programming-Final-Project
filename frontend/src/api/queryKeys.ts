// Query key factory: every TanStack Query key is built here, so invalidation uses the same keys.
export const queryKeys = {
  me: ['me'] as const,
  verifyEmail: (token: string) => ['verify-email', token] as const,
};
