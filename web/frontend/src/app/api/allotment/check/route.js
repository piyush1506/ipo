import { NextResponse } from 'next/server';

const REQUEST_TIMEOUT_MS = 12000;

async function postBackend(url, body) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort('Allotment request timeout'), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function POST(request) {
  try {
    const payload = await request.json();
    const defaultBackend =
      process.env.NODE_ENV === 'production'
        ? 'https://api.pkctechs.in'
        : 'http://localhost:5000';
    const backendUrl = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || defaultBackend).replace(/\/$/, '');

    let res = null;
    try {
      res = await postBackend(`${backendUrl}/api/allotment/check`, payload);
    } catch {
      res = null;
    }

    if ((!res || !res.ok) && (backendUrl.includes('localhost') || backendUrl.includes('127.0.0.1'))) {
      try {
        res = await postBackend('https://api.pkctechs.in/api/allotment/check', payload);
      } catch {
        res = null;
      }
    }

    if (!res) {
      return NextResponse.json(
        { success: false, message: 'Allotment service is temporarily unavailable. Please use the official registrar portal link below.' },
        { status: 503 }
      );
    }

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to check allotment status.' },
      { status: 500 }
    );
  }
}
