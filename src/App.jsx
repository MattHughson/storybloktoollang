import { useEffect, useState } from 'react';
import { requestContext, onContext, syncHeight } from './bridge.js';
import { FOLDER_ENTRIES } from './config.js';
import { expectedLanguage, status, languageLabel } from './languages.js';
import { editorUrl, reopen } from './navigate.js';

// Space ID: env var (build-time) → URL param from Storyblok (snake_case) → editor context
const SPACE_ID =
  import.meta.env.VITE_SPACE_ID ||
  new URLSearchParams(window.location.search).get('space_id') ||
  '';

// --- small inline styles (no build-time CSS dependency) ---
const s = {
  wrap: {
    padding: '10px 12px',
    lineHeight: 1.5,
    color: '#1b243f',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  label: { fontWeight: 600 },
  muted: { color: '#6b7280', fontSize: 12 },
  btn: (variant) => ({
    display: 'inline-block',
    padding: '5px 10px',
    borderRadius: 4,
    border: 'none',
    cursor: 'pointer',
    fontSize: 12,
    fontWeight: 600,
    background: variant === 'primary' ? '#00b3b0' : '#e5e7eb',
    color: variant === 'primary' ? '#fff' : '#374151',
    marginRight: 6,
    marginTop: 4,
  }),
  code: {
    display: 'block',
    marginTop: 6,
    padding: '4px 6px',
    background: '#f3f4f6',
    borderRadius: 4,
    fontSize: 11,
    wordBreak: 'break-all',
    userSelect: 'all',
  },
  warn: {
    background: '#fffbeb',
    border: '1px solid #f59e0b',
    borderRadius: 6,
    padding: '8px 10px',
    marginBottom: 6,
  },
  ok: {
    background: '#f0fdf4',
    border: '1px solid #4ade80',
    borderRadius: 6,
    padding: '8px 10px',
    marginBottom: 6,
  },
};

const IS_FRAMED = window !== window.parent;

export default function App() {
  const [ctx, setCtx] = useState(null);  // { story, language }
  const [copyResult, setCopyResult] = useState(null); // 'copied' | url string

  // Wire up the bridge and ask for context.
  useEffect(() => {
    const unsub = onContext((incoming) => setCtx(incoming));
    requestContext();
    syncHeight();

    const refresh = () => requestContext();
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);

    return () => {
      unsub();
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  // Sync height whenever content changes.
  useEffect(() => {
    window.parent?.postMessage &&
      requestAnimationFrame(() => {
        window.parent.postMessage(
          {
            action: 'tool-changed',
            tool: 'language-guard',
            event: 'heightChange',
            height: document.body.scrollHeight,
          },
          'https://app.storyblok.com',
        );
      });
  });

  const handleRecheck = () => requestContext();

  const handleReopen = () => {
    if (!ctx?.story) return;
    const spaceId = SPACE_ID || ctx.spaceId || '';
    const expected = expectedLanguage(ctx.story.full_slug, FOLDER_ENTRIES);
    const url = editorUrl(spaceId, ctx.story.id, expected);
    const route = reopen(url);
    if (route === 'copy') {
      setCopyResult(url);
    }
  };

  const handleCopy = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopyResult('copied');
      setTimeout(() => setCopyResult(null), 2000);
    } catch (_) {}
  };

  // --- Render states ---

  if (!IS_FRAMED) {
    return (
      <div style={s.wrap}>
        <div style={s.muted}>Open this from the Tools tab in the Visual Editor.</div>
      </div>
    );
  }

  if (!ctx) {
    return (
      <div style={s.wrap}>
        <div style={s.muted}>Checking language…</div>
      </div>
    );
  }

  const { story, language: current } = ctx;

  if (!story?.full_slug) {
    return (
      <div style={s.wrap}>
        <div style={{ ...s.warn, borderColor: '#f87171', background: '#fef2f2' }}>
          Can't check language — story context is missing <code>full_slug</code>.
        </div>
        <button style={s.btn('secondary')} onClick={handleRecheck}>
          Re-check
        </button>
      </div>
    );
  }

  const expected = expectedLanguage(story.full_slug, FOLDER_ENTRIES);
  const result = status(current, expected);

  const currentLabel = languageLabel(current);
  const expectedLabel = languageLabel(expected);

  if (result === 'ok') {
    return (
      <div style={s.wrap}>
        <div style={s.ok}>
          ✅ Editing <strong>{currentLabel}</strong>. Matches the{' '}
          <code>{story.full_slug.split('/')[0] || 'root'}</code> folder.
        </div>
        <button style={s.btn('secondary')} onClick={handleRecheck}>
          Re-check
        </button>
      </div>
    );
  }

  // Mismatch
  const spaceId = SPACE_ID || ctx.spaceId || '';
  const url = editorUrl(spaceId, story.id, expected);

  return (
    <div style={s.wrap}>
      <div style={s.warn}>
        ⚠️ You're editing <strong>{currentLabel}</strong>, but this story is in
        the <strong>{story.full_slug.split('/')[0]}</strong> folder — expected{' '}
        <strong>{expectedLabel}</strong>.
      </div>

      {copyResult === null && (
        <div>
          <button style={s.btn('primary')} onClick={handleReopen}>
            Reopen in {expectedLabel}
          </button>
          <button style={s.btn('secondary')} onClick={handleRecheck}>
            Re-check
          </button>
        </div>
      )}

      {copyResult && copyResult !== 'copied' && (
        <div>
          <div style={s.muted}>
            Copy this link to open the story in the right language:
          </div>
          <code style={s.code}>{copyResult}</code>
          <button style={s.btn('primary')} onClick={() => handleCopy(copyResult)}>
            Copy link
          </button>
          <button style={s.btn('secondary')} onClick={handleRecheck}>
            Re-check
          </button>
        </div>
      )}

      {copyResult === 'copied' && (
        <div style={{ ...s.ok, marginTop: 4 }}>
          ✅ Link copied to clipboard.
          <button
            style={{ ...s.btn('secondary'), marginLeft: 8 }}
            onClick={handleRecheck}
          >
            Re-check
          </button>
        </div>
      )}
    </div>
  );
}
