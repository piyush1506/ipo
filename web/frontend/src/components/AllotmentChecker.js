'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  ArrowSquareOut,
  CheckCircle,
  Clock,
  MagnifyingGlass,
  WarningCircle,
  XCircle,
} from '@phosphor-icons/react';
import { fetchAllIPOs, getCachedIPOs, normalizeIpoStatus } from '../lib/ipoData';

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;

export default function AllotmentChecker({ defaultIpo = null }) {
  const [ipos, setIpos] = useState(() => (defaultIpo ? [defaultIpo] : getCachedIPOs()));
  const [selectedIpoId, setSelectedIpoId] = useState(
    () => (defaultIpo ? (defaultIpo.ipoId || defaultIpo.Symbol || '') : '')
  );
  const [panInput, setPanInput] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState([]);

  useEffect(() => {
    if (defaultIpo) return;
    let active = true;
    fetchAllIPOs()
      .then((list) => {
        if (!active || !Array.isArray(list) || list.length === 0) return;
        setIpos(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [defaultIpo]);

  const selectableIpos = useMemo(() => {
    const list = defaultIpo ? [defaultIpo] : ipos;
    return list.filter((item) => {
      const s = normalizeIpoStatus(item);
      return ['ALLOTTED', 'LISTED', 'CLOSED', 'OPEN'].includes(s);
    });
  }, [defaultIpo, ipos]);

  const activeIpo = useMemo(() => {
    if (defaultIpo) return defaultIpo;
    if (!selectedIpoId) return selectableIpos[0] || null;
    return (
      selectableIpos.find(
        (i) => String(i.ipoId || i.Symbol) === String(selectedIpoId)
      ) || selectableIpos[0] || null
    );
  }, [defaultIpo, selectedIpoId, selectableIpos]);

  const handleCheck = async (e) => {
    e.preventDefault();
    setError('');
    setResults([]);

    if (!activeIpo) {
      setError('Please select an IPO first.');
      return;
    }

    const pans = panInput
      .split(/[\s,;]+/)
      .map((p) => p.trim().toUpperCase())
      .filter(Boolean);

    if (pans.length === 0) {
      setError('Please enter a valid 10-character PAN (e.g. ABCDE1234F).');
      return;
    }

    const invalid = pans.find((p) => !PAN_REGEX.test(p));
    if (invalid) {
      setError(`Invalid PAN format: "${invalid}". Expected format like ABCDE1234F.`);
      return;
    }

    setChecking(true);
    try {
      const res = await fetch('/api/allotment/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipoId: activeIpo.ipoId,
          symbol: activeIpo.Symbol,
          companyName: activeIpo.companyName || activeIpo.ipoName,
          accounts: pans.map((pan, idx) => ({
            accountId: `pan-${idx}`,
            panNumber: pan,
            holderName: `PAN ${idx + 1}`,
          })),
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Could not retrieve allotment status. Try the official registrar portal below.');
        return;
      }

      setResults(Array.isArray(json.results) ? json.results : []);
    } catch {
      setError('Network error while checking allotment. You can verify directly on the official registrar portal below.');
    } finally {
      setChecking(false);
    }
  };

  const registrarWebsite = activeIpo?.registrarInfo?.website?.trim() || '';
  const registrarName =
    activeIpo?.registrarInfo?.name?.trim() ||
    activeIpo?.registrar?.trim() ||
    'Official Registrar';

  return (
    <section className="bg-gradient-to-br from-white via-rose-50/35 to-blue-50/40 rounded-md border border-slate-200 p-4 sm:p-6 shadow-xs mb-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-200/80">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-5 rounded-full bg-red-600 inline-block" aria-hidden="true" />
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
            Instant PAN <span className="text-red-600">Allotment Checker</span>
          </h2>
        </div>
        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
          PAN is never stored
        </span>
      </div>

      <form onSubmit={handleCheck} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        {!defaultIpo && (
          <div className="md:col-span-5">
            <label htmlFor="allotment-ipo-select" className="block text-xs font-bold text-slate-700 mb-1.5">
              Select IPO
            </label>
            <select
              id="allotment-ipo-select"
              value={activeIpo ? (activeIpo.ipoId || activeIpo.Symbol) : ''}
              onChange={(e) => {
                setSelectedIpoId(e.target.value);
                setResults([]);
                setError('');
              }}
              className="w-full h-10 px-3 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-800 outline-none focus:border-red-500"
            >
              {selectableIpos.length === 0 ? (
                <option value="">No Closed / Allotted IPOs available</option>
              ) : (
                selectableIpos.map((item) => (
                  <option key={item.ipoId || item.Symbol} value={item.ipoId || item.Symbol}>
                    {item.companyName || item.ipoName} ({normalizeIpoStatus(item)})
                  </option>
                ))
              )}
            </select>
          </div>
        )}

        <div className={defaultIpo ? 'md:col-span-8' : 'md:col-span-4'}>
          <label htmlFor="allotment-pan-input" className="block text-xs font-bold text-slate-700 mb-1.5">
            PAN Number <span className="text-slate-400 font-normal">(comma-separated for multiple)</span>
          </label>
          <input
            id="allotment-pan-input"
            type="text"
            value={panInput}
            onChange={(e) => setPanInput(e.target.value.toUpperCase())}
            placeholder="e.g. ABCDE1234F"
            maxLength={120}
            className="w-full h-10 px-3.5 rounded-md border border-slate-300 bg-white text-xs font-semibold uppercase tracking-wider text-slate-900 placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 outline-none focus:border-red-500"
          />
        </div>

        <div className={defaultIpo ? 'md:col-span-4' : 'md:col-span-3'}>
          <button
            type="submit"
            disabled={checking || !activeIpo}
            className="w-full h-10 px-4 rounded-md bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer"
          >
            <MagnifyingGlass size={14} weight="bold" aria-hidden="true" />
            <span>{checking ? 'Checking...' : 'Check Allotment'}</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="mt-3 p-3 rounded-md bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-start gap-2">
          <WarningCircle size={16} weight="bold" className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {results.length > 0 && (
        <div className="mt-4 space-y-2.5">
          {results.map((r, idx) => {
            const isAllotted = r.status === 'ALLOTTED';
            const isNotAllotted = r.status === 'NOT_ALLOTTED';
            return (
              <div
                key={`${r.panMasked}-${idx}`}
                className={`p-3.5 rounded-md border flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white ${
                  isAllotted
                    ? 'border-emerald-300 border-l-4 border-l-emerald-500'
                    : isNotAllotted
                      ? 'border-red-200 border-l-4 border-l-red-500'
                      : 'border-amber-200 border-l-4 border-l-amber-500'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {isAllotted ? (
                    <CheckCircle size={20} weight="fill" className="text-emerald-600 shrink-0" aria-hidden="true" />
                  ) : isNotAllotted ? (
                    <XCircle size={20} weight="fill" className="text-red-600 shrink-0" aria-hidden="true" />
                  ) : (
                    <Clock size={20} weight="fill" className="text-amber-600 shrink-0" aria-hidden="true" />
                  )}
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      PAN: {r.panMasked}{' '}
                      <span
                        className={`ml-1.5 px-2 py-0.5 rounded text-[10px] font-bold ${
                          isAllotted
                            ? 'bg-emerald-50 text-emerald-700'
                            : isNotAllotted
                              ? 'bg-red-50 text-red-600'
                              : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {r.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {r.errorMessage
                        ? r.errorMessage
                        : isAllotted
                          ? `Shares Allotted: ${r.sharesAllotted} (Applied: ${r.sharesApplied || r.sharesAllotted})`
                          : `Refund / Mandate Status: ${r.refundStatus || 'Pending'}`}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeIpo && (
        <div className="mt-4 pt-3 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-600">
            Registrar: <strong className="text-slate-900">{registrarName}</strong>
          </span>
          {registrarWebsite && (
            <a
              href={registrarWebsite}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:text-red-600 font-bold inline-flex items-center gap-1"
            >
              Open Official Registrar Portal
              <ArrowSquareOut size={13} weight="bold" aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </section>
  );
}
