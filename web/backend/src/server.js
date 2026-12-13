require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const axios = require('axios');
const IPO = require('./models/ipo');
const User = require('./models/User');
const { PushToken, NotificationLog } = require('./models/PushNotification');
const connectDB = require('./config/db');
const { SyncIPOs, enrichSingleIpoLivePrice } = require('./services/iposervices');
const { discoverCompanyLogo } = require('./services/logoService');
const { sendBroadcast, sendToTokens } = require('./services/notificationService');
const { getAllotmentCapabilities, checkBulkAllotment } = require('./services/allotmentService');

const app = express();

app.use(cors({
  origin: '*',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));

// In-Memory High-Speed Cache with Stale-While-Revalidate (SWR)
const memoryCache = {
  ipos: null,
  iposTimestamp: 0,
  detailsMap: new Map(),
  TTL: 5 * 60 * 1000, // 5 minutes fresh TTL
  isRefreshing: false
};

function setMemoryCache(ipos) {
  if (!Array.isArray(ipos) || ipos.length === 0) return;
  const refreshedAt = Date.now();
  const detailsMap = new Map();

  ipos.forEach(item => {
    if (item.ipoId) detailsMap.set(String(item.ipoId).toLowerCase(), { data: item, timestamp: refreshedAt });
    if (item.Symbol) detailsMap.set(String(item.Symbol).toLowerCase(), { data: item, timestamp: refreshedAt });
  });

  memoryCache.ipos = ipos;
  memoryCache.iposTimestamp = refreshedAt;
  memoryCache.detailsMap = detailsMap;
}

// Warm cache immediately from DB into RAM (or accept freshly synced IPOs when DB is offline)
async function warmCache(syncedIpos = null) {
  try {
    if (Array.isArray(syncedIpos) && syncedIpos.length > 0 && mongoose.connection.readyState !== 1) {
      setMemoryCache(syncedIpos);
      console.log(`[Cache] Populated ${syncedIpos.length} live IPOs in RAM (DB offline fallback).`);
      return;
    }

    if (mongoose.connection.readyState !== 1) {
      if (Array.isArray(syncedIpos) && syncedIpos.length > 0) {
        setMemoryCache(syncedIpos);
      }
      return;
    }

    const ipos = await IPO.find({ source: { $in: ['upstox', 'IndianApi'] } })
      .sort({ opendate: -1, lastupdated: -1 })
      .lean();

    if (ipos && ipos.length > 0) {
      setMemoryCache(ipos);
      console.log(`[Cache] Successfully pre-warmed ${ipos.length} IPOs in RAM.`);
    } else if (Array.isArray(syncedIpos) && syncedIpos.length > 0) {
      setMemoryCache(syncedIpos);
      console.log(`[Cache] Populated ${syncedIpos.length} live IPOs in RAM.`);
    }
  } catch (err) {
    console.error('[Cache] Warm cache notice:', err.message);
    if (Array.isArray(syncedIpos) && syncedIpos.length > 0) {
      setMemoryCache(syncedIpos);
    }
  }
}

// Background refresh without blocking current request
function triggerBackgroundRefresh() {
  if (memoryCache.isRefreshing) return;
  memoryCache.isRefreshing = true;
  warmCache().finally(() => {
    memoryCache.isRefreshing = false;
  });
}

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.json({
    status: 'online',
    timestamp: new Date().toISOString(),
    dbState: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    cacheStatus: memoryCache.ipos ? 'warm' : 'cold',
    cachedCount: memoryCache.ipos ? memoryCache.ipos.length : 0
  });
});

// Discover, validate, proxy, and cache a company logo. The service only probes
// bounded domain candidates derived from the company name/symbol; it does not
// accept an arbitrary target URL.
app.get(['/api/company-logo', '/api/v1/company-logo'], async (req, res) => {
  const companyName = String(req.query.companyName || '').trim();
  const symbol = String(req.query.symbol || '').trim();

  if (companyName.length < 2 || companyName.length > 160 || symbol.length > 30) {
    return res.status(400).json({ success: false, message: 'A valid company name is required.' });
  }

  try {
    const logo = await discoverCompanyLogo(companyName, symbol);
    res.setHeader('X-Logo-Cache', logo.cacheStatus);
    if (!logo.data || !logo.contentType) {
      res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=21600');
      return res.status(404).json({ success: false, message: 'Company logo was not found.' });
    }

    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800');
    res.setHeader('Content-Type', logo.contentType);
    return res.send(logo.data);
  } catch (error) {
    return res.status(502).json({ success: false, message: error.message || 'Logo discovery failed.' });
  }
});

// Live Allotment Capabilities & Checking
app.get(['/api/allotment/capabilities', '/api/v1/allotment/capabilities'], (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const caps = getAllotmentCapabilities();
  return res.json(caps);
});

app.post(['/api/allotment/check', '/api/v1/allotment/check'], async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const { symbol, companyName, ipoId, accounts } = req.body || {};

    let targetSymbol = symbol;
    if (!targetSymbol && ipoId) {
      const cached = memoryCache.detailsMap.get(String(ipoId).toLowerCase());
      if (cached && cached.data) {
        targetSymbol = cached.data.Symbol || cached.data.symbol;
      }
    }

    if (!targetSymbol && !companyName) {
      return res.status(400).json({
        success: false,
        message: 'IPO symbol or company name is required.'
      });
    }

    const rawAccounts = Array.isArray(accounts) ? accounts : [];
    if (rawAccounts.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one account with PAN is required.'
      });
    }

    const results = await checkBulkAllotment({
      symbol: targetSymbol,
      companyName,
      accounts: rawAccounts
    });

    return res.json({
      success: true,
      ipoId,
      symbol: targetSymbol,
      results
    });
  } catch (err) {
    console.error('[Allotment API] Error:', err.message);
    return res.status(500).json({
      success: false,
      message: err.message || 'Allotment check service encountered an error.'
    });
  }
});

// Single IPO Details - Sub-Millisecond In-Memory Cache
app.get(['/api/ipos/:id', '/api/v1/ipos/:id'], async (req, res) => {
  try {
    const queryId = req.params.id;
    const key = queryId.toLowerCase();
    const now = Date.now();

    // 1. Check RAM Cache
    const cachedItem = memoryCache.detailsMap.get(key);
    if (cachedItem) {
      if (now - cachedItem.timestamp > memoryCache.TTL) {
        triggerBackgroundRefresh();
      }
      const enriched = await enrichSingleIpoLivePrice(cachedItem.data);
      if (enriched !== cachedItem.data) {
        memoryCache.detailsMap.set(key, { data: enriched, timestamp: now });
      }
      res.setHeader('X-Cache', 'HIT-MEMORY');
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
      return res.json({
        success: true,
        data: enriched
      });
    }

    // 2. Check if item exists in list cache
    if (memoryCache.ipos && memoryCache.ipos.length > 0) {
      const foundInList = memoryCache.ipos.find(i =>
        String(i.ipoId).toLowerCase() === key ||
        (i.Symbol && i.Symbol.toLowerCase() === key) ||
        (i.companyName && i.companyName.toLowerCase().includes(key))
      );
      if (foundInList) {
        const enriched = await enrichSingleIpoLivePrice(foundInList);
        memoryCache.detailsMap.set(key, { data: enriched, timestamp: now });
        res.setHeader('X-Cache', 'HIT-LIST');
        res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
        return res.json({
          success: true,
          data: enriched
        });
      }
    }

    let ipo = null;

    if (mongoose.connection.readyState === 1) {
      ipo = await IPO.findOne({
        source: { $in: ['upstox', 'IndianApi'] },
        $or: [
          { ipoId: queryId },
          { Symbol: new RegExp(`^${queryId}$`, 'i') },
          { ipoName: new RegExp(queryId, 'i') }
        ]
      }).lean();
    }

    if (!ipo) {
      if (mongoose.connection.readyState !== 1) {
        return res.status(503).json({
          success: false,
          message: 'IPO data store is temporarily unavailable.'
        });
      }
      return res.status(404).json({
        success: false,
        message: `IPO '${queryId}' not found.`
      });
    }

    // Save in memory cache
    memoryCache.detailsMap.set(key, {
      data: ipo,
      timestamp: now
    });

    res.setHeader('X-Cache', 'MISS');
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
    res.json({
      success: true,
      data: ipo
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get List of IPOs - Ultra-Fast In-Memory Cache (0ms Response)
app.get(['/api/ipos', '/api/v1/ipos'], async (req, res) => {
  try {
    const { status, type, search } = req.query;
    const now = Date.now();

    let allIpos = [];
    let cacheStatus = 'MISS';

    // Check if memory cache exists
    if (memoryCache.ipos && memoryCache.ipos.length > 0) {
      allIpos = memoryCache.ipos;
      cacheStatus = 'HIT-MEMORY';
      // Stale-While-Revalidate: refresh in background if older than TTL
      if (now - memoryCache.iposTimestamp > memoryCache.TTL) {
        triggerBackgroundRefresh();
      }
    } else {
      // Cold start: Query MongoDB
      if (mongoose.connection.readyState === 1) {
        allIpos = await IPO.find({ source: { $in: ['upstox', 'IndianApi'] } })
          .sort({ opendate: -1, lastupdated: -1 })
          .lean();
        cacheStatus = allIpos.length > 0 ? 'MISS-DB' : 'MISS-EMPTY';
      }

      // Provider calls are deliberately excluded from the user request path.
      // The background sync job updates MongoDB and then refreshes this cache.
      if (!allIpos || allIpos.length === 0) {
        return res.status(503).json({
          success: false,
          message: mongoose.connection.readyState === 1
            ? 'IPO data is warming up. Please retry shortly.'
            : 'IPO data store is temporarily unavailable.'
        });
      }

      if (allIpos && allIpos.length > 0) {
        memoryCache.ipos = allIpos;
        memoryCache.iposTimestamp = now;
        allIpos.forEach(item => {
          if (item.ipoId) memoryCache.detailsMap.set(String(item.ipoId).toLowerCase(), { data: item, timestamp: now });
          if (item.Symbol) memoryCache.detailsMap.set(String(item.Symbol).toLowerCase(), { data: item, timestamp: now });
        });
      }
    }

    // Apply fast in-memory filters
    let filtered = allIpos || [];

    if (status && status !== 'all') {
      const s = status.toLowerCase();
      filtered = filtered.filter(i => (i.status || '').toLowerCase() === s);
    }
    if (type && type !== 'all') {
      const t = type.toLowerCase();
      filtered = filtered.filter(i => (i.issueType || '').toLowerCase() === t);
    }
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(i => 
        (i.companyName && i.companyName.toLowerCase().includes(q)) ||
        (i.ipoName && i.ipoName.toLowerCase().includes(q)) ||
        (i.Symbol && i.Symbol.toLowerCase().includes(q)) ||
        (i.industry && i.industry.toLowerCase().includes(q))
      );
    }

    res.setHeader('X-Cache', cacheStatus);
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');

    res.json({
      success: true,
      count: filtered.length,
      data: filtered,
      source: 'Upstox Primary Market API'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Internal Server Error'
    });
  }
});

// Trigger an explicit provider sync. Scheduled jobs call the service directly;
// this public HTTP entry point requires a deployment secret.
app.post(['/api/sync', '/api/v1/sync-ipos'], async (req, res) => {
  try {
    const syncApiKey = process.env.SYNC_API_KEY;
    const authorization = req.get('authorization') || '';
    const suppliedKey = req.get('x-sync-key') || authorization.replace(/^Bearer\s+/i, '');

    if (!syncApiKey) {
      return res.status(503).json({
        success: false,
        message: 'Manual synchronization is not configured.'
      });
    }

    if (suppliedKey !== syncApiKey) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized synchronization request.'
      });
    }

    console.log('Real Upstox IPO sync triggered via API');
    const result = await SyncIPOs();

    if (!result.success) {
      return res.status(502).json({
        success: false,
        message: result.error || result.message || 'Upstox synchronization failed.'
      });
    }

    // Refresh in-memory cache with new data
    await warmCache(result.ipos);

    const { ipos: _ipos, ...summary } = result;
    res.json({
      success: true,
      message: 'Real Upstox IPOs synchronized successfully',
      data: summary
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get raw live GMP data from IPOGuru
app.get(['/api/gmp', '/api/v1/gmp'], async (req, res) => {
  try {
    const { fetchIpoGuruGmpList } = require('./services/gmpService');
    const data = await fetchIpoGuruGmpList(req.query.refresh === 'true');
    res.setHeader('Cache-Control', 'public, max-age=120, s-maxage=300');
    res.json({
      success: true,
      count: data.length,
      data
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Refresh and match IPOGuru GMP with existing Upstox IPOs in MongoDB
app.post(['/api/gmp/sync', '/api/v1/gmp/sync'], async (req, res) => {
  try {
    const { refreshGmpInDatabase } = require('./services/gmpService');
    const result = await refreshGmpInDatabase();
    await warmCache();
    res.json({
      success: true,
      message: 'GMP updated and matched with Upstox IPOs',
      result
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Admin endpoint to upload/override logo
app.post(['/api/admin/company-logo', '/api/v1/admin/company-logo'], async (req, res) => {
  try {
    const syncApiKey = process.env.SYNC_API_KEY;
    const authorization = req.get('authorization') || '';
    const suppliedKey = req.get('x-sync-key') || authorization.replace(/^Bearer\s+/i, '');

    if (!syncApiKey || suppliedKey !== syncApiKey) {
      return res.status(401).json({ success: false, message: 'Unauthorized request.' });
    }

    const { companyName, symbol, base64Image, contentType } = req.body;
    
    if (!companyName || !base64Image || !contentType) {
      return res.status(400).json({ success: false, message: 'companyName, base64Image, and contentType are required.' });
    }

    const { normalizeKey, invalidateCache } = require('./services/logoService');
    const key = normalizeKey(companyName, symbol || '');
    
    const buffer = Buffer.from(base64Image, 'base64');
    
    const CustomLogo = require('./models/CustomLogo');
    await CustomLogo.findOneAndUpdate(
      { key },
      { data: buffer, contentType, uploadedAt: Date.now() },
      { upsert: true, new: true }
    );

    invalidateCache(key);

    return res.json({ success: true, message: 'Logo successfully overridden.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

app.delete(['/api/admin/company-logo', '/api/v1/admin/company-logo'], async (req, res) => {
  try {
    const syncApiKey = process.env.SYNC_API_KEY;
    const authorization = req.get('authorization') || '';
    const suppliedKey = req.get('x-sync-key') || authorization.replace(/^Bearer\s+/i, '');

    if (!syncApiKey || suppliedKey !== syncApiKey) {
      return res.status(401).json({ success: false, message: 'Unauthorized request.' });
    }

    const companyName = String(req.query.companyName || '');
    const symbol = String(req.query.symbol || '');
    
    if (!companyName) {
      return res.status(400).json({ success: false, message: 'companyName is required.' });
    }

    const { normalizeKey, invalidateCache } = require('./services/logoService');
    const key = normalizeKey(companyName, symbol);
    
    const CustomLogo = require('./models/CustomLogo');
    await CustomLogo.findOneAndDelete({ key });

    invalidateCache(key);

    return res.json({ success: true, message: 'Custom logo successfully removed.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// Admin endpoint to manually send push notifications
app.post(['/api/admin/notify', '/api/v1/admin/notify'], async (req, res) => {
  try {
    const syncApiKey = process.env.SYNC_API_KEY;
    const authorization = req.get('authorization') || '';
    const suppliedKey = req.get('x-sync-key') || authorization.replace(/^Bearer\s+/i, '');

    if (!syncApiKey || suppliedKey !== syncApiKey) {
      return res.status(401).json({ success: false, message: 'Unauthorized request.' });
    }

    const { title, body, data } = req.body;
    if (!title || !body) {
      return res.status(400).json({ success: false, message: 'title and body are required.' });
    }

    const { notifyAllUsers } = require('./services/notificationService');
    const count = await notifyAllUsers(title, body, data || {});

    return res.json({ success: true, message: `Notification sent to ${count} devices.` });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// --- User & PAN Management ---
// Login or register user with Google info
app.post(['/api/users/auth', '/api/v1/users/auth'], async (req, res) => {
  try {
    const { email, name, googleId, picture } = req.body;
    
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    let user = await User.findOne({ email: email.toLowerCase() });
    
    if (user) {
      // Update googleId, picture, and name if available
      let updated = false;
      if (googleId && user.googleId !== googleId) { user.googleId = googleId; updated = true; }
      if (picture && user.picture !== picture) { user.picture = picture; updated = true; }
      if (name && (!user.name || user.name === 'Investor' || user.name !== name)) { user.name = name; updated = true; }
      
      if (updated) {
        await user.save();
      }
    } else {
      user = new User({ email: email.toLowerCase(), name: name || 'Investor', googleId, picture, pans: [] });
      await user.save();
    }

    res.json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update Push Token
app.post(['/api/users/:id/push-token', '/api/v1/users/:id/push-token'], async (req, res) => {
  try {
    const { pushToken } = req.body;
    if (!pushToken) {
      return res.status(400).json({ success: false, message: 'pushToken is required' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.expoPushToken = pushToken;
    await user.save();
    
    res.json({ success: true, message: 'Push token updated' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get user's PANs
app.get(['/api/users/:id/pans', '/api/v1/users/:id/pans'], async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, data: user.pans });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Add a PAN for a user
app.post(['/api/users/:id/pans', '/api/v1/users/:id/pans'], async (req, res) => {
  try {
    const { panNumber, name } = req.body;
    
    if (!panNumber) {
      return res.status(400).json({ success: false, message: 'PAN number is required' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    // Check if PAN already exists
    const exists = user.pans.some(p => p.panNumber.toUpperCase() === panNumber.toUpperCase());
    if (exists) {
      return res.status(400).json({ success: false, message: 'PAN number already added' });
    }

    user.pans.push({ panNumber, name });
    await user.save();
    
    res.json({ success: true, data: user.pans });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete a PAN
app.delete(['/api/users/:id/pans/:panId', '/api/v1/users/:id/pans/:panId'], async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    user.pans = user.pans.filter(p => p._id.toString() !== req.params.panId);
    await user.save();
    
    res.json({ success: true, data: user.pans });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete user account by ID
app.delete(['/api/users/:id', '/api/v1/users/:id'], async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    if (user.expoPushToken) {
      await PushToken.deleteMany({ token: user.expoPushToken }).catch(() => {});
    }
    res.json({ success: true, message: 'Account and associated data deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Web Account Deletion Request (by email) - Google Play Policy Compliant
app.post(['/api/users/delete-account-request', '/api/v1/users/delete-account-request'], async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !email.includes('@')) {
      return res.status(400).json({ success: false, message: 'A valid email address is required' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });

    if (user) {
      if (user.expoPushToken) {
        await PushToken.deleteMany({ token: user.expoPushToken }).catch(() => {});
      }
      await User.deleteOne({ _id: user._id });
      return res.json({
        success: true,
        message: 'Your account, profile information, and cloud-synced data have been permanently deleted.',
        status: 'DELETED'
      });
    }

    return res.json({
      success: true,
      message: 'No cloud account was found for this email. Any local app data is erased when you clear storage or uninstall the Banji app.',
      status: 'NOT_FOUND_OR_LOCAL'
    });
  } catch (error) {
    console.error('[Account Deletion Error]:', error);
    res.status(500).json({ success: false, message: 'Failed to process account deletion request. Please contact support@pkctechs.in' });
  }
});


// ═════════════════════════════════════════════════════════════════════
// PUSH NOTIFICATION ADMIN & CLIENT APIS
// ═════════════════════════════════════════════════════════════════════

// 1. Mobile App: Register or refresh FCM Push Token
app.post(['/api/notifications/register-token', '/api/v1/notifications/register-token'], async (req, res) => {
  try {
    const { token, platform, deviceModel } = req.body;
    if (!token || typeof token !== 'string') {
      return res.status(400).json({ success: false, message: 'Push token is required' });
    }

    const updated = await PushToken.findOneAndUpdate(
      { token },
      {
        platform: platform || 'android',
        deviceModel: deviceModel || '',
        lastActive: new Date(),
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.json({ success: true, message: 'Push token registered successfully', data: updated });
  } catch (err) {
    console.error('[Notifications] Register token error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
});

// 2. Admin Panel: Get stats (subscriber count & history)
app.get(['/api/notifications/stats', '/api/v1/notifications/stats'], async (req, res) => {
  try {
    const [subscribersCount, recentLogs] = await Promise.all([
      PushToken.countDocuments(),
      NotificationLog.find().sort({ sentAt: -1 }).limit(20).lean(),
    ]);

    res.json({
      success: true,
      data: {
        totalSubscribers: subscribersCount,
        history: recentLogs,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 3. Admin Panel: Broadcast Push Notification to All Users
app.post(['/api/notifications/broadcast', '/api/v1/notifications/broadcast'], async (req, res) => {
  try {
    const { title, body, data = {} } = req.body;

    if (!title || !body) {
      return res.status(400).json({
        success: false,
        message: 'Notification title and body are required',
      });
    }

    const subscribersCount = await PushToken.countDocuments();

    // 1. Send via FCM Topic Broadcast (reaches all subscribed devices immediately)
    let fcmResult;
    try {
      fcmResult = await sendBroadcast({ title, body, data });
    } catch (fcmErr) {
      console.error('[FCM] Broadcast error:', fcmErr.message);
      return res.status(500).json({
        success: false,
        message: `Failed to send FCM broadcast: ${fcmErr.message}`,
      });
    }

    // 2. Also send to any directly registered device tokens via multicast
    const tokenDocs = await PushToken.find().lean();
    const tokens = tokenDocs
      .map((t) => t.token)
      .filter((t) => typeof t === 'string' && t.length > 20);
    if (tokens.length > 0) {
      sendToTokens(tokens, title, body, data).catch((err) =>
        console.warn('[FCM] Multicast background error:', err.message)
      );
    }

    // 3. Log broadcast in database
    const recipientsCount = Math.max(subscribersCount, 1);
    const log = await NotificationLog.create({
      title,
      body,
      data,
      recipientsCount,
      status: 'sent',
    });

    console.log(`[Notifications] Sent broadcast to all users: "${title}" (FCM messageId: ${fcmResult})`);

    res.json({
      success: true,
      message: `Notification broadcast sent successfully!`,
      recipientsCount,
      log,
    });
  } catch (err) {
    console.error('[Notifications] Broadcast error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

const PORT = process.env.PORT || 5000;

async function startServer() {
  // Start the HTTP server immediately. Until MongoDB is ready, read endpoints
  // return a fast 503 instead of blocking on MongoDB or calling Upstox.
  app.listen(PORT, () => {
    console.log(`Real Upstox IPO Server running on port ${PORT}`);
  });

  await connectDB();
  await warmCache();

  const { startSyncJobs } = require('./jobs/jobsync');
  startSyncJobs(warmCache);
}

startServer().catch((error) => {
  console.error('Backend startup failed:', error);
  process.exitCode = 1;
});
