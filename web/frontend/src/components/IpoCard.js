'use client';

import {
  ArrowRight,
  CalendarBlank,
  ChartBar,
  Clock,
  ShareNetwork,
  TrendDown,
  TrendUp,
} from '@phosphor-icons/react';
import {
  formatCrores,
  formatCurrency,
  formatDate,
  getDaysRemainingBadge,
  normalizeIpoStatus,
} from '../lib/ipoData';
import CompanyLogo from './CompanyLogo';

const STATUS_STYLES = {
  OPEN: {
    cardAccent: 'border-l-4 border-l-emerald-500 hover:border-emerald-300',
    headerBg: 'bg-gradient-to-r from-emerald-50/90 via-white to-emerald-50/70',
    badge: 'bg-emerald-600 border-emerald-600 text-white shadow-2xs',
    dot: 'bg-white animate-pulse',
    priceText: 'text-emerald-600',
    dateIcon: 'bg-emerald-50 text-emerald-600 border border-emerald-100',
    progress: 'bg-gradient-to-r from-emerald-500 to-emerald-500',
    button: 'bg-gradient-to-r from-emerald-600 to-emerald-600 hover:from-emerald-700 hover:to-emerald-700 focus-visible:ring-emerald-500',
  },
  UPCOMING: {
    cardAccent: 'border-l-4 border-l-amber-500 hover:border-amber-300',
    headerBg: 'bg-gradient-to-r from-amber-50/90 via-white to-orange-50/60',
    badge: 'bg-amber-100 border-amber-300 text-amber-900',
    dot: 'bg-amber-600',
    priceText: 'text-emerald-600',
    dateIcon: 'bg-amber-50 text-amber-700 border border-amber-200',
    progress: 'bg-gradient-to-r from-amber-500 to-orange-500',
    button: 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 focus-visible:ring-blue-500',
  },
  ALLOTTED: {
    cardAccent: 'border-l-4 border-l-blue-600 hover:border-blue-300',
    headerBg: 'bg-gradient-to-r from-blue-50/90 via-white to-indigo-50/70',
    badge: 'bg-blue-600 border-blue-600 text-white',
    dot: 'bg-white',
    priceText: 'text-blue-700',
    dateIcon: 'bg-blue-50 text-blue-600 border border-blue-100',
    progress: 'bg-gradient-to-r from-blue-600 to-indigo-600',
    button: 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 focus-visible:ring-blue-600',
  },
  CLOSED: {
    cardAccent: 'border-l-4 border-l-indigo-500 hover:border-indigo-300',
    headerBg: 'bg-gradient-to-r from-indigo-50/80 via-white to-blue-50/60',
    badge: 'bg-indigo-100 border-indigo-200 text-indigo-800',
    dot: 'bg-indigo-600',
    priceText: 'text-blue-700',
    dateIcon: 'bg-indigo-50 text-indigo-600 border border-indigo-100',
    progress: 'bg-gradient-to-r from-indigo-500 to-blue-600',
    button: 'bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 focus-visible:ring-indigo-600',
  },
  LISTED: {
    cardAccent: 'border-l-4 border-l-blue-600 hover:border-blue-300',
    headerBg: 'bg-gradient-to-r from-blue-50/85 via-white to-emerald-50/60',
    badge: 'bg-blue-50 border-blue-200 text-blue-700',
    dot: 'bg-emerald-500',
    priceText: 'text-emerald-600',
    dateIcon: 'bg-blue-50 text-blue-600 border border-blue-100',
    progress: 'bg-gradient-to-r from-emerald-500 to-blue-600',
    button: 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-emerald-600 hover:to-emerald-600 focus-visible:ring-blue-600',
  },
};

export default function IpoCard({ ipo, onViewDetails, onShare }) {
  const isSME = (ipo.issueType || '').toUpperCase() === 'SME';
  const minPrice = Number(ipo.priceband?.min || 0);
  const maxPrice = Number(ipo.priceband?.max || ipo.cutoffPrice || minPrice || 0);
  const lotSize = Number(ipo.lotsize || 0);
  const hasLotSize = lotSize > 1;
  const minInvestment = maxPrice > 0 && hasLotSize ? maxPrice * lotSize : 0;
  const subscriptionNum = Number.parseFloat(ipo.totalSubscription) || 0;

  const normStatus = normalizeIpoStatus(ipo);
  const styles = STATUS_STYLES[normStatus] || STATUS_STYLES.UPCOMING;
  const isListed = normStatus === 'LISTED';
  const isClosed = ['CLOSED', 'LISTED', 'ALLOTTED'].includes(normStatus);
  const isOpen = normStatus === 'OPEN';

  const daysBadge = getDaysRemainingBadge(ipo.opendate, ipo.closedate, normStatus);

  const issuePrice = Number(ipo.cutoffPrice || maxPrice || 0);
  const actualListingPrice = ipo.gmp?.listingPrice && Number(ipo.gmp.listingPrice) > 0
    ? Number(ipo.gmp.listingPrice)
    : null;
  const gmpPrice = Number(ipo.gmp?.price || 0);
  const gmpPercent = Number(
    ipo.gmp?.percentage || (issuePrice > 0 && gmpPrice > 0 ? ((gmpPrice / issuePrice) * 100).toFixed(1) : 0)
  );
  const hasListingGain = isListed && ipo.gmp?.listingGain !== null && ipo.gmp?.listingGain !== undefined;
  const listingGain = hasListingGain
    ? Number(ipo.gmp.listingGain)
    : (actualListingPrice && issuePrice > 0 ? Number((actualListingPrice - issuePrice).toFixed(2)) : gmpPrice);
  const listingGainPercent =
    hasListingGain && ipo.gmp?.listingGainPercentage !== null && ipo.gmp?.listingGainPercentage !== undefined
      ? Number(ipo.gmp.listingGainPercentage)
      : (actualListingPrice && issuePrice > 0 ? Number((((actualListingPrice - issuePrice) / issuePrice) * 100).toFixed(2)) : gmpPercent);
  const currentPrice = isListed && ipo.gmp?.currentPrice && Number(ipo.gmp.currentPrice) > 0
    ? Number(ipo.gmp.currentPrice)
    : (isListed && actualListingPrice ? actualListingPrice : null);
  const currentGainPercent = currentPrice && issuePrice > 0
    ? (ipo.gmp?.currentGainPercentage !== null && ipo.gmp?.currentGainPercentage !== undefined
        ? Number(ipo.gmp.currentGainPercentage)
        : Number((((currentPrice - issuePrice) / issuePrice) * 100).toFixed(2)))
    : null;

  const showGainPill = isListed ? (hasListingGain || Boolean(actualListingPrice) || gmpPrice > 0) : gmpPrice > 0;
  const isNegativeGain = showGainPill && listingGain < 0;

  const companyName = ipo.companyName || ipo.ipoName || 'IPO Company';
  const openDate = formatDate(ipo.opendate);
  const closeDate = formatDate(ipo.closedate);
  const listingDate = formatDate(ipo.listingdate);

  const statusLabel =
    normStatus === 'OPEN'
      ? 'IPO Open'
      : normStatus === 'LISTED'
        ? 'Listed'
        : normStatus === 'ALLOTTED'
          ? 'Allotted'
          : normStatus === 'CLOSED'
            ? 'Closed'
            : 'Upcoming';

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onViewDetails(ipo);
    }
  };

  return (
    <article
      className={`group flex h-full cursor-pointer flex-col overflow-hidden rounded-md border border-slate-200 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${styles.cardAccent}`}
      onClick={() => onViewDetails(ipo)}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      aria-label={`View details for ${companyName}`}
    >
      <header className={`border-b border-slate-100 px-4 pb-2.5 pt-2.5 ${styles.headerBg}`}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.04em] ${styles.badge}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} aria-hidden="true" />
              {statusLabel}
            </span>
            {showGainPill && (
              <span
                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold ${
                  isNegativeGain
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-600'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                }`}
              >
                {isNegativeGain ? (
                  <TrendDown size={11} weight="bold" aria-hidden="true" />
                ) : (
                  <TrendUp size={11} weight="bold" aria-hidden="true" />
                )}
                {isListed
                  ? `Listing: ${listingGain >= 0 ? '+' : ''}${listingGainPercent}%`
                  : `GMP: ₹${gmpPrice} (+${gmpPercent}%)`}
              </span>
            )}
            {currentPrice && (
              <span className="inline-flex items-center rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                CMP: ₹{currentPrice.toLocaleString('en-IN')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                isSME
                  ? 'border-purple-200 bg-purple-50 text-purple-700'
                  : 'border-blue-200 bg-blue-50 text-blue-700'
              }`}
            >
              <ChartBar size={11} weight="bold" aria-hidden="true" />
              {isSME ? 'SME' : 'Mainboard'}
            </span>
            {onShare && (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onShare(ipo);
                }}
                title="Share offering"
                aria-label={`Share ${companyName}`}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 shadow-2xs transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <ShareNetwork size={13} weight="bold" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <CompanyLogo
            companyName={companyName}
            symbol={ipo.Symbol}
            logoUrl={ipo.logoUrl || ipo.logo}
            size={38}
            roundedClass="rounded-md"
          />
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-1 text-sm font-bold leading-snug tracking-[-0.01em] text-slate-900 group-hover:text-emerald-600 transition-colors">
              {companyName}
            </h3>
            <p className="mt-0.5 line-clamp-1 text-[11px] font-medium text-slate-500">
              {ipo.Symbol ? <span className="font-bold text-slate-700">{ipo.Symbol} · </span> : ''}
              {ipo.industry || (isSME ? 'SME Platform Issue' : 'Public Market Offering')}
            </p>
          </div>
        </div>
      </header>

      <div className="flex flex-1 flex-col px-4 py-2.5">
        <section className="border-b border-slate-100 pb-2 flex items-end justify-between gap-2">
          {isListed && currentPrice ? (
            <>
              <div>
                <p className="text-[11px] font-semibold text-slate-500">Current Price (CMP)</p>
                <p className={`mt-0.5 text-lg font-extrabold leading-tight tracking-[-0.02em] ${currentGainPercent >= 0 ? 'text-emerald-600' : 'text-emerald-600'}`}>
                  ₹{currentPrice.toLocaleString('en-IN')}
                </p>
              </div>
              <p className={`text-[11px] font-bold text-right ${currentGainPercent >= 0 ? 'text-emerald-600' : 'text-emerald-600'}`}>
                {currentGainPercent !== null ? `${currentGainPercent >= 0 ? '+' : ''}${currentGainPercent}% vs Issue` : ''}
              </p>
            </>
          ) : (
            <>
              <div>
                <p className="text-[11px] font-semibold text-slate-500">Minimum Investment</p>
                <p className={`mt-0.5 text-lg font-extrabold leading-tight tracking-[-0.02em] ${minInvestment > 0 ? styles.priceText : 'text-slate-600'}`}>
                  {minInvestment > 0 ? formatCurrency(minInvestment) : 'To Be Announced'}
                </p>
              </div>
              <p className="text-[11px] font-semibold text-slate-500 text-right">
                {hasLotSize ? `1 Lot · ${lotSize.toLocaleString('en-IN')} Shares` : 'Lot TBA'}
              </p>
            </>
          )}
        </section>

        <section className="grid grid-cols-3 divide-x divide-slate-100 border-b border-slate-100 py-2 bg-slate-50/60 -mx-4 px-4">
          {isListed && (actualListingPrice || showGainPill) ? (
            <>
              <div className="pr-2">
                <p className="text-[9px] font-bold uppercase tracking-wide text-slate-500">Issue Price</p>
                <p className="mt-0.5 text-xs font-bold leading-snug text-slate-900">
                  {issuePrice > 0 ? `₹${issuePrice}` : 'TBA'}
                </p>
              </div>
              <div className="px-2">
                <p className="text-[9px] font-bold uppercase tracking-wide text-slate-500">Listing Price</p>
                <p className="mt-0.5 text-xs font-bold leading-snug text-blue-700">
                  {actualListingPrice ? `₹${actualListingPrice}` : 'TBA'}
                </p>
              </div>
              <div className="pl-2">
                <p className="text-[9px] font-bold uppercase tracking-wide text-slate-500">Listing Gain</p>
                <p className={`mt-0.5 text-xs font-extrabold leading-snug ${listingGain >= 0 ? 'text-emerald-600' : 'text-emerald-600'}`}>
                  {`${listingGainPercent >= 0 ? '+' : ''}${listingGainPercent}%`}
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="pr-2">
                <p className="text-[9px] font-bold uppercase tracking-wide text-slate-500">Price Band</p>
                <p className="mt-0.5 text-xs font-bold leading-snug text-slate-900">
                  {minPrice > 0 && maxPrice > 0
                    ? minPrice === maxPrice
                      ? `₹${minPrice}`
                      : `₹${minPrice}–${maxPrice}`
                    : maxPrice > 0
                      ? `₹${maxPrice}`
                      : 'TBA'}
                </p>
              </div>
              <div className="px-2">
                <p className="text-[9px] font-bold uppercase tracking-wide text-slate-500">Lot Size</p>
                <p className="mt-0.5 text-xs font-bold leading-snug text-slate-900">
                  {hasLotSize ? `${lotSize.toLocaleString('en-IN')}` : 'TBA'}
                </p>
              </div>
              <div className="pl-2">
                <p className="text-[9px] font-bold uppercase tracking-wide text-slate-500">Issue Size</p>
                <p className="mt-0.5 text-xs font-bold leading-snug text-blue-700">
                  {ipo.issuesize > 0 ? formatCrores(ipo.issuesize) : 'TBA'}
                </p>
              </div>
            </>
          )}
        </section>

        <section className="grid grid-cols-2 gap-2 border-b border-slate-100 py-2">
          <div className="flex items-center gap-1.5">
            <span className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${styles.dateIcon}`}>
              <CalendarBlank size={12} weight="bold" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-wide text-slate-500">
                {isListed ? 'Closed On' : 'Open Date'}
              </p>
              <p className="mt-0.5 truncate text-[11px] font-bold text-slate-800">
                {isListed ? closeDate : openDate}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${styles.dateIcon}`}>
              <CalendarBlank size={12} weight="bold" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-wide text-slate-500">
                {isListed ? 'Listed On' : 'Close Date'}
              </p>
              <p className="mt-0.5 truncate text-[11px] font-bold text-slate-800">
                {isListed ? listingDate : closeDate}
              </p>
            </div>
          </div>
        </section>

        <section className="py-2">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-500">
              {isListed && (actualListingPrice || hasListingGain) && subscriptionNum <= 0
                ? 'Listing Gain'
                : isClosed
                  ? 'Final Subscription'
                  : isOpen
                    ? 'Live Subscription'
                    : 'Schedule'}
            </span>
            {isListed && (actualListingPrice || hasListingGain) && subscriptionNum <= 0 ? (
              <span className={`font-extrabold ${listingGain >= 0 ? 'text-emerald-600' : 'text-emerald-600'}`}>
                {`${listingGain >= 0 ? '+' : ''}₹${listingGain} (${listingGainPercent >= 0 ? '+' : ''}${listingGainPercent}%)`}
              </span>
            ) : subscriptionNum > 0 ? (
              <span className="font-extrabold text-emerald-600">{subscriptionNum.toFixed(2)}x Subscribed</span>
            ) : (
              <span
                className={`inline-flex items-center gap-1 font-bold ${
                  daysBadge.type === 'urgent'
                    ? 'text-emerald-600'
                    : daysBadge.type === 'active'
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                }`}
              >
                <Clock size={12} weight="bold" aria-hidden="true" />
                {daysBadge.text}
              </span>
            )}
          </div>
          {subscriptionNum > 0 && (
            <div
              className="mt-1.5 h-1.5 w-full overflow-hidden rounded-sm bg-slate-100"
              aria-label={`Subscription ${subscriptionNum} times`}
            >
              <div
                className={`h-full rounded-sm transition-all duration-500 ${styles.progress}`}
                style={{ width: `${Math.min(100, Math.max(8, subscriptionNum * 12))}%` }}
              />
            </div>
          )}
        </section>

        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onViewDetails(ipo);
          }}
          className={`mt-auto inline-flex w-full items-center justify-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${styles.button}`}
        >
          {isClosed ? 'View Listing Report' : isOpen ? 'View & Apply Details' : 'View Details'}
          <ArrowRight size={14} weight="bold" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}
