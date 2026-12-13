import HomeClient from './HomeClient';
import { FALLBACK_IPOS } from '../data/fallbackIpos';
import { normalizeIpoList } from '../lib/ipoData';

const BACKEND_TIMEOUT_MS = 2500;

async function fetchFromBackend(baseUrl) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), BACKEND_TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl}/api/ipos`, {
      headers: { Accept: 'application/json' },
      cache: 'force-cache',
      next: { revalidate: 60 },
      signal: controller.signal
    });
    if (!response.ok) return null;
    const payload = await response.json();
    if (payload.success && Array.isArray(payload.data) && payload.data.length > 0) {
      return payload.data;
    }
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function getInitialIPOs() {
  const defaultBackend =
    process.env.NODE_ENV === 'production'
      ? 'https://api.pkctechs.in'
      : 'http://localhost:5000';
  const backendUrl = (
    process.env.API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    defaultBackend
  ).replace(/\/$/, '');

  try {
    const primary = await fetchFromBackend(backendUrl);
    if (primary) return normalizeIpoList(primary);

    if (backendUrl.includes('localhost') || backendUrl.includes('127.0.0.1')) {
      const prod = await fetchFromBackend('https://api.pkctechs.in');
      if (prod) return normalizeIpoList(prod);
    }
  } catch (error) {
    console.warn('Initial IPO server fetch notice:', error.message);
  }

  return normalizeIpoList(FALLBACK_IPOS);
}

export default async function HomePage() {
  const initialIpos = await getInitialIPOs();
  return <HomeClient initialIpos={initialIpos} />;
}
