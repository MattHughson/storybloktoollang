export const handler = async (event) => {
  const { code, state, space_id } = event.queryStringParameters || {};
  const clientId = process.env.SB_CLIENT_ID;
  const clientSecret = process.env.SB_CLIENT_SECRET;
  const redirectUri = process.env.SB_REDIRECT_URI;
  const appUrl = process.env.SB_APP_URL;

  if (!clientId || !clientSecret || !redirectUri || !appUrl) {
    return { statusCode: 500, body: 'Missing required environment variables' };
  }

  // Parse the PKCE cookie set during initiation
  const cookies = parseCookies(event.headers?.cookie || '');
  let pkce = {};
  try {
    pkce = JSON.parse(decodeURIComponent(cookies.sb_pkce || '{}'));
  } catch {
    return { statusCode: 400, body: 'Invalid PKCE cookie' };
  }

  if (!pkce.state || pkce.state !== state) {
    return { statusCode: 400, body: 'State mismatch — possible CSRF' };
  }

  // Exchange the authorization code for a token
  const tokenRes = await fetch('https://api.storyblok.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      code_verifier: pkce.codeVerifier,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
    }),
  });

  if (!tokenRes.ok) {
    const body = await tokenRes.text();
    return { statusCode: 400, body: `Token exchange failed: ${body}` };
  }

  // Token acquired. We don't need it for read-only postMessage use,
  // but completing the exchange is what unblocks the consent screen.
  const redirectTo = `${appUrl}?spaceId=${encodeURIComponent(space_id || '')}`;

  return {
    statusCode: 302,
    headers: {
      Location: redirectTo,
      'Set-Cookie': 'sb_pkce=; Path=/; Max-Age=0',
    },
    body: '',
  };
};

function parseCookies(header) {
  return Object.fromEntries(
    header.split(';')
      .map((c) => c.trim().split('='))
      .filter(([k]) => k)
      .map(([k, ...v]) => [k.trim(), v.join('=').trim()])
  );
}
