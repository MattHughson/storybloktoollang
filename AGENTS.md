# Language Guard — Agent Guide

A Storyblok **Tool plugin** that warns editors when the Visual Editor language dropdown doesn't match the folder a story lives in. Ancestry uses folder-based i18n, so an editor on "Default" opening a story inside `fr-ca/` would silently edit the wrong translation without this.

Deployed at: https://toollang.netlify.app  
Registered slug: `toollang`

---

## How it works

```
Visual Editor (app.storyblok.com)
  └─ Tools sidebar iframe → toollang.netlify.app
       1. postMessage getContext  →  get story + current language
       2. look up story's full_slug against FOLDER_ENTRIES (static config)
       3. compare expected vs current language
       4. show OK / warning + Reopen button
```

The folder → language map is **static config** in `src/config.js` — no Storyblok datasource, no API fetch. If Ancestry adds a locale, add one line there and redeploy.

---

## Project layout

```
src/
  main.jsx          Entry point. Detects init_oauth=true and redirects to OAuth before rendering.
  App.jsx           UI: loading → ok → mismatch → missing-slug states.
  bridge.js         postMessage helpers: requestContext, onContext, syncHeight.
                    Reads the plugin slug from the URL (?slug=toollang) so it never needs hardcoding.
  config.js         FOLDER_ENTRIES — the 36 Ancestry locale folders as [{ name, value }].
  languages.js      expectedLanguage() (longest-prefix match), status(), languageLabel().
  navigate.js       editorUrl() builds the ?lang= URL; reopen() tries _top → new-tab → copy.

netlify/
  functions/
    auth-init.js    /api/connect/storyblok — starts PKCE OAuth flow, sets sb_pkce cookie.
    auth-callback.js  /api/connect/storyblok/callback — exchanges code for token, redirects to app.

netlify.toml        Build config + redirect rules for OAuth paths + CSP header.
```

---

## Build & dev

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # output → dist/
```

The Netlify Functions (`netlify/functions/`) run server-side and are not part of the Vite build. Test them locally with `netlify dev` (requires Netlify CLI).

---

## Environment variables

### Netlify (server-side, never VITE_ prefixed)

| Variable | Purpose |
|---|---|
| `SB_CLIENT_ID` | OAuth client identifier from plugin registration |
| `SB_CLIENT_SECRET` | OAuth client secret — never expose to the browser |
| `SB_REDIRECT_URI` | `https://toollang.netlify.app/api/connect/storyblok/callback` |
| `SB_APP_URL` | `https://toollang.netlify.app` |

### Vite (bundled into client JS — keep non-secret)

| Variable | Purpose |
|---|---|
| `VITE_SPACE_ID` | Ancestry's Storyblok space ID. Used to build Reopen URLs. Falls back to `?spaceId=` URL param set after OAuth. |

---

## OAuth flow

Storyblok loads the plugin URL with `?init_oauth=true` on first use. `main.jsx` detects this and redirects to `/api/connect/storyblok`, which starts the PKCE flow. After the admin approves once in Storyblok's consent screen, subsequent loads skip OAuth and go straight to the app.

The token from the exchange is **not stored or used** — the plugin is read-only via postMessage and doesn't call the Management API. The OAuth flow is completed only to satisfy the registration requirement and unblock the consent screen.

---

## Storyblok registration

- **Plugin type:** Tool
- **Slug:** `toollang`
- **Production URL:** `https://toollang.netlify.app`
- **Redirect URI:** `https://toollang.netlify.app/api/connect/storyblok/callback`

The slug in the registration must match what Storyblok passes in `?slug=` — `bridge.js` reads it from the URL dynamically, so no code change is needed if the slug changes.

---

## Matching logic

`expectedLanguage(fullSlug, entries)` in `src/languages.js`:
- Finds all entries where `fullSlug === entry.name` or `fullSlug.startsWith(entry.name + '/')`
- Takes the longest match (most specific folder wins)
- Falls back to the `*` entry if nothing matches (root-level stories → default language)
- `default` maps to `""` (how Storyblok surfaces the default language in the editor context)

---

## Known limits & open questions

- The plugin only shows when an editor opens the Tools tab — it's not always visible.
- Whether the editor pushes new context when the language dropdown changes is unconfirmed (test T4). Until it does, editors use Re-check or the tool refreshes on window focus.
- Whether `get-context` includes `spaceId` directly is unconfirmed (test T8). If it does, `VITE_SPACE_ID` becomes optional.
- `window.open(url, '_top')` from inside the sidebar iframe may be blocked by the browser sandbox (test T3). The copy-link fallback handles this automatically.
