import crypto from 'crypto';

export const handler = async (event) => {
  const clientId = process.env.SB_CLIENT_ID;
  const redirectUri = process.env.SB_REDIRECT_URI;

  console.log('[auth-init] invoked', {
    clientId: clientId ? `${clientId.slice(0, 6)}…` : 'MISSING',
    redirectUri: redirectUri || 'MISSING',
    query: event.queryStringParameters,
  });

  if (!clientId || !redirectUri) {
    console.error('[auth-init] Missing env vars');
    return { statusCode: 500, body: 'SB_CLIENT_ID or SB_REDIRECT_URI not configured' };
  }

  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  const state = crypto.randomBytes(16).toString('hex');

  // Carry space_id and user_id through so the callback can redirect back to the right space.
  const spaceId = event.queryStringParameters?.space_id || '';
  const userId = event.queryStringParameters?.user_id || '';

  const authUrl = new URL('https://app.storyblok.com/oauth/tool_redirect');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('scope', 'read_content');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');

  const pkcePayload = encodeURIComponent(JSON.stringify({ codeVerifier, state, spaceId, userId }));

  console.log('[auth-init] redirecting to Storyblok OAuth', authUrl.toString());

  return {
    statusCode: 302,
    headers: {
      Location: authUrl.toString(),
      'Set-Cookie': `sb_pkce=${pkcePayload}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
    },
    body: '',
  };
};
