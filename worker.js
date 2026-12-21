// Veltrix Top Up - Cloudflare Worker (public site API + admin API)
// Data: GitHub branch (ffx-data/config.json + ffx-data/uploads/*). Static files: ASSETS binding.
// LOCKED: developer.html and the "Developed by Team VELTRIX" credit are never read from, or written to, the config.

const LIM = { sections: 20, items: 40, packages: 40, rules: 20, banners: 10, quick: 6 };
const BLOCK = new Set(['worker.js', 'server.js', 'package.json', 'package-lock.json', 'wrangler.jsonc', 'wrangler.json', 'wrangler.toml', '.assetsignore', 'readme.md', 'index-old.html']);
const IMG_RE = /^\/(uploads\/)?[A-Za-z0-9._() -]{1,120}\.(jpe?g|png|webp)$/i;
const LOCKED_IMG = /team_veltrix|developer/i;
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const DIR = 'ffx-data', CFG = DIR + '/config.json', GH = 'https://api.github.com';
const SESSION_MS = 12 * 3600 * 1000, MAX_UPLOAD = 3 * 1024 * 1024, CACHE_MS = 20000;

const P = (label, price) => ({ label, price });
const DEFAULTS = {
  v: 2,
  site: {
    name: '', logo: '/main_logo.jpg', popup: '', popupImg: '/Notification.jpg',
    hours: 'সকাল ৮টা থেকে রাত ১২টা',
    notice: 'যেকোনো অর্ডার-সংক্রান্ত সমস্যার জন্য Telegram-এ অর্ডারের স্ক্রিনশট এবং পেমেন্টের ট্রানজেকশন আইডি লিখে মেসেজ দিন।',
    warn: '১৮ বছরের নিচে অভিভাবকের অনুমতি ছাড়া অর্ডার করা সম্পূর্ণ নিষিদ্ধ।',
    dlTitle: 'DOWNLOAD OUR MOBILE APP', playUrl: ''
  },
  banners: ['/Banner_1.jpg', '/Banner_2.jpg', '/Banner_3.jpg'],
  quick: [{ label: 'Telegram', url: '' }, { label: 'Join Group', url: '' }, { label: 'YouTube', url: '' }],
  sections: [
    {
      id: 'sec-freefire', title: 'FREE FIRE TOPUP', items: [
        { id: 'p-ff-likes', name: 'FF Likes', img: '/FF_LIKES.jpg', type: 'topup', title: 'FF Likes', pill: '', url: '', uidLabel: 'Player UID',
          packages: [P('200 FF LIKE- প্রতিদিন ১ আইডিতে ১বার', 30), P('3000 FF LIKE- 15 দিন এ পাবেন', 450), P('6000 FF LIKE- 30 দিন এ পাবেন', 900), P('12000 FF LIKE- 60 দিন এ পাবেন', 1800)], rules: [] },
        { id: 'p-uid-topup', name: 'UID Topup (BD)', img: '/UID_TOPUP__BD_.jpg', type: 'topup', title: 'UID Topup (BD)', pill: '', url: '', uidLabel: 'Player UID', packages: [], rules: [] },
        { id: 'p-weekly-monthly', name: 'Weekly/Monthly', img: '/WEEKLYMONTHLY.jpg', type: 'topup', title: 'Weekly/Monthly', pill: '', url: '', uidLabel: 'Player UID', packages: [], rules: [] },
        { id: 'p-weekly-lite', name: 'Weekly Lite', img: '/WEEKLY_LITE.jpg', type: 'topup', title: 'Weekly Lite', pill: '', url: '', uidLabel: 'Player UID', packages: [], rules: [] },
        { id: 'p-level-up', name: 'Level Up Pass', img: '/LEVEL_UP_PASS.jpg', type: 'topup', title: 'Level Up Pass', pill: '', url: '', uidLabel: 'Player UID', packages: [], rules: [] },
        { id: 'p-indonesia', name: 'Indonesia Server', img: '/INDONESIA_SERVER.jpg', type: 'topup', title: 'Indonesia Server', pill: '', url: '', uidLabel: 'Player UID', packages: [], rules: [] }
      ]
    },
    {
      id: 'sec-checker', title: 'UID CHECKER', items: [
        { id: 'p-uid-checker', name: 'UID Checker', img: '/uid checker.jpg', type: 'link', title: '', pill: '', url: '', uidLabel: 'Player UID', packages: [], rules: [] }
      ]
    }
  ]
};

// ---------- validation ----------
class HttpErr extends Error { constructor(m, s) { super(m); this.status = s || 400; } }
const bad = (m, s) => new HttpErr(m, s);
const s = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const rid = () => 'x' + Math.random().toString(36).slice(2, 10);
function cleanUrl(u) {
  u = s(u, 300);
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  if (!/^https?:\/\/[^\s<>"']+$/i.test(u)) throw bad('লিংক ঠিক নেই: ' + u);
  return u;
}
function cleanImg(p) {
  p = s(p, 140);
  if (!p) return '';
  if (!IMG_RE.test(p) || LOCKED_IMG.test(p)) throw bad('ছবির পাথ ঠিক নেই');
  return p;
}
const arr = (v) => (Array.isArray(v) ? v : []);
function clean(c) {
  if (!c || typeof c !== 'object') throw bad('কনফিগ ঠিক নেই');
  const S = c.site || {}, seen = new Set();
  const uid = (v) => { v = s(v, 40); let x = /^[a-z0-9-]{3,40}$/.test(v) ? v : rid(); while (seen.has(x)) x = rid(); seen.add(x); return x; };
  const site = {
    name: s(S.name, 40), logo: cleanImg(S.logo), popup: s(S.popup, 400), popupImg: cleanImg(S.popupImg),
    hours: s(S.hours, 60), notice: s(S.notice, 400), warn: s(S.warn, 300), dlTitle: s(S.dlTitle, 60), playUrl: cleanUrl(S.playUrl)
  };
  const banners = arr(c.banners).slice(0, LIM.banners).map(cleanImg).filter(Boolean);
  const quick = arr(c.quick).slice(0, LIM.quick).map((q) => ({ label: s(q && q.label, 30) || 'Link', url: cleanUrl(q && q.url) }));
  const sections = arr(c.sections).slice(0, LIM.sections).map((sec) => {
    sec = sec || {};
    return {
      id: uid(sec.id), title: s(sec.title, 60) || 'Section',
      items: arr(sec.items).slice(0, LIM.items).map((p) => {
        p = p || {};
        return {
          id: uid(p.id), name: s(p.name, 60) || 'Product', img: cleanImg(p.img), type: p.type === 'link' ? 'link' : 'topup',
          title: s(p.title, 80), pill: s(p.pill, 60), url: cleanUrl(p.url), uidLabel: s(p.uidLabel, 40) || 'Player UID',
          packages: arr(p.packages).slice(0, LIM.packages).map((k) => {
            const label = s(k && k.label, 140), price = Number(k && k.price);
            if (!label) throw bad('প্যাকেজের নাম ফাঁকা');
            if (!Number.isFinite(price) || price < 0 || price > 1e7) throw bad('প্রাইস ঠিক নেই: ' + label);
            return { label, price: Math.round(price * 100) / 100 };
          }),
          rules: arr(p.rules).slice(0, LIM.rules).map((x) => s(x, 300)).filter(Boolean)
        };
      })
    };
  });
  return { v: 2, site, banners, quick, sections };
}

// ---------- helpers ----------
const enc = (x) => new TextEncoder().encode(x);
const json = (o, st, h) => new Response(JSON.stringify(o), { status: st || 200, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, h || {}) });
const b64u = (u8) => btoa(String.fromCharCode.apply(null, u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function utf8ToB64(str) { return bytesToB64(enc(str)); }
function bytesToB64(bytes) { let o = ''; for (let i = 0; i < bytes.length; i += 8192) o += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)); return btoa(o); }
function b64ToUtf8(b) { const bin = atob(String(b).replace(/\s/g, '')), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new TextDecoder().decode(u); }
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', enc(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc(data)));
}
function same(a, b) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
const adminPass = (env) => String(env.PASS_ADMIN || env.FFX_PASS || env['FFX-PASS'] || '');
async function makeToken(env) { const exp = String(Date.now() + SESSION_MS); return exp + '.' + b64u(await hmac('v2:' + adminPass(env), exp)); }
async function requireAuth(req, env) {
  const t = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''), i = t.indexOf('.');
  if (!adminPass(env) || i < 1) throw bad('লগইন করুন', 401);
  const exp = t.slice(0, i);
  if (!(Number(exp) > Date.now()) || !same(t.slice(i + 1), b64u(await hmac('v2:' + adminPass(env), exp)))) throw bad('সেশন শেষ, আবার লগইন করুন', 401);
}
const tries = new Map();
function throttle(ip) {
  const now = Date.now(), r = tries.get(ip) || { n: 0, t: now };
  if (now - r.t > 600000) { r.n = 0; r.t = now; }
  r.n++; tries.set(ip, r);
  if (r.n > 8) throw bad('অনেকবার ভুল হয়েছে, ১০ মিনিট পরে চেষ্টা করুন', 429);
}

// ---------- GitHub storage ----------
const ghCfg = (env) => ({
  token: String(env.GITHUB_TOKEN || env.FFX_G || env['FFX-G'] || ''),
  repo: String(env.GITHUB_REPO || env.FFX_REPO || env['FFX-REPO'] || '').trim(),
  branch: String(env.GITHUB_BRANCH || env.FFX_BRANCH || env['FFX-BRANCH'] || 'ffx-data').trim()
});
const cu = (g, p) => '/repos/' + g.repo + '/contents/' + p.split('/').map(encodeURIComponent).join('/');
async function gh(g, method, path, body, accept) {
  const h = { Authorization: 'Bearer ' + g.token, Accept: accept || 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'veltrix-admin' };
  if (body) h['Content-Type'] = 'application/json';
  try { return await fetch(GH + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000) }); }
  catch (e) { throw bad('GitHub এর সাথে যোগাযোগ করা যাচ্ছে না, একটু পরে আবার চেষ্টা করুন', 502); }
}
function ghErr(st, g) {
  if (st === 401) return bad('GitHub টোকেন (GITHUB_TOKEN) ঠিক নেই বা মেয়াদ শেষ', 502);
  if (st === 403) return bad('GitHub: অনুমতি নেই বা রেট লিমিট। টোকেনে Contents → Read and write দিন', 502);
  if (st === 404) return bad('GitHub: repo (' + g.repo + ') পাওয়া যায়নি বা টোকেনের অ্যাক্সেস নেই', 502);
  return bad('GitHub সমস্যা (' + st + ')', 502);
}
let branchOk = false;
async function ensureBranch(g) {
  if (branchOk) return;
  const b = await gh(g, 'GET', '/repos/' + g.repo + '/branches/' + encodeURIComponent(g.branch));
  if (b.ok) { branchOk = true; return; }
  if (b.status !== 404) throw ghErr(b.status, g);
  const rp = await gh(g, 'GET', '/repos/' + g.repo); if (!rp.ok) throw ghErr(rp.status, g);
  const def = (await rp.json()).default_branch;
  const ref = await gh(g, 'GET', '/repos/' + g.repo + '/git/ref/heads/' + encodeURIComponent(def)); if (!ref.ok) throw ghErr(ref.status, g);
  const mk = await gh(g, 'POST', '/repos/' + g.repo + '/git/refs', { ref: 'refs/heads/' + g.branch, sha: (await ref.json()).object.sha });
  if (!mk.ok && mk.status !== 422) throw ghErr(mk.status, g);
  branchOk = true;
}
let cache = { cfg: null, sha: null, at: 0 };
async function loadCfg(env, force) {
  if (!force && cache.cfg && Date.now() - cache.at < CACHE_MS) return cache.cfg;
  const g = ghCfg(env);
  if (!g.token || !g.repo) { cache = { cfg: DEFAULTS, sha: null, at: Date.now() }; return DEFAULTS; }
  const r = await gh(g, 'GET', cu(g, CFG) + '?ref=' + encodeURIComponent(g.branch));
  if (r.status === 404) cache = { cfg: DEFAULTS, sha: null, at: Date.now() };
  else if (!r.ok) { if (cache.cfg) return cache.cfg; throw ghErr(r.status, g); }
  else {
    const j = await r.json(); let cfg;
    try { const raw = JSON.parse(b64ToUtf8(j.content)); cfg = raw && raw.v === 2 ? clean(raw) : DEFAULTS; } catch (e) { cfg = DEFAULTS; }
    cache = { cfg, sha: j.sha, at: Date.now() };
  }
  return cache.cfg;
}
async function saveCfg(env, cfg) {
  const g = ghCfg(env);
  if (!g.token || !g.repo) throw bad('Cloudflare এ GITHUB_TOKEN ও GITHUB_REPO সেট করা নেই', 500);
  await ensureBranch(g);
  await loadCfg(env, true).catch(() => {});
  for (let a = 0; a < 2; a++) {
    const body = { message: 'admin: update config', content: utf8ToB64(JSON.stringify(cfg, null, 1)), branch: g.branch };
    if (cache.sha) body.sha = cache.sha;
    const r = await gh(g, 'PUT', cu(g, CFG), body);
    if (r.ok) { cache = { cfg, sha: (await r.json()).content.sha, at: Date.now() }; return; }
    if (a === 0 && (r.status === 409 || r.status === 422)) {
      const x = await gh(g, 'GET', cu(g, CFG) + '?ref=' + encodeURIComponent(g.branch));
      cache.sha = x.ok ? (await x.json()).sha : null; continue;
    }
    throw ghErr(r.status, g);
  }
  throw bad('সেভ করা যায়নি, আবার চেষ্টা করুন', 500);
}
function sniff(u) {
  if (u[0] === 0xff && u[1] === 0xd8) return 'jpg';
  if (u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4e && u[3] === 0x47) return 'png';
  if (u[0] === 0x52 && u[1] === 0x49 && u[2] === 0x46 && u[3] === 0x46 && u[8] === 0x57 && u[9] === 0x45) return 'webp';
  return '';
}
async function upload(req, env) {
  const g = ghCfg(env);
  if (!g.token || !g.repo) throw bad('Cloudflare এ GITHUB_TOKEN ও GITHUB_REPO সেট করা নেই', 500);
  const buf = new Uint8Array(await req.arrayBuffer());
  if (!buf.length) throw bad('ফাইল পাওয়া যায়নি');
  if (buf.length > MAX_UPLOAD) throw bad('ছবি ৩ MB এর বেশি হতে পারবে না');
  const ext = sniff(buf);
  if (!ext) throw bad('শুধু JPG, PNG বা WEBP ছবি দিন');
  await ensureBranch(g);
  const name = Date.now().toString(36) + '-' + rid().slice(1) + '.' + ext;
  const r = await gh(g, 'PUT', cu(g, DIR + '/uploads/' + name), { message: 'admin: upload ' + name, content: bytesToB64(buf), branch: g.branch });
  if (!r.ok) throw ghErr(r.status, g);
  return { path: '/uploads/' + name };
}
async function serveUpload(url, env, ctx) {
  const name = decodeURIComponent(url.pathname.slice(9));
  if (!/^[a-z0-9._-]+\.(jpg|png|webp)$/i.test(name)) return new Response('Not found', { status: 404 });
  const ck = new Request(url.origin + url.pathname), hit = await caches.default.match(ck);
  if (hit) return hit;
  const g = ghCfg(env);
  if (!g.token || !g.repo) return new Response('Not found', { status: 404 });
  const r = await gh(g, 'GET', cu(g, DIR + '/uploads/' + name) + '?ref=' + encodeURIComponent(g.branch), null, 'application/vnd.github.raw+json');
  if (!r.ok) return new Response('Not found', { status: 404 });
  const res = new Response(r.body, { headers: { 'Content-Type': MIME[name.split('.').pop().toLowerCase()], 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
  ctx.waitUntil(caches.default.put(ck, res.clone()));
  return res;
}

// ---------- routes ----------
async function route(req, env, ctx) {
  const url = new URL(req.url), p = url.pathname, m = req.method;
  if (p === '/api/site' && m === 'GET') return json(await loadCfg(env).catch(() => DEFAULTS));
  if (p === '/api/admin/login' && m === 'POST') {
    throttle(req.headers.get('CF-Connecting-IP') || 'x');
    if (!adminPass(env)) throw bad('Cloudflare এ PASS_ADMIN সেট করা নেই', 500);
    let b = {}; try { b = await req.json(); } catch (e) {}
    const k = async (v) => b64u(await hmac('cmp', String(v || '')));
    if (!same(await k(b.pass), await k(adminPass(env)))) throw bad('পাসওয়ার্ড ভুল', 401);
    tries.delete(req.headers.get('CF-Connecting-IP') || 'x');
    return json({ token: await makeToken(env) });
  }
  if (p.startsWith('/api/admin/')) {
    await requireAuth(req, env);
    if (p === '/api/admin/config' && m === 'GET') return json(await loadCfg(env, true));
    if (p === '/api/admin/config' && m === 'PUT') {
      let b; try { b = await req.json(); } catch (e) { throw bad('ডাটা ঠিক নেই'); }
      const cfg = clean(b); await saveCfg(env, cfg); return json(cfg);
    }
    if (p === '/api/admin/upload' && m === 'POST') return json(await upload(req, env));
    return json({ error: 'Not found' }, 404);
  }
  if (p.startsWith('/uploads/') && m === 'GET') return serveUpload(url, env, ctx);
  const last = decodeURIComponent(p.split('/').pop() || '').toLowerCase();
  if (BLOCK.has(last)) return new Response('Not found', { status: 404 });
  return env.ASSETS.fetch(req);
}
export default {
  async fetch(req, env, ctx) {
    try { return await route(req, env, ctx); }
    catch (e) { return json({ error: e instanceof HttpErr ? e.message : 'সার্ভারে সমস্যা হয়েছে' }, e instanceof HttpErr ? e.status : 500); }
  }
};
