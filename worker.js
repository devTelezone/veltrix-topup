// =============================================================
// VELTRIX-TOPUP — Cloudflare Worker (worker.js)
// Ported from server.js (Render/Node). Same admin panel, same
// GitHub storage, but runs on Cloudflare (no file system).
//
// Cloudflare -> your Worker -> Settings -> Variables and Secrets:
//   FFX_PASS   = admin panel password                 (Secret)
//   FFX_G      = GitHub token (Contents: Read+Write)  (Secret)
//   FFX_REPO   = username/repo
//   FFX_BRANCH = branch for data (default: ffx-data)
// Also accepted: GITHUB_TOKEN, GITHUB_REPO, GITHUB_BRANCH, PASS_ADMIN
// =============================================================
'use strict';

const GH_API = 'https://api.github.com';
const GH_DIR = 'ffx-data';
const SESSION_MS = 12 * 60 * 60 * 1000;
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
const CFG_TTL = 30 * 1000;          // how long an isolate trusts its copy of config.json
const TPL_TTL = 5 * 60 * 1000;      // how long an isolate trusts its copy of index.html
const IMG_CACHE_MAX = 20 * 1024 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp'
};

// ---- per-request settings (set by setup) ----
let GH_TOKEN = '', GH_REPO = '', GH_BRANCH = 'ffx-data', ADMIN_PASSWORD = '', USE_GH = false;
let ENV = null, CTX = null;
const storage = { mode: 'none', ok: false, error: null, repo: '', branch: 'ffx-data' };

function setup(env, ctx) {
  ENV = env; CTX = ctx;
  const g = function () {
    for (let i = 0; i < arguments.length; i++) { const v = env[arguments[i]]; if (v) return String(v).trim(); }
    return '';
  };
  GH_TOKEN = g('FFX-G', 'FFX_G', 'GITHUB_TOKEN');
  GH_REPO = g('FFX-REPO', 'FFX_REPO', 'GITHUB_REPO');
  GH_BRANCH = g('FFX-BRANCH', 'FFX_BRANCH', 'GITHUB_BRANCH') || 'ffx-data';
  ADMIN_PASSWORD = String(env['FFX-PASS'] || env.FFX_PASS || env.PASS_ADMIN || env.ADMIN_PASSWORD || '');
  USE_GH = !!GH_TOKEN;
  storage.mode = USE_GH ? 'github' : 'none';
  storage.repo = GH_REPO;
  storage.branch = GH_BRANCH;
}

const DEFAULT_PACKAGES = [
  { label: '200 FF LIKE- প্রতিদিন ১ আইডিতে ১বার', name: '200 FF LIKE', price: 30 },
  { label: '3000 FF LIKE- 15 দিন এ পাবেন', name: '3000 FF LIKE', price: 450 },
  { label: '6000 FF LIKE- 30 দিন এ পাবেন', name: '6000 FF LIKE', price: 900 },
  { label: '12000 FF LIKE- 60 দিন এ পাবেন', name: '12000 FF LIKE', price: 1800 }
];

const DEFAULT_BANNERS = ['default:Banner_1.jpg', 'default:Banner_2.jpg', 'default:Banner_3.jpg'];
const DEFAULT_QUICK = [
  { label: 'Telegram', url: '' },
  { label: 'Join Group', url: '' },
  { label: 'YouTube', url: '' }
];
const MAX_BANNERS = 10;

const PRODUCTS = [
  { key: 'ff',  view: 'ffView',  hash: 'ff-likes',         grid: 'pkGrid',    img: 'ffBanner' },
  { key: 'uid', view: 'uidView', hash: 'uid-topup',        grid: 'uidPkGrid', img: 'uid' },
  { key: 'wm',  view: 'wmView',  hash: 'weekly-monthly',   grid: 'wmPkGrid',  img: 'wm' },
  { key: 'wl',  view: 'wlView',  hash: 'weekly-lite',      grid: 'wlPkGrid',  img: 'wl' },
  { key: 'lu',  view: 'luView',  hash: 'level-up-pass',    grid: 'luPkGrid',  img: 'lu' },
  { key: 'in',  view: 'inView',  hash: 'indonesia-server', grid: 'inPkGrid',  img: 'in' },
  { key: 'uc',  view: 'ucView',  hash: 'uid-checker',      grid: null,        img: 'uc' }
];

// file names exactly as used inside index.html
const IMAGES = {
  logo:     { file: 'main_logo.jpg',          prefix: 'logo' },
  ffBanner: { file: 'FF_LIKES.jpg',           prefix: 'ff-banner' },
  uid:      { file: 'UID_TOPUP__BD_.jpg',     prefix: 'img-uid' },
  wm:       { file: 'WEEKLYMONTHLY.jpg',      prefix: 'img-wm' },
  wl:       { file: 'WEEKLY_LITE.jpg',        prefix: 'img-wl' },
  lu:       { file: 'LEVEL_UP_PASS.jpg',      prefix: 'img-lu' },
  in:       { file: 'INDONESIA_SERVER.jpg',   prefix: 'img-in' },
  uc:       { file: 'uid checker.jpg',        prefix: 'img-uc' },
  pop:      { file: 'Notification.jpg',       prefix: 'img-pop' }
};
const IMG_KEYS = Object.keys(IMAGES);

const TEXTS = [
  { id: 'siteName', label: 'Website name', def: 'VELTRIX-TOPUP', max: 40 },
  { id: 'sec1', label: 'Home section title (top)', def: 'FREE FIRE TOPUP', max: 60, wrap: ['<em>', '</em>'] },
  { id: 'sec2', label: 'Home section title (UID Checker)', def: 'UID CHECKER', max: 60, wrap: ['<em>', '</em>'] },
  { id: 'pop', label: 'Popup message', def: 'সবথেকে কম দামে টপ করার জন্য সেরা ওয়েবসাইট\n১০০% বিশ্বস্ত ও দ্রুত ডেলিভারিতে\nঅর্ডার করুন নিশ্চিন্তে 🥰', max: 400, multi: true },
  { id: 'hours', label: 'Support hours', def: 'সকাল ৮টা থেকে রাত ১২টা', max: 60 },
  { id: 'warn', label: 'Footer warning', def: '১৮ বছরের নিচে অভিভাবকের অনুমতি ছাড়া অর্ডার করা সম্পূর্ণ নিষিদ্ধ।', max: 300, multi: true },
  { id: 'dlTitle', label: 'App download title', def: 'DOWNLOAD OUR MOBILE APP', max: 60 },
  { id: 'playUrl', label: 'Google Play link', def: '', max: 300, url: true }
];

// ---------------- helpers (Workers have no Buffer / fs) ----------------
const te = new TextEncoder(), td = new TextDecoder();
function b64Text(str) {
  const bytes = te.encode(str); let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function textFromB64(b64) {
  const bin = atob(String(b64).replace(/\s/g, '')); const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return td.decode(u);
}
// Image arrives as base64: never decode it fully (saves CPU), pass it straight to GitHub.
function b64Info(b64) {
  const pad = b64.endsWith('==') ? 2 : (b64.endsWith('=') ? 1 : 0);
  let head = '';
  try { head = atob(b64.slice(0, 16)); } catch (e) {}
  return { b64: b64, length: Math.floor(b64.length * 3 / 4) - pad, head: head };
}
function detectImage(info) {
  const h = info.head || '';
  if (h.length >= 12 && h.charCodeAt(0) === 0x89 && h.slice(1, 4) === 'PNG') return 'png';
  if (h.length >= 3 && h.charCodeAt(0) === 0xFF && h.charCodeAt(1) === 0xD8 && h.charCodeAt(2) === 0xFF) return 'jpg';
  if (h.length >= 12 && h.slice(0, 4) === 'RIFF' && h.slice(8, 12) === 'WEBP') return 'webp';
  return null;
}
async function sha256(bytes) { return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)); }
function toHex(buf) { return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }

function emptyCfg() { return { logo: null, ffBanner: null, banners: null, quick: null, images: null, prod: null, texts: null }; }
let config = emptyCfg();
function imgGet(c, k) { return (k === 'logo' || k === 'ffBanner') ? c[k] : ((c.images && c.images[k]) || null); }
function imgSet(next, k, v) {
  if (k === 'logo' || k === 'ffBanner') { next[k] = v; return; }
  const m = Object.assign({}, next.images || {});
  if (v) m[k] = v; else delete m[k];
  next.images = Object.keys(m).length ? m : null;
}
function uploadedFiles(c) {
  const out = [c.logo, c.ffBanner].concat(Array.isArray(c.banners) ? c.banners : []);
  if (c.images && typeof c.images === 'object') Object.keys(c.images).forEach(function (k) { out.push(c.images[k]); });
  return out.filter(isUploaded);
}
let renderCache = null;
let cfgVersion = 0;

const SAFE_FILE = /^[a-z0-9._-]+$/i;

function sanitizePackages(list) {
  if (!Array.isArray(list)) throw new Error('প্যাকেজ লিস্ট ঠিক নেই');
  if (list.length < 1) throw new Error('কমপক্ষে ১টি প্যাকেজ রাখতে হবে');
  if (list.length > 40) throw new Error('সর্বোচ্চ ৪০টি প্যাকেজ রাখা যাবে');
  return list.map(function (p, i) {
    const label = String((p && p.label) || '').trim().slice(0, 140);
    let name = String((p && p.name) || '').trim().slice(0, 100);
    const price = Number(p && p.price);
    if (!label) throw new Error('প্যাকেজ ' + (i + 1) + ': নাম/বিবরণ ফাঁকা');
    if (!Number.isFinite(price) || price < 0 || price > 10000000) throw new Error('প্যাকেজ ' + (i + 1) + ': প্রাইস ঠিক নেই');
    if (!name) name = label;
    return { label: label, name: name, price: Math.round(price * 100) / 100 };
  });
}

function sanitizeProd(c) {
  const o = {};
  if (!c || typeof c !== 'object') return o;
  ['name', 'title', 'pill'].forEach(function (k) { if (typeof c[k] === 'string' && c[k].trim()) o[k] = c[k].trim().slice(0, 80); });
  if (c.packages) o.packages = sanitizePackages(c.packages);
  if (Array.isArray(c.rules)) o.rules = c.rules.map(function (x) { return String(x == null ? '' : x).trim().slice(0, 300); }).filter(Boolean).slice(0, 20);
  return o;
}

function sanitizeBanners(list) {
  if (!Array.isArray(list)) throw new Error('ব্যানার লিস্ট ঠিক নেই');
  if (list.length < 1) throw new Error('কমপক্ষে ১টি ব্যানার রাখতে হবে');
  if (list.length > MAX_BANNERS) throw new Error('সর্বোচ্চ ' + MAX_BANNERS + 'টি ব্যানার রাখা যাবে');
  return list.map(function (e) {
    e = String(e);
    if (DEFAULT_BANNERS.indexOf(e) !== -1 || SAFE_FILE.test(e)) return e;
    throw new Error('ব্যানারের নাম ঠিক নেই');
  });
}

function cleanUrl(u) {
  u = String(u == null ? '' : u).trim().slice(0, 300);
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  if (!/^https?:\/\/[^\s<>"']+$/i.test(u)) throw new Error('লিংক ঠিক নেই');
  return u;
}

function sanitizeQuick(list) {
  if (!Array.isArray(list) || list.length !== 3) throw new Error('বাটনের তথ্য ঠিক নেই');
  return list.map(function (q, i) {
    return {
      label: String((q && q.label) || '').trim().slice(0, 30) || DEFAULT_QUICK[i].label,
      url: cleanUrl(q && q.url)
    };
  });
}

function bannerSrc(e) {
  return e.indexOf('default:') === 0 ? '/' + encodeURI(e.slice(8)) : '/uploads/' + e;
}
function bannerList() { return config.banners || DEFAULT_BANNERS; }
function isUploaded(e) { return typeof e === 'string' && e.indexOf('default:') !== 0 && SAFE_FILE.test(e); }


function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function packagesHtml(list) {
  return list.map(function (p) {
    return '        <button type="button" class="pk" data-name="' + esc(p.name) + '" data-price="' + esc(p.price) +
      '"><span>' + esc(p.label) + '</span><b>BDT ' + esc(p.price) + '</b></button>';
  }).join('\n');
}

function unesc(s) { return String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&'); }
function stripTags(s) { return String(s).replace(/<[^>]+>/g, ''); }
function jsStr(s) { return JSON.stringify(String(s)).replace(/</g, '\\u003c'); }
function parseDefaults(html) {
  const out = {};
  PRODUCTS.forEach(function (p) {
    const d = { name: '', title: '', pill: '', packages: [], rules: [] };
    const cm = html.match(new RegExp('data-open="' + p.hash + '"[^>]*>[\\s\\S]*?<p>([\\s\\S]*?)</p>'));
    if (cm) d.name = unesc(stripTags(cm[1])).trim();
    const s = html.indexOf('<main class="wrap" id="' + p.view + '"');
    const e = s < 0 ? -1 : html.indexOf('</main>', s);
    if (s >= 0 && e > s) {
      const seg = html.slice(s, e);
      let m = seg.match(/<h1>([\s\S]*?)<\/h1>/); if (m) d.title = unesc(stripTags(m[1])).trim();
      m = seg.match(/<span class="pv-pill">(?:<svg[\s\S]*?<\/svg>)?([\s\S]*?)<\/span>/); if (m) d.pill = unesc(m[1]).trim();
      const gm = p.grid && seg.match(new RegExp('<div class="pk-grid" id="' + p.grid + '">([\\s\\S]*?)</div>'));
      if (gm) {
        const re = /<button[^>]*class="pk"[^>]*data-name="([^"]*)"[^>]*data-price="([^"]*)"[^>]*>\s*<span>([\s\S]*?)<\/span>/g; let b;
        while ((b = re.exec(gm[1]))) d.packages.push({ label: unesc(b[3]).trim(), name: unesc(b[1]), price: Number(b[2]) });
      }
      const rm = seg.match(/<ul class="rl">([\s\S]*?)<\/ul>/);
      if (rm) { const re = /<li>([\s\S]*?)<\/li>/g; let b; while ((b = re.exec(rm[1]))) d.rules.push(unesc(stripTags(b[1])).trim()); }
    }
    out[p.key] = d;
  });
  return out;
}

function applyProducts(html) {
  const P = config.prod || {};
  PRODUCTS.forEach(function (p) {
    const c = P[p.key];
    if (!c) return;
    if (c.name) html = html.replace(new RegExp('(data-open="' + p.hash + '"[^>]*>[\\s\\S]*?<p>)[\\s\\S]*?(</p>)'), function (m, a, b) { return a + esc(c.name) + b; });
    const s = html.indexOf('<main class="wrap" id="' + p.view + '"');
    const e = s < 0 ? -1 : html.indexOf('</main>', s);
    if (s < 0 || e < 0) return;
    let seg = html.slice(s, e);
    if (c.title) seg = seg.replace(/(<h1>)[\s\S]*?(<\/h1>)/, function (m, a, b) { return a + esc(c.title) + b; });
    if (c.pill) seg = seg.replace(/(<span class="pv-pill">(?:<svg[\s\S]*?<\/svg>)?)[\s\S]*?(<\/span>)/, function (m, a, b) { return a + esc(c.pill) + b; });
    if (c.packages && p.grid) seg = seg.replace(new RegExp('(<div class="pk-grid" id="' + p.grid + '">)[\\s\\S]*?(</div>)'), function (m, a, b) { return a + '\n' + packagesHtml(c.packages) + '\n      ' + b; });
    if (c.rules) seg = seg.replace(/(<ul class="rl">)[\s\S]*?(<\/ul>)/, function (m, a, b) { return a + '\n' + c.rules.map(function (r) { return '        <li>' + esc(r) + '</li>'; }).join('\n') + '\n      ' + b; });
    html = html.slice(0, s) + seg + html.slice(e);
  });
  return html;
}

function applyTexts(html, inj) {
  const T = config.texts || {};
  if (T.siteName) {
    const v = esc(T.siteName);
    html = html.replace(/<title>[^<]*<\/title>/, function () { return '<title>' + v + '</title>'; })
      .replace(/(data-site-name>)[^<]*(<)/g, function (m, a, b) { return a + v + b; })
      .split("(typeof website_name !== 'undefined'").join("(window.__SITE ? window.__SITE : typeof website_name !== 'undefined'");
    inj.push('window.__SITE = ' + jsStr(T.siteName) + ';');
  }
  if (T.pop) {
    html = html.split("(typeof notification_text !== 'undefined'").join("(window.__POP ? window.__POP : typeof notification_text !== 'undefined'");
    inj.push('window.__POP = ' + jsStr(T.pop) + ';');
    html = html.replace(/(<p id="popText">)[\s\S]*?(<\/p>)/, function (m, a, b) { return a + esc(T.pop).split(/\r?\n/).join('<br>') + b; });
  }
  TEXTS.forEach(function (t) {
    if (!T[t.id] || t.id === 'siteName' || t.id === 'pop' || t.id === 'playUrl') return;
    const w = t.wrap || ['>', '<'];
    html = html.split(w[0] + t.def + w[1]).join(w[0] + esc(T[t.id]) + w[1]);
  });
  if (T.hours) html = html.split(TEXTS.filter(function (t) { return t.id === 'hours'; })[0].def).join(esc(T.hours));
  if (T.playUrl) html = html.replace('<a class="play" href="#">', '<a class="play" href="' + esc(T.playUrl) + '" target="_blank" rel="noopener noreferrer">');
  return html;
}

function applySiteConfig(html) {
  const inj = [];

  if (config.banners) {
    const slides = config.banners.map(function (e, i) {
      return '      <div class="slide"><img src="' + esc(bannerSrc(e)) + '" alt="Banner ' + (i + 1) + '" draggable="false" decoding="async"></div>';
    }).join('\n');
    const dots = config.banners.map(function (e, i) { return '<i' + (i === 0 ? ' class="on"' : '') + '></i>'; }).join('');
    html = html.replace(/(<div class="track" id="track">)[\s\S]*?(<\/div>\s*<div class="dots" id="dots">)[\s\S]*?(<\/div>)/, function (m, a, b, c) {
      return a + '\n' + slides + '\n    ' + b + dots + c;
    });
  }

  if (config.quick) {
    const icons = ['tg', 'grp', 'yt'], keys = ['telegram-channel', 'telegram-group', 'youtube-channel'], small = ['Support', 'Group', 'Channel'];
    const items = config.quick.map(function (x, i) {
      return '    <a class="q" href="#" data-link="' + keys[i] + '"><span class="ic"><svg class="f"><use href="#' + icons[i] + '"/></svg></span><span><small>' + small[i] + '</small><b>' + esc(x.label) + '</b></span></a>';
    }).join('\n');
    html = html.replace(/(<div class="quick">)[\s\S]*?(<\/div>)/, function (m, a, b) { return a + '\n' + items + '\n  ' + b; });
    const L = { tgCh: config.quick[0].url, tgGrp: config.quick[1].url, yt: config.quick[2].url };
    if (L.tgCh || L.tgGrp || L.yt) {
      inj.push('window.__LINKS = ' + JSON.stringify(L).replace(/</g, '\\u003c') + ';');
      html = html.split("bindLinks('[data-link=\"telegram-channel\"]', validTgCh);").join("bindLinks('[data-link=\"telegram-channel\"]', (window.__LINKS && window.__LINKS.tgCh) || validTgCh);");
      html = html.split("bindLinks('[data-link=\"telegram-group\"]', validTgGrp);").join("bindLinks('[data-link=\"telegram-group\"]', (window.__LINKS && window.__LINKS.tgGrp) || validTgGrp);");
      html = html.split("bindLinks('[data-link=\"youtube-channel\"]', validYtCh);").join("bindLinks('[data-link=\"youtube-channel\"]', (window.__LINKS && window.__LINKS.yt) || validYtCh);");
    }
  }
  html = applyProducts(html);
  html = applyTexts(html, inj);
  if (inj.length) html = html.replace('window.ACCOUNT_CONFIG = window.ACCOUNT_CONFIG || {};', function (m) { return m + '\n' + inj.join('\n'); });
  return html;
}


// ---------------- admin session (stateless HMAC token) ----------------
const SESSION_NOTE = 'ffx-admin-secret:';
let _hmacKey = null, _hmacFor = null;
async function hmacKey() {
  if (_hmacFor !== ADMIN_PASSWORD) {
    const d = await sha256(te.encode(SESSION_NOTE + ADMIN_PASSWORD));
    _hmacKey = await crypto.subtle.importKey('raw', d, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    _hmacFor = ADMIN_PASSWORD;
  }
  return _hmacKey;
}
async function safeEq(a, b) {
  const A = await sha256(te.encode(String(a))), B = await sha256(te.encode(String(b)));
  let d = 0; for (let i = 0; i < A.length; i++) d |= A[i] ^ B[i];
  return d === 0;
}
async function sign(exp) { return toHex(await crypto.subtle.sign('HMAC', await hmacKey(), te.encode(String(exp)))); }
async function makeToken() { const exp = Date.now() + SESSION_MS; return { token: exp + '.' + (await sign(exp)), expires: exp }; }
async function checkToken(t) {
  if (!ADMIN_PASSWORD || typeof t !== 'string') return false;
  const parts = t.split('.');
  if (parts.length !== 2 || !/^\d+$/.test(parts[0])) return false;
  if (Number(parts[0]) < Date.now()) return false;
  return safeEq(parts[1], await sign(parts[0]));
}
async function isAuthed(req) {
  const h = req.headers.get('authorization') || '';
  return checkToken(h.startsWith('Bearer ') ? h.slice(7).trim() : '');
}

// brute-force lock (per isolate)
const LOCK_MS = 15 * 60 * 1000;
const fails = new Map();
let globalFails = { n: 0, first: Date.now() };
function clientIp(req) {
  return req.headers.get('cf-connecting-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
}
function prune() {
  if (fails.size < 500) return;
  const now = Date.now();
  fails.forEach(function (v, k) { if (now - v.first > LOCK_MS) fails.delete(k); });
}
function lockedFor(ip) {
  const now = Date.now();
  if (now - globalFails.first > LOCK_MS) globalFails = { n: 0, first: now };
  if (globalFails.n >= 40) return LOCK_MS - (now - globalFails.first);
  const f = fails.get(ip);
  if (!f) return 0;
  if (now - f.first > LOCK_MS) { fails.delete(ip); return 0; }
  return f.n >= 5 ? LOCK_MS - (now - f.first) : 0;
}
function recordFail(ip) {
  prune();
  const f = fails.get(ip);
  if (!f || Date.now() - f.first > LOCK_MS) fails.set(ip, { n: 1, first: Date.now() });
  else f.n++;
  globalFails.n++;
}

function sendJson(code, obj) {
  return new Response(JSON.stringify(obj), { status: code, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}
async function readJson(req, limit) {
  limit = limit || 64 * 1024;
  if (Number(req.headers.get('content-length') || 0) > limit) throw new Error('too_large');
  const txt = await req.text();
  if (txt.length > limit) throw new Error('too_large');
  try { return JSON.parse(txt || '{}'); } catch (e) { throw new Error('bad_json'); }
}

// ---------------- GitHub storage ----------------
const shas = {};
// (no cross-request promise chaining: Workers forbid sharing in-flight I/O between requests)
function enqueue(fn) { return Promise.resolve().then(fn); }
function encPath(p) { return p.split('/').map(encodeURIComponent).join('/'); }
function contentsUrl(p) { return '/repos/' + GH_REPO + '/contents/' + encPath(p); }

async function gh(method, urlPath, body, accept, extra) {
  const headers = {
    'Authorization': 'Bearer ' + GH_TOKEN,
    'Accept': accept || 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'veltrix-topup-admin'
  };
  if (extra) Object.keys(extra).forEach(function (k) { headers[k] = extra[k]; });
  if (body) headers['Content-Type'] = 'application/json';
  const ac = new AbortController();
  const timer = setTimeout(function () { ac.abort(); }, 20000);
  try {
    return await fetch(GH_API + urlPath, { method: method, headers: headers, body: body ? JSON.stringify(body) : undefined, signal: ac.signal });
  } catch (e) {
    throw new Error('GitHub এর সাথে যোগাযোগ করা যাচ্ছে না, একটু পরে আবার চেষ্টা করুন');
  } finally { clearTimeout(timer); }
}

function ghErr(status) {
  if (status === 401) return new Error('GitHub টোকেন (FFX_G) ঠিক নেই বা মেয়াদ শেষ');
  if (status === 403) return new Error('GitHub: অনুমতি নেই বা রেট লিমিট। টোকেনে Contents → Read and write দিন');
  if (status === 404) return new Error('GitHub: repo (' + GH_REPO + ') পাওয়া যায়নি বা টোকেনের এই repo তে অ্যাক্সেস নেই');
  return new Error('GitHub সমস্যা (' + status + ')');
}

let branchOk = false;
async function ensureBranch() {
  if (branchOk) return;
  const b = await gh('GET', '/repos/' + GH_REPO + '/branches/' + encodeURIComponent(GH_BRANCH));
  if (b.ok) { branchOk = true; return; }
  if (b.status !== 404) throw ghErr(b.status);

  const rp = await gh('GET', '/repos/' + GH_REPO);
  if (!rp.ok) throw ghErr(rp.status);
  const def = (await rp.json()).default_branch;
  const ref = await gh('GET', '/repos/' + GH_REPO + '/git/ref/heads/' + encodeURIComponent(def));
  if (ref.status === 404 || ref.status === 409) throw new Error('GitHub repo খালি। repo তে একটা README ফাইল যোগ করে আবার চেষ্টা করুন');
  if (!ref.ok) throw ghErr(ref.status);
  const sha = (await ref.json()).object.sha;
  const mk = await gh('POST', '/repos/' + GH_REPO + '/git/refs', { ref: 'refs/heads/' + GH_BRANCH, sha: sha });
  if (!mk.ok && mk.status !== 422) throw ghErr(mk.status);
  branchOk = true;
}

// b64 = file content already base64-encoded
async function ghPut(p, b64, msg) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const body = { message: msg, content: b64, branch: GH_BRANCH };
    if (shas[p]) body.sha = shas[p];
    const r = await gh('PUT', contentsUrl(p), body);
    if (r.ok) { shas[p] = (await r.json()).content.sha; return; }
    if (attempt === 0 && (r.status === 409 || r.status === 422)) {
      const g = await gh('GET', contentsUrl(p) + '?ref=' + encodeURIComponent(GH_BRANCH));
      if (g.ok) shas[p] = (await g.json()).sha; else delete shas[p];
      continue;
    }
    throw ghErr(r.status);
  }
  throw new Error('GitHub এ সেভ করা যায়নি, আবার চেষ্টা করুন');
}

async function ghDelete(p, msg) {
  const g = await gh('GET', contentsUrl(p) + '?ref=' + encodeURIComponent(GH_BRANCH));
  if (g.status === 404) return;
  if (!g.ok) throw ghErr(g.status);
  const sha = (await g.json()).sha;
  const r = await gh('DELETE', contentsUrl(p), { message: msg, sha: sha, branch: GH_BRANCH });
  delete shas[p];
  if (!r.ok && r.status !== 404) throw ghErr(r.status);
}

// ---- read config.json (cached per isolate, ETag keeps GitHub rate-limit free) ----
function normalizeConfig(j) {
  const c = emptyCfg();
  if (!j || typeof j !== 'object') return c;
  if (typeof j.logo === 'string' && SAFE_FILE.test(j.logo)) c.logo = j.logo;
  if (typeof j.ffBanner === 'string' && SAFE_FILE.test(j.ffBanner)) c.ffBanner = j.ffBanner;
  if (j.images && typeof j.images === 'object') {
    const im = {};
    IMG_KEYS.forEach(function (k) {
      const n = j.images[k];
      if (k !== 'logo' && k !== 'ffBanner' && typeof n === 'string' && SAFE_FILE.test(n)) im[k] = n;
    });
    if (Object.keys(im).length) c.images = im;
  }
  const pr = {};
  if (j.prod && typeof j.prod === 'object') {
    PRODUCTS.forEach(function (p) {
      if (!j.prod[p.key]) return;
      try { const x = sanitizeProd(j.prod[p.key]); if (Object.keys(x).length) pr[p.key] = x; } catch (e) {}
    });
  }
  if (j.ffPackages) { try { pr.ff = Object.assign({}, pr.ff, { packages: sanitizePackages(j.ffPackages) }); } catch (e) {} }
  if (Object.keys(pr).length) c.prod = pr;
  if (j.texts && typeof j.texts === 'object') {
    const tx = {};
    TEXTS.forEach(function (t) { if (typeof j.texts[t.id] === 'string' && j.texts[t.id].trim()) tx[t.id] = j.texts[t.id].trim().slice(0, t.max); });
    if (Object.keys(tx).length) c.texts = tx;
  }
  if (j.banners) {
    try { const b = sanitizeBanners(j.banners); c.banners = b.length ? b : null; } catch (e) {}
  }
  if (j.quick) { try { c.quick = sanitizeQuick(j.quick); } catch (e) {} }
  return c;
}

function setConfig(c) { config = c; cfgVersion++; renderCache = null; }

let cfgLoadedAt = 0, cfgEtag = null;
async function fetchConfig() {
  const r = await gh('GET', contentsUrl(GH_DIR + '/config.json') + '?ref=' + encodeURIComponent(GH_BRANCH), null, null, cfgEtag ? { 'If-None-Match': cfgEtag } : null);
  if (r.status === 304) return;
  if (r.ok) {
    const j = await r.json();
    shas[GH_DIR + '/config.json'] = j.sha;
    cfgEtag = r.headers.get('etag');
    setConfig(normalizeConfig(JSON.parse(textFromB64(j.content))));
  } else if (r.status === 404) {
    cfgEtag = null;
    if (Object.keys(config).some(function (k) { return config[k]; })) setConfig(emptyCfg());
  } else {
    throw ghErr(r.status);
  }
}

// force = ignore the 30s cache, verify = also check repo/branch (admin only)
function loadConfig(force, verify) {
  if (!USE_GH) { storage.ok = false; storage.error = null; return Promise.resolve(); }
  if (!GH_REPO) {
    storage.ok = false;
    storage.error = 'repo নাম পাওয়া যায়নি। Cloudflare Variables এ FFX_REPO = username/repo দিন';
    return Promise.resolve();
  }
  if (!force && Date.now() - cfgLoadedAt < CFG_TTL) return Promise.resolve();
  return (async function () {
    try {
      if (verify) await ensureBranch();
      await fetchConfig();
      storage.ok = true; storage.error = null; cfgLoadedAt = Date.now();
    } catch (e) {
      storage.ok = false; storage.error = e.message || 'GitHub সংযোগ হয়নি';
      cfgLoadedAt = Date.now() - CFG_TTL + 10000;      // retry in 10s
    }
  })();
}

async function commit(next, msg, add, del) {
  if (!USE_GH) throw new Error('সেভ করতে GitHub যোগ করতে হবে। Cloudflare Variables এ FFX_G ও FFX_REPO দিন।');
  if (!storage.ok) throw new Error('GitHub এর সাথে এখনো সংযোগ হয়নি। উপরের "আবার চেষ্টা করুন" চাপুন।');
  await enqueue(async function () {
    await ensureBranch();
    const done = [];
    try {
      for (const f of add) { await ghPut(GH_DIR + '/uploads/' + f.name, f.buf.b64, msg); done.push(f.name); }
      await ghPut(GH_DIR + '/config.json', b64Text(JSON.stringify(next, null, 2)), msg);
    } catch (e) {
      for (const n of done) { try { await ghDelete(GH_DIR + '/uploads/' + n, 'Rollback'); } catch (_) {} }
      throw e;
    }
  });
  setConfig(next);
  cfgEtag = null; cfgLoadedAt = Date.now();
  del.forEach(function (n) {
    imgMem.delete(n);
    const job = enqueue(function () { return ghDelete(GH_DIR + '/uploads/' + n, 'Remove old image'); }).catch(function () {});
    if (CTX && CTX.waitUntil) CTX.waitUntil(job);
  });
}

// ---- uploaded images: GitHub -> isolate memory -> browser/edge cache ----
const imgMem = new Map(); let imgMemSize = 0;
function imgRemember(name, buf, type) {
  if (buf.byteLength > IMG_CACHE_MAX / 2) return;
  imgMem.set(name, { buf: buf, type: type }); imgMemSize += buf.byteLength;
  for (const k of imgMem.keys()) {
    if (imgMemSize <= IMG_CACHE_MAX) break;
    imgMemSize -= imgMem.get(k).buf.byteLength; imgMem.delete(k);
  }
}
async function serveUpload(request, name) {
  const notFound = function () { return new Response('404 Not Found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); };
  if (!SAFE_FILE.test(name)) return notFound();
  const ext = name.slice(name.lastIndexOf('.')).toLowerCase();
  const type = MIME_TYPES[ext];
  if (!type) return notFound();
  const hdr = function (t) {
    return { 'Content-Type': t, 'Cache-Control': 'public, max-age=31536000, immutable', 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff' };
  };
  const hit = imgMem.get(name);
  if (hit) return new Response(hit.buf, { headers: hdr(hit.type) });
  if (!USE_GH || !GH_REPO) return notFound();
  let cache = null;
  try { cache = caches.default; const m = await cache.match(request); if (m) return m; } catch (e) { cache = null; }
  let r;
  try { r = await gh('GET', contentsUrl(GH_DIR + '/uploads/' + name) + '?ref=' + encodeURIComponent(GH_BRANCH), null, 'application/vnd.github.raw+json'); }
  catch (e) { return new Response('GitHub error', { status: 502 }); }
  if (!r.ok) return r.status === 404 ? notFound() : new Response('GitHub error', { status: 502 });
  const buf = await r.arrayBuffer();
  imgRemember(name, buf, type);
  const res = new Response(buf, { headers: hdr(type) });
  if (cache && CTX && CTX.waitUntil) CTX.waitUntil(cache.put(request, res.clone()).catch(function () {}));
  return res;
}

// ---------------- template (public/index.html) + home page ----------------
let tplText = '', tplAt = 0, tplLive = null, defCache = { text: null, v: null };

async function fetchAsset(url) {
  if (!ENV || !ENV.ASSETS) return null;
  let u = new URL(url, 'https://assets.local');
  for (let i = 0; i < 4; i++) {
    const r = await ENV.ASSETS.fetch(new Request(u.toString(), { method: 'GET' }));
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location'), u); continue; }
    return r;
  }
  return null;
}

// Workers Free has only ~10ms CPU per request, so big <style>/<script> blocks that
// contain nothing we rewrite are lifted out once, and put back after rendering.
function needsRewrite(block) {
  const lits = ['website_name', 'notification_text', 'bindLinks(', 'window.ACCOUNT_CONFIG', 'data-site-name', 'data-open', 'pk-grid', 'class="rl"', 'class="pv-pill"', 'id="popText"', '<main class="wrap"', 'id="track"'];
  IMG_KEYS.forEach(function (k) { lits.push(IMAGES[k].file); });
  TEXTS.forEach(function (t) { if (t.def && t.id !== 'pop') lits.push(t.def); });
  for (let i = 0; i < lits.length; i++) if (block.indexOf(lits[i]) !== -1) return true;
  return false;
}
function prepareTemplate(tpl) {
  const blocks = [];
  if (tpl.indexOf('\u0001') !== -1) return { live: tpl, blocks: blocks };
  const live = tpl.replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/g, function (m) {
    if (m.length < 1500 || needsRewrite(m)) return m;
    blocks.push(m); return '\u0001' + (blocks.length - 1) + '\u0001';
  });
  return { live: live, blocks: blocks };
}

async function getTemplate() {
  if (tplText && Date.now() - tplAt < TPL_TTL) return tplText;
  const r = await fetchAsset('/index.html');
  if (r && r.ok) {
    const t = await r.text();
    if (t) { if (t !== tplText) { tplText = t; tplLive = prepareTemplate(t); renderCache = null; } tplAt = Date.now(); }
  }
  return tplText;
}
function getDefaults(text) {
  if (!text) return {};
  if (defCache.text !== text) defCache = { text: text, v: parseDefaults(text) };
  return defCache.v;
}

function renderHome(tpl) {
  if (renderCache && renderCache.tpl === tpl && renderCache.v === cfgVersion) return renderCache.html;
  let html = tpl;
  if (Object.keys(config).some(function (k) { return config[k]; })) {
    html = tplLive.live;
    IMG_KEYS.forEach(function (k) {
      const f = imgGet(config, k);
      if (f) html = html.split(IMAGES[k].file).join('/uploads/' + f);
    });
    html = applySiteConfig(html);
    if (tplLive.blocks.length) html = html.replace(/\u0001(\d+)\u0001/g, function (m, i) { return tplLive.blocks[Number(i)]; });
  }
  renderCache = { tpl: tpl, v: cfgVersion, html: html };
  return html;
}

function textResponse(code, msg, extra) {
  return new Response(msg, { status: code, headers: Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, extra || {}) });
}

async function sendHome(request) {
  const tpl = await getTemplate();
  if (!tpl) return textResponse(404, '404 Not Found');
  await loadConfig(false, false);
  const html = renderHome(tpl);
  return new Response(request.method === 'HEAD' ? null : html, {
    headers: { 'Content-Type': MIME_TYPES['.html'], 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' }
  });
}

async function sendAdmin() {
  const r = await fetchAsset('/admin.html');
  if (!r || !r.ok) return textResponse(404, 'admin.html পাওয়া যায়নি');
  return new Response(await r.text(), {
    headers: {
      'Content-Type': MIME_TYPES['.html'], 'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer'
    }
  });
}

function currentView() {
  const defs = getDefaults(tplText);
  const images = {};
  IMG_KEYS.forEach(function (k) {
    const f = imgGet(config, k);
    images[k] = { src: f ? '/uploads/' + f : null, def: '/' + IMAGES[k].file, custom: !!f };
  });
  const P = config.prod || {}, T = config.texts || {};
  return {
    images: images,
    products: PRODUCTS.map(function (p) {
      const c = P[p.key] || {}, d = defs[p.key] || { name: '', title: '', pill: '', packages: [], rules: [] };
      return {
        key: p.key, img: p.img, hasGrid: !!p.grid, hasRules: d.rules.length > 0 || !!c.rules,
        name: c.name || d.name, title: c.title || d.title, pill: c.pill || d.pill,
        packages: c.packages || d.packages, rules: c.rules || d.rules,
        defaults: d, anyCustom: Object.keys(c).length > 0,
        custom: { packages: !!c.packages, rules: !!c.rules }
      };
    }),
    texts: TEXTS.map(function (t) {
      return { id: t.id, label: t.label, def: t.def, value: T[t.id] || t.def, custom: !!T[t.id], multi: !!t.multi, url: !!t.url, max: t.max };
    }),
    banners: bannerList().map(function (e) { return { id: e, src: bannerSrc(e), isDefault: !isUploaded(e) }; }),
    bannersCustom: !!config.banners,
    quick: config.quick || DEFAULT_QUICK,
    quickCustom: !!config.quick,
    maxBanners: MAX_BANNERS,
    storage: { mode: storage.mode, ok: storage.ok, error: storage.error, repo: storage.repo, branch: storage.branch },
    persistent: USE_GH
  };
}


async function handleApi(req, pathname) {
  try {
    if (req.method === 'POST' && pathname === '/api/admin/login') {
      if (!ADMIN_PASSWORD) return sendJson(503, { error: 'Cloudflare এ FFX_PASS সেট করা নেই। Settings → Variables and Secrets এ FFX_PASS যোগ করে আবার Deploy করুন।' });
      const ip = clientIp(req);
      const wait = lockedFor(ip);
      if (wait > 0) return sendJson(429, { error: 'অনেকবার ভুল হয়েছে। ' + Math.ceil(wait / 60000) + ' মিনিট পরে আবার চেষ্টা করুন।' });
      const body = await readJson(req, 4096);
      if (typeof body.password === 'string' && (await safeEq(body.password, ADMIN_PASSWORD))) {
        fails.delete(ip);
        const t = await makeToken();
        return sendJson(200, { token: t.token, expires: t.expires });
      }
      recordFail(ip);
      await new Promise(function (r) { setTimeout(r, 500); });
      return sendJson(401, { error: 'পাসওয়ার্ড ঠিক নেই' });
    }

    if (!pathname.startsWith('/api/admin/')) return sendJson(404, { error: 'Not found' });
    if (!(await isAuthed(req))) return sendJson(401, { error: 'লগইন করুন' });
    await loadConfig(true, true);
    await getTemplate(req.url);

    if (req.method === 'GET' && pathname === '/api/admin/config') {
      return sendJson(200, currentView());
    }

    if (req.method === 'POST' && pathname === '/api/admin/packages') {
      const body = await readJson(req, 128 * 1024);
      const cur = Object.assign({}, (config.prod || {}).ff, { packages: body.packages });
      const prod = Object.assign({}, config.prod, { ff: sanitizeProd(cur) });
      await commit(Object.assign({}, config, { prod: prod }), 'Update FF Like packages', [], []);
      return sendJson(200, currentView());
    }

    if (req.method === 'POST' && pathname === '/api/admin/product') {
      const body = await readJson(req, 128 * 1024);
      const p = PRODUCTS.filter(function (x) { return x.key === body.key; })[0];
      if (!p) return sendJson(400, { error: 'প্রোডাক্ট পাওয়া যায়নি' });
      const patch = (body.patch && typeof body.patch === 'object') ? body.patch : {};
      const cur = Object.assign({}, (config.prod || {})[p.key]);
      ['name', 'title', 'pill', 'packages', 'rules'].forEach(function (f) {
        if (!(f in patch)) return;
        if (patch[f] === null || patch[f] === '') delete cur[f]; else cur[f] = patch[f];
      });
      const clean = sanitizeProd(cur);
      const prod = Object.assign({}, config.prod);
      if (Object.keys(clean).length) prod[p.key] = clean; else delete prod[p.key];
      await commit(Object.assign({}, config, { prod: Object.keys(prod).length ? prod : null }), 'Update product ' + p.key, [], []);
      return sendJson(200, currentView());
    }

    if (req.method === 'POST' && pathname === '/api/admin/texts') {
      const body = await readJson(req, 32 * 1024);
      const T = Object.assign({}, config.texts);
      Object.keys(body.texts || {}).forEach(function (id) {
        const t = TEXTS.filter(function (x) { return x.id === id; })[0];
        if (!t) throw new Error('ভুল ফিল্ড');
        let v = String(body.texts[id] == null ? '' : body.texts[id]).trim().slice(0, t.max);
        if (t.url) v = cleanUrl(v);
        if (v) T[id] = v; else delete T[id];
      });
      await commit(Object.assign({}, config, { texts: Object.keys(T).length ? T : null }), 'Update texts', [], []);
      return sendJson(200, currentView());
    }

    if (req.method === 'POST' && pathname === '/api/admin/upload') {
      const body = await readJson(req, Math.ceil(MAX_UPLOAD_BYTES * 1.4) + 1024);
      if (IMG_KEYS.indexOf(body.kind) === -1) return sendJson(400, { error: 'ভুল ধরন' });
      const kind = IMAGES[body.kind];
      const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.dataUrl || ''));
      if (!m) return sendJson(400, { error: 'শুধু PNG, JPG বা WEBP ছবি দিন' });
      const buf = b64Info(m[2]);
      if (buf.length > MAX_UPLOAD_BYTES) return sendJson(413, { error: 'ছবি ৩MB এর বেশি বড়' });
      const ext = detectImage(buf);
      if (!ext) return sendJson(400, { error: 'ছবিটা ঠিক নেই' });
      const fname = kind.prefix + '-' + Date.now() + '.' + ext;
      const old = imgGet(config, body.kind);
      const next = Object.assign({}, config);
      imgSet(next, body.kind, fname);
      await commit(next, 'Update ' + kind.prefix, [{ name: fname, buf: buf }], old ? [old] : []);
      return sendJson(200, currentView());
    }

    if (req.method === 'POST' && pathname === '/api/admin/quick') {
      const body = await readJson(req, 8 * 1024);
      const next = Object.assign({}, config, { quick: sanitizeQuick(body.items) });
      await commit(next, 'Update quick buttons', [], []);
      return sendJson(200, currentView());
    }

    if (req.method === 'POST' && pathname === '/api/admin/banner') {
      const body = await readJson(req, Math.ceil(MAX_UPLOAD_BYTES * 1.4) + 1024);
      const act = body.action;
      const list = bannerList().slice();
      const add = [], del = [];
      const idx = Number(body.index);
      const readImg = function () {
        const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.dataUrl || ''));
        if (!m) throw new Error('শুধু PNG, JPG বা WEBP ছবি দিন');
        const buf = b64Info(m[2]);
        if (buf.length > MAX_UPLOAD_BYTES) throw new Error('ছবি ৩MB এর বেশি বড়');
        const ext = detectImage(buf);
        if (!ext) throw new Error('ছবিটা ঠিক নেই');
        return { name: 'banner-' + Date.now() + '-' + Math.floor(Math.random() * 10000) + '.' + ext, buf: buf };
      };
      const okIdx = function (i) { return Number.isInteger(i) && i >= 0 && i < list.length; };
      if (act === 'add') {
        if (list.length >= MAX_BANNERS) throw new Error('সর্বোচ্চ ' + MAX_BANNERS + 'টি ব্যানার রাখা যাবে');
        const f = readImg(); add.push(f); list.push(f.name);
      } else if (act === 'replace') {
        if (!okIdx(idx)) throw new Error('ব্যানার পাওয়া যায়নি');
        const f = readImg(); add.push(f);
        const old = list[idx]; list[idx] = f.name;
        if (isUploaded(old)) del.push(old);
      } else if (act === 'delete') {
        if (list.length <= 1) throw new Error('কমপক্ষে ১টি ব্যানার রাখতে হবে');
        if (!okIdx(idx)) throw new Error('ব্যানার পাওয়া যায়নি');
        const old = list.splice(idx, 1)[0];
        if (isUploaded(old)) del.push(old);
      } else if (act === 'move') {
        const to = idx + (body.dir === 'up' ? -1 : 1);
        if (!okIdx(idx) || to < 0 || to >= list.length) throw new Error('সরানো যাচ্ছে না');
        const t = list[idx]; list[idx] = list[to]; list[to] = t;
      } else {
        throw new Error('ভুল কাজ');
      }
      const next = Object.assign({}, config, { banners: list });
      await commit(next, 'Update banners', add, del);
      return sendJson(200, currentView());
    }

    if (req.method === 'POST' && pathname === '/api/admin/reset') {
      const body = await readJson(req, 4096);
      const next = Object.assign({}, config);
      let del = [];
      if (body.kind === 'packages' || body.kind === 'product') {
        const key = body.kind === 'packages' ? 'ff' : body.key;
        const prod = Object.assign({}, config.prod);
        if (body.kind === 'packages') { const c = Object.assign({}, prod.ff); delete c.packages; if (Object.keys(c).length) prod.ff = c; else delete prod.ff; }
        else delete prod[key];
        next.prod = Object.keys(prod).length ? prod : null;
      } else if (body.kind === 'text') {
        const T = Object.assign({}, config.texts); delete T[body.id];
        next.texts = Object.keys(T).length ? T : null;
      } else if (body.kind === 'quick') {
        next.quick = null;
      } else if (body.kind === 'banners') {
        del = (config.banners || []).filter(isUploaded);
        next.banners = null;
      } else {
        if (IMG_KEYS.indexOf(body.kind) === -1) return sendJson(400, { error: 'ভুল ধরন' });
        const old = imgGet(config, body.kind);
        if (old) del = [old];
        imgSet(next, body.kind, null);
      }
      await commit(next, 'Reset ' + String(body.kind), [], del);
      return sendJson(200, currentView());
    }

    if (req.method === 'POST' && pathname === '/api/admin/resync') {
      await loadConfig(true, true);
      return sendJson(200, currentView());
    }

    return sendJson(404, { error: 'Not found' });
  } catch (e) {
    if (e && e.message === 'too_large') return sendJson(413, { error: 'ডাটা অনেক বড়' });
    if (e && e.message === 'bad_json') return sendJson(400, { error: 'ভুল ডাটা' });
    return sendJson(400, { error: (e && e.message) || 'কিছু একটা সমস্যা হয়েছে' });
  }
}



// ---------------- entry ----------------
export default {
  async fetch(request, env, ctx) {
    setup(env, ctx);
    let pathname;
    try { pathname = decodeURI(new URL(request.url).pathname); }
    catch (e) { return textResponse(400, '400 Bad Request'); }

    try {
      if (pathname.startsWith('/api/')) return await handleApi(request, pathname);
      if (pathname === '/admin' || pathname === '/admin/' || pathname === '/admin.html') return await sendAdmin();
      if (pathname.startsWith('/uploads/')) return await serveUpload(request, pathname.slice('/uploads/'.length));
      if (pathname === '/' || pathname === '' || pathname === '/index.html' || pathname === '/FFX.html') return await sendHome(request);

      // everything else = normal static file from /public
      const base = pathname.split('/').pop().toLowerCase();
      if (base.startsWith('.') || base.startsWith('_') || ['server.js', 'package.json', 'package-lock.json'].indexOf(base) !== -1) return await sendHome(request);
      const r = env.ASSETS ? await env.ASSETS.fetch(request) : null;
      const ct = r ? (r.headers.get('content-type') || '') : '';
      if (!r || r.status === 404 || (ct.indexOf('text/html') !== -1 && !/\.html?$/i.test(base))) {
        return /\.[a-z0-9]+$/i.test(base) ? textResponse(404, '404 Not Found') : await sendHome(request);
      }
      return r;
    } catch (e) {
      return textResponse(500, '500 Internal Server Error');
    }
  }
};
