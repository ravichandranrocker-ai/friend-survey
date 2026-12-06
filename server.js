const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFile } = require('node:child_process');

const PORT = Number(process.env.PORT) || 3000;
const DEFAULT_SPREADSHEET_ID = '1fwdr-IMAHod8bWvLoILjMBxUWwyBuU6-Bv6UGlevt_Y';
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'responses.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const BATCH_FILE = path.join(DATA_DIR, 'sheets-batch.json');
const PASSCODE_FILE = path.join(DATA_DIR, 'creator-passcode.txt');
const APPS_SCRIPT_FILE = path.join(__dirname, 'google-apps-script', 'Code.gs');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function ensureStorage() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, '[]\n', 'utf8');
  }
  if (!fs.existsSync(SETTINGS_FILE)) {
    fs.writeFileSync(
      SETTINGS_FILE,
      JSON.stringify(
        {
          spreadsheetId: DEFAULT_SPREADSHEET_ID,
          googleSheetsWebhookUrl: '',
        },
        null,
        2
      ) + '\n',
      'utf8'
    );
  }
}

function getCreatorPasscode() {
  ensureStorage();
  const fromEnv = (process.env.ADMIN_PASSCODE || '').trim();
  if (fromEnv) return fromEnv;

  if (fs.existsSync(PASSCODE_FILE)) {
    const existing = fs.readFileSync(PASSCODE_FILE, 'utf8').trim();
    if (existing) return existing;
  }

  const generated = crypto.randomBytes(6).toString('hex');
  fs.writeFileSync(PASSCODE_FILE, `${generated}\n`, 'utf8');
  return generated;
}

const CREATOR_PASSCODE = getCreatorPasscode();

function readJsonFile(filePath, fallback) {
  ensureStorage();
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJsonFile(filePath, data) {
  ensureStorage();
  const tmpFile = `${filePath}.tmp`;
  fs.writeFileSync(tmpFile, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  fs.renameSync(tmpFile, filePath);
}

function readResponses() {
  const parsed = readJsonFile(DATA_FILE, []);
  return Array.isArray(parsed) ? parsed : [];
}

function writeResponses(list) {
  writeJsonFile(DATA_FILE, list);
}

function getSheetsConfig() {
  const settings = readJsonFile(SETTINGS_FILE, {});
  const envUrl = (process.env.GOOGLE_SHEETS_WEBHOOK_URL || '').trim();
  const envSheetId = (process.env.GOOGLE_SPREADSHEET_ID || '').trim();
  return {
    spreadsheetId: envSheetId || String(settings.spreadsheetId || DEFAULT_SPREADSHEET_ID).trim(),
    webhookUrl: envUrl || String(settings.googleSheetsWebhookUrl || '').trim(),
  };
}

function saveSheetsWebhookUrl(url) {
  const settings = readJsonFile(SETTINGS_FILE, {});
  settings.googleSheetsWebhookUrl = url;
  writeJsonFile(SETTINGS_FILE, settings);
}

function isValidWebhookUrl(url) {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function formatTimestamp12Hour(value) {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return String(value || '');
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(d);
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  let ip = '';
  if (typeof forwarded === 'string' && forwarded.trim()) {
    ip = forwarded.split(',')[0].trim();
  } else if (typeof req.headers['x-real-ip'] === 'string' && req.headers['x-real-ip'].trim()) {
    ip = req.headers['x-real-ip'].trim();
  } else {
    ip = req.socket?.remoteAddress || '';
  }
  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7);
  }
  return ip.slice(0, 100);
}

function entryToRow(entry) {
  return [
    entry.id || '',
    formatTimestamp12Hour(entry.submittedAt),
    entry.name || '',
    entry.hasFriends || '',
    entry.friendsCount !== null && entry.friendsCount !== undefined ? entry.friendsCount : '',
    entry.closeFriendsCount !== null && entry.closeFriendsCount !== undefined ? entry.closeFriendsCount : '',
    entry.hasTrustedPerson || '',
    entry.canShareWithoutFear || '',
    entry.feelsLonelyInCrowd || '',
    entry.wantsGenuineFriend || '',
    entry.wantsToShareLife || '',
    entry.beMyFriendAnswer || '',
    entry.personalNote || '',
    entry.contactInfo || '',
    entry.ipAddress || '',
  ];
}

function runGsheetsCli(args) {
  return new Promise((resolve, reject) => {
    const cmd = process.platform === 'win32' ? 'cmd.exe' : 'gsheets';
    const fullArgs = process.platform === 'win32' ? ['/c', 'gsheets', ...args] : args;
    execFile(cmd, fullArgs, { cwd: __dirname, timeout: 15000 }, (err, stdout, stderr) => {
      if (err) {
        reject(new Error((stderr || stdout || err.message || 'gsheets CLI failed').trim()));
        return;
      }
      resolve(stdout.trim());
    });
  });
}

async function appendEntriesViaGsheetsCli(spreadsheetId, entries) {
  if (!spreadsheetId || entries.length === 0) return { added: 0 };

  const existingText = await runGsheetsCli([
    'readonly',
    'read',
    spreadsheetId,
    'Responses!A2:A',
    '--json',
  ]).catch(() => '[]');

  let existingRows = [];
  try {
    const parsed = JSON.parse(existingText);
    if (Array.isArray(parsed)) existingRows = parsed;
    else if (Array.isArray(parsed.values)) existingRows = parsed.values;
  } catch {
    existingRows = [];
  }

  const existingIds = new Set(existingRows.map((r) => String((Array.isArray(r) ? r[0] : r) || '').trim()));
  const rowsToAdd = entries
    .filter((entry) => entry && entry.id && !existingIds.has(entry.id))
    .map(entryToRow);

  if (rowsToAdd.length === 0) {
    return { added: 0 };
  }

  const ops = [{ op: 'append', range: 'Responses!A1', data: rowsToAdd }];
  fs.writeFileSync(BATCH_FILE, JSON.stringify(ops, null, 2), 'utf8');
  await runGsheetsCli(['mutate', 'batch', spreadsheetId, '-f', 'data/sheets-batch.json']);
  return { added: rowsToAdd.length };
}

async function postToGoogleSheets(webhookUrl, payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: controller.signal,
    });
    const text = await res.text();
    let data = {};
    try {
      data = JSON.parse(text);
    } catch {
      if (!res.ok) {
        throw new Error(`Google Sheets returned HTTP ${res.status}`);
      }
      throw new Error('Unexpected non-JSON response from Google Apps Script. Make sure "Who has access" is set to Anyone.');
    }
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || `Google Sheets sync failed (HTTP ${res.status})`);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

async function syncEntryToSheets(entryId) {
  const { spreadsheetId, webhookUrl } = getSheetsConfig();
  if (!spreadsheetId && !webhookUrl) return;

  const list = readResponses();
  const target = list.find((item) => item.id === entryId);
  if (!target) return;

  try {
    if (webhookUrl) {
      await postToGoogleSheets(webhookUrl, { entry: target });
    } else if (spreadsheetId) {
      await appendEntriesViaGsheetsCli(spreadsheetId, [target]);
    }
    const latest = readResponses();
    const updated = latest.map((item) =>
      item.id === entryId ? { ...item, syncedToSheets: true, syncError: '' } : item
    );
    writeResponses(updated);
  } catch (err) {
    const latest = readResponses();
    const updated = latest.map((item) =>
      item.id === entryId
        ? { ...item, syncedToSheets: false, syncError: err.message || 'Sync failed' }
        : item
    );
    writeResponses(updated);
  }
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function cleanText(value, maxLen = 500) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function cleanCount(value) {
  if (value === '' || value === null || value === undefined) return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.floor(num);
}

function isAuthorized(req) {
  const provided = String(req.headers['x-admin-passcode'] || '');
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(CREATOR_PASSCODE, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const ROOT_STATIC_ALLOWLIST = new Set([
  '/index.html',
  '/styles.css',
  '/app.js',
  '/config.js',
]);

function serveStatic(res, reqPath) {
  let targetPath = reqPath === '/' ? '/index.html' : reqPath;
  if (targetPath === '/responses' || targetPath === '/inbox') {
    targetPath = '/responses.html';
  }

  let fullPath = '';
  if (ROOT_STATIC_ALLOWLIST.has(targetPath)) {
    fullPath = path.join(__dirname, targetPath.slice(1));
  } else {
    const safePath = path.normalize(targetPath).replace(/^(\.\.[/\\])+/, '');
    fullPath = path.join(PUBLIC_DIR, safePath);
    if (!fullPath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
  }

  fs.readFile(fullPath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    });
    res.end(content);
  });
}

function escapeCsv(val) {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(responses) {
  const headers = [
    'id',
    'submittedAt',
    'name',
    'hasFriends',
    'friendsCount',
    'closeFriendsCount',
    'hasTrustedPerson',
    'canShareWithoutFear',
    'feelsLonelyInCrowd',
    'wantsGenuineFriend',
    'wantsToShareLife',
    'beMyFriendAnswer',
    'personalNote',
    'contactInfo',
    'ipAddress',
  ];
  const lines = [headers.join(',')];
  for (const item of responses) {
    const formatted = { ...item, submittedAt: formatTimestamp12Hour(item.submittedAt) };
    lines.push(headers.map((h) => escapeCsv(formatted[h])).join(','));
  }
  return lines.join('\r\n');
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;

  if (pathname === '/api/health' && req.method === 'GET') {
    const cfg = getSheetsConfig();
    return sendJson(res, 200, {
      ok: true,
      passcodeRequired: true,
      sheetsConfigured: Boolean(cfg.spreadsheetId || cfg.webhookUrl),
    });
  }

  if (pathname === '/api/responses' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const name = cleanText(body.name, 120);
      if (!name) {
        return sendJson(res, 400, { error: 'Please share your name.' });
      }

      const entry = {
        id: crypto.randomUUID(),
        submittedAt: formatTimestamp12Hour(new Date()),
        name,
        hasFriends: cleanText(body.hasFriends, 40),
        friendsCount: cleanCount(body.friendsCount),
        closeFriendsCount: cleanCount(body.closeFriendsCount),
        hasTrustedPerson: cleanText(body.hasTrustedPerson, 120),
        canShareWithoutFear: cleanText(body.canShareWithoutFear, 120),
        feelsLonelyInCrowd: cleanText(body.feelsLonelyInCrowd, 40),
        wantsGenuineFriend: cleanText(body.wantsGenuineFriend, 40),
        wantsToShareLife: cleanText(body.wantsToShareLife, 40),
        beMyFriendAnswer: cleanText(body.beMyFriendAnswer, 80),
        personalNote: cleanText(body.personalNote, 1500),
        contactInfo: cleanText(body.contactInfo, 200),
        ipAddress: getClientIp(req),
        syncedToSheets: false,
      };

      const existing = readResponses();
      existing.unshift(entry);
      writeResponses(existing);

      await syncEntryToSheets(entry.id);

      return sendJson(res, 201, {
        ok: true,
        id: entry.id,
        submittedAt: entry.submittedAt,
      });
    } catch (err) {
      if (err.message === 'PAYLOAD_TOO_LARGE') {
        return sendJson(res, 413, { error: 'Submission is too large.' });
      }
      return sendJson(res, 400, { error: 'Invalid submission format.' });
    }
  }

  if (pathname === '/api/responses' && req.method === 'GET') {
    if (!isAuthorized(req)) {
      return sendJson(res, 401, { error: 'Passcode required.' });
    }
    const responses = readResponses();
    const cfg = getSheetsConfig();
    if (urlObj.searchParams.get('format') === 'csv') {
      const csv = toCsv(responses);
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="friend-responses.csv"',
        'Cache-Control': 'no-store',
      });
      res.end(csv);
      return;
    }
    return sendJson(res, 200, {
      passcodeRequired: true,
      sheetsConfigured: Boolean(cfg.spreadsheetId || cfg.webhookUrl),
      total: responses.length,
      responses,
    });
  }

  if (pathname.startsWith('/api/responses/') && req.method === 'DELETE') {
    if (!isAuthorized(req)) {
      return sendJson(res, 401, { error: 'Passcode required.' });
    }
    const targetId = pathname.slice('/api/responses/'.length);
    const existing = readResponses();
    const filtered = existing.filter((item) => item.id !== targetId);
    if (filtered.length === existing.length) {
      return sendJson(res, 404, { error: 'Response not found.' });
    }
    writeResponses(filtered);
    return sendJson(res, 200, { ok: true });
  }

  if (pathname === '/api/sheets-config' && req.method === 'GET') {
    if (!isAuthorized(req)) {
      return sendJson(res, 401, { error: 'Passcode required.' });
    }
    const { spreadsheetId, webhookUrl } = getSheetsConfig();
    const appsScriptCode = fs.existsSync(APPS_SCRIPT_FILE)
      ? fs.readFileSync(APPS_SCRIPT_FILE, 'utf8')
      : '';
    return sendJson(res, 200, {
      configured: Boolean(spreadsheetId || webhookUrl),
      spreadsheetId,
      spreadsheetUrl: spreadsheetId
        ? `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`
        : '',
      webhookUrl,
      appsScriptCode,
    });
  }

  if (pathname === '/api/sheets-config' && req.method === 'POST') {
    if (!isAuthorized(req)) {
      return sendJson(res, 401, { error: 'Passcode required.' });
    }
    try {
      const body = await readBody(req);
      const webhookUrl = cleanText(body.webhookUrl || '', 1000);
      if (!isValidWebhookUrl(webhookUrl)) {
        return sendJson(res, 400, { error: 'Please enter a valid https:// Google Apps Script Web App URL.' });
      }
      saveSheetsWebhookUrl(webhookUrl);
      if (webhookUrl && body.testConnection) {
        const result = await postToGoogleSheets(webhookUrl, { action: 'test' });
        return sendJson(res, 200, { ok: true, configured: true, testResult: result });
      }
      const cfg = getSheetsConfig();
      return sendJson(res, 200, { ok: true, configured: Boolean(cfg.spreadsheetId || webhookUrl) });
    } catch (err) {
      return sendJson(res, 400, { error: err.message || 'Could not verify Google Sheets URL.' });
    }
  }

  if (pathname === '/api/sheets-sync' && req.method === 'POST') {
    if (!isAuthorized(req)) {
      return sendJson(res, 401, { error: 'Passcode required.' });
    }
    const { spreadsheetId, webhookUrl } = getSheetsConfig();
    if (!spreadsheetId && !webhookUrl) {
      return sendJson(res, 400, { error: 'Google Sheets is not configured.' });
    }
    const list = readResponses();
    if (list.length === 0) {
      return sendJson(res, 200, { ok: true, added: 0, total: 0 });
    }
    try {
      const chronological = [...list].reverse();
      let result = { added: 0 };
      if (webhookUrl) {
        result = await postToGoogleSheets(webhookUrl, { entries: chronological });
      } else {
        result = await appendEntriesViaGsheetsCli(spreadsheetId, chronological);
      }
      const updated = list.map((item) => ({ ...item, syncedToSheets: true, syncError: '' }));
      writeResponses(updated);
      return sendJson(res, 200, { ok: true, added: result.added ?? 0, total: list.length });
    } catch (err) {
      return sendJson(res, 502, { error: err.message || 'Failed to sync with Google Sheets.' });
    }
  }

  if (req.method === 'GET') {
    return serveStatic(res, pathname);
  }

  res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Method Not Allowed');
});

ensureStorage();

server.listen(PORT, () => {
  console.log(`Friend Request space is running at http://localhost:${PORT}`);
  console.log(`Private Creator Inbox: http://localhost:${PORT}/responses`);
  console.log(`Creator Passcode: ${CREATOR_PASSCODE}`);
});
