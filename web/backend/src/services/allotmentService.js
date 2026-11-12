const axios = require('axios');

/**
 * Service to interface with TryNarada's Live Allotment Engine.
 * Supports auto-fetching registered PAN accounts and checking live registrar allotment status.
 */

function getCredentials() {
  const sessionId = process.env.NARADA_SESSION_ID || '8euvjdq4t2ygr47hbywjpzfa617d2kyj';
  const csrfToken = process.env.NARADA_CSRF_TOKEN || 'uKKbIlpWatQzv17l5IGiFq6kZ0WpQScI';
  const isEnabled = process.env.NARADA_ENABLED !== 'false';
  return { sessionId, csrfToken, isEnabled: isEnabled && !!sessionId };
}

function maskPan(pan) {
  if (!pan || typeof pan !== 'string' || pan.length < 10) return pan || '';
  return `${pan.slice(0, 5)}****${pan.slice(9)}`;
}

function normalizeStatus(rawStatus) {
  if (!rawStatus) return 'PENDING';
  const s = String(rawStatus).toLowerCase().trim();
  if (s.includes('allotted') && !s.includes('not') && !s.includes('non')) {
    return 'ALLOTTED';
  }
  if (s.includes('not applied')) {
    return 'NOT_APPLIED';
  }
  if (s.includes('not allotted') || s.includes('non-allottee') || s.includes('rejected')) {
    return 'NOT_ALLOTTED';
  }
  return 'PENDING';
}

/**
 * Get service capabilities for mobile and web frontends
 */
function getAllotmentCapabilities() {
  const { isEnabled } = getCredentials();
  if (isEnabled) {
    return {
      available: true,
      mode: 'live',
      message: 'Live registrar allotment checker active.'
    };
  }
  return {
    available: false,
    mode: 'disabled',
    message: 'Automatic allotment checks are awaiting official data API approval.'
  };
}

/**
 * Fetch accounts registered on the IPO allotment page
 */
async function fetchAccountsForIpo(symbol, headers) {
  const cleanSymbol = symbol.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const url = `https://trynarada.com/ipos/${cleanSymbol}/allotment/`;

  const res = await axios.get(url, { headers, maxRedirects: 5, timeout: 10000 });
  const html = res.data;

  // Extract fresh CSRF token if present
  let pageCsrf = null;
  const csrfMatch = /name="csrfmiddlewaretoken"\s+value="([^"]+)"/.exec(html) ||
                    /X-CSRFToken":\s*"([^"]+)"/.exec(html);
  if (csrfMatch) pageCsrf = csrfMatch[1];

  const accounts = [];
  const cardRegex = /data-pan="([A-Z0-9]+)"\s+data-holder="([^"]*)"[\s\S]*?hx-vals='\{"account_id":\s*"([^"]+)"\}'/g;
  let match;
  while ((match = cardRegex.exec(html)) !== null) {
    accounts.push({
      pan: match[1].toUpperCase(),
      holder: match[2] || '',
      accountId: match[3]
    });
  }

  return { accounts, pageCsrf, pageUrl: url };
}

/**
 * Register a new PAN account on TryNarada if missing
 */
async function registerPanAccount(pan, name, headers, csrfToken) {
  try {
    const addUrl = 'https://trynarada.com/accounts/add/';
    const payload = new URLSearchParams({
      csrfmiddlewaretoken: csrfToken,
      pan: pan.trim().toUpperCase(),
      name: name ? name.trim() : ''
    });

    const res = await axios.post(addUrl, payload.toString(), {
      headers: {
        ...headers,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Referer': addUrl
      },
      maxRedirects: 5,
      timeout: 8000
    });
    return res.status === 200 || res.status === 302;
  } catch (err) {
    console.warn(`[AllotmentService] Could not auto-register PAN ${maskPan(pan)}:`, err.message);
    return false;
  }
}

/**
 * Check allotment in bulk for a given IPO and array of PAN accounts
 * @param {Object} params
 * @param {string} params.symbol - IPO symbol (e.g., 'ANTALA')
 * @param {string} [params.companyName]
 * @param {Array<{ accountId?: string, panNumber: string, holderName?: string }>} params.accounts
 */
async function checkBulkAllotment({ symbol, companyName, accounts = [] }) {
  const { sessionId, csrfToken, isEnabled } = getCredentials();
  if (!isEnabled) {
    throw new Error('Allotment service is currently disabled or unconfigured.');
  }

  if (!symbol && !companyName) {
    throw new Error('IPO symbol or company name is required.');
  }

  if (!accounts || accounts.length === 0) {
    return [];
  }

  // Derive target symbol
  const cleanSymbol = (symbol || companyName || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

  const baseHeaders = {
    'Cookie': `_ga=GA1.1.1937154387.1793349314; csrftoken=${csrfToken}; sessionid=${sessionId};`,
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Referer': `https://trynarada.com/ipos/${cleanSymbol}/`
  };

  // 1. Fetch available accounts for the IPO
  let { accounts: naradaAccounts, pageCsrf, pageUrl } = await fetchAccountsForIpo(cleanSymbol, baseHeaders);
  const activeCsrf = pageCsrf || csrfToken;

  // 2. Identify missing PANs and attempt auto-registration
  let accountsRefreshed = false;
  for (const acc of accounts) {
    const rawPan = (acc.panNumber || acc.pan || '').trim().toUpperCase();
    if (rawPan && !naradaAccounts.some(na => na.pan === rawPan)) {
      const added = await registerPanAccount(rawPan, acc.holderName, baseHeaders, activeCsrf);
      if (added) accountsRefreshed = true;
    }
  }

  // If new accounts were registered, re-fetch the IPO allotment page
  if (accountsRefreshed) {
    const refreshed = await fetchAccountsForIpo(cleanSymbol, baseHeaders);
    naradaAccounts = refreshed.accounts;
  }

  const results = [];
  const now = new Date().toISOString();

  // 3. Check allotment for each account sequentially or in parallel
  for (const acc of accounts) {
    const rawPan = (acc.panNumber || acc.pan || '').trim().toUpperCase();
    const clientAccId = acc.accountId || acc.id || rawPan;
    const holderName = acc.holderName || 'Account';
    const masked = maskPan(rawPan);

    const matchingNaradaAcc = naradaAccounts.find(na => na.pan === rawPan);

    if (!matchingNaradaAcc) {
      results.push({
        accountId: clientAccId,
        holderName: holderName,
        panMasked: masked,
        status: 'PENDING',
        sharesAllotted: 0,
        sharesApplied: 0,
        lotCount: 0,
        amountDebited: 0.0,
        refundStatus: 'N/A',
        applicationNo: '',
        checkedAt: now,
        errorMessage: 'PAN record could not be mapped to registrar query.'
      });
      continue;
    }

    try {
      const postHeaders = {
        ...baseHeaders,
        'X-CSRFToken': activeCsrf,
        'HX-Request': 'true',
        'Content-Type': 'application/x-www-form-urlencoded',
        'Referer': pageUrl
      };

      const postRes = await axios.post(
        pageUrl,
        `account_id=${matchingNaradaAcc.accountId}`,
        { headers: postHeaders, timeout: 8000 }
      );

      const html = String(postRes.data);
      const statusMatch = /data-status="([^"]*)"/.exec(html);
      const sharesMatch = /data-shares="([^"]*)"/.exec(html);
      const appliedMatch = /data-applied="([^"]*)"/.exec(html);

      const rawStatus = statusMatch ? statusMatch[1] : '';
      const shares = sharesMatch ? parseInt(sharesMatch[1], 10) : 0;
      const applied = appliedMatch ? parseInt(appliedMatch[1], 10) : 0;
      const normalized = normalizeStatus(rawStatus);

      results.push({
        accountId: clientAccId,
        holderName: matchingNaradaAcc.holder || holderName,
        panMasked: masked,
        status: normalized,
        sharesAllotted: shares,
        sharesApplied: applied,
        lotCount: shares > 0 ? 1 : 0,
        amountDebited: 0.0,
        refundStatus: normalized === 'NOT_ALLOTTED' ? 'Refund Processed / Mandate Revoked' : (normalized === 'ALLOTTED' ? 'Debited' : 'Pending'),
        applicationNo: '',
        checkedAt: now,
        errorMessage: null
      });
    } catch (err) {
      results.push({
        accountId: clientAccId,
        holderName: matchingNaradaAcc.holder || holderName,
        panMasked: masked,
        status: 'ERROR',
        sharesAllotted: 0,
        sharesApplied: 0,
        lotCount: 0,
        amountDebited: 0.0,
        refundStatus: 'N/A',
        applicationNo: '',
        checkedAt: now,
        errorMessage: err.response?.data?.message || err.message || 'Registrar query timeout.'
      });
    }
  }

  return results;
}

module.exports = {
  getAllotmentCapabilities,
  checkBulkAllotment
};
