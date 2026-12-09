export function editorUrl(spaceId, storyId, expected) {
  const lang = expected === '' ? 'default' : expected;
  return `https://app.storyblok.com/#/me/spaces/${spaceId}/stories/0/0/${storyId}?lang=${lang}`;
}

/**
 * Attempts to reopen the editor at `url`.
 * Returns 'top' | 'new-tab' | 'copy' to indicate which route succeeded.
 */
export function reopen(url) {
  try {
    const w = window.open(url, '_top');
    if (w) return 'top';
  } catch (_) {}

  const tab = window.open(url, '_blank', 'noopener');
  if (tab) return 'new-tab';

  return 'copy';
}
