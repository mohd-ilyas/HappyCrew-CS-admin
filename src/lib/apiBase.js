// The Vercel site ships its own copy of the API, so the page and API always match.
// Anywhere else (local development, other hosts) the configured server is used.
const isVercelSite =
  typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app');

export const API_BASE = isVercelSite
  ? ''
  : (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
