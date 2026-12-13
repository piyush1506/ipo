import { NextResponse } from 'next/server';

const LOGO_TIMEOUT_MS = 4500;

async function fetchLogoWithTimeout(url) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort('Logo request timeout'), LOGO_TIMEOUT_MS);
  try {
    return await fetch(url, {
      headers: { Accept: 'image/*,application/json' },
      cache: 'force-cache',
      next: { revalidate: 86400 },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const companyName = searchParams.get('companyName') || '';

    if (companyName.trim().length < 2) {
      return NextResponse.json(
        { success: false, message: 'A valid companyName is required.' },
        { status: 400 }
      );
    }

    const defaultBackend =
      process.env.NODE_ENV === 'production'
        ? 'https://api.pkctechs.in'
        : 'http://localhost:5000';
    const backendUrl = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || defaultBackend).replace(/\/$/, '');
    const qs = `?${searchParams.toString()}`;

    let res = null;
    try {
      res = await fetchLogoWithTimeout(`${backendUrl}/api/company-logo${qs}`);
    } catch {
      if (backendUrl.includes('localhost') || backendUrl.includes('127.0.0.1')) {
        res = await fetchLogoWithTimeout(`https://api.pkctechs.in/api/company-logo${qs}`).catch(() => null);
      }
    }

    if (!res || !res.ok) {
      return new NextResponse(null, { status: 404 });
    }

    const contentType = res.headers.get('content-type') || 'image/png';
    const buffer = await res.arrayBuffer();

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800',
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
