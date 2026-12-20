// Cloudflare Workers version of the FFX/Veltrix site + admin panel.
// Storage: GitHub (branch ffx-data). Static files: Workers Assets (ASSETS binding).

const DEFAULT_PACKAGES = [
  { label: '200 FF LIKE- প্রতিদিন ১ আইডিতে ১বার', name: '200 FF LIKE', price: 30 },
  { label: '3000 FF LIKE- 15 দিন এ পাবেন', name: '3000 FF LIKE', price: 450 },
  { label: '6000 FF LIKE- 30 দিন এ পাবেন', name: '6000 FF LIKE', price: 900 },
  { label: '12000 FF LIKE- 60 দিন এ পাবেন', name: '12000 FF LIKE', price: 1800 }
];

const DEFAULT_BANNERS = ['default:Banner 1.jpg', 'default:Banner 2.jpg', 'default:Banner 3.jpg'];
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
  logo:     { file: 'Main logo.jpg',          prefix: 'logo' },
  ffBanner: { file: 'FF LIKES.jpg',           prefix: 'ff-banner' },
  uid:      { file: 'UID TOPUP (BD).jpg',     prefix: 'img-uid' },
  wm:       { file: 'WEEKLYMONTHLY.jpg',      prefix: 'img-wm' },
  wl:       { file: 'WEEKLY LITE.jpg',        prefix: 'img-wl' },
  lu:       { file: 'LEVEL UP PASS.jpg',      prefix: 'img-lu' },
  in:       { file: 'INDONESIA SERVER.jpg',   prefix: 'img-in' },
  uc:       { file: 'uid checker.jpg',        prefix: 'img-uc' },
  pop:      { file: 'Notification.jpg',       prefix: 'img-pop' }
};
const IMG_KEYS = Object.keys(IMAGES);

const TEXTS = [
  { id: 'siteName', label: 'Website name', def: 'Nickname', max: 40 },
  { id: 'sec1', label: 'Home section title (top)', def: 'FREE FIRE TOPUP', max: 60, wrap: ['<em>', '</em>'] },
  { id: 'sec2', label: 'Home section title (UID Checker)', def: 'UID CHECKER', max: 60, wrap: ['<em>', '</em>'] },
  { id: 'pop', label: 'Popup message', def: 'সবথেকে কম দামে টপ করার জন্য সেরা ওয়েবসাইট\n১০০% বিশ্বস্ত ও দ্রুত ডেলিভারিতে\nঅর্ডার করুন নিশ্চিন্তে 🥰', max: 400, multi: true },
  { id: 'hours', label: 'Support hours', def: 'সকাল ৮টা থেকে রাত ১২টা', max: 60 },
  { id: 'warn', label: 'Footer warning', def: '১৮ বছরের নিচে অভিভাবকের অনুমতি ছাড়া অর্ডার করা সম্পূর্ণ নিষিদ্ধ।', max: 300, multi: true },
  { id: 'dlTitle', label: 'App download title', def: 'DOWNLOAD OUR MOBILE APP', max: 60 },
  { id: 'playUrl', label: 'Google Play link', def: '', max: 300, url: true }
];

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
  return e.indexOf('default:') === 0 ? '/' + encodeURI(realName(e.slice(8))) : '/uploads/' + e;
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
    html = html.split('<title>Nickname</title>').join('<title>' + v + '</title>')
      .split('data-site-name>Nickname<').join('data-site-name>' + v + '<')
      .split('alt="Nickname"').join('alt="' + v + '"')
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


// ============================================================
//  Cloudflare Workers runtime part (new code)
// ============================================================
const SESSION_MS = 12 * 60 * 60 * 1000;
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
const GH_DIR = 'ffx-data';
const CFG_PATH = GH_DIR + '/config.json';
const GH_API = 'https://api.github.com';
const CACHE_TTL = 20000;

const BLOCKED_NAMES = new Set(['worker.js', 'server.js', 'package.json', 'package-lock.json', 'admin.html', 'wrangler.jsonc', 'wrangler.json', 'wrangler.toml', '.assetsignore']);
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

// ---------- environment ----------
let ENVC = { pass: '', token: '', repo: '', branch: 'ffx-data' };
const storage = { mode: 'local', ok: false, error: null, repo: '', branch: '' };
function setEnv(env) {
  ENVC = {
    pass: String(env.PASS_ADMIN || env.FFX_PASS || env['FFX-PASS'] || ''),
    token: String(env.GITHUB_TOKEN || env.FFX_G || env['FFX-G'] || ''),
    repo: String(env.GITHUB_REPO || env.FFX_REPO || env['FFX-REPO'] || '').trim(),
    branch: String(env.GITHUB_BRANCH || env.FFX_BRANCH || env['FFX-BRANCH'] || 'ffx-data').trim()
  };
  storage.mode = ENVC.token ? 'github' : 'local';
  storage.repo = ENVC.repo;
  storage.branch = ENVC.branch;
}

// ---------- base64 helpers ----------
function utf8ToB64(str) {
  const bytes = new TextEncoder().encode(str);
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return btoa(s);
}
function b64ToUtf8(b64) {
  const bin = atob(String(b64).replace(/\s/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

// ---------- GitHub storage ----------
const shas = {};
let chain = Promise.resolve();
function enqueue(fn) { const run = chain.then(fn); chain = run.catch(function () {}); return run; }

function encPath(p) { return p.split('/').map(encodeURIComponent).join('/'); }
function contentsUrl(p) { return '/repos/' + ENVC.repo + '/contents/' + encPath(p); }

async function gh(method, urlPath, body, accept) {
  const headers = {
    'Authorization': 'Bearer ' + ENVC.token,
    'Accept': accept || 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'veltrix-admin'
  };
  if (body) headers['Content-Type'] = 'application/json';
  try {
    return await fetch(GH_API + urlPath, { method: method, headers: headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000) });
  } catch (e) {
    throw new Error('GitHub এর সাথে যোগাযোগ করা যাচ্ছে না, একটু পরে আবার চেষ্টা করুন');
  }
}

function ghErr(status) {
  if (status === 401) return new Error('GitHub টোকেন (GITHUB_TOKEN) ঠিক নেই বা মেয়াদ শেষ');
  if (status === 403) return new Error('GitHub: অনুমতি নেই বা রেট লিমিট। টোকেনে Contents → Read and write দিন');
  if (status === 404) return new Error('GitHub: repo (' + ENVC.repo + ') পাওয়া যায়নি বা টোকেনের এই repo তে অ্যাক্সেস নেই');
  return new Error('GitHub সমস্যা (' + status + ')');
}

async function ensureBranch() {
  const b = await gh('GET', '/repos/' + ENVC.repo + '/branches/' + encodeURIComponent(ENVC.branch));
  if (b.ok) return;
  if (b.status !== 404) throw ghErr(b.status);
  const rp = await gh('GET', '/repos/' + ENVC.repo);
  if (!rp.ok) throw ghErr(rp.status);
  const def = (await rp.json()).default_branch;
  const ref = await gh('GET', '/repos/' + ENVC.repo + '/git/ref/heads/' + encodeURIComponent(def));
  if (!ref.ok) throw ghErr(ref.status);
  const sha = (await ref.json()).object.sha;
  const mk = await gh('POST', '/repos/' + ENVC.repo + '/git/refs', { ref: 'refs/heads/' + ENVC.branch, sha: sha });
  if (!mk.ok && mk.status !== 422) throw ghErr(mk.status);
}

async function ghPut(p, b64, msg) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const body = { message: msg, content: b64, branch: ENVC.branch };
    if (shas[p]) body.sha = shas[p];
    const r = await gh('PUT', contentsUrl(p), body);
    if (r.ok) { shas[p] = (await r.json()).content.sha; return; }
    if (attempt === 0 && (r.status === 409 || r.status === 422)) {
      const g = await gh('GET', contentsUrl(p) + '?ref=' + encodeURIComponent(ENVC.branch));
      if (g.ok) shas[p] = (await g.json()).sha; else delete shas[p];
      continue;
    }
    throw ghErr(r.status);
  }
  throw new Error('GitHub এ সেভ করা যায়নি, আবার চেষ্টা করুন');
}

async function ghDelete(p, msg) {
  const g = await gh('GET', contentsUrl(p) + '?ref=' + encodeURIComponent(ENVC.branch));
  if (g.status === 404) return;
  if (!g.ok) throw ghErr(g.status);
  const sha = (await g.json()).sha;
  const r = await gh('DELETE', contentsUrl(p), { message: msg, sha: sha, branch: ENVC.branch });
  delete shas[p];
  if (!r.ok && r.status !== 404) throw ghErr(r.status);
}

// ---------- config load / save ----------
let loadedAt = 0;
let appliedSha;
let branchChecked = false;
let cfgVersion = 0;
let renderCache = null;

function applyRemote(j) {
  const c = emptyCfg();
  try {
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
    if (j.banners) { const b = sanitizeBanners(j.banners); c.banners = b.length ? b : null; }
    if (j.quick) c.quick = sanitizeQuick(j.quick);
  } catch (e) {}
  config = c;
  cfgVersion++;
  renderCache = null;
}

let refreshP = null;
function refresh(force) {
  if (refreshP) return refreshP;
  refreshP = doRefresh(force).then(function () { refreshP = null; }, function () { refreshP = null; });
  return refreshP;
}
async function doRefresh(force) {
  if (!ENVC.token) { storage.ok = false; storage.error = 'GITHUB_TOKEN সেট করা নেই'; return; }
  if (!ENVC.repo) { storage.ok = false; storage.error = 'GITHUB_REPO সেট করা নেই। Cloudflare এ GITHUB_REPO = username/repo দিন'; return; }
  if (!force && loadedAt && Date.now() - loadedAt < CACHE_TTL) return;
  try {
    if (!branchChecked) { await ensureBranch(); branchChecked = true; }
    const r = await gh('GET', contentsUrl(CFG_PATH) + '?ref=' + encodeURIComponent(ENVC.branch));
    if (r.ok) {
      const j = await r.json();
      shas[CFG_PATH] = j.sha;
      if (j.sha !== appliedSha) { applyRemote(JSON.parse(b64ToUtf8(j.content))); appliedSha = j.sha; }
    } else if (r.status === 404) {
      delete shas[CFG_PATH];
      if (appliedSha !== null) { applyRemote({}); appliedSha = null; }
    } else {
      throw ghErr(r.status);
    }
    storage.ok = true;
    storage.error = null;
    loadedAt = Date.now();
  } catch (e) {
    storage.ok = false;
    storage.error = e.message || 'GitHub সংযোগ হয়নি';
    loadedAt = Date.now() - CACHE_TTL + 5000;
  }
}

async function commit(next, msg, add, del, ctx) {
  if (!ENVC.token) throw new Error('GITHUB_TOKEN সেট করা নেই, তাই সেভ করা যাচ্ছে না।');
  if (!storage.ok) throw new Error('GitHub এর সাথে এখনো সংযোগ হয়নি। উপরের "আবার চেষ্টা করুন" চাপুন।');
  await enqueue(async function () {
    const done = [];
    try {
      for (const f of add) { await ghPut(GH_DIR + '/uploads/' + f.name, f.b64, msg); done.push(f.name); }
      await ghPut(CFG_PATH, utf8ToB64(JSON.stringify(next, null, 2)), msg);
    } catch (e) {
      for (const n of done) { try { await ghDelete(GH_DIR + '/uploads/' + n, 'Rollback'); } catch (_) {} }
      throw e;
    }
  });
  config = next;
  appliedSha = shas[CFG_PATH];
  loadedAt = Date.now();
  cfgVersion++;
  renderCache = null;
  del.forEach(function (n) {
    const job = enqueue(function () { return ghDelete(GH_DIR + '/uploads/' + n, 'Remove old image'); }).catch(function () {});
    if (ctx) ctx.waitUntil(job);
  });
}

// ---------- real file names of default images (GitHub turns spaces into _) ----------
let ASSET_NAMES = {};
let assetsResolved = false;
function sanitizedName(n) { return String(n).replace(/[^A-Za-z0-9._-]/g, '_'); }
function realName(n) { return ASSET_NAMES[n] || n; }
async function resolveAssets(env, origin) {
  if (assetsResolved) return;
  const names = IMG_KEYS.map(function (k) { return IMAGES[k].file; }).concat(DEFAULT_BANNERS.map(function (e) { return e.slice(8); }));
  for (let i = 0; i < names.length; i++) {
    const n = names[i];
    const cands = [n, sanitizedName(n), sanitizedName(n).toLowerCase(), n.toLowerCase()];
    let found = n;
    for (let j = 0; j < cands.length; j++) {
      try {
        const r = await env.ASSETS.fetch(new Request(origin + '/' + encodeURI(cands[j])));
        if (r.ok) { found = cands[j]; break; }
      } catch (e) {}
    }
    ASSET_NAMES[n] = found;
  }
  assetsResolved = true;
}

// ---------- home page template (from static assets) ----------
let TPL = null;
let defCache = null;
async function getTemplate(env, origin) {
  if (TPL) return TPL;
  await resolveAssets(env, origin);
  const names = ['/FFX.html', '/index.html'];
  for (let i = 0; i < names.length; i++) {
    try {
      const r = await env.ASSETS.fetch(new Request(origin + names[i]));
      if (r.ok) {
        const html = await r.text();
        if (html && /<html|<!doctype/i.test(html)) { TPL = { html: html, name: names[i] }; defCache = null; return TPL; }
      }
    } catch (e) {}
  }
  return null;
}
function getDefaults() {
  if (!TPL) return {};
  if (!defCache) { try { defCache = parseDefaults(TPL.html); } catch (e) { defCache = {}; } }
  return defCache;
}

async function getHome(env, origin) {
  const tpl = await getTemplate(env, origin);
  if (!tpl) return null;
  if (renderCache && renderCache.v === cfgVersion) return renderCache.html;
  let html = tpl.html;
  IMG_KEYS.forEach(function (k) {
    const f = imgGet(config, k);
    if (!f) return;
    const o = IMAGES[k].file;
    const variants = [o, sanitizedName(o), realName(o), encodeURI(o), encodeURI(realName(o))];
    variants.filter(function (v, i) { return variants.indexOf(v) === i; }).forEach(function (v) {
      html = html.split(v).join('/uploads/' + f);
    });
  });
  html = applySiteConfig(html);
  renderCache = { v: cfgVersion, html: html };
  return html;
}

async function sendHome(env, origin) {
  if (ENVC.token) await refresh(false);
  const html = await getHome(env, origin);
  if (!html) return new Response('404 Not Found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  return new Response(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' } });
}

// ---------- auth ----------
const enc = new TextEncoder();
async function sha256(s) { return new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(s)))); }
function toHex(buf) { return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }
async function safeEq(a, b) {
  const A = await sha256(a), B = await sha256(b);
  let d = 0;
  for (let i = 0; i < A.length; i++) d |= A[i] ^ B[i];
  return d === 0;
}
async function sign(exp) {
  const secret = await sha256('ffx-admin-secret:' + ENVC.pass);
  const key = await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toHex(await crypto.subtle.sign('HMAC', key, enc.encode(String(exp))));
}
async function makeToken() { const exp = Date.now() + SESSION_MS; return { token: exp + '.' + (await sign(exp)), expires: exp }; }
async function checkToken(t) {
  if (!ENVC.pass || typeof t !== 'string') return false;
  const parts = t.split('.');
  if (parts.length !== 2 || !/^\d+$/.test(parts[0])) return false;
  if (Number(parts[0]) < Date.now()) return false;
  return safeEq(parts[1], await sign(parts[0]));
}
async function isAuthed(request) {
  const h = request.headers.get('authorization') || '';
  return checkToken(h.startsWith('Bearer ') ? h.slice(7).trim() : '');
}

const LOCK_MS = 15 * 60 * 1000;
const fails = new Map();
let globalFails = { n: 0, first: Date.now() };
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
  const f = fails.get(ip);
  if (!f || Date.now() - f.first > LOCK_MS) fails.set(ip, { n: 1, first: Date.now() });
  else f.n++;
  globalFails.n++;
}

// ---------- helpers ----------
function sendJson(code, obj) {
  return new Response(JSON.stringify(obj), { status: code, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}
async function readJson(request, limit) {
  const txt = await request.text();
  if (txt.length > (limit || 64 * 1024)) throw new Error('too_large');
  try { return JSON.parse(txt || '{}'); } catch (e) { throw new Error('bad_json'); }
}

function currentView() {
  const defs = getDefaults();
  const images = {};
  IMG_KEYS.forEach(function (k) {
    const f = imgGet(config, k);
    images[k] = { src: f ? '/uploads/' + f : null, def: '/' + encodeURI(realName(IMAGES[k].file)), custom: !!f };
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
    persistent: !!ENVC.token
  };
}

// data:image/...;base64,XXXX  ->  { b64, ext }
function readDataUrl(dataUrl) {
  const s = String(dataUrl || '');
  const m = /^data:image\/(png|jpeg|webp);base64,/.exec(s.slice(0, 40));
  if (!m) throw new Error('শুধু PNG, JPG বা WEBP ছবি দিন');
  const b64 = s.slice(m[0].length);
  if (!b64 || b64.length % 4 !== 0) throw new Error('ছবিটা ঠিক নেই');
  const pad = b64.endsWith('==') ? 2 : (b64.endsWith('=') ? 1 : 0);
  const size = (b64.length / 4) * 3 - pad;
  if (size > MAX_UPLOAD_BYTES) { const e = new Error('ছবি ৩MB এর বেশি বড়'); e.status = 413; throw e; }
  let head;
  try { head = atob(b64.slice(0, 16)); } catch (e) { throw new Error('ছবিটা ঠিক নেই'); }
  const c = function (i) { return head.charCodeAt(i); };
  let ext = null;
  if (c(0) === 0x89 && head.slice(1, 4) === 'PNG') ext = 'png';
  else if (c(0) === 0xFF && c(1) === 0xD8 && c(2) === 0xFF) ext = 'jpg';
  else if (head.slice(0, 4) === 'RIFF' && head.slice(8, 12) === 'WEBP') ext = 'webp';
  if (!ext) throw new Error('ছবিটা ঠিক নেই');
  return { b64: b64, ext: ext };
}

// ---------- admin API ----------
async function handleApi(request, env, ctx, url, pathname) {
  try {
    const method = request.method;

    if (method === 'POST' && pathname === '/api/admin/login') {
      if (!ENVC.pass) return sendJson(503, { error: 'Cloudflare এ PASS_ADMIN সেট করা নেই। Settings → Variables and Secrets এ PASS_ADMIN যোগ করুন।' });
      const ip = request.headers.get('cf-connecting-ip') || 'unknown';
      const wait = lockedFor(ip);
      if (wait > 0) return sendJson(429, { error: 'অনেকবার ভুল হয়েছে। ' + Math.ceil(wait / 60000) + ' মিনিট পরে আবার চেষ্টা করুন।' });
      const body = await readJson(request, 4096);
      if (typeof body.password === 'string' && await safeEq(body.password, ENVC.pass)) {
        fails.delete(ip);
        const t = await makeToken();
        return sendJson(200, { token: t.token, expires: t.expires });
      }
      recordFail(ip);
      await new Promise(function (r) { setTimeout(r, 500); });
      return sendJson(401, { error: 'পাসওয়ার্ড ঠিক নেই' });
    }

    if (!pathname.startsWith('/api/admin/')) return sendJson(404, { error: 'Not found' });
    if (!(await isAuthed(request))) return sendJson(401, { error: 'লগইন করুন' });

    await getTemplate(env, url.origin);
    if (pathname === '/api/admin/resync') { branchChecked = false; loadedAt = 0; }
    await refresh(true);

    if (method === 'GET' && pathname === '/api/admin/config') {
      return sendJson(200, currentView());
    }

    if (method === 'POST' && pathname === '/api/admin/resync') {
      return sendJson(200, currentView());
    }

    if (method === 'POST' && pathname === '/api/admin/packages') {
      const body = await readJson(request, 128 * 1024);
      const cur = Object.assign({}, (config.prod || {}).ff, { packages: body.packages });
      const prod = Object.assign({}, config.prod, { ff: sanitizeProd(cur) });
      await commit(Object.assign({}, config, { prod: prod }), 'Update FF Like packages', [], [], ctx);
      return sendJson(200, currentView());
    }

    if (method === 'POST' && pathname === '/api/admin/product') {
      const body = await readJson(request, 128 * 1024);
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
      await commit(Object.assign({}, config, { prod: Object.keys(prod).length ? prod : null }), 'Update product ' + p.key, [], [], ctx);
      return sendJson(200, currentView());
    }

    if (method === 'POST' && pathname === '/api/admin/texts') {
      const body = await readJson(request, 32 * 1024);
      const T = Object.assign({}, config.texts);
      Object.keys(body.texts || {}).forEach(function (id) {
        const t = TEXTS.filter(function (x) { return x.id === id; })[0];
        if (!t) throw new Error('ভুল ফিল্ড');
        let v = String(body.texts[id] == null ? '' : body.texts[id]).trim().slice(0, t.max);
        if (t.url) v = cleanUrl(v);
        if (v) T[id] = v; else delete T[id];
      });
      await commit(Object.assign({}, config, { texts: Object.keys(T).length ? T : null }), 'Update texts', [], [], ctx);
      return sendJson(200, currentView());
    }

    if (method === 'POST' && pathname === '/api/admin/upload') {
      const body = await readJson(request, Math.ceil(MAX_UPLOAD_BYTES * 1.4) + 1024);
      if (IMG_KEYS.indexOf(body.kind) === -1) return sendJson(400, { error: 'ভুল ধরন' });
      const kind = IMAGES[body.kind];
      const img = readDataUrl(body.dataUrl);
      const fname = kind.prefix + '-' + Date.now() + '.' + img.ext;
      const old = imgGet(config, body.kind);
      const next = Object.assign({}, config);
      imgSet(next, body.kind, fname);
      await commit(next, 'Update ' + kind.prefix, [{ name: fname, b64: img.b64 }], old ? [old] : [], ctx);
      return sendJson(200, currentView());
    }

    if (method === 'POST' && pathname === '/api/admin/quick') {
      const body = await readJson(request, 8 * 1024);
      const next = Object.assign({}, config, { quick: sanitizeQuick(body.items) });
      await commit(next, 'Update quick buttons', [], [], ctx);
      return sendJson(200, currentView());
    }

    if (method === 'POST' && pathname === '/api/admin/banner') {
      const body = await readJson(request, Math.ceil(MAX_UPLOAD_BYTES * 1.4) + 1024);
      const act = body.action;
      const list = bannerList().slice();
      const add = [], del = [];
      const idx = Number(body.index);
      const readImg = function () {
        const img = readDataUrl(body.dataUrl);
        return { name: 'banner-' + Date.now() + '-' + Math.floor(Math.random() * 10000) + '.' + img.ext, b64: img.b64 };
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
      await commit(next, 'Update banners', add, del, ctx);
      return sendJson(200, currentView());
    }

    if (method === 'POST' && pathname === '/api/admin/reset') {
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
        if (IMG_KEYS.indexOf(body.kind) === -1) return sendJson(400, { error: 'ভুল ধরন' });
        const old = imgGet(config, body.kind);
        if (old) del = [old];
        imgSet(next, body.kind, null);
      }
      await commit(next, 'Reset ' + String(body.kind), [], del, ctx);
      return sendJson(200, currentView());
    }

    return sendJson(404, { error: 'Not found' });
  } catch (e) {
    if (e && e.message === 'too_large') return sendJson(413, { error: 'ডাটা অনেক বড়' });
    if (e && e.message === 'bad_json') return sendJson(400, { error: 'ভুল ডাটা' });
    return sendJson((e && e.status) || 400, { error: (e && e.message) || 'কিছু একটা সমস্যা হয়েছে' });
  }
}

// ---------- uploaded images (stored on GitHub) ----------
const imgMem = new Map();
let imgMemBytes = 0;
async function serveUpload(name, ctx) {
  const hdr = function (ext) {
    return { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'public, max-age=31536000, immutable', 'Access-Control-Allow-Origin': '*' };
  };
  const notFound = new Response('404 Not Found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  if (!SAFE_FILE.test(name) || !ENVC.token || !ENVC.repo) return notFound;
  const ext = name.split('.').pop().toLowerCase();
  if (imgMem.has(name)) return new Response(imgMem.get(name), { status: 200, headers: hdr(ext) });
  const g = await gh('GET', contentsUrl(GH_DIR + '/uploads/' + name) + '?ref=' + encodeURIComponent(ENVC.branch), null, 'application/vnd.github.raw+json');
  if (!g.ok) return notFound;
  const buf = await g.arrayBuffer();
  if (buf.byteLength < 4 * 1024 * 1024) {
    if (imgMemBytes + buf.byteLength > 40 * 1024 * 1024) { imgMem.clear(); imgMemBytes = 0; }
    imgMem.set(name, buf);
    imgMemBytes += buf.byteLength;
  }
  return new Response(buf, { status: 200, headers: hdr(ext) });
}

// ---------- router ----------
async function route(request, env, ctx) {
  const url = new URL(request.url);
  let pathname;
  try { pathname = decodeURI(url.pathname); } catch (e) { return new Response('400 Bad Request', { status: 400 }); }

  if (pathname.startsWith('/api/')) return handleApi(request, env, ctx, url, pathname);

  if (pathname === '/admin' || pathname === '/admin/') {
    let r = null;
    try { r = await env.ASSETS.fetch(new Request(url.origin + '/admin.html')); } catch (e) {}
    if (!r || !r.ok) return new Response('admin.html পাওয়া যায়নি', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    return new Response(await r.text(), {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'no-referrer'
      }
    });
  }

  if (pathname.startsWith('/uploads/')) return serveUpload(pathname.slice('/uploads/'.length), ctx);

  if (pathname === '/' || pathname === '' || pathname === '/index.html' || pathname === '/FFX.html') return sendHome(env, url.origin);

  const parts = pathname.split('/').filter(Boolean);
  const base = (parts[parts.length - 1] || '').toLowerCase();
  if (BLOCKED_NAMES.has(base) || parts.some(function (p) { return p.charAt(0) === '.' || p === 'node_modules'; })) return sendHome(env, url.origin);

  const r = await env.ASSETS.fetch(request);
  if (r.status === 404) return sendHome(env, url.origin);
  const out = new Response(r.body, r);
  out.headers.set('Cache-Control', 'public, max-age=3600');
  out.headers.set('Access-Control-Allow-Origin', '*');
  return out;
}

export default {
  async fetch(request, env, ctx) {
    setEnv(env);
    try {
      return await route(request, env, ctx);
    } catch (e) {
      return new Response('500 Internal Server Error', { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  }
};
