import { NextResponse } from 'next/server';
import { FALLBACK_IPOS } from '../../../data/fallbackIpos';
import { normalizeIpoList } from '../../../lib/ipoData';

const REQUEST_TIMEOUT_MS = 5000;

async function fetchBackend(url) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort('Backend timeout'), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const qs = searchParams.toString() ? `?${searchParams.toString()}` : '';
  const defaultBackend =
    process.env.NODE_ENV === 'production'
      ? 'https://api.pkctechs.in'
      : 'http://localhost:5000';
  const backendUrl = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || defaultBackend).replace(/\/$/, '');

  try {
    let res = null;
    try {
      res = await fetchBackend(`${backendUrl}/api/ipos${qs}`);
    } catch {
      res = null;
    }

    if ((!res || !res.ok) && (backendUrl.includes('localhost') || backendUrl.includes('127.0.0.1'))) {
      try {
        res = await fetchBackend(`https://api.pkctechs.in/api/ipos${qs}`);
      } catch {
        res = null;
      }
    }

    if (res && res.ok) {
      const data = await res.json();
      if (data && data.success && Array.isArray(data.data) && data.data.length > 0) {
        return NextResponse.json(
          { ...data, data: normalizeIpoList(data.data) },
          {
            status: 200,
            headers: {
              'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
              'X-Data-Source': 'backend',
            },
          }
        );
      }
    }
  } catch {
    // Fall through to normalized fallback dataset
  }

  let fallback = normalizeIpoList(FALLBACK_IPOS);
  const status = searchParams.get('status');
  const type = searchParams.get('type');
  const search = searchParams.get('search');

  if (status && status !== 'all') {
    const s = status.toUpperCase();
    fallback = fallback.filter((i) => (i.status || '').toUpperCase() === s);
  }
  if (type && type !== 'all') {
    const t = type.toUpperCase();
    fallback = fallback.filter((i) => (i.issueType || '').toUpperCase() === t);
  }
  if (search) {
    const q = search.toLowerCase();
    fallback = fallback.filter(
      (i) =>
        (i.companyName || '').toLowerCase().includes(q) ||
        (i.ipoName || '').toLowerCase().includes(q) ||
        (i.Symbol || '').toLowerCase().includes(q) ||
        (i.industry || '').toLowerCase().includes(q)
    );
  }

  return NextResponse.json(
    {
      success: true,
      count: fallback.length,
      data: fallback,
      source: 'Fallback Primary Market Dataset',
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
        'X-Data-Source': 'fallback',
      },
    }
  );
}
