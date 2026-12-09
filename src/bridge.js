// Read the slug Storyblok passes in the URL — avoids hardcoding it.
const TOOL = new URLSearchParams(window.location.search).get('slug') || 'toollang';
const ORIGIN = 'https://app.storyblok.com';

export function requestContext() {
  window.parent.postMessage(
    { action: 'tool-changed', tool: TOOL, event: 'getContext' },
    ORIGIN,
  );
}

export function onContext(cb) {
  const handler = (e) => {
    if (e.origin !== ORIGIN) return;
    if (e.data?.action !== 'get-context') return;
    cb({ story: e.data.story, language: e.data.language ?? '' });
  };
  window.addEventListener('message', handler);
  return () => window.removeEventListener('message', handler);
}

export function syncHeight() {
  const send = () =>
    window.parent.postMessage(
      {
        action: 'tool-changed',
        tool: TOOL,
        event: 'heightChange',
        height: document.body.scrollHeight,
      },
      ORIGIN,
    );
  new ResizeObserver(send).observe(document.body);
  send();
}
