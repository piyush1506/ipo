'use client';
import { CheckCircle, Clock } from '@phosphor-icons/react';
import { formatCrores, formatCurrency, formatDate, normalizeIpoStatus } from '../lib/ipoData';
import CompanyLogo from './CompanyLogo';

export default function IpoTableView({ ipos, onViewDetails }) {
  if (!ipos || ipos.length === 0) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left min-w-[780px]">
          <thead>
            <tr className="bg-gradient-to-r from-slate-50 via-blue-50/60 to-rose-50/50 border-b border-slate-200">
              <th className="py-3.5 px-4.5 text-xs font-bold uppercase tracking-wider text-slate-700">Company & Symbol</th>
              <th className="py-3.5 px-4 text-xs font-bold uppercase tracking-wider text-slate-700">Timeline / Status</th>
              <th className="py-3.5 px-4 text-xs font-bold uppercase tracking-wider text-slate-700">Offer / Price Band</th>
              <th className="py-3.5 px-4 text-xs font-bold uppercase tracking-wider text-slate-700">Investment / Lot</th>
              <th className="py-3.5 px-4 text-xs font-bold uppercase tracking-wider text-slate-700">Issue Size</th>
              <th className="py-3.5 px-4 text-xs font-bold uppercase tracking-wider text-slate-700">Demand (Subscription)</th>
              <th className="py-3.5 px-4.5 text-xs font-bold uppercase tracking-wider text-right text-slate-700">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ipos.map((ipo) => {
              const isSME = (ipo.issueType || '').toUpperCase() === 'SME';
              const minPrice = Number(ipo.priceband?.min || 0);
              const maxPrice = Number(ipo.priceband?.max || ipo.cutoffPrice || minPrice || 0);
              const lotSize = Number(ipo.lotsize || 0);
              const hasLotSize = lotSize > 1;
              const minInvestment = maxPrice > 0 && hasLotSize ? maxPrice * lotSize : 0;
              const subscriptionNum = parseFloat(ipo.totalSubscription) || 0;

              const normStatus = normalizeIpoStatus(ipo);
              const isListed = normStatus === 'LISTED';
              const isClosed = ['CLOSED', 'LISTED', 'ALLOTTED'].includes(normStatus);
              const isOpen = normStatus === 'OPEN';
              const companyName = ipo.companyName || ipo.ipoName || 'IPO Offering';
              const listingPrice = ipo.gmp?.listingPrice && Number(ipo.gmp.listingPrice) > 0 ? Number(ipo.gmp.listingPrice) : null;
              const currentPrice = ipo.gmp?.currentPrice && Number(ipo.gmp.currentPrice) > 0 ? Number(ipo.gmp.currentPrice) : listingPrice;
              const listingGainPct = ipo.gmp?.listingGainPercentage !== null && ipo.gmp?.listingGainPercentage !== undefined
                ? Number(ipo.gmp.listingGainPercentage)
                : null;

              return (
                <tr
                  key={ipo.ipoId || ipo.Symbol}
                  className="groww-table-row cursor-pointer"
                  onClick={() => onViewDetails(ipo)}
                >
                  {/* Company & Symbol */}
                  <td className="py-4 px-4.5">
                    <div className="flex items-center gap-3">
                      <CompanyLogo
                        companyName={companyName}
                        symbol={ipo.Symbol}
                        logoUrl={ipo.logoUrl || ipo.logo}
                        size={38}
                        roundedClass="rounded-lg"
                      />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-slate-900 hover:text-red-600 transition-colors">
                            {companyName}
                          </span>
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                            isSME ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-blue-50 text-blue-700 border-blue-200'
                          }`}>
                            {isSME ? 'SME' : 'MAIN'}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500 font-medium">
                          {ipo.Symbol || 'EQUITY'} • {ipo.industry || 'Market Offer'}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Dates & Status */}
                  <td className="py-4 px-4">
                    <div className="flex flex-col gap-1">
                      <span className="text-xs font-semibold text-slate-800">
                        {isClosed
                          ? `Closed ${formatDate(ipo.closedate)}`
                          : ipo.opendate
                            ? `${formatDate(ipo.opendate)} - ${formatDate(ipo.closedate)}`
                            : 'Dates To Be Announced'}
                      </span>
                      <div>
                        {isClosed ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                            <CheckCircle size={11} weight="bold" aria-hidden="true" />
                            {normStatus === 'LISTED' ? 'Listed' : normStatus === 'ALLOTTED' ? 'Allotted' : 'Closed'}
                          </span>
                        ) : isOpen ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-600 text-white">
                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
                            Open Live
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200">
                            <Clock size={11} weight="bold" aria-hidden="true" />
                            Upcoming
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Price Range / Final Offer */}
                  <td className="py-4 px-4">
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-slate-900">
                        {isClosed && maxPrice > 0
                          ? `₹${maxPrice} (Final)`
                          : minPrice > 0 && maxPrice > 0
                            ? (minPrice === maxPrice ? `₹${minPrice}` : `₹${minPrice} - ₹${maxPrice}`)
                            : (maxPrice > 0 ? `₹${maxPrice}` : 'To Be Announced')}
                      </span>
                      {isClosed && maxPrice > 0 && (
                        <span className="text-[11px] text-slate-400 font-normal">Issue Price</span>
                      )}
                    </div>
                  </td>

                  {/* Min. Investment Fund / Lot or Listing Price / CMP */}
                  <td className="py-4 px-4">
                    {isListed && currentPrice ? (
                      <div className="flex flex-col">
                        <span className="text-sm font-extrabold text-emerald-700">
                          CMP: ₹{currentPrice.toLocaleString('en-IN')}
                        </span>
                        <span className="text-[11px] text-slate-500 font-normal">
                          {listingPrice ? `Listed: ₹${listingPrice}${listingGainPct !== null ? ` (${listingGainPct >= 0 ? '+' : ''}${listingGainPct}%)` : ''}` : 'Live Market Price'}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col">
                        <span className={`text-sm font-extrabold ${minInvestment > 0 && !isClosed ? 'text-red-600' : 'text-slate-900'}`}>
                          {isClosed
                            ? (hasLotSize ? `${lotSize.toLocaleString('en-IN')} Shares` : 'To Be Announced')
                            : minInvestment > 0 ? formatCurrency(minInvestment) : 'To Be Announced'}
                        </span>
                        <span className="text-[11px] text-slate-500 font-normal">
                          {isClosed ? 'Minimum Lot Size' : hasLotSize ? `${lotSize.toLocaleString('en-IN')} Shares (1 Lot)` : 'Lot size To Be Announced'}
                        </span>
                      </div>
                    )}
                  </td>

                  {/* Issue Size */}
                  <td className="py-4 px-4">
                    <span className="text-xs font-bold text-blue-700">
                      {ipo.issuesize > 0 ? formatCrores(ipo.issuesize) : 'To Be Announced'}
                    </span>
                  </td>

                  {/* Subscription */}
                  <td className="py-4 px-4">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-md border ${
                      subscriptionNum >= 1
                        ? 'text-red-600 bg-red-50 border-red-200'
                        : isClosed
                          ? 'text-slate-800 bg-slate-100 border-slate-300'
                          : subscriptionNum > 0
                            ? 'text-blue-700 bg-blue-50 border-blue-200'
                            : 'text-slate-500 bg-slate-50 border-slate-200'
                    }`}>
                      {ipo.totalSubscription || '0.0'}x {isClosed ? '(Final)' : ''}
                    </span>
                  </td>

                  {/* Action Buttons */}
                  <td className="py-4 px-4.5 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex gap-1.5 justify-end items-center">
                      <button
                        onClick={() => onViewDetails(ipo)}
                        className={`px-3.5 py-1.5 text-xs font-bold text-white rounded-lg transition-all shadow-xs ${
                          isOpen
                            ? 'bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700'
                            : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700'
                        }`}
                      >
                        {isClosed ? 'Listing Report' : 'Details'}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
