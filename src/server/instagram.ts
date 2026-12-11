const graphBase = 'https://graph.facebook.com/v27.0';

type InstagramIdentity = { id: string; username: string };
type InstagramVerification =
  | { identity: InstagramIdentity }
  | { error: 'instagram-erro' | 'instagram-sem-contas' | 'instagram-varias-contas' };

export function configureInstagram(appUrl: URL) {
  const clientId = process.env.META_APP_ID?.trim();
  const clientSecret = process.env.META_APP_SECRET?.trim();
  const configId = process.env.META_INSTAGRAM_CONFIG_ID?.trim();
  if (!clientId || !clientSecret || !configId || appUrl.protocol !== 'https:') return null;

  const redirectUri = new URL('/api/auth/instagram/callback', appUrl).href;
  return {
    authorize(state: string) {
      const url = new URL('https://www.facebook.com/dialog/oauth');
      url.search = new URLSearchParams({
        client_id: clientId, config_id: configId, redirect_uri: redirectUri,
        response_type: 'code', prompt: 'login', state,
      }).toString();
      return url.href;
    },
    async identify(code: string): Promise<InstagramVerification> {
      const tokenUrl = new URL(`${graphBase}/oauth/access_token`);
      tokenUrl.search = new URLSearchParams({ client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, code }).toString();
      const options = { signal: AbortSignal.timeout(8000), redirect: 'error' as const };
      const tokenResponse = await fetch(tokenUrl, options);
      if (!tokenResponse.ok) return { error: 'instagram-erro' };
      const token = await tokenResponse.json();
      if (typeof token?.access_token !== 'string' || !token.access_token) return { error: 'instagram-erro' };

      // /me is the portfolio's system user. The account selected by the participant is on this edge.
      const response = await fetch(`${graphBase}/me/assigned_instagram_accounts?fields=id,username&limit=2`, {
        ...options, headers: { Authorization: `Bearer ${token.access_token}` },
      });
      if (!response.ok) return { error: 'instagram-erro' };
      const data = await response.json();
      if (!Array.isArray(data?.data)) return { error: 'instagram-erro' };
      if (data.data.length > 1 || data.paging?.next) return { error: 'instagram-varias-contas' };
      if (data.data.length === 0) return { error: 'instagram-sem-contas' };

      const profile = data.data[0];
      const id = typeof profile?.id === 'string' || Number.isSafeInteger(profile?.id) ? String(profile.id) : '';
      const username = typeof profile?.username === 'string' ? profile.username.toLowerCase() : '';
      if (!/^[1-9]\d{0,29}$/.test(id) || !/^[a-z0-9._]{1,30}$/.test(username)) return { error: 'instagram-erro' };
      return { identity: { id, username } };
    },
  };
}
