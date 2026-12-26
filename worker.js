// VELTRIX TOPUP BD - Cloudflare Worker
import HOME from './index.html';
import ADMIN from './admin.html';
import DEV from './developer.html';
import DASH from './dashboard.html';
import ORDERS from './orders.html';
import CHECKOUT from './checkout.html';
import i0 from './add-money.jpg';
import i1 from './banner-1.jpg';
import i2 from './banner-2.jpg';
import i3 from './ff-likes.jpg';
import i4 from './indonesia-server.jpg';
import i5 from './level-up-pass.jpg';
import i6 from './main-logo.jpg';
import i7 from './notification.jpg';
import i8 from './uid-checker.jpg';
import i9 from './uid-topup.jpg';
import i10 from './wallet.jpg';
import i11 from './weekly-lite.jpg';
import i12 from './weekly-monthly.jpg';
import i13 from './banner-3.jpg';
const ASSETS = { 'banner-3.jpg': i13, 'add-money.jpg': i0, 'banner-1.jpg': i1, 'banner-2.jpg': i2, 'ff-likes.jpg': i3, 'indonesia-server.jpg': i4, 'level-up-pass.jpg': i5, 'main-logo.jpg': i6, 'notification.jpg': i7, 'uid-checker.jpg': i8, 'uid-topup.jpg': i9, 'wallet.jpg': i10, 'weekly-lite.jpg': i11, 'weekly-monthly.jpg': i12 };
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
const SESSION_MS = 12 * 60 * 60 * 1000;

let renderCache = null;
let config = emptyCfg();
function emptyCfg() { return { logo: null, ffBanner: null, banners: null, quick: null, images: null, prod: null, texts: null }; }
const DEFAULT_PACKAGES = [
  { label: '200 FF LIKE- প্রতিদিন ১ আইডিতে ১বার', name: '200 FF LIKE', price: 30 },
  { label: '3000 FF LIKE- 15 দিন এ পাবেন', name: '3000 FF LIKE', price: 450 },
  { label: '6000 FF LIKE- 30 দিন এ পাবেন', name: '6000 FF LIKE', price: 900 },
  { label: '12000 FF LIKE- 60 দিন এ পাবেন', name: '12000 FF LIKE', price: 1800 }
];

const DEFAULT_BANNERS = ['default:banner-1.jpg', 'default:banner-2.jpg', 'default:banner-3.jpg'];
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

const IMAGES = {
  logo:     { file: 'main-logo.jpg',          prefix: 'logo' },
  ffBanner: { file: 'ff-likes.jpg',           prefix: 'ff-banner' },
  uid:      { file: 'uid-topup.jpg',     prefix: 'img-uid' },
  wm:       { file: 'weekly-monthly.jpg',      prefix: 'img-wm' },
  wl:       { file: 'weekly-lite.jpg',        prefix: 'img-wl' },
  lu:       { file: 'level-up-pass.jpg',      prefix: 'img-lu' },
  in:       { file: 'indonesia-server.jpg',   prefix: 'img-in' },
  uc:       { file: 'uid-checker.jpg',        prefix: 'img-uc' },
  pop:      { file: 'notification.jpg',       prefix: 'img-pop' }
};
const IMG_KEYS = Object.keys(IMAGES);

const TEXTS = [
  { id: 'siteName', label: 'Website name', def: 'VELTRIX TOPUP BD', max: 40 },
  { id: 'sec1', label: 'Home section title (top)', def: 'FREE FIRE TOPUP', max: 60, wrap: ['<em>', '</em>'] },
  { id: 'sec2', label: 'Home section title (UID Checker)', def: 'UID CHECKER', max: 60, wrap: ['<em>', '</em>'] },
  { id: 'pop', label: 'Popup message', def: 'সবথেকে কম দামে টপ করার জন্য সেরা ওয়েবসাইট\n১০০% বিশ্বস্ত ও দ্রুত ডেলিভারিতে\nঅর্ডার করুন নিশ্চিন্তে 🥰', max: 400, multi: true },
  { id: 'hours', label: 'Support hours', def: 'সকাল ৮টা থেকে রাত ১২টা', max: 60 },
  { id: 'warn', label: 'Footer warning', def: '১৮ বছরের নিচে অভিভাবকের অনুমতি ছাড়া অর্ডার করা সম্পূর্ণ নিষিদ্ধ।', max: 300, multi: true },
  { id: 'dlTitle', label: 'App download title', def: 'DOWNLOAD OUR MOBILE APP', max: 60 },
  { id: 'playUrl', label: 'Google Play link', def: '', max: 300, url: true }
];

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
let defCache = null;
function getDefaults() { return defCache || (defCache = parseDefaults(HOME)); }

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
    html = html.split('<title>VELTRIX TOPUP BD</title>').join('<title>' + v + '</title>')
      .split('data-site-name>VELTRIX TOPUP BD<').join('data-site-name>' + v + '<')
      .split('alt="VELTRIX TOPUP BD"').join('alt="' + v + '"')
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

function currentView() {
  const defs = getDefaults();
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
    storage: { mode: 'kv', ok: true },
    persistent: true
  };
}

function detectImage(buf) {
  if (buf.length > 12 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) return 'png';
  if (buf.length > 3 && buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF) return 'jpg';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}


const enc = new TextEncoder();
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const json = (code, obj) => new Response(JSON.stringify(obj), { status: code, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

async function loadConfig(env) {
  config = Object.assign(emptyCfg(), (await env.KV.get('config', 'json')) || {});
}

// New images are stored first, then the config, then old images are removed.
async function commit(env, next, msg, add, del) {
  for (const f of add) await env.KV.put('up:' + f.name, f.buf);
  await env.KV.put('config', JSON.stringify(next));
  config = next;
  for (const n of del) await env.KV.delete('up:' + n);
}

async function hmac(env, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode('veltrix:' + env.ADMIN_PASSWORD), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
  return [...sig].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function same(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
// Login set from the panel is kept in KV. Changing the ADMIN_PASSWORD secret cancels it (recovery).
async function getAuth(env) {
  const a = await env.KV.get('auth', 'json');
  return a && a.key === await hmac(env, 'key-check') ? a : null;
}
const passHash = (env, salt, pass) => hmac(env, 'pass:' + salt + ':' + pass);
async function checkLogin(env, email, pass) {
  const a = await getAuth(env);
  const want = String(a ? a.email : env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (want && String(email || '').trim().toLowerCase() !== want) return false;
  if (typeof pass !== 'string') return false;
  return a ? same(await passHash(env, a.salt, pass), a.hash) : same(await hmac(env, pass), await hmac(env, env.ADMIN_PASSWORD));
}
async function session(env) {
  const a = await getAuth(env), exp = Date.now() + SESSION_MS;
  return { token: exp + '.' + (await hmac(env, exp + '.' + (a ? a.hash : ''))), expires: exp };
}
async function changeLogin(request, env) {
  const b = await readJson(request, 4096), old = await getAuth(env);
  const email = String(b.email || '').trim().toLowerCase(), pass = String(b.newPassword || '');
  if (env.LOGIN_LIMIT && !(await env.LOGIN_LIMIT.limit({ key: 'account' })).success) return json(429, { error: '১ মিনিট পরে আবার চেষ্টা করুন' });
  if (!(await checkLogin(env, old ? old.email : env.ADMIN_EMAIL, b.password))) return json(400, { error: 'বর্তমান পাসওয়ার্ড ঠিক নেই' });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json(400, { error: 'ইমেইল ঠিক নেই' });
  if (pass.length < 8) return json(400, { error: 'নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের দিন' });
  const salt = crypto.randomUUID();
  await env.KV.put('auth', JSON.stringify({ email, salt, hash: await passHash(env, salt, pass), key: await hmac(env, 'key-check') }));
  return json(200, { ok: true });
}
async function isAuthed(request, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const [exp, sig] = (request.headers.get('authorization') || '').replace(/^Bearer /, '').split('.');
  if (!sig || !/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  const a = await getAuth(env);
  return same(sig, await hmac(env, exp + '.' + (a ? a.hash : '')));
}
async function readJson(request, limit) {
  const text = await request.text();
  if (text.length > limit) throw new Error('too_large');
  try { return JSON.parse(text || '{}'); } catch (e) { throw new Error('bad_json'); }
}

// ---- Custom categories ----
const getCats = async (env) => (await env.KV.get('cats', 'json')) || [];
async function saveCat(request, env) {
  const b = await readJson(request, 4500000), cats = await getCats(env);
  const i = cats.findIndex((c) => c.id === b.id), old = cats[i];
  if (b.remove) {
    if (!old) throw new Error('ক্যাটাগরি পাওয়া যায়নি');
    cats.splice(i, 1);
  } else {
    const name = String(b.name || '').trim().slice(0, 60);
    if (!name) throw new Error('ক্যাটাগরির নাম দিন');
    if (!old && cats.length >= 20) throw new Error('সর্বোচ্চ ২০টি ক্যাটাগরি');
    const cat = { id: old ? old.id : Date.now().toString(36), name, image: old ? old.image : '', packages: sanitizePackages(b.packages) };
    if (b.dataUrl) {
      const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(b.dataUrl));
      const buf = m && fromB64(m[2]), ext = buf && detectImage(buf);
      if (!ext || buf.length > MAX_UPLOAD_BYTES) throw new Error('৩MB এর ছোট PNG, JPG বা WEBP ছবি দিন');
      cat.image = 'cat-' + Date.now() + '.' + ext;
      await env.KV.put('up:' + cat.image, buf);
    }
    if (old) cats[i] = cat; else cats.push(cat);
  }
  await env.KV.put('cats', JSON.stringify(cats));
  await logAction(env, b.remove ? 'Category deleted' : 'Category saved');
  if (old && old.image && (b.remove || b.dataUrl)) await env.KV.delete('up:' + old.image);
  return json(200, { cats });
}
function catsHtml(cats) {
  return '<style>.vxc{margin:12px 0;background:#fff;color:#0f172a;border-radius:16px;border:1px solid #dbe6fb;padding:12px}.vxc summary{display:flex;align-items:center;gap:12px;font-weight:700;cursor:pointer}.vxc img{width:56px;height:56px;border-radius:12px;object-fit:cover}.vxc .pk{display:flex;justify-content:space-between;gap:10px;width:100%;margin-top:8px}</style><section>' +
    cats.map((c) => '<details class="vxc" data-view="cat-' + esc(c.id) + '"><summary>' + (c.image ? '<img src="/uploads/' + esc(c.image) + '" alt="">' : '') + esc(c.name) + '</summary>' + packagesHtml(c.packages) + '</details>').join('') + '</section>';
}

const CREDIT = '<a href="/developer" style="display:flex;flex-direction:column;align-items:center;gap:6px;margin:10px 0 90px;text-decoration:none;color:inherit;font-size:13px"><img src="data:image/webp;base64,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" alt="" width="64" height="64"><span>Developed by <b style="color:#2563eb">Team VELTRIX</b></span></a>';

const getSettings = async (env) => Object.assign({ maintenance: false, message: '', blocked: [] }, await env.KV.get('settings', 'json'));
async function logAction(env, text) {
  const log = (await env.KV.get('log', 'json')) || [];
  log.unshift({ at: Date.now(), text });
  await env.KV.put('log', JSON.stringify(log.slice(0, 100)));
}
async function saveSettings(request, env) {
  const b = await readJson(request, 2048), s = await getSettings(env);
  let text;
  if (typeof b.maintenance === 'boolean') {
    s.maintenance = b.maintenance;
    s.message = String(b.message || '').slice(0, 200);
    text = 'Maintenance mode ' + (b.maintenance ? 'ON' : 'OFF');
  } else if (/^01[3-9]\d{8}$/.test(b.phone)) {
    s.blocked = s.blocked.filter((p) => p !== b.phone);
    if (b.block) s.blocked.push(b.phone);
    text = (b.block ? 'Blocked ' : 'Unblocked ') + b.phone;
  } else return json(400, { error: 'ভুল ডাটা' });
  await env.KV.put('settings', JSON.stringify(s));
  await logAction(env, text);
  return json(200, s);
}
async function backup(env) {
  const list = await env.KV.list({ prefix: 'order:', limit: 1000 }), get = (k) => env.KV.get(k, 'json');
  return json(200, { at: new Date().toISOString(), config: await get('config'), categories: await get('cats'), payment: await get('pay'), settings: await get('settings'), log: await get('log'), orders: list.keys.map((k) => k.metadata) });
}

// ---- DxaPay gateway ----
const gatewayOn = (env) => !!(env.DXAPAY_API_KEY && env.DXAPAY_SECRET_KEY);
async function dxa(env, path, body) {
  const r = await fetch((env.DXAPAY_BASE || 'https://pay.dxapay.xyz') + '/api/payment/' + path, {
    method: 'POST', body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', 'API-KEY': env.DXAPAY_API_KEY, 'SECRET-KEY': env.DXAPAY_SECRET_KEY }
  });
  return r.json();
}
async function startPayment(request, env) {
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  if (env.LOGIN_LIMIT && !(await env.LOGIN_LIMIT.limit({ key: 'order:' + ip })).success) return json(429, { error: '১ মিনিট পরে আবার চেষ্টা করুন' });
  if (!gatewayOn(env) || (await getSettings(env)).maintenance) return json(503, { error: 'Instant Pay এখন বন্ধ' });
  const b = await readJson(request, 4096), uid = String(b.uid || '').trim();
  const cat = (await getCats(env)).find((c) => 'cat-' + c.id === b.view);
  const p = cat ? { key: cat.name, packages: cat.packages } : currentView().products.find((x) => PRODUCTS.some((d) => d.key === x.key && d.view === b.view));
  const pk = p && p.packages.find((x) => x.name === b.name);
  if (!pk) return json(400, { error: 'প্যাকেজ পাওয়া যায়নি' });
  if (!/^\d{5,15}$/.test(uid)) return json(400, { error: 'UID ঠিক নেই' });
  const ref = crypto.randomUUID(), origin = new URL(request.url).origin;
  await env.KV.put('pay:' + ref, JSON.stringify({ product: p.key, name: pk.name.slice(0, 60), price: pk.price, uid }), { expirationTtl: 7 * 86400 });
  const r = await dxa(env, 'create', { cus_name: 'UID ' + uid, cus_email: 'uid' + uid + '@example.com', amount: String(pk.price),
    success_url: origin + '/pay/return/' + ref, cancel_url: origin + '/', metadata: { ref } });
  if (!r.status || !/^https:\/\//.test(r.payment_url)) return json(502, { error: r.message || 'পেমেন্ট শুরু করা যায়নি' });
  return json(200, { url: r.payment_url });
}
const note = (title, text) => new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>VELTRIX TOPUP BD</title><body style="font-family:sans-serif;text-align:center;padding:40px 20px;background:#eef4ff;color:#0b1736"><h2>' + esc(title) + '</h2><p>' + esc(text) + '</p><p><a href="/">দোকানে ফিরে যান</a></p>', { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
// The browser's status is never trusted: the server asks DxaPay.
async function payReturn(request, env, ref) {
  const trx = new URL(request.url).searchParams.get('transactionId') || '';
  const order = gatewayOn(env) && /^[A-Za-z0-9_-]{4,60}$/.test(trx) && await env.KV.get('pay:' + ref, 'json');
  const used = 'trx:dxapay:' + trx;
  const done = await env.KV.get(used);
  if (done) return note('অর্ডার আগেই জমা হয়েছে', 'Transaction ID: ' + trx);
  if (!order) return note('পেমেন্ট পাওয়া যায়নি', 'টাকা কেটে থাকলে Transaction ID সহ সাপোর্টে যোগাযোগ করুন।');
  const v = await dxa(env, 'verify', { transaction_id: trx });
  let meta = v.metadata;
  if (typeof meta === 'string') try { meta = JSON.parse(meta); } catch (e) { meta = null; }
  if (v.status !== 'COMPLETED') return note('পেমেন্ট এখনো নিশ্চিত হয়নি', 'একটু পরে এই পাতাটি রিফ্রেশ করুন। Transaction ID: ' + trx);
  // Without matching metadata the payment could belong to another order, so it is left for a manual check.
  const verified = !!meta && meta.ref === ref && Number(v.amount) >= Number(order.price);
  if (meta && meta.ref && meta.ref !== ref) return note('পেমেন্ট মিলছে না', 'সাপোর্টে যোগাযোগ করুন। Transaction ID: ' + trx);
  const at = Date.now(), no = 'V' + String(at).slice(-8), id = 'order:' + (1e14 - at) + '-' + crypto.randomUUID().slice(0, 8);
  await env.KV.put(id, '', { metadata: { no, at, product: order.product, name: order.name, price: order.price, uid: order.uid, method: verified ? 'DxaPay PAID ✅' : 'DxaPay CHECK ⚠️', phone: 'UID ' + order.uid, trx, status: 'pending' } });
  await env.KV.put(used, id);
  await env.KV.delete('pay:' + ref);
  return note('অর্ডার জমা হয়েছে ✅', 'অর্ডার নম্বর: ' + no);
}

async function createOrder(request, env) {
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  if (env.LOGIN_LIMIT && !(await env.LOGIN_LIMIT.limit({ key: 'order:' + ip })).success) return json(429, { error: '১ মিনিট পরে আবার চেষ্টা করুন' });
  const b = await readJson(request, 4096);
  const pay = (await env.KV.get('pay', 'json')) || {};
  const cat = (await getCats(env)).find((c) => 'cat-' + c.id === b.view);
  const p = cat ? { key: cat.name, packages: cat.packages } : currentView().products.find((x) => PRODUCTS.some((d) => d.key === x.key && d.view === b.view));
  const pk = p && p.packages.find((x) => x.name === b.name);
  const uid = String(b.uid || '').trim(), phone = String(b.phone || '').trim(), trx = String(b.trx || '').trim().toUpperCase();
  if (!pk) return json(400, { error: 'প্যাকেজ পাওয়া যায়নি' });
  if (!['bkash', 'nagad', 'rocket', 'upay'].includes(b.method) || !pay[b.method]) return json(400, { error: 'এই পেমেন্ট এখন বন্ধ' });
  if (!/^\d{5,15}$/.test(uid)) return json(400, { error: 'UID ঠিক নেই' });
  if (!/^01[3-9]\d{8}$/.test(phone)) return json(400, { error: 'মোবাইল নম্বর ঠিক নেই' });
  if (!/^[A-Z0-9]{6,20}$/.test(trx)) return json(400, { error: 'Transaction ID ঠিক নেই' });
  const shop = await getSettings(env);
  if (shop.maintenance) return json(503, { error: 'সাইট রক্ষণাবেক্ষণে আছে' });
  if (shop.blocked.includes(phone)) return json(403, { error: 'এই নম্বর থেকে অর্ডার বন্ধ আছে। সাপোর্টে যোগাযোগ করুন।' });
  const used = 'trx:' + b.method + ':' + trx;
  if (await env.KV.get(used)) return json(400, { error: 'এই Transaction ID আগে ব্যবহার হয়েছে' });
  const at = Date.now(), no = 'V' + String(at).slice(-8);
  const id = 'order:' + (1e14 - at) + '-' + crypto.randomUUID().slice(0, 8);
  await env.KV.put(id, '', { metadata: { no, at, product: p.key, name: pk.name.slice(0, 60), price: pk.price, uid, method: b.method, phone, trx, status: 'pending' } });
  await env.KV.put(used, id);
  return json(200, { no });
}

// ---- Visitor tracking (D1) ----
const PAGES = ['home','ff-likes','uid-topup','weekly-monthly','weekly-lite','level-up-pass','indonesia-server','uid-checker','add-money','login','account','my-orders','my-codes','my-transaction','contact-us'];
const TRACK_JS = `<script>(function(){var v;try{v=localStorage.getItem('vx_vid');if(!v){v=Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem('vx_vid',v)}}catch(e){return}
function t(){navigator.sendBeacon('/api/track',JSON.stringify({v:v,p:location.hash.slice(1)||'home'}))}addEventListener('hashchange',t);t()})();</script>`;
const bdDay = (ago) => new Date(Date.now() + 6 * 3600e3 - ago * 86400e3).toISOString().slice(0, 10);
let tableReady = false;
async function db(env) {
  if (!tableReady) {
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS hits (day TEXT, page TEXT, vid TEXT, dev TEXT, n INTEGER, PRIMARY KEY (day, page, vid))').run();
    tableReady = true;
  }
  return env.DB;
}
async function track(request, env) {
  try {
    const b = JSON.parse((await request.text()).slice(0, 200));
    if (PAGES.includes(b.p) && /^[a-z0-9]{8,30}$/.test(b.v)) {
      const dev = /mobile|android|iphone/i.test(request.headers.get('user-agent') || '') ? 'Mobile' : 'Computer';
      await (await db(env)).prepare('INSERT INTO hits VALUES (?,?,?,?,1) ON CONFLICT(day,page,vid) DO UPDATE SET n = n + 1').bind(bdDay(0), b.p, b.v, dev).run();
    }
  } catch (e) { console.log('track', e.message); }
  return new Response(null, { status: 204 });
}
async function orderStats(env, daily) {
  const list = await env.KV.list({ prefix: 'order:', limit: 1000 });
  const count = { pending: 0, completed: 0, cancelled: 0 }, users = {};
  daily.forEach((r) => { r.sales = 0; });
  let sales = 0;
  for (const { metadata: o } of list.keys) {
    if (!o) continue;
    const day = new Date(o.at + 6 * 3600e3).toISOString().slice(0, 10), row = daily.find((r) => r.day === day);
    if (!row) continue;
    count[o.status]++;
    const u = users[o.phone] || (users[o.phone] = { phone: o.phone, uid: o.uid, orders: 0, spent: 0 });
    u.orders++;
    if (o.status === 'completed') { u.spent += o.price; row.sales += o.price; sales += o.price; }
  }
  return { count, sales, users: Object.values(users).sort((a, b) => b.spent - a.spent || b.orders - a.orders) };
}
async function stats(env, days) {
  const d = await db(env), from = bdDay(days - 1);
  const q = async (sql) => (await d.prepare(sql).bind(from).all()).results;
  const rows = await q('SELECT day, COUNT(DISTINCT vid) visitors, SUM(n) views FROM hits WHERE day >= ? GROUP BY day');
  const daily = [];
  for (let i = days - 1; i >= 0; i--) daily.push(rows.find((r) => r.day === bdDay(i)) || { day: bdDay(i), visitors: 0, views: 0 });
  return {
    orders: await orderStats(env, daily),
    daily,
    visitors: (await q('SELECT COUNT(DISTINCT vid) n FROM hits WHERE day >= ?'))[0].n,
    views: daily.reduce((a, r) => a + r.views, 0),
    pages: await q('SELECT page name, SUM(n) n FROM hits WHERE day >= ? GROUP BY page ORDER BY n DESC LIMIT 10'),
    devices: await q('SELECT dev name, COUNT(DISTINCT vid) n FROM hits WHERE day >= ? GROUP BY dev ORDER BY n DESC')
  };
}

async function handleApi(request, env, pathname) {
  try {
    if (request.method === 'POST' && pathname === '/api/order') return await createOrder(request, env);

    if (request.method === 'POST' && pathname === '/api/admin/login') {
      if (!env.ADMIN_PASSWORD) return json(503, { error: 'Cloudflare এ ADMIN_PASSWORD secret সেট করা নেই' });
      const ip = request.headers.get('cf-connecting-ip') || 'unknown';
      if (env.LOGIN_LIMIT && !(await env.LOGIN_LIMIT.limit({ key: ip })).success) return json(429, { error: 'অনেকবার চেষ্টা হয়েছে। ১ মিনিট পরে আবার চেষ্টা করুন।' });
      const body = await readJson(request, 4096);
      if (await checkLogin(env, body.email, body.password)) return json(200, await session(env));
      return json(401, { error: 'ইমেইল বা পাসওয়ার্ড ঠিক নেই' });
    }

    if (!pathname.startsWith('/api/admin/')) return json(404, { error: 'Not found' });
    if (!(await isAuthed(request, env))) return json(401, { error: 'লগইন করুন' });

    if (pathname === '/api/admin/stats') {
      const days = new URL(request.url).searchParams.get('days') === '30' ? 30 : 7;
      return json(200, await stats(env, days));
    }

    if (request.method === 'GET' && pathname === '/api/admin/settings') return json(200, { settings: await getSettings(env), log: (await env.KV.get('log', 'json')) || [] });
    if (request.method === 'POST' && pathname === '/api/admin/settings') return await saveSettings(request, env);
    if (request.method === 'GET' && pathname === '/api/admin/backup') return await backup(env);
    if (request.method === 'POST' && pathname === '/api/admin/account') return await changeLogin(request, env);
    if (request.method === 'GET' && pathname === '/api/admin/cats') return json(200, { cats: await getCats(env) });
    if (request.method === 'POST' && pathname === '/api/admin/cat') return await saveCat(request, env);

    if (request.method === 'GET' && pathname === '/api/admin/orders') {
      const list = await env.KV.list({ prefix: 'order:', limit: 1000 });
      return json(200, { orders: list.keys.map((k) => ({ id: k.name, ...k.metadata })), pay: (await env.KV.get('pay', 'json')) || {} });
    }
    if (request.method === 'POST' && pathname === '/api/admin/order') {
      const b = await readJson(request, 1024);
      const found = String(b.id).startsWith('order:') ? await env.KV.getWithMetadata(b.id) : null;
      if (!found || !found.metadata || !['completed', 'cancelled'].includes(b.status)) return json(400, { error: 'অর্ডার পাওয়া যায়নি' });
      await env.KV.put(b.id, '', { metadata: { ...found.metadata, status: b.status } });
      await logAction(env, 'Order ' + found.metadata.no + ' ' + (b.status === 'completed' ? 'approved' : 'rejected'));
      return json(200, { ok: true });
    }
    if (request.method === 'POST' && pathname === '/api/admin/pay') {
      const b = await readJson(request, 1024), pay = {};
      for (const m of ['bkash', 'nagad', 'rocket', 'upay']) {
        const v = String(b[m] || '').trim();
        if (v && !/^01[3-9]\d{8,9}$/.test(v)) return json(400, { error: m + ' নম্বর ঠিক নেই' });
        pay[m] = v;
      }
      await env.KV.put('pay', JSON.stringify(pay));
      await logAction(env, 'Payment numbers updated');
      return json(200, { ok: true });
    }

    if (request.method === 'GET' && pathname === '/api/admin/config') {
      return json(200, currentView());
    }

    if (request.method === 'POST' && pathname === '/api/admin/packages') {
      const body = await readJson(request, 128 * 1024);
      const cur = Object.assign({}, (config.prod || {}).ff, { packages: body.packages });
      const prod = Object.assign({}, config.prod, { ff: sanitizeProd(cur) });
      await commit(env, Object.assign({}, config, { prod: prod }), 'Update FF Like packages', [], []);
      return json(200, currentView());
    }

    if (request.method === 'POST' && pathname === '/api/admin/product') {
      const body = await readJson(request, 128 * 1024);
      const p = PRODUCTS.filter(function (x) { return x.key === body.key; })[0];
      if (!p) return json(400, { error: 'প্রোডাক্ট পাওয়া যায়নি' });
      const patch = (body.patch && typeof body.patch === 'object') ? body.patch : {};
      const cur = Object.assign({}, (config.prod || {})[p.key]);
      ['name', 'title', 'pill', 'packages', 'rules'].forEach(function (f) {
        if (!(f in patch)) return;
        if (patch[f] === null || patch[f] === '') delete cur[f]; else cur[f] = patch[f];
      });
      const clean = sanitizeProd(cur);
      const prod = Object.assign({}, config.prod);
      if (Object.keys(clean).length) prod[p.key] = clean; else delete prod[p.key];
      await commit(env, Object.assign({}, config, { prod: Object.keys(prod).length ? prod : null }), 'Update product ' + p.key, [], []);
      return json(200, currentView());
    }

    if (request.method === 'POST' && pathname === '/api/admin/texts') {
      const body = await readJson(request, 32 * 1024);
      const T = Object.assign({}, config.texts);
      Object.keys(body.texts || {}).forEach(function (id) {
        const t = TEXTS.filter(function (x) { return x.id === id; })[0];
        if (!t) throw new Error('ভুল ফিল্ড');
        let v = String(body.texts[id] == null ? '' : body.texts[id]).trim().slice(0, t.max);
        if (t.url) v = cleanUrl(v);
        if (v) T[id] = v; else delete T[id];
      });
      await commit(env, Object.assign({}, config, { texts: Object.keys(T).length ? T : null }), 'Update texts', [], []);
      return json(200, currentView());
    }

    if (request.method === 'POST' && pathname === '/api/admin/upload') {
      const body = await readJson(request, Math.ceil(MAX_UPLOAD_BYTES * 1.4) + 1024);
      if (IMG_KEYS.indexOf(body.kind) === -1) return json(400, { error: 'ভুল ধরন' });
      const kind = IMAGES[body.kind];
      const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.dataUrl || ''));
      if (!m) return json(400, { error: 'শুধু PNG, JPG বা WEBP ছবি দিন' });
      const buf = fromB64(m[2]);
      if (buf.length > MAX_UPLOAD_BYTES) return json(413, { error: 'ছবি ৩MB এর বেশি বড়' });
      const ext = detectImage(buf);
      if (!ext) return json(400, { error: 'ছবিটা ঠিক নেই' });
      const fname = kind.prefix + '-' + Date.now() + '.' + ext;
      const old = imgGet(config, body.kind);
      const next = Object.assign({}, config);
      imgSet(next, body.kind, fname);
      await commit(env, next, 'Update ' + kind.prefix, [{ name: fname, buf: buf }], old ? [old] : []);
      return json(200, currentView());
    }

    if (request.method === 'POST' && pathname === '/api/admin/quick') {
      const body = await readJson(request, 8 * 1024);
      const next = Object.assign({}, config, { quick: sanitizeQuick(body.items) });
      await commit(env, next, 'Update quick buttons', [], []);
      return json(200, currentView());
    }

    if (request.method === 'POST' && pathname === '/api/admin/banner') {
      const body = await readJson(request, Math.ceil(MAX_UPLOAD_BYTES * 1.4) + 1024);
      const act = body.action;
      const list = bannerList().slice();
      const add = [], del = [];
      const idx = Number(body.index);
      const readImg = function () {
        const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.dataUrl || ''));
        if (!m) throw new Error('শুধু PNG, JPG বা WEBP ছবি দিন');
        const buf = fromB64(m[2]);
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
      await commit(env, next, 'Update banners', add, del);
      return json(200, currentView());
    }

    if (request.method === 'POST' && pathname === '/api/admin/reset') {
      const body = await readJson(request, 4096);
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
        if (IMG_KEYS.indexOf(body.kind) === -1) return json(400, { error: 'ভুল ধরন' });
        const old = imgGet(config, body.kind);
        if (old) del = [old];
        imgSet(next, body.kind, null);
      }
      await commit(env, next, 'Reset ' + String(body.kind), [], del);
      return json(200, currentView());
    }

    return json(404, { error: 'Not found' });
  } catch (e) {
    if (e && e.message === 'too_large') return json(413, { error: 'ডাটা অনেক বড়' });
    if (e && e.message === 'bad_json') return json(400, { error: 'ভুল ডাটা' });
    return json(400, { error: (e && e.message) || 'কিছু একটা সমস্যা হয়েছে' });
  }
}

const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const image = (body, name, cache) => new Response(body, { headers: { 'Content-Type': TYPES[name.split('.').pop()] || 'application/octet-stream', 'Cache-Control': cache } });

function homePage() {
  const stamp = JSON.stringify(config);
  if (renderCache && renderCache.stamp === stamp) return renderCache.html;
  let html = HOME;
  IMG_KEYS.forEach(function (k) {
    const f = imgGet(config, k);
    if (f) html = html.split(IMAGES[k].file).join('/uploads/' + f);
  });
  renderCache = { stamp: stamp, html: applySiteConfig(html).replace(/<\/body>(?![\s\S]*<\/body>)/, () => TRACK_JS + '</body>') };
  return renderCache.html;
}

export default {
  async fetch(request, env) {
    let pathname;
    try { pathname = decodeURIComponent(new URL(request.url).pathname); }
    catch (e) { return new Response('400 Bad Request', { status: 400 }); }
    const name = pathname.slice(1);

    if (Object.hasOwn(ASSETS, name)) return image(ASSETS[name], name, 'public, max-age=3600');
    if (pathname.startsWith('/uploads/')) {
      const file = pathname.slice(9);
      const data = SAFE_FILE.test(file) ? await env.KV.get('up:' + file, 'arrayBuffer') : null;
      return data ? image(data, file, 'public, max-age=31536000, immutable') : new Response('404 Not Found', { status: 404 });
    }
    if (pathname === '/account.js') return new Response('', { headers: { 'Content-Type': 'application/javascript', 'Cache-Control': 'no-store' } });
    if (request.method === 'POST' && pathname === '/api/track') return track(request, env);
    if (pathname === '/dashboard' || pathname === '/dashboard/') {
      return new Response(DASH, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Frame-Options': 'DENY' } });
    }
    if (pathname === '/developer') return new Response(DEV, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' } });
    if (pathname === '/admin' || pathname === '/admin/') {
      return new Response(ADMIN, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'no-referrer' } });
    }
    if (pathname === '/admin/orders') return Response.redirect(new URL('/dashboard#orders', request.url).href, 302);
    await loadConfig(env);
    if (pathname.startsWith('/api/') && pathname !== '/api/pay/start') return handleApi(request, env, pathname);
    if (pathname === '/api/pay/start' && request.method === 'POST') {
      try { return await startPayment(request, env); } catch (e) { console.log('pay', e.message); return json(502, { error: 'পেমেন্ট শুরু করা যায়নি' }); }
    }
    if (pathname.startsWith('/pay/return/')) {
      try { return await payReturn(request, env, pathname.slice(12)); } catch (e) { console.log('pay', e.message); return note('যাচাই করা যায়নি', 'পাতাটি রিফ্রেশ করুন।'); }
    }
    const shop = await getSettings(env);
    if (shop.maintenance) return new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>VELTRIX TOPUP BD</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;text-align:center;background:#0b1736;color:#fff;font-family:sans-serif;padding:20px"><div><h1>VELTRIX TOPUP BD 💎</h1><p>' + esc(shop.message || 'সাইট রক্ষণাবেক্ষণে আছে। একটু পরে আবার আসুন।') + '</p></div>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
    let page = homePage().replace('</footer>', () => CREDIT + '</footer>');
    const cats = await getCats(env);
    if (cats.length) {
      const at = page.indexOf('</main>', page.indexOf('id="homeView"'));
      page = page.slice(0, at) + catsHtml(cats) + page.slice(at);
    }
    const pay = (await env.KV.get('pay', 'json')) || {};
    if (gatewayOn(env)) pay.gateway = 1;
    if (Object.values(pay).some(Boolean)) page = page.replace(/<\/body>(?![\s\S]*<\/body>)/, () => '<script>window.__PAY=' + JSON.stringify(pay) + '</script>' + CHECKOUT + '</body>');
    return new Response(page, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' } });
  }
};
