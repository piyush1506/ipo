'use client';
import { useState, useEffect, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  BookOpen,
  Buildings,
  Check,
  Clock,
  Fire,
  Lightning,
  ListBullets,
  RocketLaunch,
  Sparkle,
  SquaresFour,
  Warning,
} from '@phosphor-icons/react';
import Navbar from '../components/Navbar';
import IpoCard from '../components/IpoCard';
import IpoCardSkeleton from '../components/IpoCardSkeleton';
import IpoTableView from '../components/IpoTableView';
import Footer from '../components/Footer';
import CompanyLogo from '../components/CompanyLogo';
import {
  fetchAllIPOs,
  getCachedIPOs,
  formatCurrency,
  formatCrores,
  getDaysRemainingBadge,
  normalizeIpoList,
  normalizeIpoStatus,
} from '../lib/ipoData';

function HomeContent({ initialIpos = [] }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [ipos, setIpos] = useState(() => normalizeIpoList(initialIpos));
  const [loading, setLoading] = useState(initialIpos.length === 0);
  const [toastMessage, setToastMessage] = useState(null);

  // View Mode: 'GRID' or 'TABLE'
  const [viewMode, setViewMode] = useState('GRID');

  // Filters & State
  const [activeTab, setActiveTab] = useState('OPEN');
  const [quickFilter, setQuickFilter] = useState('ALL'); // ALL, CLOSING_SOON, HIGH_SUB, MAINBOARD, SME
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('DATE_DESC');

  // FAQ state
  const [openFaq, setOpenFaq] = useState(null);

  // Sync state with URL params on client navigation
  useEffect(() => {
    let isCurrent = true;

    queueMicrotask(() => {
      if (!isCurrent) return;

      const tabParam = searchParams.get('tab');
      if (tabParam && ['OPEN', 'UPCOMING', 'CLOSED', 'SME', 'ALL'].includes(tabParam.toUpperCase())) {
        setActiveTab((prev) => (prev !== tabParam.toUpperCase() ? tabParam.toUpperCase() : prev));
      }
      const searchParam = searchParams.get('search');
      if (searchParam !== null) {
        setSearchQuery((prev) => (prev !== searchParam ? searchParam : prev));
      }
    });

    const handleTabEvent = (event) => {
      const nextTab = String(event?.detail || '').toUpperCase();
      if (['OPEN', 'UPCOMING', 'CLOSED', 'SME', 'ALL'].includes(nextTab)) {
        setActiveTab(nextTab);
      }
    };

    window.addEventListener('pkc-tab-change', handleTabEvent);

    return () => {
      isCurrent = false;
      window.removeEventListener('pkc-tab-change', handleTabEvent);
    };
  }, [searchParams]);

  // Load real Upstox IPOs
  const loadIpos = async (isInitial = false) => {
    if (isInitial) setLoading(true);
    try {
      const data = await fetchAllIPOs();
      if (Array.isArray(data) && data.length > 0) {
        setIpos(data);
      }
    } catch (err) {
      console.error('Error fetching real IPOs:', err);
    } finally {
      if (isInitial) setLoading(false);
    }
  };

  // Real-time automatic data stream: instant cached mount + 60s interval + window focus refresh
  useEffect(() => {
    let isMounted = true;
    let retryTimeout;
    let retryDelay = 2000;

    // Instantly check local cache on mount for 0ms render
    const cached = getCachedIPOs();
    if (initialIpos.length === 0 && cached.length > 0) {
      queueMicrotask(() => {
        if (!isMounted) return;
        setIpos(normalizeIpoList(cached));
        setLoading(false);
      });
    }

    const loadInitialData = async () => {
      try {
        const data = await fetchAllIPOs();
        if (isMounted && Array.isArray(data) && data.length > 0) {
          setIpos(data);
          retryDelay = 2000;
        } else if (isMounted) {
          retryTimeout = setTimeout(loadInitialData, retryDelay);
          retryDelay = Math.min(retryDelay * 2, 30000);
        }
      } catch (err) {
        console.error('Error fetching initial IPOs:', err);
        if (isMounted) {
          retryTimeout = setTimeout(loadInitialData, retryDelay);
          retryDelay = Math.min(retryDelay * 2, 30000);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadInitialData();

    const interval = setInterval(() => {
      loadIpos(false);
    }, 60000);

    const handleFocus = () => {
      loadIpos(false);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadIpos(false);
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      isMounted = false;
      clearTimeout(retryTimeout);
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [initialIpos]);

  // Direct full-screen navigation handler
  const handleNavigateToIpo = (ipo) => {
    const key = ipo.ipoId || ipo.Symbol;
    router.push(`/ipo/${key}`);
  };

  // Toast notifier
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Share handler
  const handleShare = (ipo) => {
    const url = typeof window !== 'undefined' ? `${window.location.origin}/ipo/${ipo.ipoId || ipo.Symbol}` : '';
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url);
      showToast(`Copied link for ${ipo.companyName || ipo.ipoName}!`);
    } else {
      showToast(`Link: ${url}`);
    }
  };

  // Filter & Sort IPOs
  const filteredIpos = useMemo(() => {
    return ipos.filter(ipo => {
      const status = normalizeIpoStatus(ipo);
      if (activeTab === 'OPEN' && status !== 'OPEN') return false;
      if (activeTab === 'UPCOMING' && status !== 'UPCOMING') return false;
      if (activeTab === 'CLOSED' && status !== 'CLOSED' && status !== 'ALLOTTED' && status !== 'LISTED') return false;
      if (activeTab === 'SME' && (ipo.issueType || '').toUpperCase() !== 'SME') return false;

      // Quick Chips Filter
      const type = (ipo.issueType || '').toUpperCase();
      const sub = parseFloat(ipo.totalSubscription) || 0;
      const daysBadge = getDaysRemainingBadge(ipo.opendate, ipo.closedate, status);

      if (quickFilter === 'HIGH_SUB' && sub < 1.0) return false;
      if (quickFilter === 'CLOSING_SOON' && daysBadge.type !== 'urgent') return false;
      if (quickFilter === 'MAINBOARD' && type === 'SME') return false;
      if (quickFilter === 'SME' && type !== 'SME') return false;

      // Search Query Filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const nameMatch = (ipo.companyName || '').toLowerCase().includes(query);
        const symbolMatch = (ipo.Symbol || '').toLowerCase().includes(query);
        const industryMatch = (ipo.industry || '').toLowerCase().includes(query);
        if (!nameMatch && !symbolMatch && !industryMatch) return false;
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'DATE_DESC') {
        if (activeTab === 'CLOSED') {
          const sa = normalizeIpoStatus(a);
          const sb = normalizeIpoStatus(b);
          const rank = (s) => (s === 'LISTED' ? 0 : s === 'ALLOTTED' ? 1 : 2);
          const ra = rank(sa);
          const rb = rank(sb);
          if (ra !== rb) return ra - rb;
          if (sa === 'LISTED' && sb === 'LISTED') {
            const la = a.listingdate ? new Date(a.listingdate).getTime() : 0;
            const lb = b.listingdate ? new Date(b.listingdate).getTime() : 0;
            if (lb !== la) return lb - la;
          }
        }
        const da = a.opendate ? new Date(a.opendate).getTime() : 0;
        const db = b.opendate ? new Date(b.opendate).getTime() : 0;
        if (db !== da) return db - da;
        return (b.issuesize || 0) - (a.issuesize || 0);
      }
      if (sortBy === 'DATE_ASC') {
        const da = a.opendate ? new Date(a.opendate).getTime() : Number.MAX_SAFE_INTEGER;
        const db = b.opendate ? new Date(b.opendate).getTime() : Number.MAX_SAFE_INTEGER;
        return da - db;
      }
      if (sortBy === 'SIZE_DESC') {
        return (b.issuesize || 0) - (a.issuesize || 0);
      }
      if (sortBy === 'SUB_DESC') {
        return (parseFloat(b.totalSubscription) || 0) - (parseFloat(a.totalSubscription) || 0);
      }
      return 0;
    });
  }, [ipos, activeTab, quickFilter, searchQuery, sortBy]);

  // Spotlight IPOs (Top 3 open offerings)
  const spotlightIpos = useMemo(() => {
    return ipos
      .filter(i => normalizeIpoStatus(i) === 'OPEN')
      .slice(0, 3);
  }, [ipos]);

  // Benchmark / recent IPOs to display when Open tab is empty
  const benchmarkIpos = useMemo(() => {
    return [...ipos]
      .sort((a, b) => {
        const da = a.opendate ? new Date(a.opendate).getTime() : 0;
        const db = b.opendate ? new Date(b.opendate).getTime() : 0;
        if (db !== da) return db - da;
        return (b.issuesize || 0) - (a.issuesize || 0);
      })
      .slice(0, 6);
  }, [ipos]);

  // Aggregated Counts & Stats
  const metrics = useMemo(() => {
    const openCount = ipos.filter(i => normalizeIpoStatus(i) === 'OPEN').length;
    const upcomingCount = ipos.filter(i => normalizeIpoStatus(i) === 'UPCOMING').length;
    const closedCount = ipos.filter(i => {
      const s = normalizeIpoStatus(i);
      return s === 'CLOSED' || s === 'ALLOTTED' || s === 'LISTED';
    }).length;
    const smeCount = ipos.filter(i => (i.issueType || '').toUpperCase() === 'SME').length;
    const totalPipelineValue = ipos.reduce((acc, curr) => acc + (curr.issuesize || 0), 0);

    return {
      openCount,
      upcomingCount,
      closedCount,
      smeCount,
      totalPipelineValue
    };
  }, [ipos]);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-slate-50 via-white to-slate-100/80">
      <Navbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectTab={setActiveTab}
        activeTab={activeTab}
      />

      {/* Live IPO market metrics — sourced from the current IPO feed */}
      <div className="bg-white border-b border-slate-200 py-2.5 px-4 md:px-5 text-[11px] md:text-xs text-slate-600 overflow-x-auto no-scrollbar whitespace-nowrap">
        <div className="max-w-[1240px] mx-auto flex items-center gap-5 md:gap-8">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-slate-500">Open IPOs</span>
            <span className="font-bold text-emerald-700 tabular-nums">{metrics.openCount}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-slate-500">Upcoming</span>
            <span className="font-bold text-slate-900 tabular-nums">{metrics.upcomingCount}</span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5">
            <span className="font-semibold text-slate-500">Recently closed / listed</span>
            <span className="font-bold text-slate-900 tabular-nums">{metrics.closedCount}</span>
          </div>
          <div className="hidden md:flex items-center gap-1.5">
            <span className="font-semibold text-slate-500">Issue pipeline</span>
            <span className="font-bold text-slate-900">{formatCrores(metrics.totalPipelineValue)}</span>
          </div>
          <div className="flex items-center gap-1.5 ml-auto">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[10px] uppercase tracking-wider">
              <span className="pulse-live"></span>
              IPO FEED
            </span>
            <span className="text-slate-700 font-semibold">{ipos.length} tracked</span>
          </div>
        </div>
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="animate-toast fixed top-[66px] md:top-[76px] right-4 left-4 sm:left-auto sm:right-6 z-[1000] bg-white text-slate-900 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-lg border border-emerald-200 flex items-center gap-2">
          <Check size={14} weight="bold" className="text-emerald-600 shrink-0" aria-hidden="true" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}

      {/* Hero Header & Pill Tabs */}
      <section id="tab-container" className="bg-gradient-to-br from-white via-emerald-50/40 to-blue-50/50 border-b border-slate-200 pt-4 pb-4 px-4 md:pt-8 md:pb-6 md:px-5">
        <div className="max-w-[1240px] mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 md:gap-4 mb-4 md:mb-6">
            <div>
              <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
                Initial Public Offerings <span className="text-emerald-600">(IPOs)</span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 font-normal">
                Apply for <span className="font-semibold text-emerald-600">live offerings</span> and track upcoming Indian market issues streamed directly from Upstox
              </p>
            </div>

            {/* Quick Metrics: 3-up mobile app strip on <md, inline pills on >=md */}
            <div className="grid grid-cols-3 gap-2 md:flex md:gap-2.5">
              <div className="bg-emerald-50 border border-emerald-200 rounded-md px-2.5 py-1.5 md:px-3.5 flex items-center justify-center md:justify-start gap-1.5 shadow-2xs">
                <span className="pulse-live"></span>
                <span className="text-[11px] md:text-xs font-bold text-emerald-700 truncate">
                  {loading ? '...' : metrics.openCount} Open
                </span>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5 md:px-3.5 flex items-center justify-center md:justify-start gap-1.5 shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0"></span>
                <span className="text-[11px] md:text-xs font-bold text-amber-800 truncate">
                  {loading ? '...' : metrics.upcomingCount} Upcoming
                </span>
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-md px-2.5 py-1.5 md:px-3.5 flex items-center justify-center md:justify-start gap-1 shadow-2xs">
                <span className="text-[11px] md:text-xs font-bold text-emerald-600 truncate">
                  <span className="hidden md:inline">Total Pipeline: </span>
                  {loading ? '...' : formatCrores(metrics.totalPipelineValue)}
                </span>
              </div>
            </div>
          </div>

          {/* Primary Pill Tabs */}
          <div className="flex gap-1.5 md:gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {[
              { id: 'OPEN', label: `Open now (${metrics.openCount})` },
              { id: 'UPCOMING', label: `Upcoming (${metrics.upcomingCount})` },
              { id: 'CLOSED', label: `Recently Listed (${metrics.closedCount})` },
              { id: 'SME', label: `SME Platform (${metrics.smeCount})` },
              { id: 'ALL', label: `All Offerings (${ipos.length})` }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`groww-tab ${activeTab === tab.id ? 'active' : ''}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Spotlight Carousel / Strip for Open IPOs (Horizontal app carousel on mobile) */}
      {spotlightIpos.length > 0 && activeTab === 'OPEN' && !searchQuery && (
        <section className="max-w-[1240px] mx-auto mt-4 md:mt-6 px-4 md:px-5 w-full">
          <div className="flex items-center justify-between mb-2.5 md:mb-3">
            <div className="flex items-center gap-1.5">
              <Sparkle size={16} weight="fill" className="text-emerald-600" aria-hidden="true" />
              <h2 className="text-xs font-bold text-emerald-600 uppercase tracking-wider">
                In the Spotlight
              </h2>
            </div>
            <span className="md:hidden text-[10px] font-semibold text-slate-400">Swipe →</span>
          </div>
          <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 -mx-4 px-4 md:mx-0 md:px-0 md:grid md:grid-cols-3 md:gap-4 no-scrollbar">
            {spotlightIpos.map((ipo) => {
              const maxP = Number(ipo.priceband?.max || ipo.cutoffPrice || ipo.priceband?.min || 0);
              const lotSize = Number(ipo.lotsize || 0);
              const minInv = maxP > 0 && lotSize > 1 ? maxP * lotSize : 0;

              return (
                <div
                  key={ipo.ipoId || ipo.Symbol}
                  onClick={() => handleNavigateToIpo(ipo)}
                  className="min-w-[84%] sm:min-w-[60%] md:min-w-0 snap-start bg-gradient-to-r from-white via-white to-emerald-50/50 border border-slate-200 border-l-4 border-l-emerald-500 hover:border-emerald-300 rounded-md p-3.5 md:p-4 flex items-center justify-between gap-3 cursor-pointer shadow-xs hover:shadow-md transition-all active:scale-[0.99]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CompanyLogo
                      companyName={ipo.companyName || ipo.ipoName}
                      symbol={ipo.Symbol}
                      logoUrl={ipo.logoUrl || ipo.logo}
                      size={38}
                      roundedClass="rounded-lg"
                    />
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 leading-tight truncate">
                        {ipo.companyName || ipo.ipoName}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 font-normal">
                        Min. Inv: <span className="font-bold text-emerald-600">{minInv > 0 ? formatCurrency(minInv) : 'To Be Announced'}</span> • <span className="font-semibold text-emerald-700">{ipo.totalSubscription || '0.0'}x Subscribed</span>
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleNavigateToIpo(ipo);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition-colors shrink-0"
                  >
                    View
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Content Area */}
      <main id="ipo-listings" className="max-w-[1240px] mx-auto mt-5 md:mt-7 px-4 md:px-5 w-full flex-1">
        {/* Quick Filter Chips & Controls Row */}
        <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-3 mb-4 md:mb-5">
          {/* Quick Filter Chips */}
          <div className="flex gap-1.5 flex-nowrap overflow-x-auto no-scrollbar md:flex-wrap md:overflow-visible items-center pb-0.5 md:pb-0">
            <span className="text-xs font-normal text-slate-500 shrink-0 hidden sm:inline">Filter:</span>
            {[
              { id: 'ALL', label: 'All', Icon: null },
              { id: 'HIGH_SUB', label: 'High Demand (>1x)', Icon: Fire },
              { id: 'CLOSING_SOON', label: 'Closing Soon', Icon: Lightning },
              { id: 'MAINBOARD', label: 'Mainboard Only', Icon: Buildings },
              { id: 'SME', label: 'SME Only', Icon: RocketLaunch }
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setQuickFilter(id)}
                className={`filter-chip inline-flex items-center gap-1.5 ${quickFilter === id ? 'active' : ''}`}
              >
                {Icon && <Icon size={12} weight="bold" aria-hidden="true" />}
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Right Controls: Sort & Grid/Table View Switcher */}
          <div className="flex gap-2 items-center justify-between md:justify-end">
            <select
              id="ipo-sort-select"
              name="sortBy"
              aria-label="Sort IPOs by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="flex-1 md:flex-none py-1.5 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer outline-none focus:border-emerald-500"
            >
              <option value="DATE_DESC">Bidding Date (Newest)</option>
              <option value="DATE_ASC">Bidding Date (Oldest)</option>
              <option value="SIZE_DESC">Issue Size (High to Low)</option>
              <option value="SUB_DESC">Subscription (Highest)</option>
            </select>

            {/* View Mode Switcher: Cards vs Table */}
            <div className="flex bg-slate-100 rounded-lg p-0.5 border border-slate-200">
              <button
                onClick={() => setViewMode('GRID')}
                title="Grid Card View"
                aria-label="Grid Card View"
                className={`p-1.5 rounded-md transition-all ${
                  viewMode === 'GRID' ? 'bg-white text-slate-700 shadow-2xs' : 'text-slate-400 hover:text-slate-700'
                }`}
              >
                <SquaresFour size={15} weight="bold" aria-hidden="true" />
              </button>
              <button
                onClick={() => setViewMode('TABLE')}
                title="List / Table View"
                aria-label="List / Table View"
                className={`p-1.5 rounded-md transition-all ${
                  viewMode === 'TABLE' ? 'bg-white text-slate-700 shadow-2xs' : 'text-slate-400 hover:text-slate-700'
                }`}
              >
                <ListBullets size={15} weight="bold" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Section Header */}
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <span className="w-1.5 h-5 rounded-full bg-emerald-600 inline-block" aria-hidden="true" />
              <span>
                {activeTab === 'OPEN' ? 'Open for Bidding' : activeTab === 'UPCOMING' ? 'Upcoming Offerings' : activeTab === 'CLOSED' ? 'Recently Listed' : activeTab === 'SME' ? 'SME Platform Issues' : 'All Offerings'}
              </span>
            </h2>
            <p className="text-xs text-slate-500 font-normal mt-0.5">
              Showing <span className="font-bold text-emerald-600">{filteredIpos.length}</span> real issues streamed from Upstox (Click any card to open full-screen detail)
            </p>
          </div>
        </div>

        {/* Dynamic IPO Listing: Grid or Table */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <IpoCardSkeleton key={i} />
            ))}
          </div>
        ) : filteredIpos.length > 0 ? (
          viewMode === 'GRID' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredIpos.map(ipo => (
                <IpoCard
                  key={ipo.ipoId || ipo.Symbol}
                  ipo={ipo}
                  onViewDetails={handleNavigateToIpo}
                  onShare={handleShare}
                />
              ))}
            </div>
          ) : (
            <IpoTableView
              ipos={filteredIpos}
              onViewDetails={handleNavigateToIpo}
              onShare={handleShare}
            />
          )
        ) : (
          <div className="space-y-6">
            <div className="bg-white rounded-md p-8 text-center border border-slate-200 shadow-2xs">
              <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center mx-auto mb-3">
                <Clock size={22} weight="bold" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-slate-800">
                {activeTab === 'OPEN' ? 'No IPOs Currently Accepting Live Bids Today' : 'No Offerings Match Your Filter'}
              </h3>
              <p className="text-xs text-slate-500 mt-1.5 max-w-lg mx-auto leading-relaxed">
                {activeTab === 'OPEN'
                  ? 'Indian stock exchange bidding windows operate Monday to Friday (10:00 AM – 5:00 PM IST). You can explore recently listed benchmark offerings or check upcoming issues in the pipeline below.'
                  : 'Try adjusting your search criteria or resetting filters to view all tracked market issues.'}
              </p>
              <div className="flex justify-center gap-3 mt-4">
                <button
                  onClick={() => { setActiveTab('CLOSED'); setQuickFilter('ALL'); setSearchQuery(''); }}
                  className="btn-dark-primary text-xs"
                >
                  View Recently Listed IPOs
                </button>
                <button
                  onClick={() => { setActiveTab('UPCOMING'); setQuickFilter('ALL'); setSearchQuery(''); }}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  View Upcoming Pipeline
                </button>
              </div>
            </div>

            {/* Display Benchmark / Recent IPOs so crawlers and visitors always see complete cards */}
            {benchmarkIpos.length > 0 && (
              <div>
                <h4 className="text-sm font-bold text-slate-800 mb-3">
                  Benchmark & Recent Indian IPO Issues
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {benchmarkIpos.map(ipo => (
                    <IpoCard
                      key={ipo.ipoId || ipo.Symbol}
                      ipo={ipo}
                      onViewDetails={handleNavigateToIpo}
                      onShare={handleShare}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 6. Comprehensive Educational Content Section (Hidden on mobile app view) */}
        <section className="hidden md:block mt-14 bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 shadow-sm space-y-10 text-slate-700">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-600 mb-3">
              <BookOpen size={14} weight="bold" className="text-emerald-600" aria-hidden="true" />
              <span>Complete Primary Market Masterclass</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mb-2">
              Comprehensive Guide to Indian <span className="text-emerald-600">Initial Public Offerings (IPOs)</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-3xl">
              An Initial Public Offering (IPO) is the process by which a privately-held Indian company raises capital from retail investors, High Net-worth Individuals (HNIs), and Qualified Institutional Buyers (QIBs) to list its equity shares on the National Stock Exchange (NSE) and Bombay Stock Exchange (BSE).
            </p>
          </div>

          {/* 4 Pillars Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs leading-relaxed">
            <div className="p-5 rounded-xl bg-gradient-to-br from-emerald-50/70 to-white border border-emerald-200/80 border-l-4 border-l-emerald-500 space-y-2">
              <h3 className="font-bold text-sm text-emerald-700 flex items-center gap-2">
                <span>1. Understanding Issue Pricing &amp; Cut-off Price</span>
              </h3>
              <p className="text-slate-600">
                Most Indian IPOs use a <strong>Book Building Process</strong> with a defined price band (e.g., ₹450 to ₹475 per share). Retail investors have the unique privilege of bidding at the <em>&ldquo;Cut-off Price&rdquo;</em>, which guarantees their bid will automatically match whatever final price the issuer and book-running lead managers determine upon closing.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-gradient-to-br from-blue-50/70 to-white border border-blue-200/80 border-l-4 border-l-blue-600 space-y-2">
              <h3 className="font-bold text-sm text-blue-700 flex items-center gap-2">
                <span>2. SEBI ASBA &amp; UPI 2.0 Bidding Framework</span>
              </h3>
              <p className="text-slate-600">
                Under SEBI regulations, physical cheques and direct cash debits are prohibited. Applications must be routed via <strong>ASBA (Application Supported by Blocked Amount)</strong> or <strong>UPI 2.0 Mandates</strong> (up to ₹5,00,000 per application). Your money never leaves your bank account until shares are officially allotted.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-gradient-to-br from-emerald-50/70 to-white border border-emerald-200/80 border-l-4 border-l-emerald-600 space-y-2">
              <h3 className="font-bold text-sm text-emerald-700 flex items-center gap-2">
                <span>3. Mainboard vs. SME Platform IPOs</span>
              </h3>
              <p className="text-slate-600">
                <strong>Mainboard IPOs</strong> feature established enterprises with minimum retail investments of approximately ₹14,000–₹15,000 per lot. In contrast, <strong>SME IPOs</strong> (listed on BSE SME or NSE Emerge) are tailored for early-stage and medium businesses, featuring higher minimum lot values (typically ₹1,00,000 to ₹1,40,000) and strict market maker liquidity provisions.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-gradient-to-br from-purple-50/70 to-white border border-purple-200/80 border-l-4 border-l-purple-600 space-y-2">
              <h3 className="font-bold text-sm text-purple-700 flex items-center gap-2">
                <span>4. The Allotment Lottery Mechanism &amp; Refunds</span>
              </h3>
              <p className="text-slate-600">
                When an IPO is oversubscribed in the retail category, shares are allotted through an automated, computerized lottery overseen by SEBI and exchange representatives. Every valid retail applicant has an equal chance of receiving one minimum lot. For unallotted applications, the UPI bank mandate hold is automatically revoked within T+2 days.
              </p>
            </div>
          </div>

          {/* Section: How to Analyze an IPO (DRHP/RHP Checklist) */}
          <div className="border-t border-slate-200 pt-8 space-y-4">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
              How to Evaluate an IPO: <span className="text-emerald-600">Fundamental Checklist</span> Before Bidding
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Evaluating an IPO requires analyzing the company’s Draft Red Herring Prospectus (DRHP) filed with SEBI rather than relying on market rumors or unofficial premiums. Here are the 4 fundamental pillars every retail investor should review:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                <span className="font-bold text-emerald-600 block">A. Objects of the Issue (Fresh Issue vs. OFS)</span>
                <p className="text-slate-600 leading-relaxed">
                  Look at how much of the capital is a <strong>Fresh Issue</strong> (injected directly into company operations, capex, or debt reduction) versus an <strong>Offer for Sale (OFS)</strong>, where existing promoters or venture funds are monetizing their stake without funds entering the company.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                <span className="font-bold text-blue-700 block">B. Financial Health &amp; Operating Margins</span>
                <p className="text-slate-600 leading-relaxed">
                  Review 3-year restated financials for compound annual growth rates (CAGR) in revenue, EBITDA margins, PAT (Profit After Tax), and Debt-to-Equity ratios. Consistent revenue expansion and positive free cash flows indicate underlying business strength.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                <span className="font-bold text-emerald-700 block">C. Valuation &amp; Peer Comparison</span>
                <p className="text-slate-600 leading-relaxed">
                  Compare the issuer&apos;s asking Price-to-Earnings (P/E) multiple, Return on Net Worth (RoNW), and Price-to-Book (P/B) value against already-listed domestic industry competitors. An aggressive asking valuation leaves minimal margin of safety for retail listing gains.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                <span className="font-bold text-purple-700 block">D. Promoter Pedigree &amp; Litigation Risks</span>
                <p className="text-slate-600 leading-relaxed">
                  Carefully read Section V (&ldquo;Risk Factors&rdquo;) in the RHP for pending regulatory lawsuits, promoter pledging, key customer concentration risks, and vendor dependency.
                </p>
              </div>
            </div>
          </div>

          {/* Section: Indian Primary Market Glossary */}
          <div className="border-t border-slate-200 pt-8 space-y-4">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
              Key Indian IPO Terminology &amp; <span className="text-blue-600">Glossary</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200/70">
                <strong className="text-emerald-600 block mb-1">ASBA</strong>
                <p className="text-slate-600">Application Supported by Blocked Amount. Money stays in your bank account until allotment.</p>
              </div>
              <div className="p-3.5 rounded-xl bg-blue-50/50 border border-blue-200/70">
                <strong className="text-blue-700 block mb-1">RHP (Red Herring Prospectus)</strong>
                <p className="text-slate-600">Official legal disclosure document detailing business operations, financials, and risks.</p>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200/70">
                <strong className="text-emerald-700 block mb-1">Cut-Off Price</strong>
                <p className="text-slate-600">The final issue price determined by the issuer. Retail bidders select this to avoid rejection.</p>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-200/70">
                <strong className="text-amber-800 block mb-1">Anchor Allocation</strong>
                <p className="text-slate-600">Institutional allocation (QIBs) finalized 1 day prior to the public opening with lock-in terms.</p>
              </div>
              <div className="p-3.5 rounded-xl bg-purple-50/50 border border-purple-200/70">
                <strong className="text-purple-700 block mb-1">Basis of Allotment</strong>
                <p className="text-slate-600">Official document published by the registrar detailing oversubscription ratios and lottery winners.</p>
              </div>
              <div className="p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-200/70">
                <strong className="text-indigo-700 block mb-1">T+3 Listing Timeline</strong>
                <p className="text-slate-600">SEBI mandate requiring equity shares to list on stock exchanges within 3 working days of closing.</p>
              </div>
            </div>
          </div>

          {/* Step-by-Step Registrar Verification */}
          <div className="border-t border-slate-200 pt-8">
            <h3 className="text-sm font-bold text-slate-900 mb-2">How to Verify Allotment on Official Registrars</h3>
            <p className="text-xs text-slate-600 leading-relaxed mb-4">
              Allotment status is compiled by SEBI-registered Registrars and Transfer Agents (RTAs) such as <strong>Link Intime India</strong>, <strong>KFin Technologies</strong>, <strong>Bigshare Services</strong>, and <strong>Maashitla Securities</strong>. To check your status:
            </p>
            <ol className="list-decimal pl-5 space-y-1.5 text-xs text-slate-600">
              <li>Identify the designated registrar from our IPO Detail or Allotment Status page.</li>
              <li>Click the direct registrar link to open their secure verification portal.</li>
              <li>Select the company name from the dropdown and enter your PAN number, Application Number, or DP Client ID.</li>
              <li>Submit to view your allotted share count and refund credit details instantly.</li>
            </ol>
          </div>
        </section>

        {/* 7. Comprehensive Statutory Financial Disclaimer Banner (Hidden on mobile app view) */}
        <section className="hidden md:block mt-10 bg-gradient-to-r from-emerald-50/80 via-amber-50/70 to-orange-50/70 border border-emerald-200/80 rounded-2xl p-6 sm:p-8 text-xs text-slate-700 space-y-3">
          <div className="flex items-center gap-2 font-bold text-emerald-700 text-sm">
            <Warning size={17} weight="bold" className="text-emerald-600" aria-hidden="true" />
            <span>Statutory Regulatory Notice &amp; Financial Risk Disclaimer</span>
          </div>
          <p className="leading-relaxed">
            <strong>pkctechs</strong> is an independent educational and financial market intelligence portal. We are <strong>NOT</strong> registered with the Securities and Exchange Board of India (SEBI) as an Investment Advisor (RIA) or Research Analyst (RA). None of the information, subscription data, calculations, or articles published on this platform constitute investment advice, buy/sell recommendations, or solicitations to participate in public issues.
          </p>
          <p className="leading-relaxed">
            Equity investments and Initial Public Offerings (IPOs) are subject to significant market risks, including the complete loss of invested principal. Historical subscription figures or unofficial Grey Market Premiums (GMP) do not guarantee positive listing gains. Always read the official Red Herring Prospectus (RHP) approved by SEBI and consult a certified SEBI-registered financial planner before making investment decisions.
          </p>
        </section>

        {/* 8. FAQ Section (Hidden on mobile app view) */}
        <section className="hidden md:block mt-10">
          <h3 className="text-lg font-extrabold text-slate-900 mb-4">
            Frequently Asked Questions about <span className="text-emerald-600">IPOs</span>
          </h3>
          <div className="flex flex-col gap-2.5">
            {[
              { q: 'How do I apply for an IPO using UPI?', a: 'You can apply for any active IPO by entering your UPI ID through your registered stockbroker or ASBA bank account. Once submitted, accept the mandate request on your UPI app (Google Pay, PhonePe, BHIM, etc.) to block the bidding amount.' },
              { q: 'What is the Cut-off Price in an IPO?', a: 'The cut-off price is the final price per share decided by the issuing company and merchant bankers. Individual retail bidders typically bid at the cut-off price to maximize their chances of allotment.' },
              { q: 'What is the difference between Mainboard and SME IPOs?', a: 'Mainboard IPOs are larger companies listed on the main NSE/BSE platforms with typical minimum investments around ₹14,000–₹15,000. SME IPOs are smaller emerging enterprises listed on BSE SME/NSE Emerge with larger lot sizes and minimum investments around ₹1,00,000–₹1,40,000.' },
              { q: 'When is the blocked money refunded if not allotted?', a: 'If you are not allotted shares, the funds hold is released on the Refund Initiation Date specified in the IPO timetable, typically 1 to 2 working days after the basis of allotment.' },
              { q: 'Can I apply for multiple lots in an oversubscribed IPO to increase chances?', a: 'Under SEBI retail allotment rules, oversubscribed IPOs are allotted via a computerized randomized lottery where each winner receives exactly one minimum lot. Applying for multiple lots under a single PAN does not increase your mathematical lottery probability.' },
              { q: 'What is Grey Market Premium (GMP) and is it reliable?', a: 'Grey Market Premium (GMP) is an unofficial, unregulated cash premium traded between private dealers before listing. It is not endorsed by SEBI, BSE, or NSE, and can fluctuate wildly. Investors should never base financial decisions solely on GMP.' },
              { q: 'What happens during the IPO listing day pre-open session?', a: 'On listing day, a special 45-minute Call Auction session takes place from 9:00 AM to 9:45 AM on NSE and BSE. Orders are matched to discover the official listing opening price before regular trading commences at 10:00 AM.' },
              { q: 'How do I verify if my IPO application was rejected due to technical errors?', a: 'You can verify rejection reasons by downloading the Bid Confirmation Slip from your broker portal or checking the designated registrar website once the basis of allotment is finalized.' }
            ].map((faq, idx) => (
              <div
                key={idx}
                className="bg-white rounded-xl border border-slate-200 hover:border-emerald-200 overflow-hidden transition-colors"
              >
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full px-5 py-3.5 text-left flex justify-between items-center text-sm font-semibold text-slate-800 hover:bg-emerald-50/40 transition-colors"
                >
                  <span>{faq.q}</span>
                  <span className="text-emerald-600 text-lg font-bold ml-3">
                    {openFaq === idx ? '−' : '+'}
                  </span>
                </button>
                {openFaq === idx && (
                  <div className="px-5 pb-4 text-xs text-slate-600 font-normal leading-relaxed border-t border-slate-100 pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default function Home({ initialIpos = [] }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
      <HomeContent initialIpos={initialIpos} />
    </Suspense>
  );
}
