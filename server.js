const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ROOT_DIR = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon'
};


// ===== ADMIN PANEL =====
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
if (!process.env.ADMIN_PASSWORD) console.warn('WARNING: set ADMIN_PASSWORD env var (using default "admin123")');
const tokens = new Set();
let fails = 0, lockUntil = 0;
const ACCOUNT = path.join(ROOT_DIR, 'account.js');
const PAGE = path.join(ROOT_DIR, 'FFX.html');
const PK = /(<button type="button" class="pk" data-name=")([^"]*)(" data-price=")(\d+)("><span>[\s\S]*?<\/span><b>BDT )(\d+)(<\/b>)/g;

function send(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function readBody(req, max) {
  max = max || 100000;
  return new Promise((ok, no) => {
    let b = '';
    req.on('data', c => { b += c; if (b.length > max) { req.destroy(); no(); } });
    req.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch (e) { no(e); } });
  });
}
function getSettings() {
  const t = fs.readFileSync(ACCOUNT, 'utf8');
  const g = k => ((t.match(new RegExp('var ' + k + '\\s*=\\s*"([^"]*)"')) || [])[1] || '');
  const n = (t.match(/var notification_text\s*=\s*`([\s\S]*?)`\s*;/) || [])[1] || '';
  return { name: g('website_name'), telegramChannel: g('telegram_channel_link'), telegramGroup: g('telegram_group_link'), notice: n };
}
function saveSettings(v) {
  let t = fs.readFileSync(ACCOUNT, 'utf8');
  const q = x => JSON.stringify(String(x || '').trim());
  t = t.replace(/var website_name\s*=\s*"[^"]*"/, () => 'var website_name = ' + q(v.name));
  t = t.replace(/var telegram_channel_link\s*=\s*"[^"]*"/, () => 'var telegram_channel_link = ' + q(v.telegramChannel));
  t = t.replace(/var telegram_group_link\s*=\s*"[^"]*"/, () => 'var telegram_group_link = ' + q(v.telegramGroup));
  const note = String(v.notice || '').replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
  t = t.replace(/var notification_text\s*=\s*`[\s\S]*?`\s*;/, () => 'var notification_text = `' + note + '`;');
  fs.writeFileSync(ACCOUNT, t);
}
function getPackages() {
  const html = fs.readFileSync(PAGE, 'utf8'), out = [];
  let i = 0, m; PK.lastIndex = 0;
  while ((m = PK.exec(html))) out.push({ i: i++, name: m[2], price: Number(m[4]) });
  return out;
}
function savePrices(list) {
  const map = {}; list.forEach(p => { map[p.i] = Math.max(0, Math.round(Number(p.price) || 0)); });
  let i = 0;
  const html = fs.readFileSync(PAGE, 'utf8').replace(PK, (a, p1, name, p3, oldP, p5, oldB, p7) => {
    const v = (i in map) ? map[i] : Number(oldP); i++;
    return p1 + name + p3 + v + p5 + v + p7;
  });
  fs.writeFileSync(PAGE, html);
}

// ===== STORE DATA (data.json): theme, flash sale, codes, gateways =====
const DATA = path.join(ROOT_DIR, 'data.json');
const BLOCKED = ['data.json', 'server.js', 'package.json'];
let db = { theme: { primary: '#2563eb', secondary: '#3b82f6', bg: '#f5f8ff' }, flash: null, codes: [],
  gateways: [{ name: 'bKash', number: '', type: 'Personal', enabled: false }, { name: 'Nagad', number: '', type: 'Personal', enabled: false }, { name: 'Rocket', number: '', type: 'Personal', enabled: false }] };
try { db = Object.assign(db, JSON.parse(fs.readFileSync(DATA, 'utf8'))); } catch (e) {}
const persist = () => fs.writeFileSync(DATA, JSON.stringify(db));
const HEX = /^#[0-9a-fA-F]{6}$/;
const clean = (v, n) => String(v || '').replace(/[<>"`]/g, '').trim().slice(0, n || 100);
function themeCss() {
  const t = db.theme;
  return ':root{--v:' + t.primary + ';--v2:' + t.secondary + ';--g:linear-gradient(135deg,' + t.secondary + ',' + t.primary + ');--bg:' + t.bg + '}';
}
function flashExpire() {
  if (db.flash && Date.now() >= db.flash.endsAt) {
    savePrices(db.flash.orig.map((p, i) => ({ i, price: p }))); db.flash = null; persist();
  }
}
setInterval(flashExpire, 30000);
async function adminExtra(req, res, url) {
  flashExpire();
  const post = req.method === 'POST';
  if (url === '/api/admin/extra' && !post) {
    return send(res, 200, { theme: db.theme, flash: db.flash && { percent: db.flash.percent, endsAt: db.flash.endsAt }, gateways: db.gateways,
      codes: db.codes.slice(-300).reverse(), stock: db.codes.filter(c => !c.used).length });
  }
  if (!post) return send(res, 404, { error: 'Not found' });
  if (url === '/api/admin/theme') {
    const b = await readBody(req);
    if (![b.primary, b.secondary, b.bg].every(c => HEX.test(c))) return send(res, 400, { error: 'Invalid color' });
    db.theme = { primary: b.primary, secondary: b.secondary, bg: b.bg }; persist(); return send(res, 200, { ok: true });
  }
  if (url === '/api/admin/logo') {
    const b = await readBody(req, 3000000), m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+\/=]+)$/.exec(b.image || '');
    if (!m) return send(res, 400, { error: 'Use a PNG, JPG or WEBP image' });
    fs.writeFileSync(path.join(ROOT_DIR, 'Main_logo.jpg'), Buffer.from(m[2], 'base64')); return send(res, 200, { ok: true });
  }
  if (url === '/api/admin/bulk' || url === '/api/admin/flash') {
    const b = await readBody(req), pct = Number(b.percent);
    if (db.flash && url === '/api/admin/bulk') return send(res, 400, { error: 'Stop the flash sale first' });
    if (url === '/api/admin/bulk') {
      if (!(pct > -90 && pct < 500)) return send(res, 400, { error: 'Percent out of range' });
      savePrices(getPackages().map(p => ({ i: p.i, price: Math.round(p.price * (1 + pct / 100)) }))); return send(res, 200, { ok: true });
    }
    if (b.stop) { if (db.flash) { savePrices(db.flash.orig.map((p, i) => ({ i, price: p }))); db.flash = null; persist(); } return send(res, 200, { ok: true });
    }
    const hrs = Number(b.hours);
    if (db.flash) return send(res, 400, { error: 'A flash sale is already running' });
    if (!(pct > 0 && pct < 90) || !(hrs > 0 && hrs <= 720)) return send(res, 400, { error: 'Percent 1-89, hours 1-720' });
    const orig = getPackages().map(p => p.price);
    savePrices(orig.map((p, i) => ({ i, price: Math.round(p * (1 - pct / 100)) })));
    db.flash = { percent: pct, endsAt: Date.now() + hrs * 3600000, orig }; persist(); return send(res, 200, { ok: true });
  }
  if (url === '/api/admin/codes') {
    const b = await readBody(req, 500000);
    if (b.del) { db.codes = db.codes.filter(c => c.id !== b.del); persist(); return send(res, 200, { ok: true }); }
    if (b.toggle) { const c = db.codes.find(c => c.id === b.toggle); if (c) c.used = !c.used; persist(); return send(res, 200, { ok: true }); }
    const prod = clean(b.product, 60); if (!prod) return send(res, 400, { error: 'Product name required' });
    const lines = String(b.lines || '').split(/\r?\n/).map(l => clean(l, 120)).filter(Boolean).slice(0, 1000);
    lines.forEach(l => db.codes.push({ id: crypto.randomBytes(5).toString('hex'), product: prod, code: l, used: false }));
    persist(); return send(res, 200, { added: lines.length });
  }
  if (url === '/api/admin/gateways') {
    const b = await readBody(req);
    db.gateways = (b.gateways || []).slice(0, 12).map(g => ({ name: clean(g.name, 30), number: clean(g.number, 40), type: clean(g.type, 20), enabled: !!g.enabled })).filter(g => g.name);
    persist(); return send(res, 200, { ok: true });
  }
  send(res, 404, { error: 'Not found' });
}

async function handleApi(req, res, url) {
  try {
    if (url === '/api/admin/login' && req.method === 'POST') {
      if (Date.now() < lockUntil) return send(res, 429, { error: 'Too many attempts. Try again in a minute.' });
      const { password } = await readBody(req);
      const a = Buffer.from(String(password || '')), b = Buffer.from(ADMIN_PASSWORD);
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        fails = 0; const t = crypto.randomBytes(24).toString('hex'); tokens.add(t); return send(res, 200, { token: t });
      }
      if (++fails >= 5) { fails = 0; lockUntil = Date.now() + 60000; }
      return send(res, 401, { error: 'Wrong password' });
    }
    const tk = (req.headers.authorization || '').replace('Bearer ', '');
    if (!tokens.has(tk)) return send(res, 401, { error: 'Unauthorized' });
    if (url === '/api/admin/data' && req.method === 'GET') return send(res, 200, { settings: getSettings(), packages: getPackages() });
    if (url === '/api/admin/settings' && req.method === 'POST') { saveSettings(await readBody(req)); return send(res, 200, { ok: true }); }
    if (url === '/api/admin/prices' && req.method === 'POST') { savePrices((await readBody(req)).prices || []); return send(res, 200, { ok: true }); }
    if (url === '/api/admin/logout' && req.method === 'POST') { tokens.delete(tk); return send(res, 200, { ok: true }); }
    return await adminExtra(req, res, url);
  } catch (e) { send(res, 400, { error: 'Bad request' }); }
}
// ===== END ADMIN PANEL =====

const server = http.createServer((req, res) => {
  // Decode URL and remove query strings
  let safeUrl = decodeURI(req.url.split('?')[0]);

  if (safeUrl === '/theme.css') { res.writeHead(200, { 'Content-Type': 'text/css', 'Cache-Control': 'no-cache' }); res.end(themeCss()); return; }
  if (safeUrl === '/api/gateways') { send(res, 200, db.gateways.filter(g => g.enabled && g.number)); return; }
  if (BLOCKED.indexOf(path.basename(safeUrl)) !== -1) { res.writeHead(404); res.end('404 Not Found'); return; }
  if (safeUrl.startsWith('/api/admin/')) { handleApi(req, res, safeUrl); return; }
  if (safeUrl === '/admin' || safeUrl === '/admin/') safeUrl = '/admin.html';

  // Route root '/' or '/index.html' directly to 'FFX.html'
  if (safeUrl === '/' || safeUrl === '' || safeUrl === '/index.html') {
    safeUrl = '/FFX.html';
  }

  // Prevent directory traversal
  const filePath = path.normalize(path.join(ROOT_DIR, safeUrl));
  if (!filePath.startsWith(ROOT_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('403 Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      // Fallback: If route not found, serve FFX.html
      const fallbackPath = path.join(ROOT_DIR, 'FFX.html');
      fs.stat(fallbackPath, (fbErr, fbStats) => {
        if (!fbErr && fbStats.isFile()) {
          serveFile(fallbackPath, res);
        } else {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('404 Not Found');
        }
      });
      return;
    }

    serveFile(filePath, res);
  });
});

function serveFile(filePath, res) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  res.setHeader('Content-Type', contentType);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', (ext === '.html' || ext === '.js') ? 'no-cache' : 'public, max-age=3600');

  const stream = fs.createReadStream(filePath);
  stream.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('500 Internal Server Error');
    }
  });
  stream.pipe(res);
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});
