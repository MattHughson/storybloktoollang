const API_HOST = import.meta.env.VITE_SB_API_HOST || 'https://api.storyblok.com';
const TOKEN = import.meta.env.VITE_SB_PUBLIC_TOKEN;

export async function fetchFolderMap() {
  if (!TOKEN) {
    throw new Error('VITE_SB_PUBLIC_TOKEN is not set');
  }

  const url = new URL(`${API_HOST}/v2/cdn/datasource_entries`);
  url.searchParams.set('datasource', 'language-folders');
  url.searchParams.set('token', TOKEN);
  url.searchParams.set('per_page', '1000');

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Datasource fetch failed: ${res.status}`);

  const data = await res.json();

  // Storyblok returns 200 with an error array when the datasource slug is wrong.
  if (Array.isArray(data) || !data.datasource_entries) {
    throw new Error(
      "Datasource 'language-folders' not found — create it in Settings → Datasources.",
    );
  }

  return data.datasource_entries.map((e) => ({
    name: e.name,
    value: e.value,
  }));
}
