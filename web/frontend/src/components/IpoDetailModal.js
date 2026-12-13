'use client';
import Link from 'next/link';
import { ArrowSquareOut, Check, FileText, Info, X } from '@phosphor-icons/react';
import CompanyLogo from './CompanyLogo';
import {
  formatCrores,
  formatCurrency,
  formatDate,
  generateIpoEditorial,
  calculateLotTiers,
  getCategoryReservationList
} from '../lib/ipoData';

export default function IpoDetailModal({ ipo, onClose }) {
  if (!ipo) return null;

  const companyName = ipo.companyName || ipo.ipoName || 'IPO Offering';
  const displayTitle = /\bipo$/i.test(companyName) ? companyName : `${companyName} IPO`;
  const isSME = (ipo.issueType || '').toUpperCase() === 'SME';
  const minPrice = Number(ipo.priceband?.min || 0);
  const maxPrice = Number(ipo.priceband?.max || ipo.cutoffPrice || minPrice || 0);
  const lotSize = Number(ipo.lotsize || 0);
  const hasLotSize = lotSize > 1;
  const minInvestment = maxPrice > 0 && hasLotSize ? maxPrice * lotSize : 0;
  const normStatus = (ipo.status || '').toUpperCase();
  const isListed = normStatus === 'LISTED';
  const isClosedOrListed = ['CLOSED', 'ALLOTTED', 'LISTED'].includes(normStatus);
  const issuePrice = Number(ipo.cutoffPrice || maxPrice || 0);
  const gmpPrice = Number(ipo.gmp?.price || 0);
  const gmpPercent = Number(ipo.gmp?.percentage || (issuePrice > 0 && gmpPrice > 0 ? ((gmpPrice / issuePrice) * 100).toFixed(1) : 0));
  const actualListingPrice = ipo.gmp?.listingPrice && Number(ipo.gmp.listingPrice) > 0 ? Number(ipo.gmp.listingPrice) : null;
  const listingGain = ipo.gmp?.listingGain !== null && ipo.gmp?.listingGain !== undefined
    ? Number(ipo.gmp.listingGain)
    : (actualListingPrice && issuePrice > 0 ? Number((actualListingPrice - issuePrice).toFixed(2)) : gmpPrice);
  const listingGainPercent = ipo.gmp?.listingGainPercentage !== null && ipo.gmp?.listingGainPercentage !== undefined
    ? Number(ipo.gmp.listingGainPercentage)
    : (actualListingPrice && issuePrice > 0 ? Number((((actualListingPrice - issuePrice) / issuePrice) * 100).toFixed(2)) : gmpPercent);
  const currentPrice = ipo.gmp?.currentPrice && Number(ipo.gmp.currentPrice) > 0 ? Number(ipo.gmp.currentPrice) : (isListed ? actualListingPrice : null);
  const currentGain = currentPrice && issuePrice > 0 ? Number((currentPrice - issuePrice).toFixed(2)) : null;
  const currentGainPercent = currentPrice && issuePrice > 0 ? Number((((currentPrice - issuePrice) / issuePrice) * 100).toFixed(2)) : null;

  // Timeline status computation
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
    if (stepIdx === 0) return 'active';
    return 'pending';
  };

  const scheduleSteps = [
    { label: 'Bidding Opens', date: formatDate(ipo.opendate), status: getStepStatus(0) },
    { label: 'Bidding Closes', date: formatDate(ipo.closedate), status: getStepStatus(1) },
    { label: 'Allotment Date', date: formatDate(ipo.allotmentdate), status: getStepStatus(2) },
    { label: 'Refunds / Unblock', date: formatDate(ipo.refunddate || ipo.allotmentdate), status: getStepStatus(3), hasInfo: true },
    { label: 'Tentative Listing', date: formatDate(ipo.listingdate), status: getStepStatus(4) },
  ];

  // Editorial details & lot tiers
  const editorial = generateIpoEditorial(ipo);
  const lotTiers = calculateLotTiers(ipo);
  const reservations = getCategoryReservationList(ipo);

  // Subscription calculations
  const totalSubVal = parseFloat(ipo.totalSubscription) || Number(ipo.subscription?.total || 0);
  const qibVal = Number(ipo.subscription?.qib || 0) > 0 ? `${ipo.subscription.qib}x` : '—';
  const niiVal = Number(ipo.subscription?.nii || 0) > 0 ? `${ipo.subscription.nii}x` : '—';
  const riiVal = Number(ipo.subscription?.retail || 0) > 0 ? `${ipo.subscription.retail}x` : '—';

  const updatedDate = ipo.lastupdated ? new Date(ipo.lastupdated) : null;
  const formattedAsOf = updatedDate && !Number.isNaN(updatedDate.getTime())
    ? `As of ${updatedDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}, ${updatedDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}`
    : 'Live Primary Market Feed';

  return (
    <div className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-4 z-[1000]">
      <div className="bg-white rounded-2xl w-full max-w-[860px] max-h-[90vh] overflow-y-auto shadow-xl border border-slate-200 relative">
        {/* Header Row */}
        <div className="px-6 sm:px-8 py-5 border-b border-slate-100 flex justify-between items-start sticky top-0 bg-gradient-to-r from-white via-rose-50/35 to-blue-50/40 z-10">
          <div className="flex items-center gap-3.5">
            <CompanyLogo
              companyName={companyName}
              symbol={ipo.Symbol}
              logoUrl={ipo.logoUrl || ipo.logo}
              size={48}
            />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
                  {displayTitle}
                </h2>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                  isSME ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-blue-50 text-blue-700 border-blue-200'
                }`}>
                  {isSME ? 'SME' : 'MAINBOARD'}
                </span>
              </div>
              <p className="text-xs text-slate-500 font-normal mt-0.5">
                Symbol: <span className="font-semibold text-slate-700">{ipo.Symbol || 'EQUITY'}</span> • {ipo.industry || 'Market Offer'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <div className={`text-base sm:text-lg font-extrabold ${minInvestment > 0 ? 'text-red-600' : 'text-slate-800'}`}>
                {minInvestment > 0 ? formatCurrency(minInvestment) : 'To Be Announced'}
                {hasLotSize && (
                  <span className="text-xs font-medium text-slate-500 ml-1">/{lotSize.toLocaleString('en-IN')} shares</span>
                )}
              </div>
              <div className="text-[11px] text-slate-500 font-medium">
                Min. Retail Investment
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors ml-2"
              aria-label="Close modal"
            >
              <X size={15} weight="bold" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="px-6 sm:px-8 py-6 space-y-7">
          {isClosedOrListed && (
            <div className="rounded-xl border border-slate-200 bg-gradient-to-br from-white via-blue-50/35 to-emerald-50/35 p-4">
              <div className="text-xs font-extrabold text-slate-900 mb-3">
                Listing <span className="text-red-600">Report</span> &amp; Current Price
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-white rounded-lg border border-slate-200 p-2.5">
                  <div className="text-slate-500 text-[10px]">Issue Price</div>
                  <div className="font-bold text-slate-900 mt-0.5">{issuePrice > 0 ? `₹${issuePrice}` : 'TBA'}</div>
                </div>
                <div className="bg-white rounded-lg border border-slate-200 p-2.5">
                  <div className="text-slate-500 text-[10px]">Listing Price</div>
                  <div className="font-bold text-blue-700 mt-0.5">
                    {actualListingPrice ? `₹${actualListingPrice}` : (!isListed && gmpPrice > 0 && issuePrice > 0 ? `₹${issuePrice + gmpPrice} (Est.)` : (isListed ? 'Awaiting' : 'Pending'))}
                  </div>
                </div>
                <div className="bg-white rounded-lg border border-slate-200 p-2.5">
                  <div className="text-slate-500 text-[10px]">Listing Gain</div>
                  <div className={`font-bold mt-0.5 ${listingGain >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {(actualListingPrice || gmpPrice > 0) ? `${listingGain >= 0 ? '+' : ''}₹${listingGain} (${listingGainPercent >= 0 ? '+' : ''}${listingGainPercent}%)` : 'Pending'}
                  </div>
                </div>
                <div className="bg-white rounded-lg border border-slate-200 p-2.5">
                  <div className="text-slate-500 text-[10px]">Current Price</div>
                  <div className={`font-bold mt-0.5 ${currentPrice ? (currentGain >= 0 ? 'text-emerald-600' : 'text-red-600') : 'text-slate-500'}`}>
                    {currentPrice ? `₹${currentPrice} (${currentGainPercent >= 0 ? '+' : ''}${currentGainPercent}%)` : (isListed ? 'Awaiting' : 'Not Listed')}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 1: Natural Editorial Overview */}
          <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-200/60">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <FileText size={15} weight="bold" className="text-red-600" aria-hidden="true" />
                <span>Issue Overview &amp; <span className="text-red-600">Summary</span></span>
              </h3>
              <Link
                href={`/ipo/${ipo.ipoId || ipo.Symbol}`}
                className="text-xs font-bold text-red-600 hover:text-red-700 underline inline-flex items-center gap-1"
              >
                Open Full Dedicated Page
                <ArrowSquareOut size={12} weight="bold" aria-hidden="true" />
              </Link>
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
              {editorial.paragraphs.slice(0, 4).map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
          </div>

          {/* SECTION 2: Key Details Grid */}
          <div>
            <h3 className="text-sm font-bold text-slate-800 mb-3.5">
              Key Offering Details
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-4 gap-x-4 bg-white border border-slate-200 rounded-xl p-4">
              <div>
                <div className="text-[11px] text-slate-500 mb-0.5">Price Range</div>
                <div className="text-xs sm:text-sm font-semibold text-slate-800">
                  {minPrice > 0 && maxPrice > 0
                    ? (minPrice === maxPrice ? `₹${minPrice}` : `₹${minPrice} - ₹${maxPrice}`)
                    : maxPrice > 0
                      ? `₹${maxPrice}`
                      : 'To Be Announced'}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 mb-0.5">Lot Size</div>
                <div className="text-xs sm:text-sm font-semibold text-slate-800">
                  {hasLotSize ? `${lotSize.toLocaleString('en-IN')} Shares` : 'To Be Announced'}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 mb-0.5">Total Issue Size</div>
                <div className="text-xs sm:text-sm font-semibold text-slate-800">
                  {ipo.issuesize > 0 ? formatCrores(ipo.issuesize) : 'To Be Announced'}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 mb-0.5">Face Value</div>
                <div className="text-xs sm:text-sm font-semibold text-slate-800">
                  {ipo.faceValue ? `₹${ipo.faceValue} per share` : 'To Be Announced'}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 mb-0.5">Listing At</div>
                <div className="text-xs sm:text-sm font-semibold text-slate-800 truncate">
                  {Array.isArray(ipo.exchange) && ipo.exchange.length > 0 ? ipo.exchange.join(', ') : 'NSE, BSE'}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 mb-0.5">Retail Quota</div>
                <div className="text-xs sm:text-sm font-semibold text-slate-800">
                  {isSME ? 'Not less than 50%' : 'Not less than 35%'}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 mb-0.5">QIB Quota</div>
                <div className="text-xs sm:text-sm font-semibold text-slate-800">
                  {isSME ? 'Up to 50%' : 'Not more than 50%'}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 mb-0.5">RHP Document</div>
                {ipo.rhpUrl && ipo.rhpUrl !== '#' ? (
                  <a
                    href={ipo.rhpUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs sm:text-sm font-semibold text-blue-600 underline hover:text-blue-700 inline-flex items-center gap-1"
                  >
                    RHP PDF
                    <ArrowSquareOut size={12} weight="bold" aria-hidden="true" />
                  </a>
                ) : (
                  <span className="text-xs sm:text-sm font-semibold text-slate-400">Not yet filed</span>
                )}
              </div>
            </div>
          </div>

          {/* SECTION 3: Lot Size & Bidding Investment Matrix */}
          {lotTiers.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-3">
                Lot Size & Application Investment Table
              </h3>

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2.5 px-3.5 font-semibold">Category</th>
                      <th className="py-2.5 px-3.5 font-semibold">Lots</th>
                      <th className="py-2.5 px-3.5 font-semibold">Shares</th>
                      <th className="py-2.5 px-3.5 font-semibold text-right">Amount Required</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {lotTiers.map((tier, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3.5 font-semibold text-slate-800">{tier.application}</td>
                        <td className="py-2.5 px-3.5 text-slate-700">{tier.lots} Lot{tier.lots > 1 ? 's' : ''}</td>
                        <td className="py-2.5 px-3.5 text-slate-700">{tier.shares.toLocaleString('en-IN')} shares</td>
                        <td className="py-2.5 px-3.5 font-bold text-slate-800 text-right">{formatCurrency(tier.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SECTION 4: Timetable Progress */}
          <div>
            <h3 className="text-sm font-bold text-slate-800 mb-4">
              Timetable & Key Milestones
            </h3>

            <div className="relative overflow-x-auto pb-3 pt-1">
              <div className="flex items-center justify-between min-w-[620px] relative px-3">
                {scheduleSteps.map((step, idx) => (
                  <div key={idx} className="flex-1 relative flex flex-col items-center text-center">
                    {idx > 0 && (
                      <div
                        className={`absolute top-3.5 right-[50%] w-full h-0.5 -z-0 ${
                          scheduleSteps[idx - 1].status === 'done' ? 'bg-slate-500' : 'bg-slate-200'
                        }`}
                      />
                    )}

                    <div className="z-10 bg-white mb-2.5">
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

                    <div className="text-xs font-semibold text-slate-800">
                      {step.date}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1 justify-center font-normal">
                      <span>{step.label}</span>
                      {step.hasInfo && <Info size={11} className="text-slate-400" aria-hidden="true" />}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* SECTION 5: Category Reservations & Subscription Rates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Category Reservations */}
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
              <h4 className="text-xs font-bold text-slate-800 mb-2.5 pb-1.5 border-b border-slate-200">
                Category Reservations
              </h4>
              <div className="space-y-2 text-xs">
                {reservations.map((res, idx) => (
                  <div key={idx} className="flex justify-between items-center text-slate-600">
                    <span className="font-normal text-slate-700">{res.category}</span>
                    <span className="font-semibold text-slate-800 text-right ml-2">{res.allocation}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Demand */}
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
              <h4 className="text-xs font-bold text-slate-800 mb-2.5 pb-1.5 border-b border-slate-200 flex justify-between">
                <span>Subscription Rates</span>
                <span className="text-slate-800 font-bold">{ipo.totalSubscription || totalSubVal}x Total</span>
              </h4>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between items-center text-slate-600">
                  <span>QIB Multiplier</span>
                  <span className="font-semibold text-slate-800">{qibVal}</span>
                </div>
                <div className="flex justify-between items-center text-slate-600">
                  <span>NII / HNI Multiplier</span>
                  <span className="font-semibold text-slate-800">{niiVal}</span>
                </div>
                <div className="flex justify-between items-center text-slate-600">
                  <span>Retail Multiplier</span>
                  <span className="font-semibold text-slate-800">{riiVal}</span>
                </div>
              </div>
              <p className="text-[10px] text-slate-400 mt-2 font-normal">
                {formattedAsOf}
              </p>
            </div>
          </div>

          {/* SECTION 6: Registrar Portal Details */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <div className="text-xs font-bold text-slate-800">
                Registrar: {ipo.registrarInfo?.name?.trim() || ipo.registrar?.trim() || 'To Be Announced'}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {ipo.registrarInfo?.email && `Email: ${ipo.registrarInfo.email} • `}
                {ipo.registrarInfo?.contact_number && `Phone: ${ipo.registrarInfo.contact_number}`}
              </div>
            </div>

            {ipo.registrarInfo?.website ? (
              <a
                href={ipo.registrarInfo.website}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-gray-outline text-xs py-1.5 px-3 shrink-0"
              >
                Check Allotment on Registrar
                <ArrowSquareOut size={12} weight="bold" aria-hidden="true" />
              </a>
            ) : (
              <Link
                href="/allotment-status"
                className="btn-gray-outline text-xs py-1.5 px-3 shrink-0"
              >
                Official Registrars Directory
              </Link>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 sm:px-8 py-4 border-t border-slate-100 flex justify-between items-center bg-slate-50/50">
          <Link
            href={`/ipo/${ipo.ipoId || ipo.Symbol}`}
            className="btn-gray-outline text-xs py-1.5 px-3.5"
          >
            Open Dedicated SEO Page ↗
          </Link>

          <button
            onClick={onClose}
            className="btn-dark-primary px-5 py-2 text-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
