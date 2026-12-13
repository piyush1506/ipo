// Dynamic Upstox IPO Data Service (Optimized with Persistent In-Memory & LocalStorage SWR Caching)
import { FALLBACK_IPOS } from '../data/fallbackIpos';

const getApiBase = () => {
  if (typeof window !== 'undefined') return '';
  return (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'https://api.pkctechs.in').replace(/\/$/, '');
};

const STORAGE_KEY = 'pkc_ipos_cache_v3';
const DETAILS_STORAGE_PREFIX = 'pkc_ipo_detail_';
const CACHE_FRESH_TTL = 3 * 60 * 1000; // 3 minutes fresh TTL
const CACHE_MAX_AGE = 24 * 60 * 60 * 1000; // 24 hours stale fallback

function toIndiaIsoDate(value) {
  if (!value || value === 'null' || value === '0000-00-00') return null;
  if (typeof value === 'string') {
    const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
  }
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime()) || d.getUTCFullYear() <= 1970) return null;
  return d.toISOString().slice(0, 10);
}

function getIndiaTodayIso() {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const map = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    return `${map.year}-${map.month}-${map.day}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function normalizeIpoStatus(ipo) {
  if (!ipo) return 'UPCOMING';
  const today = getIndiaTodayIso();
  const listingDate = toIndiaIsoDate(ipo.listingdate || ipo.listingDate);
  const allotmentDate = toIndiaIsoDate(ipo.allotmentdate || ipo.allotmentDate);
  const closeDate = toIndiaIsoDate(ipo.closedate || ipo.closeDate);
  const openDate = toIndiaIsoDate(ipo.opendate || ipo.openDate);

  if (listingDate && listingDate <= today) return 'LISTED';
  if (allotmentDate && allotmentDate <= today) return 'ALLOTTED';
  if (closeDate && closeDate < today) return 'CLOSED';
  if (openDate && openDate <= today && (!closeDate || closeDate >= today)) return 'OPEN';
  if (openDate && openDate > today) return 'UPCOMING';

  const raw = String(ipo.status || 'UPCOMING').trim().toUpperCase();
  if (['OPEN', 'UPCOMING', 'CLOSED', 'ALLOTTED', 'LISTED'].includes(raw)) return raw;
  return 'UPCOMING';
}

export function normalizeIpoRecord(ipo) {
  if (!ipo || typeof ipo !== 'object') return ipo;
  const normalizedStatus = normalizeIpoStatus(ipo);
  return {
    ...ipo,
    status: normalizedStatus,
    companyName: (ipo.companyName || ipo.ipoName || ipo.Symbol || 'IPO Offering').trim(),
  };
}

export function normalizeIpoList(list) {
  if (!Array.isArray(list)) return [];
  return list.map(normalizeIpoRecord);
}

// Client-side Memory Cache & Request Deduplication
let memoryIpoCache = null;
let memoryIpoTimestamp = 0;
const memoryDetailsCache = new Map();
const inFlightRequests = new Map();

/**
 * Synchronously retrieves cached IPOs instantly (0ms) from RAM or LocalStorage
 */
export function getCachedIPOs() {
  const now = Date.now();
  if (memoryIpoCache && Array.isArray(memoryIpoCache) && memoryIpoCache.length > 0) {
    return memoryIpoCache;
  }
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) || sessionStorage.getItem('pkc_ipos_cache');
      if (saved) {
        const parsed = JSON.parse(saved);
        const data = Array.isArray(parsed) ? parsed : (parsed.data || []);
        const timestamp = parsed.timestamp || 0;
        if (Array.isArray(data) && data.length > 0) {
          // Allow stale data up to 24 hours for instant 0ms initial render
          if (now - timestamp < CACHE_MAX_AGE || !parsed.timestamp) {
            const normalized = normalizeIpoList(data);
            memoryIpoCache = normalized;
            memoryIpoTimestamp = timestamp || (now - CACHE_FRESH_TTL); // mark for background refresh if older
            return normalized;
          }
        }
      }
    } catch (e) {}
  }
  return normalizeIpoList(FALLBACK_IPOS);
}

/**
 * Fetch all IPOs with non-blocking Stale-While-Revalidate pattern
 */
export async function fetchAllIPOs(filters = {}, forceRefresh = false) {
  const hasFilters = Boolean((filters.status && filters.status !== 'all') || (filters.type && filters.type !== 'all') || filters.search);
  const now = Date.now();

  // Instant fast return if fresh memory cache exists
  if (!hasFilters && !forceRefresh && memoryIpoCache && (now - memoryIpoTimestamp < CACHE_FRESH_TTL)) {
    return memoryIpoCache;
  }

  const params = new URLSearchParams();
  if (filters.status && filters.status !== 'all') params.append('status', filters.status);
  if (filters.type && filters.type !== 'all') params.append('type', filters.type);
  if (filters.search) params.append('search', filters.search);

  const qs = params.toString() ? `?${params.toString()}` : '';
  const base = getApiBase();
  const url = `${base}/api/ipos${qs}`;

  // Deduplicate inflight requests to avoid duplicate network calls
  if (inFlightRequests.has(url)) {
    return inFlightRequests.get(url);
  }

  const fetchPromise = (async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort('IPO list fetch timed out'), 12000);
    try {
      const res = await fetch(url, {
        cache: 'default',
        headers: { 'Accept': 'application/json' },
        signal: controller.signal
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          const normalized = normalizeIpoList(json.data);
          if (!hasFilters) {
            memoryIpoCache = normalized;
            memoryIpoTimestamp = Date.now();
            if (typeof window !== 'undefined') {
              try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify({
                  data: normalized,
                  timestamp: Date.now()
                }));
                sessionStorage.setItem('pkc_ipos_cache', JSON.stringify(normalized));
              } catch (e) {}
            }
          }
          return normalized;
        }
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        console.warn('Dynamic IPO fetch notice:', err?.message || err);
      }
    } finally {
      clearTimeout(timeoutId);
      inFlightRequests.delete(url);
    }
    // Return stale cache if network request fails or takes too long
    return memoryIpoCache || getCachedIPOs();
  })();

  inFlightRequests.set(url, fetchPromise);
  return fetchPromise;
}

/**
 * Fetch specific IPO details with caching
 */
export async function fetchIPODetails(id, forceRefresh = false) {
  if (!id) return null;
  const key = String(id).toLowerCase();
  const now = Date.now();

  // 1. Check in-memory details cache
  if (!forceRefresh && memoryDetailsCache.has(key)) {
    const cached = memoryDetailsCache.get(key);
    if (now - cached.timestamp < CACHE_FRESH_TTL) {
      return cached.data;
    }
  }

  // 2. Check in list cache (RAM or LocalStorage)
  const cachedList = memoryIpoCache || getCachedIPOs();
  const foundInList = cachedList.find(i => 
    String(i.ipoId).toLowerCase() === key || 
    (i.Symbol && i.Symbol.toLowerCase() === key)
  );

  const base = getApiBase();
  const url = `${base}/api/ipos/${encodeURIComponent(id)}`;

  if (inFlightRequests.has(url)) {
    return foundInList || inFlightRequests.get(url);
  }

  const fetchPromise = (async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort('IPO detail fetch timed out'), 12000);
    try {
      const res = await fetch(url, {
        cache: 'default',
        headers: { 'Accept': 'application/json' },
        signal: controller.signal
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const normalized = normalizeIpoRecord(json.data);
          memoryDetailsCache.set(key, { data: normalized, timestamp: Date.now() });
          return normalized;
        }
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        console.warn(`Dynamic IPO details notice for ${id}:`, err?.message || err);
      }
    } finally {
      clearTimeout(timeoutId);
      inFlightRequests.delete(url);
    }
    return foundInList || null;
  })();

  inFlightRequests.set(url, fetchPromise);
  return foundInList || fetchPromise;
}

// Indian Rupee currency formatting for funds
export function formatCurrency(amount) {
  if (amount === undefined || amount === null || isNaN(amount) || Number(amount) <= 0) {
    return 'To Be Announced';
  }
  return `₹${Math.round(Number(amount)).toLocaleString('en-IN')}`;
}

// Formats total funds and issue size in Crores
export function formatCrores(amount) {
  if (!amount || isNaN(amount) || Number(amount) <= 0) {
    return 'To Be Announced';
  }
  const num = Number(amount);
  if (num >= 1) {
    return `₹${num.toLocaleString('en-IN')} Cr`;
  }
  return `₹${(num * 100).toFixed(1)} Lakhs`;
}

export function formatDate(dateStr) {
  if (!dateStr || dateStr === 'null' || dateStr === '0000-00-00') return 'To Be Announced';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime()) || d.getFullYear() <= 1970) return 'To Be Announced';
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return 'To Be Announced';
  }
}

// Compute dynamic countdown / days left for IPO using India calendar dates
export function getDaysRemainingBadge(opendate, closedate, status) {
  const normStatus = (status || '').toUpperCase();
  if (normStatus === 'LISTED') {
    return { text: 'Listed', type: 'closed' };
  }
  if (normStatus === 'ALLOTTED') {
    return { text: 'Allotted', type: 'closed' };
  }
  if (normStatus === 'CLOSED') {
    return { text: 'Bidding Closed', type: 'closed' };
  }

  const todayIso = getIndiaTodayIso();
  const todayMs = new Date(`${todayIso}T00:00:00.000Z`).getTime();
  const openIso = toIndiaIsoDate(opendate);
  const closeIso = toIndiaIsoDate(closedate);

  // 1. Check if IPO has not opened yet
  if (openIso) {
    const diffDays = Math.round((new Date(`${openIso}T00:00:00.000Z`).getTime() - todayMs) / (1000 * 60 * 60 * 24));
    if (diffDays > 0) {
      return {
        text: diffDays === 1 ? 'Opens Tomorrow' : `Opens in ${diffDays}d`,
        type: 'upcoming',
      };
    }
  }

  if (normStatus === 'UPCOMING') {
    return { text: 'Dates TBA', type: 'upcoming' };
  }

  // 2. Active / Closing countdown logic
  if (closeIso) {
    const diffDays = Math.round((new Date(`${closeIso}T00:00:00.000Z`).getTime() - todayMs) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return { text: 'Closes Today', type: 'urgent' };
    if (diffDays === 1) return { text: 'Closes Tomorrow', type: 'urgent' };
    if (diffDays > 1 && diffDays <= 7) return { text: `Closes in ${diffDays}d`, type: 'active' };
    if (diffDays < 0) return { text: 'Bidding Closed', type: 'closed' };
  }

  return { text: normStatus === 'OPEN' ? 'Open Now' : 'Upcoming', type: 'active' };
}

// Deterministic pastel avatar palette
export function getBrandPalette(name = '') {
  const palettes = [
    { bg: '#F1F5F9', border: '#CBD5E1', text: '#475569' }, // Soft Slate
    { bg: '#F3F4F6', border: '#D1D5DB', text: '#374151' }, // Gentle Gray
    { bg: '#F5F5F4', border: '#D6D3D1', text: '#44403C' }, // Warm Stone
    { bg: '#F8FAFC', border: '#E2E8F0', text: '#334155' }, // Light Cloud
    { bg: '#EEF2F6', border: '#CFD8DC', text: '#455A64' }, // Slate Pearl
    { bg: '#F9FAFB', border: '#E5E7EB', text: '#4B5563' }  // Platinum Mist
  ];

  let sum = 0;
  for (let i = 0; i < name.length; i++) {
    sum += name.charCodeAt(i);
  }
  return palettes[sum % palettes.length];
}

// Generate rich editorial IPO detail text (Chittorgarh / Groww style) for SEO & UX
export function generateIpoEditorial(ipo) {
  if (!ipo) return { paragraphs: [], highlights: [] };

  const rawCompanyName = ipo.companyName || ipo.ipoName || 'The Company';
  const companyName = rawCompanyName.replace(/\s+IPO$/i, '').trim();
  const isSME = (ipo.issueType || '').toUpperCase() === 'SME';
  const minP = Number(ipo.priceband?.min || 0);
  const maxP = Number(ipo.priceband?.max || ipo.cutoffPrice || minP || 0);
  const lotSize = Number(ipo.lotsize || 0);
  const hasLotSize = lotSize > 1;
  const minInvestment = maxP > 0 && hasLotSize ? maxP * lotSize : 0;

  const issueSizeVal = Number(ipo.issuesize || 0);
  const issueSizeStr = issueSizeVal > 0 ? formatCrores(issueSizeVal) : 'To Be Announced';
  const issueStructure = minP === maxP && minP > 0 ? 'fixed price issue' : 'book build issue';

  // Calculate approximate share count only when both issue size and price are available
  let sharesCountStr = 'To Be Announced';
  if (issueSizeVal > 0 && maxP > 0) {
    const totalShares = (issueSizeVal * 10000000) / maxP;
    if (totalShares >= 10000000) {
      sharesCountStr = `${(totalShares / 10000000).toFixed(2)} crore shares`;
    } else if (totalShares >= 100000) {
      sharesCountStr = `${(totalShares / 100000).toFixed(2)} lakh shares`;
    } else {
      sharesCountStr = `${Math.round(totalShares).toLocaleString('en-IN')} shares`;
    }
  }

  const exchanges = Array.isArray(ipo.exchange) && ipo.exchange.length > 0
    ? ipo.exchange.join(' and ').replace(/,/g, ' and ')
    : (isSME ? 'BSE SME / NSE Emerge' : 'NSE and BSE');

  const openDateStr = formatDate(ipo.opendate);
  const closeDateStr = formatDate(ipo.closedate);
  const allotmentDateStr = formatDate(ipo.allotmentdate);
  const listingDateStr = formatDate(ipo.listingdate);
  const faceValueStr = ipo.faceValue ? `₹${ipo.faceValue}` : '₹10';

  const registrarName = ipo.registrarInfo?.name?.trim() || ipo.registrar?.trim() || 'To Be Announced';
  const leadManager = ipo.leadManager?.trim() || '';

  const p1 = issueSizeVal > 0
    ? `${companyName} IPO is a ${issueStructure} of ${issueSizeStr}${sharesCountStr !== 'To Be Announced' ? ` (approx. ${sharesCountStr}, face value of ${faceValueStr} per share)` : ` (face value of ${faceValueStr} per share)`}.`
    : `${companyName} IPO is an upcoming ${isSME ? 'SME' : 'Mainboard'} public offering (face value of ${faceValueStr} per share). Total issue size is yet to be announced.`;

  const p2 = openDateStr !== 'To Be Announced'
    ? `${companyName} IPO bidding opened on ${openDateStr} and closes on ${closeDateStr}. Allotment is expected to be finalized on ${allotmentDateStr}, with tentative listing on ${exchanges} on ${listingDateStr}.`
    : `${companyName} IPO dates, allotment schedule, and tentative listing timeline on ${exchanges} are yet to be announced.`;

  const p3 = minP > 0 && maxP > 0 && hasLotSize
    ? `${companyName} IPO price band is set at ${minP === maxP ? `₹${minP}` : `₹${minP} to ₹${maxP}`} per share with a lot size of ${lotSize.toLocaleString('en-IN')} shares. Minimum retail investment is ${formatCurrency(minInvestment)} for 1 lot (based on upper price).`
    : `${companyName} IPO price band and minimum lot size are yet to be announced.`;

  const p4 = leadManager
    ? `${leadManager} is the book running lead manager and ${registrarName} is the registrar of the issue.`
    : `Registrar for the issue: ${registrarName}.`;

  const p5 = `Refer to the official ${companyName} RHP/DRHP filing for complete financial statements, promoter holdings, risk factors, and objects of the issue.`;

  return {
    paragraphs: [p1, p2, p3, p4, p5],
    highlights: [
      { label: 'Issue Type', value: `${isSME ? 'SME' : 'Mainboard'} ${issueStructure}` },
      { label: 'Total Issue Size', value: issueSizeStr },
      { label: 'Approx. Shares', value: sharesCountStr },
      { label: 'Face Value', value: `${faceValueStr} per share` },
      { label: 'Price Band', value: minP > 0 && maxP > 0 ? (minP === maxP ? `₹${minP}` : `₹${minP} - ₹${maxP}`) : 'To Be Announced' },
      { label: 'Retail Min. Investment', value: minInvestment > 0 ? `${formatCurrency(minInvestment)} (${lotSize.toLocaleString('en-IN')} Shares)` : 'To Be Announced' },
      ...(leadManager ? [{ label: 'Lead Manager', value: leadManager }] : []),
      { label: 'Registrar', value: registrarName },
      { label: 'Listing At', value: exchanges }
    ]
  };
}

// Compute standard Indian IPO lot size and bidding application tiers (Retail, sNII, bNII)
export function calculateLotTiers(ipo) {
  if (!ipo) return [];

  const maxPrice = Number(ipo.priceband?.max || ipo.cutoffPrice || ipo.priceband?.min || 0);
  const lotSize = Number(ipo.lotsize || 0);
  if (lotSize <= 1 || maxPrice <= 0) return [];
  const baseLotCost = maxPrice * lotSize;
  const isSME = (ipo.issueType || '').toUpperCase() === 'SME';

  if (isSME) {
    return [
      { application: 'Retail (Min)', lots: 1, shares: lotSize, amount: baseLotCost },
      { application: 'Retail (Max)', lots: 1, shares: lotSize, amount: baseLotCost },
      { application: 'HNI (Min)', lots: 2, shares: lotSize * 2, amount: baseLotCost * 2 }
    ];
  }

  // Standard Mainboard SEBI application limits:
  // Retail: Max ₹2,00,000
  // sNII (Small HNI): > ₹2,00,000 up to ₹10,00,000
  // bNII (Big HNI): > ₹10,00,000
  const maxRetailLots = Math.max(1, Math.floor(200000 / baseLotCost));
  const minSniiLots = maxRetailLots + 1;
  const maxSniiLots = Math.max(minSniiLots, Math.floor(1000000 / baseLotCost));
  const minBniiLots = maxSniiLots + 1;

  return [
    {
      application: 'Retail (Min)',
      lots: 1,
      shares: lotSize,
      amount: baseLotCost
    },
    {
      application: 'Retail (Max)',
      lots: maxRetailLots,
      shares: maxRetailLots * lotSize,
      amount: maxRetailLots * baseLotCost
    },
    {
      application: 'S-HNI (Min)',
      lots: minSniiLots,
      shares: minSniiLots * lotSize,
      amount: minSniiLots * baseLotCost
    },
    {
      application: 'S-HNI (Max)',
      lots: maxSniiLots,
      shares: maxSniiLots * lotSize,
      amount: maxSniiLots * baseLotCost
    },
    {
      application: 'B-HNI (Min)',
      lots: minBniiLots,
      shares: minBniiLots * lotSize,
      amount: minBniiLots * baseLotCost
    }
  ];
}

// Standard SEBI Category Reservation Shares / Percentage Breakdown
export function getCategoryReservationList(ipo) {
  const isSME = (ipo.issueType || '').toUpperCase() === 'SME';

  if (isSME) {
    return [
      { category: 'Retail Shares Offered', allocation: 'Not less than 50.00% of the Net Issue' },
      { category: 'Other / Non-Retail Shares Offered', allocation: 'Not less than 50.00% of the Net Issue' },
      { category: 'Market Maker Shares', allocation: 'Up to 5.00% of the Total Issue' }
    ];
  }

  return [
    { category: 'QIB Shares Offered', allocation: 'Not more than 50.00% of Net Issue' },
    { category: 'NII (HNI) Shares Offered', allocation: 'Not less than 15.00% of Net Issue (sNII: 5%, bNII: 10%)' },
    { category: 'Retail Individual Shares Offered', allocation: 'Not less than 35.00% of Net Issue' }
  ];
}
