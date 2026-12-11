export const authProviders = ['google', 'linkedin_oidc'] as const;
export type AuthProvider = (typeof authProviders)[number];
