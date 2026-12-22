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

export const metadata = {
  title: 'Live IPO Dashboard: Open, Upcoming & Recently Listed IPOs',
  description: 'Track Indian IPOs with live subscription data, issue price bands, bidding dates, allotment updates and listing details. Explore Mainboard and SME IPOs on pkctechs.',
  alternates: { canonical: 'https://pkctechs.in' },
  openGraph: {
    title: 'Live IPO Dashboard: Open, Upcoming & Recently Listed IPOs | pkctechs',
    description: 'Track Indian IPOs with live subscription data, issue price bands, bidding dates, allotment updates and listing details.',
    url: 'https://pkctechs.in',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Live IPO Dashboard | pkctechs',
    description: 'Track open, upcoming and recently listed Indian IPOs with dates, price bands and allotment updates.',
  },
};

export default async function HomePage() {
  const initialIpos = await getInitialIPOs();
  return <HomeClient initialIpos={initialIpos} />;
}
