/**
 * Returns the expected Storyblok language code (empty string = default) for a
 * story, given the language-folders datasource entries.
 *
 * Rules:
 *  - Longest prefix match wins.
 *  - `*` is the catch-all fallback.
 *  - `default` maps to empty string (how Storyblok surfaces the default language).
 */
export function expectedLanguage(fullSlug, entries) {
  const norm = (v) => (v === 'default' ? '' : v);

  const match = entries
    .filter(
      (e) =>
        e.name !== '*' &&
        (fullSlug === e.name || fullSlug.startsWith(e.name + '/')),
    )
    .sort((a, b) => b.name.length - a.name.length)[0];

  const fallback = entries.find((e) => e.name === '*');
  return norm((match ?? fallback)?.value ?? 'default');
}

export function status(current, expected) {
  return current === expected ? 'ok' : 'mismatch';
}

/** Human-readable label for a language code. */
export function languageLabel(code, spaceLanguages = []) {
  if (code === '') return 'Default';
  const found = spaceLanguages.find((l) => l.code === code);
  return found?.name ?? code;
}
