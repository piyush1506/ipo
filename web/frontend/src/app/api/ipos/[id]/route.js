import { NextResponse } from 'next/server';
import { FALLBACK_IPOS } from '../../../../data/fallbackIpos';
import { normalizeIpoRecord } from '../../../../lib/ipoData';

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

export async function GET(request, { params }) {
  const { id } = await params;
  const defaultBackend =
    process.env.NODE_ENV === 'production'
      ? 'https://api.pkctechs.in'
      : 'http://localhost:5000';
  const backendUrl = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || defaultBackend).replace(/\/$/, '');

  try {
    let res = null;
    try {
      res = await fetchBackend(`${backendUrl}/api/ipos/${encodeURIComponent(id)}`);
    } catch {
      res = null;
    }

    if ((!res || !res.ok) && (backendUrl.includes('localhost') || backendUrl.includes('127.0.0.1'))) {
      try {
        res = await fetchBackend(`https://api.pkctechs.in/api/ipos/${encodeURIComponent(id)}`);
      } catch {
        res = null;
      }
    }

    if (res && res.ok) {
      const data = await res.json();
      if (data && data.success && data.data) {
        return NextResponse.json(
          { ...data, data: normalizeIpoRecord(data.data) },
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
    // Fall through to fallback dataset
  }

  const key = String(id || '').toLowerCase();
  const found = FALLBACK_IPOS.find(
    (item) =>
      String(item.ipoId || '').toLowerCase() === key ||
      (item.Symbol && item.Symbol.toLowerCase() === key) ||
      (item.companyName && item.companyName.toLowerCase().includes(key))
  );

  if (found) {
    return NextResponse.json(
      { success: true, data: normalizeIpoRecord(found), source: 'Fallback Primary Market Dataset' },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
          'X-Data-Source': 'fallback',
        },
      }
    );
  }

  return NextResponse.json(
    { success: false, message: `IPO '${id}' not found.` },
    { status: 404 }
  );
}
