import crypto from 'crypto';

export const handler = async () => {
  const clientId = process.env.SB_CLIENT_ID;
  const redirectUri = process.env.SB_REDIRECT_URI;

  if (!clientId || !redirectUri) {
    return { statusCode: 500, body: 'SB_CLIENT_ID or SB_REDIRECT_URI not configured' };
  }

  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  const state = crypto.randomBytes(16).toString('hex');

  const authUrl = new URL('https://app.storyblok.com/oauth/tool_redirect');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('scope', 'read_content');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');

  const pkce = encodeURIComponent(JSON.stringify({ codeVerifier, state }));

  return {
    statusCode: 302,
    headers: {
      Location: authUrl.toString(),
      'Set-Cookie': `sb_pkce=${pkce}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
    },
    body: '',
  };
};
