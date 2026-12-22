'use client';
import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Script from 'next/script';
import {
  ArrowSquareOut,
  Check,
  FileText,
  Info,
  ShareNetwork,
  TrendDown,
  TrendUp,
} from '@phosphor-icons/react';
import Navbar from '../../../components/Navbar';
import Footer from '../../../components/Footer';
import IpoCard from '../../../components/IpoCard';
import CompanyLogo from '../../../components/CompanyLogo';
import AllotmentChecker from '../../../components/AllotmentChecker';
import {
  fetchIPODetails,
  fetchAllIPOs,
  formatCrores,
  formatCurrency,
  formatDate,
  generateIpoEditorial,
  calculateLotTiers,
  getCachedIPOs,
  normalizeIpoList,
  normalizeIpoRecord,
  normalizeIpoStatus,
} from '../../../lib/ipoData';

export default function IpoDetailClient({ initialIpo = null }) {
  const params = useParams();
  const router = useRouter();

  const [ipo, setIpo] = useState(initialIpo);
  const [allIpos, setAllIpos] = useState([]);
  const [loading, setLoading] = useState(!initialIpo);
  const [toastMessage, setToastMessage] = useState(null);

  useEffect(() => {
    async function load() {
      if (!params?.id) return;
      window.scrollTo({ top: 0, behavior: 'smooth' });

      // Instantly load from client cache if available
      const initialCachedList = getCachedIPOs();
      const initialFound = initialCachedList.find(i => 
        String(i.ipoId).toLowerCase() === String(params.id).toLowerCase() || 
        (i.Symbol && i.Symbol.toLowerCase() === String(params.id).toLowerCase())
      );

      if (initialFound) {
        setIpo(normalizeIpoRecord(initialFound));
        setAllIpos(normalizeIpoList(initialCachedList));
        setLoading(false);
      }

      try {
        const [detailData, listData] = await Promise.all([
          fetchIPODetails(params.id),
          fetchAllIPOs()
        ]);
        if (detailData) setIpo(normalizeIpoRecord(detailData));
        if (Array.isArray(listData)) setAllIpos(normalizeIpoList(listData));
      } catch (err) {
        console.error('Error loading IPO detail:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [params?.id]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleShare = (targetIpo) => {
    const item = targetIpo || ipo;
    const url = typeof window !== 'undefined' ? `${window.location.origin}/ipo/${item.ipoId || item.Symbol}` : '';
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url);
      showToast(`Link copied for ${item.companyName || item.ipoName}!`);
    } else {
      showToast(`Link: ${url}`);
    }
  };

  const handleNavigateIpo = (otherIpo) => {
    const key = otherIpo.ipoId || otherIpo.Symbol;
    router.push(`/ipo/${key}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
        <Navbar />
        <div className="max-w-[960px] mx-auto my-8 w-full px-5 space-y-6">
          {/* Breadcrumb line */}
          <div className="h-3 w-40 rounded skeleton" />

          {/* Header Card Skeleton */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-2xs space-y-6">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl skeleton shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-6 w-2/3 rounded-md skeleton" />
                <div className="flex items-center gap-2">
                  <div className="h-3.5 w-28 rounded skeleton" />
                  <div className="h-3.5 w-16 rounded skeleton" />
                </div>
              </div>
              <div className="w-20 h-6 rounded-md skeleton shrink-0" />
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100">
              {[1, 2, 3, 4].map(idx => (
                <div key={idx} className="p-3 bg-slate-50 rounded-xl space-y-2">
                  <div className="h-2.5 w-16 rounded skeleton" />
                  <div className="h-5 w-24 rounded skeleton" />
                </div>
              ))}
            </div>
          </div>

          {/* Body Content Skeleton */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-2xs space-y-4">
            <div className="h-5 w-48 rounded skeleton" />
            <div className="space-y-2.5 pt-2">
              <div className="h-3.5 w-full rounded skeleton" />
              <div className="h-3.5 w-11/12 rounded skeleton" />
              <div className="h-3.5 w-4/5 rounded skeleton" />
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  if (!ipo) {
    return (
      <div className="min-h-screen flex flex-col bg-white">
        <Navbar />
        <div className="max-w-[600px] mx-auto my-20 text-center px-5 bg-white border border-slate-200 rounded-2xl p-10 shadow-xs">
          <h2 className="text-xl font-bold text-slate-900">IPO Not Found</h2>
          <p className="text-sm text-slate-500 mt-2">The requested IPO could not be located or has not yet been registered.</p>
          <Link href="/" className="btn-dark-primary mt-5 inline-block">
            ← Back to All IPOs
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  const companyName = ipo.companyName || ipo.ipoName || 'IPO Offering';
  const displayTitle = /\bipo$/i.test(companyName) ? companyName : `${companyName} IPO`;
  const isSME = (ipo.issueType || '').toUpperCase() === 'SME';
  const minPrice = Number(ipo.priceband?.min || 0);
  const maxPrice = Number(ipo.priceband?.max || ipo.cutoffPrice || minPrice || 0);
  const lotSize = Number(ipo.lotsize || 0);
  const hasLotSize = lotSize > 1;
  const minInvestment = maxPrice > 0 && hasLotSize ? maxPrice * lotSize : 0;
  const normStatus = normalizeIpoStatus(ipo);
  const isListed = normStatus === 'LISTED';
  const isClosedOrListed = ['CLOSED', 'ALLOTTED', 'LISTED'].includes(normStatus);

  const issuePrice = Number(ipo.cutoffPrice || maxPrice || 0);
  const gmpPrice = Number(ipo.gmp?.price || 0);
  const gmpPercent = Number(
    ipo.gmp?.percentage || (issuePrice > 0 && gmpPrice > 0 ? ((gmpPrice / issuePrice) * 100).toFixed(1) : 0)
  );
  const actualListingPrice = ipo.gmp?.listingPrice !== null && ipo.gmp?.listingPrice !== undefined && Number(ipo.gmp.listingPrice) > 0
    ? Number(ipo.gmp.listingPrice)
    : null;
  const hasListingGain = isListed && ipo.gmp?.listingGain !== null && ipo.gmp?.listingGain !== undefined;
  const listingGain = hasListingGain
    ? Number(ipo.gmp.listingGain)
    : (actualListingPrice && issuePrice > 0 ? Number((actualListingPrice - issuePrice).toFixed(2)) : gmpPrice);
  const listingGainPercent =
    hasListingGain && ipo.gmp?.listingGainPercentage !== null && ipo.gmp?.listingGainPercentage !== undefined
      ? Number(ipo.gmp.listingGainPercentage)
      : (actualListingPrice && issuePrice > 0 ? Number((((actualListingPrice - issuePrice) / issuePrice) * 100).toFixed(2)) : gmpPercent);

  const currentPrice = ipo.gmp?.currentPrice !== null && ipo.gmp?.currentPrice !== undefined && Number(ipo.gmp.currentPrice) > 0
    ? Number(ipo.gmp.currentPrice)
    : (isListed ? actualListingPrice : null);
  const currentGain = currentPrice && issuePrice > 0
    ? (ipo.gmp?.currentGain !== null && ipo.gmp?.currentGain !== undefined ? Number(ipo.gmp.currentGain) : Number((currentPrice - issuePrice).toFixed(2)))
    : null;
  const currentGainPercent = currentPrice && issuePrice > 0
    ? (ipo.gmp?.currentGainPercentage !== null && ipo.gmp?.currentGainPercentage !== undefined ? Number(ipo.gmp.currentGainPercentage) : Number((((currentPrice - issuePrice) / issuePrice) * 100).toFixed(2)))
    : null;

  // Compute status for timeline
  const now = new Date();
  const openDate = ipo.opendate ? new Date(ipo.opendate) : null;
  const closeDate = ipo.closedate ? new Date(ipo.closedate) : null;
  const allotmentDate = ipo.allotmentdate ? new Date(ipo.allotmentdate) : null;
  const refundDate = ipo.refunddate ? new Date(ipo.refunddate) : null;
  const listingDate = ipo.listingdate ? new Date(ipo.listingdate) : null;

  const getStepStatus = (stepIdx) => {
    if (listingDate && now >= listingDate) return 'done';
    if (refundDate && now >= refundDate) {
      if (stepIdx <= 3) return 'done';
      if (stepIdx === 4) return 'active';
      return 'pending';
    }
    if (allotmentDate && now >= allotmentDate) {
      if (stepIdx <= 2) return 'done';
      if (stepIdx === 3) return 'active';
      return 'pending';
    }
    if (closeDate && now >= closeDate) {
      if (stepIdx <= 1) return 'done';
      if (stepIdx === 2) return 'active';
      return 'pending';
    }
    if (openDate && now >= openDate) {
      if (stepIdx === 0) return 'done';
      if (stepIdx === 1) return 'active';
      return 'pending';
    }
    if (stepIdx === 0 && openDate) return 'active';
    return 'pending';
  };

  const scheduleSteps = [
    { label: 'IPO open date', date: formatDate(ipo.opendate), status: getStepStatus(0) },
    { label: 'IPO close date', date: formatDate(ipo.closedate), status: getStepStatus(1) },
    { label: 'Allotment date', date: formatDate(ipo.allotmentdate), status: getStepStatus(2) },
    { label: 'Funds unblock or debit', date: formatDate(ipo.refunddate || ipo.allotmentdate), status: getStepStatus(3), hasInfo: true },
    { label: 'Tentative listing date', date: formatDate(ipo.listingdate), status: getStepStatus(4) },
  ];

  // Editorial details, lot tiers & related IPOs
  const editorial = generateIpoEditorial(ipo);
  const lotTiers = calculateLotTiers(ipo);

  // Other related IPOs (excluding current one)
  const otherIpos = allIpos
    .filter(i => String(i.ipoId) !== String(ipo.ipoId) && String(i.Symbol) !== String(ipo.Symbol))
    .slice(0, 6);

  // Factual subscription values directly from Upstox Primary Market stream
  const totalSubVal = parseFloat(ipo.totalSubscription) || Number(ipo.subscription?.total || 0);
  const qibVal = Number(ipo.subscription?.qib || 0) > 0 ? `${ipo.subscription.qib}x` : '—';
  const niiVal = Number(ipo.subscription?.nii || 0) > 0 ? `${ipo.subscription.nii}x` : '—';
  const riiVal = Number(ipo.subscription?.retail || 0) > 0 ? `${ipo.subscription.retail}x` : '—';

  const updatedDate = ipo.lastupdated ? new Date(ipo.lastupdated) : null;
  const formattedAsOf = updatedDate && !Number.isNaN(updatedDate.getTime())
    ? `As of ${updatedDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}'${updatedDate.getFullYear().toString().slice(-2)}, ${updatedDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}`
    : 'Live Primary Market Feed';

  const registrarName = ipo.registrarInfo?.name?.trim() || ipo.registrar?.trim() || 'To Be Announced';
  const registrarUrl = ipo.registrarInfo?.website?.trim() || '';

  // JSON-LD Structured Data for Google SEO
  const jsonLdData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'FinancialProduct',
        name: `${companyName} IPO`,
        description: editorial.paragraphs[0] || `${companyName} Initial Public Offering details, dates, price band, and allotment status.`,
        category: isSME ? 'SME IPO' : 'Mainboard IPO',
        provider: {
          '@type': 'Organization',
          name: 'pkctechs',
          url: 'https://pkctechs.in'
        },
        offers: {
          '@type': 'Offer',
          price: maxPrice || '0',
          priceCurrency: 'INR',
          availability: (ipo.status || '').toUpperCase() === 'OPEN' ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder'
        }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: 'https://pkctechs.in'
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'IPOs',
            item: 'https://pkctechs.in/?tab=OPEN'
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: `${companyName} IPO Details`,
            item: typeof window !== 'undefined' ? window.location.href : `https://pkctechs.in/ipo/${ipo.ipoId || ipo.Symbol}`
          }
        ]
      }
    ]
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-800" suppressHydrationWarning>
      {/* Inject SEO JSON-LD Structured Data */}
      <Script
        id={`ipo-schema-${ipo.ipoId || ipo.Symbol || 'detail'}`}
        type="application/ld+json"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdData) }}
      />

      <Navbar />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="animate-toast fixed top-[76px] right-6 z-[1000] bg-slate-800 text-white px-4 py-2 rounded-lg text-xs font-medium shadow-md border border-slate-700 flex items-center gap-2">
          <Check size={14} weight="bold" className="text-emerald-400" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}

      <main className="max-w-[960px] mx-auto mt-4 sm:mt-8 mb-8 sm:mb-20 w-full px-4 sm:px-5 flex-1">
        {/* Breadcrumb Row */}
        <div className="flex items-center justify-between gap-4 mb-7 flex-wrap">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Link href="/" className="text-slate-500 hover:text-slate-900 transition-colors">Home</Link>
            <span>›</span>
            <Link href="/#ipo-listings" className="text-slate-500 hover:text-slate-900 transition-colors">IPO</Link>
            <span>›</span>
            <span className="text-slate-800 font-medium">{companyName}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleShare(ipo)}
              className="btn-gray-outline text-xs py-1.5 px-3"
              title="Share this IPO page"
            >
              <ShareNetwork size={13} weight="bold" aria-hidden="true" />
              Share
            </button>
            <Link href="/" className="btn-gray-outline text-xs py-1.5 px-3">
              ← All IPOs
            </Link>
          </div>
        </div>

        {/* 1. TOP HEADER */}
        <div className="bg-gradient-to-br from-white via-emerald-50/35 to-blue-50/45 border border-slate-200 rounded-md p-4 sm:p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6 sm:mb-8 shadow-xs">
          <div className="flex items-center gap-3.5 sm:gap-4">
            <CompanyLogo
              companyName={companyName}
              symbol={ipo.Symbol}
              logoUrl={ipo.logoUrl || ipo.logo}
              size={52}
              roundedClass="rounded-md"
            />

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
                  {displayTitle}
                </h1>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border uppercase ${
                  normStatus === 'OPEN'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : normStatus === 'UPCOMING'
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                }`}>
                  {normStatus}
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border uppercase ${
                  isSME
                    ? 'bg-purple-50 text-purple-700 border-purple-200'
                    : 'bg-blue-50 text-blue-700 border-blue-200'
                }`}>
                  {isSME ? 'SME' : 'Mainboard'}
                </span>
              </div>
              <p className="text-sm text-slate-500 mt-1 font-normal">
                {ipo.Symbol ? <span className="font-semibold text-slate-700">{ipo.Symbol} · </span> : ''}{ipo.industry || 'Indian Primary Market Offering'}
              </p>
              {(isListed ? (hasListingGain || gmpPrice > 0) : gmpPrice > 0) && (
                <div className={`mt-2 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                  listingGain < 0
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-600'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                }`}>
                  {listingGain < 0 ? (
                    <TrendDown size={13} weight="bold" aria-hidden="true" />
                  ) : (
                    <TrendUp size={13} weight="bold" aria-hidden="true" />
                  )}
                  {isListed
                    ? `Listing Gain: ${listingGain >= 0 ? '+' : ''}₹${listingGain} (${listingGainPercent >= 0 ? '+' : ''}${listingGainPercent}%)${ipo.gmp?.listingPrice ? ` · Listed at ₹${ipo.gmp.listingPrice}` : ''}`
                    : `Est. GMP: ₹${gmpPrice} (+${gmpPercent}%)`}
                </div>
              )}
            </div>
          </div>

          {/* Right Minimum Investment / Current Price Box */}
          <div className="sm:text-right shrink-0">
            {isListed && currentPrice && !hasLotSize ? (
              <>
                <div className={`text-xl sm:text-2xl font-extrabold ${currentGain >= 0 ? 'text-emerald-600' : 'text-emerald-600'}`}>
                  ₹{currentPrice.toLocaleString('en-IN')}
                  {currentGainPercent !== null && (
                    <span className="text-sm font-bold ml-1.5">
                      ({currentGainPercent >= 0 ? '+' : ''}{currentGainPercent}%)
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-500 mt-0.5 font-medium">
                  Current Market Price (Issue: ₹{issuePrice})
                </div>
              </>
            ) : (
              <>
                <div className={`text-xl sm:text-2xl font-extrabold ${minInvestment > 0 ? 'text-emerald-600' : 'text-slate-900'}`}>
                  {minInvestment > 0 ? formatCurrency(minInvestment) : 'To Be Announced'}
                  {hasLotSize && (
                    <span className="text-sm font-medium text-slate-500 ml-1">/{lotSize.toLocaleString('en-IN')} shares</span>
                  )}
                </div>
                <div className="text-xs text-slate-500 mt-0.5 font-medium">
                  Minimum retail investment
                </div>
              </>
            )}
          </div>
        </div>

        {/* 1B. LISTING REPORT & PRICE PERFORMANCE (For Closed / Allotted / Listed IPOs) */}
        {isClosedOrListed && (
          <>
            <section className="mb-6 sm:mb-8 rounded-md border border-slate-200 bg-gradient-to-br from-white via-blue-50/40 to-emerald-50/35 p-4 sm:p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-200/80">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-5 rounded-full bg-emerald-600 inline-block" aria-hidden="true" />
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  Listing <span className="text-emerald-600">Report</span> &amp; Current Price
                </h2>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-600">
                {isListed
                  ? (ipo.gmp?.listingGainSource || 'NSE / BSE Market Feed')
                  : `Tentative Listing: ${formatDate(ipo.listingdate)}`}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              {/* Issue Price */}
              <div className="rounded-xl bg-white border border-slate-200/90 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">Issue Price</div>
                <div className="text-base sm:text-lg font-extrabold text-slate-900 mt-1">
                  {issuePrice > 0 ? `₹${issuePrice.toLocaleString('en-IN')}` : 'TBA'}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">Cut-off / Offer price</div>
              </div>

              {/* Listing Price */}
              <div className="rounded-xl bg-white border border-slate-200/90 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">
                  {actualListingPrice ? 'Listing Price' : gmpPrice > 0 ? 'Est. Listing Price' : 'Listing Price'}
                </div>
                <div className="text-base sm:text-lg font-extrabold text-blue-700 mt-1">
                  {actualListingPrice
                    ? `₹${actualListingPrice.toLocaleString('en-IN')}`
                    : !isListed && gmpPrice > 0 && issuePrice > 0
                      ? `₹${(issuePrice + gmpPrice).toLocaleString('en-IN')} (Est.)`
                      : isListed
                        ? 'Awaiting Feed'
                        : 'Pending Listing'}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {ipo.listingdate ? `Listing: ${formatDate(ipo.listingdate)}` : 'Listing debut open'}
                </div>
              </div>

              {/* Listing Gain / Loss */}
              <div className="rounded-xl bg-white border border-slate-200/90 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">
                  {isListed ? 'Listing Gain / Loss' : gmpPrice > 0 ? 'Est. Listing Gain (GMP)' : 'Listing Gain'}
                </div>
                {actualListingPrice || (isListed && hasListingGain) || (!isListed && gmpPrice > 0) ? (
                  <>
                    <div className={`text-base sm:text-lg font-extrabold mt-1 ${listingGain >= 0 ? 'text-emerald-600' : 'text-emerald-600'}`}>
                      {listingGain >= 0 ? '+' : ''}₹{listingGain.toLocaleString('en-IN')} ({listingGainPercent >= 0 ? '+' : ''}{listingGainPercent}%)
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {isListed ? 'On listing open' : 'Based on live GMP'}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-sm font-bold text-slate-500 mt-1.5">
                      {isListed ? 'Unavailable' : 'Pending Listing'}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {isListed ? 'Candle data pending' : `Lists ${formatDate(ipo.listingdate)}`}
                    </div>
                  </>
                )}
              </div>

              {/* Current Market Price */}
              <div className="rounded-xl bg-white border border-slate-200/90 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">Current Price (CMP)</div>
                {currentPrice ? (
                  <>
                    <div className={`text-base sm:text-lg font-extrabold mt-1 ${currentGain >= 0 ? 'text-emerald-600' : 'text-emerald-600'}`}>
                      ₹{currentPrice.toLocaleString('en-IN')}
                    </div>
                    <div className={`text-[11px] font-bold mt-0.5 ${currentGain >= 0 ? 'text-emerald-600' : 'text-emerald-600'}`}>
                      {currentGain >= 0 ? '+' : ''}₹{currentGain?.toLocaleString('en-IN')} ({currentGainPercent >= 0 ? '+' : ''}{currentGainPercent}%) vs Issue
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-sm font-bold text-slate-500 mt-1.5">
                      {isListed ? 'Awaiting Quote' : 'Not Listed Yet'}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {isListed ? 'Live LTP unavailable' : `Trading starts ${formatDate(ipo.listingdate)}`}
                    </div>
                  </>
                )}
              </div>
            </div>
          </section>
          <AllotmentChecker defaultIpo={ipo} />
          </>
        )}

        {/* 2. IPO DETAILS GRID */}
        <div className="mb-12">
          <h2 className="text-lg font-extrabold text-slate-900 mb-5 flex items-center gap-2">
            <span className="w-1.5 h-5 rounded-full bg-emerald-600 inline-block" aria-hidden="true" />
            <span>IPO <span className="text-emerald-600">details</span></span>
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-5 gap-x-5 bg-slate-50/70 border border-slate-200 rounded-md p-4 sm:p-5">
            <div>
              <div className="text-xs text-slate-500 mb-1 font-medium">Minimum investment</div>
              <div className={`text-sm sm:text-base font-bold ${minInvestment > 0 ? 'text-emerald-600' : 'text-slate-900'}`}>
                {minInvestment > 0 ? formatCurrency(minInvestment) : 'To Be Announced'}
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500 mb-1 font-medium">Price range</div>
              <div className="text-sm sm:text-base font-bold text-slate-900">
                {minPrice > 0 && maxPrice > 0
                  ? (minPrice === maxPrice ? `₹${minPrice}` : `₹${minPrice} - ₹${maxPrice}`)
                  : maxPrice > 0
                    ? `₹${maxPrice}`
                    : 'To Be Announced'}
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500 mb-1 font-medium">Lot size</div>
              <div className="text-sm sm:text-base font-bold text-slate-900">
                {hasLotSize ? `${lotSize.toLocaleString('en-IN')} shares` : 'To Be Announced'}
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500 mb-1 font-medium">Issue size</div>
              <div className="text-sm sm:text-base font-bold text-blue-700">
                {ipo.issuesize > 0 ? formatCrores(ipo.issuesize) : 'To Be Announced'}
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500 mb-1 font-medium">Face value</div>
              <div className="text-sm sm:text-base font-bold text-slate-900">
                {ipo.faceValue ? `₹${ipo.faceValue}` : 'To Be Announced'}
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500 mb-1 font-medium">Listing at</div>
              <div className="text-sm sm:text-base font-bold text-emerald-700">
                {Array.isArray(ipo.exchange) && ipo.exchange.length > 0 ? ipo.exchange.join(', ') : 'NSE, BSE'}
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500 mb-1 font-medium">IPO document</div>
              {ipo.rhpUrl && ipo.rhpUrl !== '#' ? (
                <a
                  href={ipo.rhpUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm sm:text-base font-bold text-emerald-600 hover:text-emerald-700 hover:underline inline-flex items-center gap-1.5"
                >
                  RHP PDF
                  <ArrowSquareOut size={14} weight="bold" aria-hidden="true" />
                </a>
              ) : (
                <span className="text-sm sm:text-base font-medium text-slate-400">
                  Not yet filed
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 3. SUBSCRIPTION RATE CARD */}
        <div className="mb-14">
          <h2 className="text-lg font-extrabold text-slate-900 mb-4 flex items-center gap-2">
            <span className="w-1.5 h-5 rounded-full bg-blue-600 inline-block" aria-hidden="true" />
            <span>Subscription <span className="text-emerald-600">rate</span></span>
          </h2>

          <div className="border border-slate-200/90 rounded-2xl p-6 bg-gradient-to-br from-white to-blue-50/30 shadow-xs max-w-full">
            <div className="space-y-4 text-sm">
              <div className="flex justify-between items-center text-slate-600">
                <span>Qualified Institutional Buyers</span>
                <span className="font-bold text-blue-700">{qibVal}</span>
              </div>
              <div className="flex justify-between items-center text-slate-600">
                <span>Non-Institutional Investor</span>
                <span className="font-bold text-purple-700">{niiVal}</span>
              </div>
              <div className="flex justify-between items-center text-slate-600">
                <span>Retail Individual Investor</span>
                <span className="font-bold text-emerald-700">{riiVal}</span>
              </div>

              <div className="border-t border-dashed border-slate-200 pt-3.5 flex justify-between items-center">
                <span className="font-bold text-slate-800">Total</span>
                <span className="font-extrabold text-emerald-600 text-base">
                  {ipo.totalSubscription ? `${ipo.totalSubscription}x` : `${totalSubVal}x`}
                </span>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-400 mt-2.5 font-normal">
            {formattedAsOf}
          </p>
        </div>

        {/* 4. NATURAL EDITORIAL NARRATIVE */}
        <section className="border-t border-slate-200 pt-10 mb-12">
          <div className="flex items-center gap-2 mb-4">
            <FileText size={18} weight="bold" className="text-blue-600" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900">
              About {companyName}
            </h2>
          </div>

          <div className="space-y-3.5 text-sm text-slate-600 leading-relaxed font-normal bg-slate-50/60 p-6 rounded-2xl border border-slate-200/80">
            {ipo.aboutCompany && (
              <p className="text-slate-700 font-medium">{ipo.aboutCompany}</p>
            )}
            {editorial.paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}

            {ipo.rhpUrl && ipo.rhpUrl !== '#' && (
              <p className="pt-1 text-xs text-slate-500">
                <a href={ipo.rhpUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 font-semibold underline hover:text-blue-700 inline-flex items-center gap-1">
                  Download Official RHP Document
                  <ArrowSquareOut size={12} weight="bold" aria-hidden="true" />
                </a>
              </p>
            )}
          </div>
        </section>

        {/* 5. SCHEDULE / TIMETABLE */}
        <div className="mb-14">
          <h2 className="text-lg font-bold text-slate-900 mb-6">
            Schedule
          </h2>

          <div className="relative overflow-x-auto pb-4 pt-2">
            <div className="flex items-center justify-between min-w-[680px] relative px-4">
              {scheduleSteps.map((step, idx) => (
                <div key={idx} className="flex-1 relative flex flex-col items-center text-center">
                  {idx > 0 && (
                    <div
                      className={`absolute top-3.5 right-[50%] w-full h-0.5 -z-0 ${
                        scheduleSteps[idx - 1].status === 'done' ? 'bg-slate-500' : 'bg-slate-200'
                      }`}
                    />
                  )}

                  <div className="z-10 bg-white mb-3">
                    {step.status === 'done' ? (
                      <div className="w-7 h-7 rounded-full bg-slate-700 text-white flex items-center justify-center text-xs font-semibold shadow-xs">
                        <Check size={13} weight="bold" aria-hidden="true" />
                      </div>
                    ) : step.status === 'active' ? (
                      <div className="w-7 h-7 rounded-full border-2 border-blue-600 bg-white flex items-center justify-center">
                        <div className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                      </div>
                    ) : (
                      <div className="w-7 h-7 rounded-full border-2 border-slate-300 bg-white" />
                    )}
                  </div>

                  <div className="text-xs sm:text-sm font-semibold text-slate-900">
                    {step.date}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1 justify-center font-normal">
                    <span>{step.label}</span>
                    {step.hasInfo && <Info size={12} className="text-slate-400" aria-hidden="true" />}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 6. LOT SIZE & APPLICATION TIERS TABLE */}
        <section className="mb-14">
          <div className="mb-4">
            <h2 className="text-lg font-bold text-slate-900">
              Lot Size & Application Investment
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-normal">
              {lotTiers.length > 0
                ? `Investors can bid for a minimum of ${lotSize.toLocaleString('en-IN')} shares and in multiples thereof (amounts calculated at cut-off price ₹${maxPrice}).`
                : 'Lot size and investment tiers will be updated once the official price band and lot size are announced.'}
            </p>
          </div>

          {lotTiers.length > 0 && (
            <div className="overflow-x-auto border border-slate-200 rounded-2xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-3 px-4 font-semibold uppercase tracking-wider">Application Category</th>
                    <th className="py-3 px-4 font-semibold uppercase tracking-wider">Lots</th>
                    <th className="py-3 px-4 font-semibold uppercase tracking-wider">Shares</th>
                    <th className="py-3 px-4 font-semibold uppercase tracking-wider text-right">Amount Required</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {lotTiers.map((tier, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-semibold text-slate-800">{tier.application}</td>
                      <td className="py-3 px-4 text-slate-700">{tier.lots} Lot{tier.lots > 1 ? 's' : ''}</td>
                      <td className="py-3 px-4 text-slate-700">{tier.shares.toLocaleString('en-IN')} shares</td>
                      <td className="py-3 px-4 font-bold text-slate-900 text-right">{formatCurrency(tier.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* 7. REGISTRAR DETAILS */}
        <div className="border-t border-slate-200 pt-8 mb-14">
          <h2 className="text-lg font-bold text-slate-900 mb-4">
            Registrar details
          </h2>
          <div className="text-sm text-slate-600 space-y-1.5">
            <p className="font-semibold text-slate-900">{registrarName}</p>
            {ipo.registrarInfo?.email && <p>Email: <a href={`mailto:${ipo.registrarInfo.email}`} className="text-slate-800 underline">{ipo.registrarInfo.email}</a></p>}
            {ipo.registrarInfo?.contact_number && <p>Phone: {ipo.registrarInfo.contact_number}</p>}
            {registrarUrl ? (
              <p className="pt-1">
                <a href={registrarUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline font-medium inline-flex items-center gap-1">
                  Visit registrar website
                  <ArrowSquareOut size={13} weight="bold" aria-hidden="true" />
                </a>
              </p>
            ) : (
              <p className="pt-1">
                <Link href="/allotment-status" className="text-blue-600 hover:underline font-medium inline-flex items-center gap-1">
                  View Official Registrars Directory
                </Link>
              </p>
            )}
          </div>
        </div>

        {/* 8. EXPLORE OTHER IPOS (Seamless linking from one IPO to another at bottom) */}
        {otherIpos.length > 0 && (
          <section className="mt-14 pt-10 border-t border-slate-200">
            <div className="flex items-center justify-between mb-5 flex-wrap gap-2">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Explore Other Active & Upcoming IPOs
                </h3>
                <p className="text-xs text-slate-500 font-normal mt-0.5">
                  Click any offering below to navigate directly to its full detailing page
                </p>
              </div>
              <Link href="/" className="btn-gray-outline text-xs py-1.5 px-3">
                View All {allIpos.length} IPOs ↗
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
              {otherIpos.map((other) => (
                <IpoCard
                  key={other.ipoId || other.Symbol}
                  ipo={other}
                  onViewDetails={handleNavigateIpo}
                  onShare={handleShare}
                />
              ))}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
