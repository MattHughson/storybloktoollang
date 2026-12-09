import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';

// Storyblok passes init_oauth=true when the plugin needs to start the OAuth flow.
// Forward the full query string so auth-init has space_id and user_id.
const params = new URLSearchParams(window.location.search);
if (params.get('init_oauth') === 'true') {
  window.location.replace('/api/connect/storyblok?' + params.toString());
} else {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
