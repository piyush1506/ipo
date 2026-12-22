import IpoDetailClient from './IpoDetailClient';
import { FALLBACK_IPOS } from '../../../data/fallbackIpos';
import { normalizeIpoRecord } from '../../../lib/ipoData';

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://pkctechs.in').replace(/\/$/, '');

async function getIpoForSeo(id) {
  const fallback = FALLBACK_IPOS.find((item) =>
    String(item.ipoId || '').toLowerCase() === String(id).toLowerCase() ||
    String(item.Symbol || '').toLowerCase() === String(id).toLowerCase()
  );
  const apiBase = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'https://api.pkctechs.in').replace(/\/$/, '');
  try {
    const response = await fetch(`${apiBase}/api/ipos/${encodeURIComponent(id)}`, {
      headers: { Accept: 'application/json' },
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(5000),
    });
    if (response.ok) {
      const payload = await response.json();
      if (payload?.success && payload.data) return normalizeIpoRecord(payload.data);
      if (payload?.data && typeof payload.data === 'object') return normalizeIpoRecord(payload.data);
    }
  } catch (error) {
    console.warn('IPO SEO metadata fetch fallback:', error?.message || error);
  }
  return fallback ? normalizeIpoRecord(fallback) : null;
}

function buildIpoSeo(ipo, id) {
  if (!ipo) {
    return {
      title: 'IPO Details, Dates & Allotment Status',
      description: 'View Indian IPO price bands, issue dates, subscription updates, allotment dates and listing information on pkctechs.',
      alternates: { canonical: `${siteUrl}/ipo/${encodeURIComponent(id)}` },
      robots: { index: false, follow: true },
    };
  }

  const company = String(ipo.companyName || ipo.ipoName || ipo.Symbol || 'Indian Company').trim();
  const cleanCompany = /\\bipo$/i.test(company) ? company : `${company} IPO`;
  const priceMin = Number(ipo.priceband?.min || 0);
  const priceMax = Number(ipo.priceband?.max || ipo.cutoffPrice || 0);
  const priceText = priceMin > 0 && priceMax > 0
    ? (priceMin === priceMax ? `₹${priceMax}` : `₹${priceMin}–₹${priceMax}`)
    : '';
  const status = String(ipo.status || 'IPO').toLowerCase();
  const dateText = [ipo.opendate, ipo.closedate].filter(Boolean).map((value) =>
    new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
  );
  const schedule = dateText.length === 2 ? `Bidding: ${dateText[0]} to ${dateText[1]}.` : '';
  const allotment = ipo.allotmentdate
    ? ` Allotment: ${new Date(ipo.allotmentdate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }}.`
    : '';
  const subscription = Number(ipo.totalSubscription) > 0 ? ` Subscription: ${ipo.totalSubscription}x.` : '';
  const description = `${cleanCompany} details: ${priceText ? `price band ${priceText}. ` : ''}${schedule}${allotment}${subscription} Check IPO status, lot size, dates and listing updates on pkctechs.`.replace(/\\s+/g, ' ').trim();
  const title = `${cleanCompany}: ${priceText ? `${priceText} Price Band, ` : ''}Dates & Allotment Status | pkctechs`;

  return {
    title: title.slice(0, 68),
    description: description.slice(0, 160),
    alternates: { canonical: `${siteUrl}/ipo/${encodeURIComponent(ipo.ipoId || ipo.Symbol || id)}` },
    openGraph: {
      title,
      description: description.slice(0, 200),
      url: `${siteUrl}/ipo/${encodeURIComponent(ipo.ipoId || ipo.Symbol || id)}`,
      type: 'article',
      siteName: 'pkctechs',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: description.slice(0, 200),
    },
    robots: { index: true, follow: true },
  };
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const ipo = await getIpoForSeo(id);
  return buildIpoSeo(ipo, id);
}

export default async function IpoDetailPage({ params }) {
  const { id } = await params;
  const initialIpo = await getIpoForSeo(id);
  return <IpoDetailClient initialIpo={initialIpo} />;
}
