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
    return errorPage('Configuration error', 'SB_CLIENT_ID, SB_CLIENT_SECRET, or SB_REDIRECT_URI is not set in Netlify environment variables.');
  }

  if (!code) {
    console.error('[auth-callback] No code in query params');
    return errorPage('Missing authorization code', 'Storyblok did not return a code. Try the flow again.');
  }

  // Parse the PKCE cookie set during initiation.
  const cookies = parseCookies(event.headers?.cookie || '');
  console.log('[auth-callback] cookies present:', Object.keys(cookies));

  if (!cookies.sb_pkce) {
    console.error('[auth-callback] sb_pkce cookie missing');
    return errorPage(
      'Session expired',
      'The PKCE cookie (sb_pkce) was not found. This usually means the OAuth flow took longer than 10 minutes, or the browser blocked the cookie. Try again from the Tools tab.',
    );
  }

  let pkce = {};
  try {
    pkce = JSON.parse(decodeURIComponent(cookies.sb_pkce));
  } catch (err) {
    console.error('[auth-callback] Failed to parse sb_pkce:', err.message);
    return errorPage('Cookie parse error', `Could not read the PKCE cookie: ${err.message}`);
  }

  if (!pkce.state || pkce.state !== state) {
    console.error('[auth-callback] State mismatch', { expected: pkce.state, got: state });
    return errorPage('State mismatch', 'The OAuth state parameter did not match. Possible CSRF or stale session. Try again.');
  }

  // Exchange the authorization code for a token.
  console.log('[auth-callback] exchanging code, redirect_uri =', redirectUri);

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
    return errorPage('Network error', `Could not reach Storyblok's token endpoint: ${err.message}`);
  }

  const tokenBody = await tokenRes.text();
  console.log('[auth-callback] token endpoint status:', tokenRes.status, tokenBody.slice(0, 300));

  if (!tokenRes.ok) {
    console.error('[auth-callback] Token exchange failed:', tokenRes.status, tokenBody);
    return errorPage(
      `Token exchange failed (${tokenRes.status})`,
      `Storyblok returned an error. Check that SB_CLIENT_ID, SB_CLIENT_SECRET, and SB_REDIRECT_URI exactly match the plugin registration.\n\nStoryblok said: ${tokenBody}`,
    );
  }

  // Success — Storyblok's backend now records the plugin as authorized for this space.
  // Send the user back to the editor. The Tools panel should load normally next time.
  const resolvedSpaceId = space_id || pkce.spaceId || '';
  const editorUrl = resolvedSpaceId
    ? `https://app.storyblok.com/#/me/spaces/${resolvedSpaceId}`
    : 'https://app.storyblok.com';

  console.log('[auth-callback] success, redirecting to', editorUrl);

  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'text/html',
      'Set-Cookie': 'sb_pkce=; Path=/; Max-Age=0',
    },
    body: successPage(editorUrl),
  };
};

// ── helpers ──────────────────────────────────────────────────────────────────

function parseCookies(header) {
  if (!header) return {};
  return Object.fromEntries(
    header.split(';')
      .map((c) => c.trim().split('='))
      .filter(([k]) => k)
      .map(([k, ...v]) => [k.trim(), v.join('=').trim()])
  );
}

function errorPage(title, detail) {
  return {
    statusCode: 400,
    headers: { 'Content-Type': 'text/html' },
    body: `<!doctype html><html><head><meta charset="utf-8">
<title>Language Guard — Auth Error</title>
<style>body{font-family:system-ui,sans-serif;max-width:560px;margin:60px auto;padding:0 20px;color:#111}
h1{color:#c00;font-size:1.2rem}pre{background:#f5f5f5;padding:12px;border-radius:6px;white-space:pre-wrap;font-size:.85rem}</style>
</head><body>
<h1>⚠️ ${title}</h1>
<pre>${escHtml(detail)}</pre>
<p>Check the Netlify function logs for <code>[auth-callback]</code> entries.</p>
</body></html>`,
  };
}

function successPage(editorUrl) {
  return `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="refresh" content="2;url=${escHtml(editorUrl)}">
<title>Language Guard — Authorized</title>
<style>body{font-family:system-ui,sans-serif;max-width:480px;margin:80px auto;padding:0 20px;color:#111;text-align:center}
p{color:#555;margin-top:8px}</style>
</head><body>
<h2>✅ Authorized</h2>
<p>Returning to the Storyblok editor…</p>
<p><a href="${escHtml(editorUrl)}">Click here if you're not redirected automatically.</a></p>
</body></html>`;
}

function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
