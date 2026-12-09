import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';

const params = new URLSearchParams(window.location.search);
if (params.get('init_oauth') === 'true') {
  // OAuth is required by the plugin registration. Navigate the TOP frame, not the
  // iframe — navigating the iframe leads to app.storyblok.com inside the iframe
  // which crashes the editor. Use an absolute URL so the top frame resolves it
  // against our origin, not Storyblok's.
  const initUrl = `${window.location.origin}/api/connect/storyblok?${params.toString()}`;
  try {
    window.top.location.replace(initUrl);
  } catch {
    // If top-navigation is sandboxed, fall back to same-frame and show a message.
    window.location.replace(initUrl);
  }
} else {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
