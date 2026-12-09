export const handler = async (event) => {
  const { code, state, space_id } = event.queryStringParameters || {};
  const clientId = process.env.SB_CLIENT_ID;
  const clientSecret = process.env.SB_CLIENT_SECRET;
  const redirectUri = process.env.SB_REDIRECT_URI;

  console.log('[auth-callback] invoked', {
    hasCode: !!code,
    hasState: !!state,
    space_id,
    clientId: clientId ? `${clientId.slice(0, 6)}…` : 'MISSING',
    redirectUri: redirectUri || 'MISSING',
    cookieHeader: event.headers?.cookie ? 'present' : 'MISSING',
  });

  if (!clientId || !clientSecret || !redirectUri) {
    console.error('[auth-callback] Missing env vars');
    return { statusCode: 500, body: 'Missing required environment variables' };
  }

  if (!code) {
    console.error('[auth-callback] No code in query params');
    return { statusCode: 400, body: 'Missing authorization code' };
  }

  // Parse the PKCE cookie set during initiation.
  const cookies = parseCookies(event.headers?.cookie || '');
  console.log('[auth-callback] cookies present:', Object.keys(cookies));

  let pkce = {};
  try {
    pkce = JSON.parse(decodeURIComponent(cookies.sb_pkce || '{}'));
  } catch (err) {
    console.error('[auth-callback] Failed to parse sb_pkce cookie:', err.message);
    return { statusCode: 400, body: 'Invalid PKCE cookie' };
  }

  if (!pkce.state) {
    console.error('[auth-callback] sb_pkce cookie missing or empty');
    return { statusCode: 400, body: 'PKCE cookie missing — the OAuth flow may have timed out. Please try again.' };
  }

  if (pkce.state !== state) {
    console.error('[auth-callback] State mismatch', { expected: pkce.state, got: state });
    return { statusCode: 400, body: 'State mismatch — possible CSRF' };
  }

  // Exchange the authorization code for a token.
  console.log('[auth-callback] exchanging code for token…');
  let tokenRes;
  try {
    tokenRes = await fetch('https://api.storyblok.com/oauth/token', {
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
  } catch (err) {
    console.error('[auth-callback] Token fetch threw:', err.message);
    return { statusCode: 500, body: `Token request failed: ${err.message}` };
  }

  const tokenBody = await tokenRes.text();
  console.log('[auth-callback] token endpoint status:', tokenRes.status, tokenBody.slice(0, 200));

  if (!tokenRes.ok) {
    console.error('[auth-callback] Token exchange failed:', tokenRes.status, tokenBody);
    return { statusCode: 400, body: `Token exchange failed (${tokenRes.status}): ${tokenBody}` };
  }

  // Token exchange succeeded — Storyblok's backend now records the plugin as authorized
  // for this space. Redirect back to the Storyblok editor so the tool loads in the sidebar
  // without init_oauth=true.
  const resolvedSpaceId = space_id || pkce.spaceId || '';
  const editorUrl = resolvedSpaceId
    ? `https://app.storyblok.com/#/me/spaces/${resolvedSpaceId}`
    : 'https://app.storyblok.com';

  console.log('[auth-callback] success, redirecting to editor:', editorUrl);

  return {
    statusCode: 302,
    headers: {
      Location: editorUrl,
      'Set-Cookie': 'sb_pkce=; Path=/; Max-Age=0',
    },
    body: '',
  };
};

function parseCookies(header) {
  if (!header) return {};
  return Object.fromEntries(
    header.split(';')
      .map((c) => c.trim().split('='))
      .filter(([k]) => k)
      .map(([k, ...v]) => [k.trim(), v.join('=').trim()])
  );
}
