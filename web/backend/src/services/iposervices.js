const axios = require('axios');
const Ipo = require('../models/ipo');

const UPSTOX_API_BASE = 'https://api.upstox.com/v2';
const UPSTOX_MARKET_DATA_BASE = 'https://api.upstox.com/v3';
const DEFAULT_INDIANAPI_IPO_URL = 'https://stock.indianapi.in/ipo';
const DEFAULT_INDIANAPI_STOCK_URL = 'https://stock.indianapi.in/stock';
let syncPromise = null;
const stockPriceCache = new Map();
const STOCK_PRICE_TTL_MS = 10 * 60 * 1000; // 10 minutes

function slugifyIpoId(name = '', symbol = '') {
  const base = String(name || symbol || 'ipo')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base.endsWith('-ipo') ? base : `${base}-ipo`;
}

function normalizeMatchKey(str = '') {
  return String(str || '')
    .toLowerCase()
    .replace(/\b(ipo|limited|ltd|pvt|private|india)\b/gi, '')
    .replace(/[^a-z0-9]/g, '');
}

async function fetchIndianApiStockPrice(symbol) {
  const apiKey = process.env.INDIANAPI_API_KEY;
  const cleanSymbol = String(symbol || '').trim().toUpperCase();
  if (!apiKey || !cleanSymbol) return null;

  const cached = stockPriceCache.get(cleanSymbol);
  if (cached && (Date.now() - cached.timestamp < STOCK_PRICE_TTL_MS)) {
    return cached.data;
  }

  try {
    const response = await axios.get(
      `${DEFAULT_INDIANAPI_STOCK_URL}?name=${encodeURIComponent(cleanSymbol)}`,
      {
        headers: { 'X-Api-Key': apiKey, Accept: 'application/json' },
        timeout: 5000,
      }
    );
    const cp = response.data?.currentPrice;
    const nse = Number(cp?.NSE);
    const bse = Number(cp?.BSE);
    const price = Number.isFinite(nse) && nse > 0 ? nse : (Number.isFinite(bse) && bse > 0 ? bse : null);
    if (!price) return null;

    const result = {
      currentPrice: price,
      nsePrice: Number.isFinite(nse) && nse > 0 ? nse : null,
      bsePrice: Number.isFinite(bse) && bse > 0 ? bse : null,
      industry: response.data?.industry || null,
    };
    stockPriceCache.set(cleanSymbol, { data: result, timestamp: Date.now() });
    return result;
  } catch {
    return null;
  }
}

async function fetchIndianApiListedIpos() {
  const ipoUrl = process.env.INDAPI || DEFAULT_INDIANAPI_IPO_URL;
  const apiKey = process.env.INDIANAPI_API_KEY;
  if (!apiKey) return [];

  try {
    const response = await axios.get(ipoUrl, {
      headers: { 'X-Api-Key': apiKey, Accept: 'application/json' },
      timeout: 8000,
    });
    const rawListed = Array.isArray(response.data?.listed) ? response.data.listed : [];
    if (rawListed.length === 0) return [];

    // Take the 25 most recent listed IPOs
    const recentListed = rawListed.slice(0, 25);

    const mapped = recentListed.map((item) => {
      const symbol = String(item.symbol || '').trim().toUpperCase();
      const rawName = String(item.name || symbol || 'Listed IPO').trim();
      const companyName = /\bipo$/i.test(rawName) ? rawName : `${rawName} IPO`;
      const minP = Number(item.min_price || item.issue_price || 0);
      const maxP = Number(item.max_price || item.issue_price || minP || 0);
      const issuePrice = Number(item.issue_price || maxP || minP || 0);
      const listingPrice = Number(item.listing_price || 0);
      const hasGainPct = item.listing_gains !== null && item.listing_gains !== undefined && !Number.isNaN(Number(item.listing_gains));
      const listingGain = issuePrice > 0 && listingPrice > 0
        ? Number((listingPrice - issuePrice).toFixed(2))
        : (hasGainPct && issuePrice > 0 ? Number(((Number(item.listing_gains) / 100) * issuePrice).toFixed(2)) : null);
      const listingGainPercentage = hasGainPct
        ? Number(Number(item.listing_gains).toFixed(2))
        : (issuePrice > 0 && listingGain !== null ? Number(((listingGain / issuePrice) * 100).toFixed(2)) : null);

      return {
        ipoId: slugifyIpoId(rawName, symbol),
        Symbol: symbol,
        companyName,
        ipoName: companyName,
        isin: '',
        industry: item.is_sme ? 'SME Listed Equity' : 'Listed Equity',
        issueType: item.is_sme ? 'SME' : 'Mainboard',
        exchange: item.is_sme ? ['BSE SME', 'NSE Emerge'] : ['NSE', 'BSE'],
        priceband: { min: minP, max: maxP },
        lotsize: Number(item.lot_size || 0),
        minimumQuantity: Number(item.lot_size || 0),
        cutoffPrice: issuePrice,
        faceValue: 10,
        opendate: item.bidding_start_date ? new Date(item.bidding_start_date) : null,
        closedate: item.bidding_end_date ? new Date(item.bidding_end_date) : null,
        allotmentdate: null,
        refunddate: null,
        listingdate: item.listing_date ? new Date(item.listing_date) : null,
        mandatedate: null,
        issuesize: 0,
        totalSubscription: '0.0',
        subscription: { qib: 0, nii: 0, retail: 0, total: 0 },
        gmp: {
          price: listingGain || 0,
          percentage: listingGainPercentage || 0,
          lastupdated: new Date(),
          source: 'IndianAPI',
          isListed: true,
          listingPrice: listingPrice > 0 ? listingPrice : null,
          listingGain,
          listingGainPercentage,
          currentPrice: listingPrice > 0 ? listingPrice : null,
          currentGain: listingGain,
          currentGainPercentage: listingGainPercentage,
          listingGainIsActual: listingPrice > 0,
          listingGainSource: item.additional_text || 'NSE / BSE Listing Data',
          listingGainUpdatedAt: item.listing_date ? new Date(item.listing_date) : new Date(),
        },
        registrar: 'Official Exchange Registrar',
        registrarInfo: { name: 'Official Exchange Registrar', email: '', contact_name: '', contact_number: '', website: '', registrar: '' },
        rhpUrl: item.document_url || null,
        status: 'Listed',
        source: 'IndianApi',
        lastupdated: new Date(),
      };
    });

    // Enrich the top 12 listed IPOs with live current market price (LTP)
    await mapConcurrent(mapped.slice(0, 12), 4, async (ipo) => {
      if (!ipo.Symbol) return;
      const quote = await fetchIndianApiStockPrice(ipo.Symbol);
      if (!quote?.currentPrice) return;
      const issuePrice = Number(ipo.cutoffPrice || ipo.priceband?.max || 0);
      const currentGain = issuePrice > 0 ? Number((quote.currentPrice - issuePrice).toFixed(2)) : null;
      const currentGainPercentage = issuePrice > 0 ? Number(((currentGain / issuePrice) * 100).toFixed(2)) : null;
      if (quote.industry) ipo.industry = quote.industry;
      ipo.gmp = {
        ...ipo.gmp,
        currentPrice: quote.currentPrice,
        currentGain,
        currentGainPercentage,
        currentPriceUpdatedAt: new Date(),
      };
    });

    console.log(`[Sync] Fetched ${mapped.length} listed IPOs from IndianAPI.`);
    return mapped;
  } catch (err) {
    console.warn('[Sync] IndianAPI listed IPO fetch warning:', err.message);
    return [];
  }
}

async function enrichSingleIpoLivePrice(ipo) {
  if (!ipo || ipo.status !== 'Listed') return ipo;
  const issuePrice = Number(ipo.cutoffPrice || ipo.priceband?.max || 0);
  const updatedAt = ipo.gmp?.currentPriceUpdatedAt ? new Date(ipo.gmp.currentPriceUpdatedAt).getTime() : 0;
  if (ipo.gmp?.currentPrice > 0 && (Date.now() - updatedAt < STOCK_PRICE_TTL_MS)) {
    return ipo;
  }

  let currentPrice = null;
  let industry = null;
  const headers = getUpstoxHeaders();
  if (headers && ipo.isin) {
    for (const key of getInstrumentKeys(ipo)) {
      currentPrice = await fetchCurrentMarketPrice(key, headers);
      if (currentPrice) break;
    }
  }
  if (!currentPrice && ipo.Symbol) {
    const quote = await fetchIndianApiStockPrice(ipo.Symbol);
    if (quote?.currentPrice) {
      currentPrice = quote.currentPrice;
      industry = quote.industry;
    }
  }
  if (!currentPrice) return ipo;

  const currentGain = issuePrice > 0 ? Number((currentPrice - issuePrice).toFixed(2)) : null;
  const currentGainPercentage = issuePrice > 0 ? Number(((currentGain / issuePrice) * 100).toFixed(2)) : null;
  return {
    ...ipo,
    ...(industry && (!ipo.industry || ipo.industry === 'Listed Equity' || ipo.industry === 'SME Listed Equity') ? { industry } : {}),
    gmp: {
      ...ipo.gmp,
      isListed: true,
      currentPrice,
      currentGain,
      currentGainPercentage,
      currentPriceUpdatedAt: new Date(),
    },
  };
}

function getUpstoxHeaders() {
  const token = process.env.UPSTOX_ACCESS_TOKEN;
  if (!token) return null;
  return {
    'Accept': 'application/json',
    'Authorization': `Bearer ${token}`
  };
}

/**
 * Fetch detailed IPO information from Upstox for a specific IPO ID
 */
async function fetchUpstoxIpoDetails(ipoId, headers) {
  try {
    const res = await axios.get(`${UPSTOX_API_BASE}/ipos/${ipoId}`, {
      headers,
      timeout: 6000
    });
    return res.data?.data || null;
  } catch (err) {
    return null;
  }
}

/**
 * Helper to process array in concurrent batches
 */
async function mapConcurrent(items, limit, fn) {
  const results = [];
  for (let i = 0; i < items.length; i += limit) {
    const chunk = items.slice(i, i + limit);
    const chunkResults = await Promise.allSettled(chunk.map(fn));
    for (const r of chunkResults) {
      if (r.status === 'fulfilled') results.push(r.value);
    }
  }
  return results;
}

function toIsoDate(value) {
  if (!value) return null;
  // Upstox candle timestamps are exchange-local (+05:30). Preserve their
  // calendar date instead of converting midnight to the previous UTC date.
  if (typeof value === 'string') {
    const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime()) || date.getUTCFullYear() <= 1970) return null;
  return date.toISOString().slice(0, 10);
}

function getIndiaToday() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function getInstrumentKeys(ipo) {
  if (!ipo.isin) return [];

  const rawExchanges = Array.isArray(ipo.exchange)
    ? ipo.exchange
    : String(ipo.exchange || '').split(/[,/|]+/);
  const exchanges = rawExchanges.map((value) => String(value).trim().toUpperCase());
  const keys = [];

  // Try the IPO's stated listing venue first, then the other venue as a fallback.
  if (exchanges.some((value) => value.includes('NSE'))) keys.push(`NSE_EQ|${ipo.isin}`);
  if (exchanges.some((value) => value.includes('BSE'))) keys.push(`BSE_EQ|${ipo.isin}`);
  if (keys.length === 0) keys.push(`NSE_EQ|${ipo.isin}`, `BSE_EQ|${ipo.isin}`);

  return [...new Set(keys)];
}

async function fetchListingOpenPrice(instrumentKey, listingDate, headers) {
  // V3 endpoint order is to_date first, then from_date. A short forward
  // window allows for provider date handling, but only the actual listing-day
  // candle is accepted as the listing price.
  const fromDate = listingDate;
  const toDate = addDays(listingDate, 7) > getIndiaToday()
    ? getIndiaToday()
    : addDays(listingDate, 7);
  const endpoint = `${UPSTOX_MARKET_DATA_BASE}/historical-candle/${encodeURIComponent(instrumentKey)}/days/1/${toDate}/${fromDate}`;

  try {
    const response = await axios.get(endpoint, { headers, timeout: 10000 });
    const candles = response.data?.data?.candles;
    if (!Array.isArray(candles)) {
      console.warn(`[Upstox History] No candles returned for ${instrumentKey}; status=${response.data?.status || 'unknown'}`);
      return null;
    }

    const listingCandle = candles
      .filter((candle) => Array.isArray(candle) && candle.length >= 2)
      .map((candle) => ({
        date: toIsoDate(candle[0]),
        open: Number(candle[1])
      }))
      .find((candle) => candle.date === listingDate && Number.isFinite(candle.open) && candle.open > 0);

    return listingCandle || null;
  } catch (error) {
    const status = error.response?.status || 'network';
    const apiMessage = error.response?.data?.errors?.[0]?.message || error.response?.data?.message || error.message;
    console.warn(`[Upstox History] Request failed for ${instrumentKey} on ${listingDate}: HTTP ${status} - ${apiMessage}`);
    return null;
  }
}

async function fetchCurrentMarketPrice(instrumentKey, headers) {
  const endpoint = `${UPSTOX_API_BASE}/market-quote/ltp?instrument_key=${encodeURIComponent(instrumentKey)}`;
  try {
    const response = await axios.get(endpoint, { headers, timeout: 6000 });
    const data = response.data?.data;
    if (!data || typeof data !== 'object') return null;

    for (const quote of Object.values(data)) {
      const price = Number(quote?.last_price);
      if (Number.isFinite(price) && price > 0) {
        return price;
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchLatestClosePrice(instrumentKey, listingDate, headers) {
  const today = getIndiaToday();
  const fromDate = listingDate || addDays(today, -14);
  const endpoint = `${UPSTOX_MARKET_DATA_BASE}/historical-candle/${encodeURIComponent(instrumentKey)}/days/1/${today}/${fromDate}`;
  try {
    const response = await axios.get(endpoint, { headers, timeout: 8000 });
    const candles = response.data?.data?.candles;
    if (!Array.isArray(candles) || candles.length === 0) return null;
    for (const candle of candles) {
      const close = Number(candle?.[4]);
      if (Number.isFinite(close) && close > 0) return close;
    }
    return null;
  } catch {
    return null;
  }
}

async function enrichListedIposWithMarketData(ipos, headers) {
  const today = getIndiaToday();
  const listedIpos = ipos.filter((ipo) => {
    const listingDate = toIsoDate(ipo.listingdate);
    return ((listingDate && listingDate <= today) || ipo.status === 'Listed') && ipo.isin;
  });

  const missingIsinCount = ipos.filter((ipo) => {
    const listingDate = toIsoDate(ipo.listingdate);
    return ((listingDate && listingDate <= today) || ipo.status === 'Listed') && !ipo.isin;
  }).length;

  let actualListingPriceCount = 0;
  await mapConcurrent(listedIpos, 4, async (ipo) => {
    const listingDate = toIsoDate(ipo.listingdate);
    const issuePrice = Number(ipo.cutoffPrice || ipo.priceband?.max || 0);
    if (issuePrice <= 0) {
      console.warn(`[Upstox History] Skipping ${ipo.companyName || ipo.ipoId}: missing valid issue price.`);
      return null;
    }

    for (const instrumentKey of getInstrumentKeys(ipo)) {
      const [candle, ltpQuote] = await Promise.all([
        listingDate ? fetchListingOpenPrice(instrumentKey, listingDate, headers) : Promise.resolve(null),
        fetchCurrentMarketPrice(instrumentKey, headers),
      ]);

      let currentPrice = ltpQuote;
      if (!currentPrice) {
        currentPrice = await fetchLatestClosePrice(instrumentKey, listingDate, headers);
      }

      if (!candle && !currentPrice && !(ipo.gmp?.listingPrice > 0)) continue;

      const listingPrice = candle?.open || (ipo.gmp?.listingPrice > 0 ? Number(ipo.gmp.listingPrice) : null);
      const listingGain = listingPrice ? Number((listingPrice - issuePrice).toFixed(2)) : null;
      const listingGainPercentage = listingPrice ? Number(((listingGain / issuePrice) * 100).toFixed(2)) : null;

      const resolvedCurrent = currentPrice || listingPrice || null;
      const currentGain = resolvedCurrent ? Number((resolvedCurrent - issuePrice).toFixed(2)) : null;
      const currentGainPercentage = resolvedCurrent ? Number(((currentGain / issuePrice) * 100).toFixed(2)) : null;

      ipo.gmp = {
        ...ipo.gmp,
        isListed: true,
        ...(listingPrice ? {
          listingPrice,
          listingGain,
          listingGainPercentage,
          listingGainIsActual: Boolean(candle?.open) || Boolean(ipo.gmp?.listingGainIsActual),
          listingGainSource: candle?.open ? 'Upstox V3 historical candle data' : (ipo.gmp?.listingGainSource || 'Upstox Primary Feed'),
          listingGainUpdatedAt: candle?.date ? new Date(`${candle.date}T00:00:00.000Z`) : new Date(),
        } : {}),
        ...(resolvedCurrent ? {
          currentPrice: resolvedCurrent,
          currentGain,
          currentGainPercentage,
          currentPriceUpdatedAt: new Date(),
        } : {}),
      };
      if (listingPrice) actualListingPriceCount += 1;
      return ipo;
    }

    console.warn(`[Upstox History] No market data found for ${ipo.companyName || ipo.ipoId} (ISIN ${ipo.isin}, listing date ${listingDate}).`);
    return null;
  });

  console.log(`[Sync] Retrieved actual Upstox listing prices for ${actualListingPriceCount} / ${listedIpos.length} listed IPOs; ${missingIsinCount} had no ISIN.`);
}

/**
 * Synchronize all IPOs from Upstox API (Open, Upcoming, Closed) into MongoDB with Parallel Concurrency
 */
async function executeSyncIPOs() {
  const startTime = Date.now();
  console.log('[Sync] Starting optimized parallel Upstox IPO synchronization...');
  const headers = getUpstoxHeaders();
  if (!headers) {
    console.error('UPSTOX_ACCESS_TOKEN is not configured.');
    return { success: false, message: 'Missing Upstox access token' };
  }

  try {
    const [openRes, upcomingRes, closedRes] = await Promise.allSettled([
      axios.get(`${UPSTOX_API_BASE}/ipos`, { headers, timeout: 8000 }),
      axios.get(`${UPSTOX_API_BASE}/ipos?status=upcoming`, { headers, timeout: 8000 }),
      axios.get(`${UPSTOX_API_BASE}/ipos?status=closed`, { headers, timeout: 8000 })
    ]);

    const openList = openRes.status === 'fulfilled' && openRes.value.data?.data ? openRes.value.data.data : [];
    const upcomingList = upcomingRes.status === 'fulfilled' && upcomingRes.value.data?.data ? upcomingRes.value.data.data : [];
    const closedList = closedRes.status === 'fulfilled' && closedRes.value.data?.data ? closedRes.value.data.data : [];

    const allBasic = [
      ...openList.map(i => ({ ...i, inferredStatus: 'Open' })),
      ...upcomingList.map(i => ({ ...i, inferredStatus: 'Upcoming' })),
      ...closedList.map(i => ({ ...i, inferredStatus: 'Closed' }))
    ];

    console.log(`[Sync] Found ${allBasic.length} total IPOs from Upstox. Fetching details in parallel batches...`);

    // Fetch details in parallel batches of 8 items concurrently
    const detailedIpos = await mapConcurrent(allBasic, 8, async (basic) => {
      const id = basic.id || basic.symbol;
      if (!id) return null;

      const detail = await fetchUpstoxIpoDetails(id, headers);
      const source = detail || basic;

      return {
        ipoId: String(id),
        Symbol: source.symbol || basic.symbol || '',
        companyName: source.name || basic.name || id,
        ipoName: source.name || basic.name || id,
        isin: source.isin || basic.isin || '',
        industry: source.industry || basic.industry || 'Diverse',
        issueType: (source.issue_type || basic.issue_type || 'regular').toLowerCase() === 'sme' ? 'SME' : 'Mainboard',
        exchange: source.listing_exchange ? [source.listing_exchange] : ['NSE', 'BSE'],
        priceband: {
          min: Number(source.minimum_price || basic.minimum_price || 0),
          max: Number(source.maximum_price || basic.maximum_price || 0)
        },
        lotsize: Number(source.lot_size || source.minimum_quantity || 0),
        minimumQuantity: Number(source.minimum_quantity || source.lot_size || 0),
        cutoffPrice: Number(source.cut_off_price || source.maximum_price || basic.maximum_price || 0),
        faceValue: Number(source.face_value || 10),
        opendate: source.timeline?.application_start_date || basic.bidding_start_date ? new Date(source.timeline?.application_start_date || basic.bidding_start_date) : null,
        closedate: source.timeline?.application_end_date || basic.bidding_end_date ? new Date(source.timeline?.application_end_date || basic.bidding_end_date) : null,
        allotmentdate: source.timeline?.allotment_date ? new Date(source.timeline.allotment_date) : null,
        refunddate: source.timeline?.refund_initiation_date ? new Date(source.timeline.refund_initiation_date) : null,
        listingdate: source.timeline?.listing_date ? new Date(source.timeline.listing_date) : null,
        mandatedate: source.timeline?.mandate_end_date ? new Date(source.timeline.mandate_end_date) : null,
        issuesize: Number(source.issue_size || basic.issue_size || 0),
        totalSubscription: String(source.total_subscription || basic.total_subscription || '0.0'),
        subscription: {
          qib: 0,
          nii: 0,
          retail: 0,
          total: Number(source.total_subscription || basic.total_subscription || 0)
        },
        gmp: (() => {
          const rawListPrice = Number(source.listing_price || basic.listing_price || 0);
          const issuePrice = Number(source.cut_off_price || source.maximum_price || basic.maximum_price || 0);
          const hasListingPrice = rawListPrice > 0 && issuePrice > 0;
          const listingGain = hasListingPrice ? Number((rawListPrice - issuePrice).toFixed(2)) : null;
          return {
            price: 0,
            percentage: 0,
            lastupdated: new Date(),
            source: 'Upstox',
            ...(hasListingPrice ? {
              isListed: true,
              listingPrice: rawListPrice,
              listingGain,
              listingGainPercentage: Number(((listingGain / issuePrice) * 100).toFixed(2)),
              currentPrice: rawListPrice,
              currentGain: listingGain,
              currentGainPercentage: Number(((listingGain / issuePrice) * 100).toFixed(2)),
              listingGainIsActual: true,
              listingGainSource: 'Upstox Primary Feed',
            } : {}),
          };
        })(),
        registrar: source.registrar_info?.name || 'To Be Announced',
        registrarInfo: {
          name: source.registrar_info?.name || '',
          email: source.registrar_info?.email || '',
          contact_name: source.registrar_info?.contact_name || '',
          contact_number: source.registrar_info?.contact_number || '',
          website: source.registrar_info?.website || '',
          registrar: source.registrar_info?.registrar || ''
        },
        rhpUrl: source.rhp_url || null,
        status: (() => {
          const today = getIndiaToday();
          const listingDate = toIsoDate(source.timeline?.listing_date || basic.timeline?.listing_date || source.listing_date || basic.listing_date);
          const allotmentDate = toIsoDate(source.timeline?.allotment_date || basic.timeline?.allotment_date);
          const closeDate = toIsoDate(source.timeline?.application_end_date || basic.bidding_end_date);
          const openDate = toIsoDate(source.timeline?.application_start_date || basic.bidding_start_date);
          const providerStatus = String(source.status || '').trim().toLowerCase();
          if (listingDate && listingDate <= today) return 'Listed';
          if (allotmentDate && allotmentDate <= today) return 'Allotted';
          if (closeDate && closeDate < today) return 'Closed';
          if (openDate && openDate <= today && (!closeDate || closeDate >= today)) return 'Open';
          if (openDate && openDate > today) return 'Upcoming';
          if (providerStatus === 'open' || providerStatus === 'upcoming' || providerStatus === 'closed') {
            return providerStatus.charAt(0).toUpperCase() + providerStatus.slice(1);
          }
          return basic.inferredStatus || 'Closed';
        })(),
        source: 'upstox',
        lastupdated: new Date()
      };
    });

    const validUpstoxIpos = detailedIpos.filter(Boolean);

    // Also fetch recently listed IPOs (with actual listing prices & gains) from IndianAPI
    const indianListedIpos = await fetchIndianApiListedIpos();
    const indianBySymbol = new Map();
    const indianByName = new Map();
    for (const li of indianListedIpos) {
      if (li.Symbol) indianBySymbol.set(li.Symbol.toUpperCase(), li);
      indianByName.set(normalizeMatchKey(li.companyName), li);
    }

    // Merge IndianAPI listing data into matching Upstox IPOs, and append unique listed IPOs
    const matchedKeys = new Set();
    for (const u of validUpstoxIpos) {
      const sym = String(u.Symbol || '').toUpperCase();
      const nameKey = normalizeMatchKey(u.companyName);
      const match = (sym && indianBySymbol.get(sym)) || indianByName.get(nameKey);
      if (match) {
        matchedKeys.add(match.ipoId);
        if (!u.rhpUrl && match.rhpUrl) u.rhpUrl = match.rhpUrl;
        if (match.gmp?.listingPrice) {
          u.status = 'Listed';
          u.gmp = {
            ...u.gmp,
            ...match.gmp,
          };
        }
      }
    }

    const additionalListed = indianListedIpos.filter((li) => !matchedKeys.has(li.ipoId));
    const validIpos = [...validUpstoxIpos, ...additionalListed];

    // Load existing records before enrichment so verified historical listing prices
    // are not overwritten when the provider temporarily has no candle response.
    const mongoose = require('mongoose');
    const existingIpos = mongoose.connection.readyState === 1 && validIpos.length > 0
      ? await Ipo.find({ ipoId: { $in: validIpos.map((i) => i.ipoId) } }).lean()
      : [];
    const existingMap = new Map(existingIpos.map((item) => [item.ipoId, item]));

    // Enrich Upstox IPOs with live GMP matched from IPOGuru
    try {
      const { enrichIposWithGmp } = require('./gmpService');
      await enrichIposWithGmp(validIpos);
    } catch (gmpErr) {
      console.warn('[Sync] IPOGuru GMP enrichment warning:', gmpErr.message);
    }

    // Use the listing day's market open from Upstox for listed IPOs. This
    // intentionally runs during synchronization, never on user read paths.
    await enrichListedIposWithMarketData(validIpos, headers);

    // Retain previously verified listing-day prices if this sync could not
    // retrieve a fresh candle. Never replace an actual price with a GMP estimate.
    for (const ipoData of validIpos) {
      const previous = existingMap.get(ipoData.ipoId);
      if (previous?.gmp?.listingGainIsActual && !ipoData.gmp?.listingGainIsActual) {
        const prevListingPrice = previous.gmp.listingPrice;
        const issuePrice = Number(ipoData.cutoffPrice || ipoData.priceband?.max || 0);
        const currentPrice = ipoData.gmp?.currentPrice || previous.gmp.currentPrice || prevListingPrice || null;
        const currentGain = currentPrice && issuePrice > 0 ? Number((currentPrice - issuePrice).toFixed(2)) : previous.gmp.currentGain;
        const currentGainPercentage = currentPrice && issuePrice > 0 ? Number(((currentGain / issuePrice) * 100).toFixed(2)) : previous.gmp.currentGainPercentage;
        ipoData.gmp = {
          ...ipoData.gmp,
          isListed: true,
          listingPrice: prevListingPrice,
          listingGain: previous.gmp.listingGain,
          listingGainPercentage: previous.gmp.listingGainPercentage,
          currentPrice,
          currentGain,
          currentGainPercentage,
          currentPriceUpdatedAt: ipoData.gmp?.currentPriceUpdatedAt || previous.gmp.currentPriceUpdatedAt,
          listingGainIsActual: true,
          listingGainSource: previous.gmp.listingGainSource || 'Previously verified Upstox market data',
          listingGainUpdatedAt: previous.gmp.listingGainUpdatedAt
        };
      }
    }

    // Bulk upsert into MongoDB using bulkWrite for maximum speed
    if (mongoose.connection.readyState === 1 && validIpos.length > 0) {
      // Notifications are best-effort: FCM outages must never block IPO persistence.
      for (const ipoData of validIpos) {
        const existing = existingMap.get(ipoData.ipoId);
        if (existing && existing.status !== ipoData.status) {
          let notification = null;
          if (ipoData.status === 'Open') {
            notification = ['IPO Opened! 🚀', `${ipoData.companyName} is now open for subscription.`];
          } else if (ipoData.status === 'Allotted') {
            notification = ['Allotment Declared! 🎉', `The allotment for ${ipoData.companyName} is out. Check your status!`];
          } else if (ipoData.status === 'Listed') {
            notification = ['IPO Listed! 📈', `${ipoData.companyName} has just been listed.`];
          }

          if (notification) {
            try {
              const { notifyAllUsers } = require('./notificationService');
              await notifyAllUsers(notification[0], notification[1], { ipoId: ipoData.ipoId });
            } catch (notificationError) {
              console.warn(`[FCM] Skipping notification for ${ipoData.ipoId}; IPO sync will continue:`, notificationError.message);
            }
          }
        }
      }

      // 3. Save to database
      const ops = validIpos.map(ipoData => ({
        updateOne: {
          filter: { ipoId: ipoData.ipoId },
          update: { $set: ipoData },
          upsert: true
        }
      }));
      await Ipo.bulkWrite(ops, { ordered: false });
    }

    const sortedIpos = [...validIpos].sort((a, b) => {
      const dateA = a.opendate ? new Date(a.opendate).getTime() : 0;
      const dateB = b.opendate ? new Date(b.opendate).getTime() : 0;
      if (dateB !== dateA) return dateB - dateA;
      return new Date(b.lastupdated || 0).getTime() - new Date(a.lastupdated || 0).getTime();
    });

    const elapsed = Date.now() - startTime;
    console.log(`[Sync] Successfully synced ${sortedIpos.length} Upstox IPOs in ${elapsed}ms.`);
    return {
      success: true,
      count: sortedIpos.length,
      elapsedMs: elapsed,
      source: 'upstox',
      ipos: sortedIpos
    };
  } catch (error) {
    console.error('Error during Upstox sync:', error.message);
    return {
      success: false,
      error: error.message
    };
  }
}

function SyncIPOs() {
  if (syncPromise) {
    return syncPromise;
  }

  syncPromise = executeSyncIPOs().finally(() => {
    syncPromise = null;
  });

  return syncPromise;
}

module.exports = {
  SyncIPOs,
  fetchUpstoxIpoDetails,
  enrichListedIposWithMarketData,
  enrichSingleIpoLivePrice,
};
