// IT Live — server (faqat Node o'rnatilgan modullari; Postgres uchun ixtiyoriy "pg")
const http = require('http'), https = require('https'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = +process.env.PORT || 3000;
const PUB = path.join(__dirname, 'public');
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_URL = process.env.DATABASE_URL || '';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

/* ---------- Saqlash: Postgres yoki fayl ---------- */
const mem = {}; let pool = null;
async function storeInit() {
  if (DB_URL) {
    const { Pool } = require('pg');
    // sslmode=... parametri olib tashlanadi: SSL sozlamasi pastda aniq beriladi (pg ogohlantirishi va kelajakdagi semantika o'zgarishining oldi olinadi)
    const cs = DB_URL.replace(/([?&])sslmode=[^&]*&?/i, '$1').replace(/[?&]$/, '');
    pool = new Pool({ connectionString: cs, ssl: /localhost|127\.0\.0\.1/.test(DB_URL) ? false : { rejectUnauthorized: false } });
    pool.on('error', e => console.error('pg (e‘tiborsiz):', e.message));   // Neon uyqudan uyg‘onganda ulanish uzilsa server qulamasin
    await pool.query('create table if not exists kv(key text primary key, val text not null, ver int not null default 0)');
    await pool.query('create table if not exists photos(id text primary key, data bytea not null, ts bigint not null)');
    for (const r of (await pool.query('select key,val,ver from kv')).rows) mem[r.key] = { ver: r.ver, data: JSON.parse(r.val) };
    console.log('Baza: Postgres');
  } else {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    for (const f of fs.readdirSync(DATA_DIR)) if (f.endsWith('.json')) { try { mem[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8')); } catch (e) { console.error('Buzuq fayl:', f); } }
    console.log('Baza: fayl (' + DATA_DIR + ') — Render bepul rejasida u o‘chib ketadi, DATABASE_URL ishlating!');
  }
}
let chain = Promise.resolve(); const retry = new Set();
function persist(key) {            // yozuvlar ketma-ket, bir-biriga xalaqit bermaydi
  const rec = mem[key], snap = JSON.stringify(rec.data), ver = rec.ver;
  chain = chain.then(async () => {
    try {
      if (pool) await pool.query('insert into kv(key,val,ver) values($1,$2,$3) on conflict(key) do update set val=$2,ver=$3', [key, snap, ver]);
      else { const f = path.join(DATA_DIR, key + '.json'); fs.writeFileSync(f + '.tmp', JSON.stringify({ ver, data: rec.data })); fs.renameSync(f + '.tmp', f); }
    } catch (e) { console.error('Saqlash xatosi (20 soniyadan keyin qayta uriniladi):', e.message); if (!retry.has(key)) { retry.add(key); setTimeout(() => { retry.delete(key); persist(key); }, 20000); } }
  });
  return chain;
}

/* ---------- Parol va sessiya ---------- */
const hashPw = (p, salt) => crypto.scryptSync(p, salt, 32).toString('hex');
function mkAuth(u, p) { const salt = crypto.randomBytes(16).toString('hex'); return { u, salt, h: hashPw(p, salt) }; }
const okPw = (a, p) => { try { return crypto.timingSafeEqual(Buffer.from(hashPw(p, a.salt), 'hex'), Buffer.from(a.h, 'hex')); } catch (e) { return false; } };
let SECRET = process.env.SESSION_SECRET || '';
function authInit() {
  if (!SECRET) { if (!mem._secret) { mem._secret = { ver: 1, data: crypto.randomBytes(32).toString('hex') }; persist('_secret'); } SECRET = mem._secret.data; }
  if (!mem.auth) { mem.auth = { ver: 1, data: mkAuth(process.env.ADMIN_USER || 'admin', process.env.ADMIN_PASS || 'admin123') }; persist('auth'); if (!process.env.ADMIN_PASS) console.warn('⚠ ADMIN_PASS berilmagan: boshlang‘ich parol admin123 — darhol o‘zgartiring!'); }
}
const sign = s => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
function mkCookie(u, secure) { const exp = Date.now() + 30 * 864e5, b = Buffer.from(JSON.stringify({ u, exp, v: mem.auth.data.h.slice(0, 12) })).toString('base64url'); return `sid=${b}.${sign(b)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${30 * 86400}${secure ? '; Secure' : ''}`; }
function who(req) {
  const m = /(?:^|;\s*)sid=([^;]+)/.exec(req.headers.cookie || ''); if (!m) return null;
  const [b, s] = m[1].split('.'); if (!b || !s) return null;
  try { if (!crypto.timingSafeEqual(Buffer.from(s), Buffer.from(sign(b)))) return null; const o = JSON.parse(Buffer.from(b, 'base64url')); return o.exp > Date.now() && o.u === mem.auth.data.u && o.v === mem.auth.data.h.slice(0, 12) ? o.u : null; } catch (e) { return null; }
}
/* Parol taxminiga qarshi: har 5 xatodan keyin blok muddati ikki barobar oshadi (30 s → 1 → 2 → 4 … 30 daqiqagacha).
   1 soat xatosiz o'tsa hisob nolga tushadi. Ko'p IP'dan hujum bo'lsa — har javob sekinlashtiriladi. */
const fails = new Map(), recent = [];
const lockLeft = ip => Math.max(0, ((fails.get(ip) || {}).until || 0) - Date.now());
function fail(ip) {
  const now = Date.now(), f = fails.get(ip) || { n: 0, lvl: 0, until: 0, last: 0 };
  if (now - f.last > 3600e3) { f.n = 0; f.lvl = 0; }
  f.last = now;
  if (++f.n >= 5) { f.until = now + Math.min(30e3 * 2 ** f.lvl, 1800e3); f.lvl++; f.n = 0; }
  fails.set(ip, f); recent.push(now);
}
const globalFails = () => { const t = Date.now() - 600e3; while (recent.length && recent[0] < t) recent.shift(); return recent.length; };
setInterval(() => { const t = Date.now() - 3600e3; for (const [k, v] of fails) if (v.last < t && v.until < Date.now()) fails.delete(k); }, 600e3).unref();
const wait = ms => new Promise(r => setTimeout(r, ms));
const human = ms => ms >= 60e3 ? Math.ceil(ms / 60e3) + ' daqiqa' : Math.ceil(ms / 1e3) + ' soniya';

/* ---------- Ma'lumotni birlashtirish (ikki qurilma bir vaqtda yozsa yo'qolmasin) ---------- */
function union(a, b, key, better) { const m = new Map(); [...(a || []), ...(b || [])].forEach(x => { const k = key(x), o = m.get(k); m.set(k, o ? better(o, x) : x); }); return [...m.values()]; }
const closed = (o, x) => (x.back || x.bdate) && !(o.back || o.bdate) ? x : o.back || o.bdate ? o : x;
function merge(key, cur, inc) {
  if (key === 'nb') {
    const r = { ...inc };
    // noutbuklar: kelgan ro'yxat ustun, lekin boshqa qurilmada qo'lda qo'shilgan (added) noutbuk yo'qolmasin
    const ids = new Set((inc.laptops || []).map(x => x.id));
    const curBy = new Map((cur.laptops || []).map(x => [x.id, x]));
    // ikkalasida bor noutbuk: keyinroq o'zgartirilgani (mt) ustun — masalan, hodimdan qabul qilingani eski qurilma tufayli qaytib qolmasin
    r.laptops = [...(inc.laptops || []).map(x => { const c = curBy.get(x.id); return c && (c.mt || 0) > (x.mt || 0) ? c : x; }),
      ...(cur.laptops || []).filter(x => x.added && !ids.has(x.id) && !(inc.removed || []).includes(x.id))]
      .sort((a, b) => (+String(a.id).replace(/\D/g, '')) - (+String(b.id).replace(/\D/g, '')));
    r.loans = union(cur.loans, inc.loans, l => [l.id, l.date, l.t, l.person].join('|'), closed);
    r.hist = union(cur.hist, inc.hist, h => [h.id, h.d, h.t, h.ev].join('|'), (o) => o);
    r.repairs = union(cur.repairs, inc.repairs, x => [x.id, x.sent, x.issue].join('|'), (o, x) => (x.back && !o.back ? x : o));
    r.persons = union(cur.persons, inc.persons, p => p.name.toLowerCase(), (o, x) => x);
    r.reports = union(cur.reports, inc.reports, x => x.date, (o, x) => x);
    // kompyuterlar: o'chirish vaqti (pcDel) dan keyin o'zgartirilgani qoladi, ikkalasida bo'lsa keyinroq o'zgartirilgani ustun;
    // muammolar har ikki qurilmadan yig'iladi (u — oxirgi o'zgarish vaqti)
    if (cur.pcs || inc.pcs || cur.pcDel || inc.pcDel) {
      const del = { ...(cur.pcDel || {}) };
      Object.entries(inc.pcDel || {}).forEach(([k, v]) => { if (!(del[k] >= v)) del[k] = v; });
      r.pcDel = del;
      r.pcs = union(cur.pcs, inc.pcs, x => x.id, (o, x) => {
        const n = (x.mt || 0) >= (o.mt || 0) ? x : o;
        return { ...n, issues: union(o.issues, x.issues, i => i.k, (a, b) => ((b.u || 0) >= (a.u || 0) ? b : a)) };
      }).filter(x => (x.mt || 0) > (del[x.id] || 0))
        .sort((a, b) => String(a.id).localeCompare(String(b.id), 'en', { numeric: true }));
    }
    return r;
  }
  const r = { ...inc };
  r.books = union(cur.books, inc.books, b => b.code, (o, x) => x);
  r.loans = union(cur.loans, inc.loans, l => [l.code, l.date, l.t, l.person].join('|'), closed);
  return r;
}
const KEYS = { nb: d => d && Array.isArray(d.laptops), lib: d => d && Array.isArray(d.books) && Array.isArray(d.loans) };

/* ---------- Kunlik zaxira (oxirgi 14 kun, har soatda yangilanadi) ---------- */
let lastSnap = '';
function snapDaily() {
  if (!mem.nb) return;
  const sig = mem.nb.ver + '|' + (mem.lib ? mem.lib.ver : 0), d = new Date().toISOString().slice(0, 10);
  const b = mem.bak ? mem.bak.data : {};
  if (sig === lastSnap && b[d]) return;
  lastSnap = sig; b[d] = { nb: mem.nb.data, lib: mem.lib ? mem.lib.data : null };
  Object.keys(b).sort().slice(0, -14).forEach(k => delete b[k]);
  mem.bak = { ver: (mem.bak ? mem.bak.ver : 0) + 1, data: b }; persist('bak');
}


/* ---------- Ko'chirish: bitta fayl bilan eksport / import (boshqa serverga o'tish uchun) ---------- */
const counts = (nb, lib) => ({ noutbuklar: nb ? (nb.laptops || []).length : 0, berishlar: nb ? (nb.loans || []).length : 0, xodimlar: nb ? (nb.persons || []).length : 0, tamir: nb ? (nb.repairs || []).length : 0, kompyuterlar: nb ? (nb.pcs || []).length : 0, hisobotlar: nb ? (nb.reports || []).length : 0, jurnal: nb ? (nb.hist || []).length : 0, kitoblar: lib ? (lib.books || []).length : 0, kitob_berishlar: lib ? (lib.loans || []).length : 0 });
function exportAll(host) {
  const nb = mem.nb ? mem.nb.data : null, lib = mem.lib ? mem.lib.data : null;
  return { app: 'itlive', format: 1, exported: new Date().toISOString(), from: host || '', counts: counts(nb, lib), nb, lib };
}
// Har qanday zaxirani taniydi: to'liq ko'chirish fayli, faqat noutbuk (S), faqat kutubxona (LIB), kunlik server zaxirasi {nb,lib}
function parseImport(x) {
  if (!x || typeof x !== 'object') return null;
  if (x.app === 'itlive' || ('nb' in x && 'lib' in x)) return { nb: KEYS.nb(x.nb) ? x.nb : null, lib: KEYS.lib(x.lib) ? x.lib : null, photos: x.photos && typeof x.photos === 'object' ? x.photos : null };
  if (KEYS.nb(x)) return { nb: x, lib: null };
  if (KEYS.lib(x)) return { nb: null, lib: x };
  return null;
}
async function importAll(p, who) {
  // tiklashdan oldingi holat kunlik zaxiralar ro'yxatiga "oldin" belgisi bilan saqlanadi — xato bo'lsa qaytarish mumkin
  if (mem.nb || mem.lib) { const b = mem.bak ? mem.bak.data : {}; b[new Date().toISOString().slice(0, 10) + '-oldin'] = { nb: mem.nb ? mem.nb.data : null, lib: mem.lib ? mem.lib.data : null };
    Object.keys(b).sort().slice(0, -20).forEach(k => delete b[k]); mem.bak = { ver: (mem.bak ? mem.bak.ver : 0) + 1, data: b }; await persist('bak'); }
  for (const k of ['nb', 'lib']) if (p[k]) { delete p[k].auth; mem[k] = { ver: (mem[k] ? mem[k].ver : 0) + 1, data: p[k] }; await persist(k); }
  for (const [id, b64] of Object.entries(p.photos || {})) if (PHID.test(id)) await phPut(id, Buffer.from(String(b64), 'base64'));
  pub.key = ''; console.log('Import:', who, JSON.stringify(counts(p.nb, p.lib)));
}

/* Avtomatik import: ./import papkasidagi eng yangi .json zaxira — baza bo'sh bo'lsa (yoki IMPORT_FORCE=1) bir marta kiritiladi */
async function autoImport() {
  const dir = path.join(__dirname, 'import'); let files = [];
  try { files = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort(); } catch (e) { return; }
  if (!files.length) return;
  const f = files[files.length - 1], st = fs.statSync(path.join(dir, f)), sig = f + ':' + st.size;
  if (mem._import && mem._import.data === sig) return;                       // shu fayl allaqachon kiritilgan
  if (mem.nb && process.env.IMPORT_FORCE !== '1') { console.log('Avto-import o\'tkazib yuborildi: bazada ma\'lumot bor (' + f + '). Majburlash: IMPORT_FORCE=1'); return; }
  try { const x = parseImport(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))); if (!x || (!x.nb && !x.lib)) { console.error('Avto-import: ' + f + ' IT Live zaxirasi emas'); return; }
    await importAll(x, 'avto-import'); mem._import = { ver: 1, data: sig }; await persist('_import'); console.log('Avto-import bajarildi: ' + f, JSON.stringify(counts(x.nb, x.lib)));
  } catch (e) { console.error('Avto-import xatosi (' + f + '):', e.message); }
}


/* ---------- Rasmlar: alohida saqlanadi (asosiy ma'lumot sinxronini og'irlashtirmaydi) ---------- */
const PH_DIR = path.join(DATA_DIR, 'photos');
async function phPut(id, buf) {
  if (pool) await pool.query('insert into photos(id,data,ts) values($1,$2,$3) on conflict(id) do nothing', [id, buf, Date.now()]);
  else { fs.mkdirSync(PH_DIR, { recursive: true }); fs.writeFileSync(path.join(PH_DIR, id + '.jpg'), buf); }
}
async function phGet(id) {
  if (pool) { const r = await pool.query('select data from photos where id=$1', [id]); return r.rows[0] ? r.rows[0].data : null; }
  try { return fs.readFileSync(path.join(PH_DIR, id + '.jpg')); } catch (e) { return null; }
}
async function phAll() {
  if (pool) return (await pool.query('select id,data from photos')).rows.map(r => [r.id, r.data]);
  try { return fs.readdirSync(PH_DIR).filter(f => f.endsWith('.jpg')).map(f => [f.slice(0, -4), fs.readFileSync(path.join(PH_DIR, f))]); } catch (e) { return []; }
}
const PHID = /^[a-z0-9]{8,40}$/;

/* ---------- Telegram: kunlik zaxira va eslatmalar ---------- */
const TZ = 5 * 3600e3;                                                  // Toshkent vaqti (UTC+5)
const local = () => { const d = new Date(Date.now() + TZ); return { day: d.toISOString().slice(0, 10), hm: d.toISOString().slice(11, 16), wd: d.getUTCDay() }; };
const prevDay = d => new Date(Date.parse(d + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);
const tgRaw = () => (mem._tg && mem._tg.data) || {};
const tgCfg = () => { const c = { ...tgRaw() }; if (!c.token && process.env.TG_TOKEN) { c.token = process.env.TG_TOKEN.trim(); c.envTok = 1; } if (!c.chat && process.env.TG_CHAT) c.chat = process.env.TG_CHAT.trim(); return c; };
const tgSave = async c => { const keep = { ...c }; delete keep.envTok; if (keep.envTok === undefined && tgCfg().envTok && keep.token === (process.env.TG_TOKEN || '').trim()) delete keep.token; mem._tg = { ver: (mem._tg ? mem._tg.ver : 0) + 1, data: keep }; await persist('_tg'); };
/* Avto-ulash: chat hali tanlanmagan bo'lsa, botga birinchi /start yozgan chat ulanadi va tasdiq xabari yuboriladi */
async function tgLink() {
  const c = tgCfg(); if (!c.token || c.chat) return null;
  const up = await tgCall('getUpdates', { offset: (c.off || 0), limit: 50, timeout: 0 }); let hit = null, off = c.off || 0;
  for (const x of up) { off = Math.max(off, x.update_id + 1); const m = x.message; if (!hit && m && m.chat && /^\/start\b/.test(m.text || '')) hit = m.chat; }
  const raw = { ...tgRaw(), off };
  if (hit) { raw.chat = String(hit.id); raw.chatName = hit.title || [hit.first_name, hit.last_name].filter(Boolean).join(' ') || hit.username || raw.chat; delete raw.err; }
  await tgSave(raw);
  if (hit) { await tgSend('✅ <b>IT Live ulandi!</b>\nBu chatga har kuni to‘liq zaxira (' + (c.btime || '21:00') + ') va kun yakuni eslatmasi (' + (c.rtime || '17:30') + ') keladi.\nSozlash: sayt → Sozlamalar → Telegram.'); console.log('Telegram: chat ulandi', raw.chat); }
  return hit;
}
function tgCall(method, payload, file) {
  const c = tgCfg(); if (!c.token) return Promise.reject(new Error('Bot tokeni kiritilmagan'));
  return new Promise((ok, no) => {
    let body, headers;
    if (file) {
      const b = '----itlive' + crypto.randomBytes(8).toString('hex'), parts = [];
      for (const [k, v] of Object.entries(payload)) parts.push(Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
      parts.push(Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="document"; filename="${file.name}"\r\nContent-Type: application/json\r\n\r\n`), file.buf, Buffer.from(`\r\n--${b}--\r\n`));
      body = Buffer.concat(parts); headers = { 'Content-Type': 'multipart/form-data; boundary=' + b, 'Content-Length': body.length };
    } else { body = Buffer.from(JSON.stringify(payload)); headers = { 'Content-Type': 'application/json', 'Content-Length': body.length }; }
    const base = new URL(process.env.TG_API || 'https://api.telegram.org'), mod = base.protocol === 'http:' ? http : https;   // TG_API — faqat sinov uchun
    const rq = mod.request({ hostname: base.hostname, port: base.port || undefined, path: `/bot${c.token}/${method}`, method: 'POST', headers, timeout: 20000 }, rs => {
      let d = ''; rs.on('data', x => d += x); rs.on('end', () => { try { const j = JSON.parse(d); j.ok ? ok(j.result) : no(new Error(j.description || 'Telegram xatosi')); } catch (e) { no(new Error('Telegram javobi tushunarsiz')); } });
    });
    rq.on('timeout', () => rq.destroy(new Error('Telegram javob bermadi'))); rq.on('error', no); rq.end(body);
  });
}
const tgSend = text => tgCall('sendMessage', { chat_id: tgCfg().chat, text, parse_mode: 'HTML', disable_web_page_preview: true });
const H = s => String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const fdd = d => d ? d.split('-').reverse().join('.') : '';
async function tgBackup(why) {
  const ex = exportAll(process.env.RENDER_EXTERNAL_HOSTNAME || 'server'); ex.photos = Object.fromEntries((await phAll()).map(([k, v]) => [k, v.toString('base64')]));
  const c = ex.counts, d = local().day, buf = Buffer.from(JSON.stringify(ex));
  await tgCall('sendDocument', { chat_id: tgCfg().chat, caption: `🗄 IT Live — to'liq zaxira (${fdd(d)})\n${c.noutbuklar} noutbuk · ${c.berishlar} berish · ${c.xodimlar} xodim · ${c.kitoblar} kitob · ${Object.keys(ex.photos).length} rasm\n${why === 'auto' ? 'Avtomatik kunlik zaxira.' : why === 'late' ? 'Kechagi kunlik zaxira (kechqurun server uxlagan edi).' : 'Qo‘lda yuborildi.'} Tiklash: Sozlamalar → Zaxiradan tiklash` }, { name: `itlive-kochirish-${d}.json`, buf });
}
function remindText() {
  const nb = mem.nb ? mem.nb.data : {}, lib = mem.lib ? mem.lib.data : {}, d = local().day;
  const open = (nb.loans || []).filter(l => !l.back), late = (lib.loans || []).filter(l => !l.bdate && l.due && l.due < d);
  const ms = missOpen();
  if (!open.length && !late.length && !ms.length) return '';
  let t = `🔔 <b>IT Live — kun yakuni (${fdd(d)})</b>\n`;
  if (open.length) { t += `\n💻 <b>Qaytarilmagan noutbuklar: ${open.length} ta</b>\n` + open.slice(0, 40).map(l => `• ${H(l.id)} — ${H(l.person)} (${l.date === d ? 'bugun ' + H(l.t) : fdd(l.date)})`).join('\n') + (open.length > 40 ? `\n… yana ${open.length - 40} ta` : ''); }
  if (late.length) { t += `\n\n📚 <b>Muddati o'tgan kitoblar: ${late.length} ta</b>\n` + late.slice(0, 40).map(l => `• ${H(l.code)} «${H(l.title)}» — ${H(l.person)} (muddat ${fdd(l.due)})`).join('\n') + (late.length > 40 ? `\n… yana ${late.length - 40} ta` : ''); }
  if (ms.length) { t += `\n\n🔌 <b>Aksessuari qaytmagan: ${ms.length} ta</b>\n` + ms.slice(0, 40).map(l => `• ${H(l.id)} — ${H(l.person)}: ${H(l.miss.join(', '))}`).join('\n'); }
  return t;
}
let tgBusy = false;
async function tgTick() {                       // har daqiqada va har so'rovda: vaqti kelgan, bugun yuborilmagan ishni bajaradi (uyqudan keyin ham yetkazadi)
  let c = tgCfg(); if (tgBusy || !c.token) return; tgBusy = true;
  if (pubUrl()) { try { await tgEnsure(); } catch (e) { console.error('Telegram (webhook):', e.message); } }
  if (!c.chat) { if (!hookSig) { try { await tgLink(); } catch (e) { console.error('Telegram (ulash):', e.message); } } tgBusy = false; return; }
  const L = local();
  try {
    const last = c.last || {}; let ch = false;
    if (c.remind !== false && L.hm >= (c.rtime || '17:30') && last.remind !== L.day && dayInfoS(L.day).w) { const t = remindText(); if (t) { await tgSend(t); for (const v of (c.viewers || []).filter(v => v.daily !== false)) await tgTo(v.id, t, KB).catch(e => console.error('Telegram (kuzatuvchi):', e.message)); } last.remind = L.day; ch = true; }
    // zaxira: bugungi vaqti kelgan bo'lsa — bugungisi; kechqurun server uxlab qolib kechagisi yuborilmagan bo'lsa — ertalab uyg'onganda yuboriladi
    if (c.backup !== false) { const due = L.hm >= (c.btime || '21:00') ? L.day : prevDay(L.day); if ((last.backup || '') < due) { await tgBackup(due === L.day ? 'auto' : 'late'); last.backup = due; ch = true; } }
    if (ch) { const raw = { ...tgRaw(), last }; delete raw.err; await tgSave(raw); }
  } catch (e) { const raw = { ...tgRaw(), err: new Date(Date.now() + TZ).toISOString().slice(0, 16).replace('T', ' ') + ' — ' + e.message }; mem._tg = { ver: (mem._tg ? mem._tg.ver : 0) + 1, data: raw }; console.error('Telegram:', e.message); }
  finally { tgBusy = false; }
}
const tgPub = () => { const c = tgCfg(); return { set: !!(c.token && c.chat), hasTok: !!c.token, env: !!c.envTok, token: c.token ? c.token.slice(0, 6) + '…' + c.token.slice(-4) : '', chat: c.chat || '', chatName: c.chatName || '', viewers: (c.viewers || []).map(v => ({ id: v.id, name: v.name, role: v.role, since: v.since, daily: v.daily !== false })), bot: c.botUser || '', hook: !!hookSig, backup: c.backup !== false, remind: c.remind !== false, rtime: c.rtime || '17:30', btime: c.btime || '21:00', last: c.last || {}, err: c.err || '' }; };


/* ======================= TELEGRAM BOT: direktor va admin uchun buyruqlar (webhook) =======================
   Webhook: Telegram har bir xabarni serverga o'zi yuboradi — bepul tarifda uxlab qolgan server ham uyg'onadi.
   Ruxsat: egasi (admin chati) + taklif havolasi orqali qo'shilgan kuzatuvchilar (masalan, direktor). Faqat o'qish. */
const pubUrl = () => (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || tgRaw().url || '').replace(/\/+$/, '');
const tgAuth = id => { const c = tgCfg(); id = String(id); return id === String(c.chat) ? 'owner' : (c.viewers || []).some(v => String(v.id) === id) ? 'viewer' : ''; };
const KB = { keyboard: [[{ text: '📊 Holat' }, { text: '💻 Hozir berilgan' }], [{ text: '⚠️ Qaytmaganlar' }, { text: '🔧 Ta’mir' }], [{ text: '📚 Kutubxona' }, { text: '📅 Bugungi hisobot' }], [{ text: '❓ Yordam' }]], resize_keyboard: true, is_persistent: true };
const tgTo = (chat, text, kb) => tgCall('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true, ...(kb ? { reply_markup: kb } : {}) });
let hookSig = '';
async function tgEnsure(force) {                // webhook va buyruqlar menyusini o'rnatadi (o'zgarganda bir marta)
  const c = tgCfg(), url = pubUrl(); if (!c.token || !url) return false;
  const raw = { ...tgRaw() }; if (!raw.hookSecret) { raw.hookSecret = crypto.randomBytes(16).toString('hex'); await tgSave(raw); }
  const sig = c.token + '|' + url + '|' + raw.hookSecret; if (!force && hookSig === sig) return true;
  await tgCall('setWebhook', { url: url + '/api/tg/hook', secret_token: raw.hookSecret, allowed_updates: ['message'] });
  try { await tgCall('setMyCommands', { commands: [['holat', 'Umumiy holat'], ['berilgan', 'Hozir xonadan berilgan noutbuklar'], ['qaytmagan', 'Qaytarilmagan noutbuk va aksessuarlar'], ['tamir', 'Ta’mirdagi noutbuklar'], ['kutubxona', 'Kutubxona holati'], ['bugun', 'Bugungi hisobot'], ['yordam', 'Buyruqlar ro‘yxati']].map(([command, description]) => ({ command, description })) });
    const me = await tgCall('getMe', {}); if (me && me.username) { const r2 = { ...tgRaw(), botUser: me.username }; await tgSave(r2); } } catch (e) { }
  hookSig = sig; console.log('Telegram: webhook o‘rnatildi →', url + '/api/tg/hook'); return true;
}
/* ---- matnlar ---- */
const D = () => mem.nb ? mem.nb.data : { laptops: [], loans: [] }, LB = () => mem.lib ? mem.lib.data : { books: [], loans: [] };
const pRole = n => { const p = (D().persons || []).find(p => p.name === n); return p && p.role ? p.role : ''; };
const who2 = (n, r) => H(n) + ((r || pRole(n)) ? ' <i>(' + H(r || pRole(n)) + ')</i>' : '');
const hm = ms => { const m = Math.max(0, Math.round(ms / 6e4)); return m >= 60 ? Math.floor(m / 60) + ' soat ' + (m % 60) + ' daq' : m + ' daq'; };
const since = l => { const t = Date.parse(l.date + 'T' + (l.t || '00:00') + ':00+05:00'); return isNaN(t) ? '' : hm(Date.now() - t); };
const inRep = id => (D().repairs || []).some(r => r.id === id && !r.back);
const WDN = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
function dayInfoS(d) { const c = (D().cal) || {}, wd = c.wd || [1, 2, 3, 4, 5, 6], on = c.on || [], hol = c.hol || [];
  if (on.includes(d)) return { w: true, why: 'qo‘lda ish kuni qilingan' }; const h = hol.find(x => x.d === d); if (h) return { w: false, why: h.n || 'bayram' };
  const k = new Date(d + 'T12:00:00Z').getUTCDay(); return wd.includes(k) ? { w: true, why: WDN[k] } : { w: false, why: WDN[k] + ' — dam olish kuni' }; }
const missOpen = () => (D().loans || []).filter(l => (l.miss || []).length && !l.missOk);
function bHolat() {
  const d = D(), L = local(), day = L.day, R = (d.laptops || []).filter(x => x.group === 'room'), out = (d.loans || []).filter(l => !l.back);
  const rep = R.filter(x => inRep(x.id)).length, asg = (d.laptops || []).filter(x => x.group !== 'room' && x.holder), ppl = new Set(asg.map(x => x.holder)).size;
  const gToday = (d.loans || []).filter(l => l.date === day).length, bToday = (d.loans || []).filter(l => l.back && (l.bdate || l.date) === day).length, late = out.filter(l => l.date < day).length;
  const lb = LB(), lo = (lb.loans || []).filter(l => !l.bdate), ll = lo.filter(l => l.due && l.due < day).length, ms = missOpen().length;
  const di = dayInfoS(day);
  return `📊 <b>IT Live — umumiy holat</b>\n<i>${fdd(day)}, ${L.hm}</i> · ${di.w ? '🟢 ish kuni' : '🌙 dam olish kuni (' + H(di.why) + ')'}\n\n💻 <b>Noutbuklar: ${(d.laptops || []).length} ta</b>\n• Xonada: ${R.length - out.length - rep} ta mavjud\n• Hozir berilgan: <b>${out.length}</b> ta${out.length ? ' → /berilgan' : ''}\n• Ta’mirda: ${rep} ta\n• Xodimlarga biriktirilgan: ${asg.length} ta (${ppl} xodim)\n\n📅 <b>Bugun:</b> berildi ${gToday} · qaytdi ${bToday}\n` +
    (late || ms ? `\n⚠️ <b>Diqqat:</b>${late ? `\n• Oldingi kunlardan qaytmagan: <b>${late}</b> ta` : ''}${ms ? `\n• Aksessuari qaytmagan: <b>${ms}</b> ta` : ''} → /qaytmagan\n` : '\n✅ Muammo yo‘q\n') +
    `\n📚 <b>Kutubxona:</b> ${(lb.books || []).length} kitob · o‘quvchida ${lo.length}${ll ? ` · muddati o‘tgan <b>${ll}</b>` : ''}`;
}
function bOut() { const out = (D().loans || []).filter(l => !l.back).sort((a, b) => (a.date + a.t).localeCompare(b.date + b.t)), day = local().day;
  if (!out.length) return '✅ Hozir xonadan berilgan noutbuk yo‘q — hammasi joyida.';
  return `💻 <b>Hozir berilgan: ${out.length} ta</b>\n\n` + out.slice(0, 60).map(l => `• <b>${H(l.id)}</b> — ${who2(l.person, l.role)}\n   ${l.date === day ? 'bugun ' + H(l.t) : fdd(l.date) + ' ' + H(l.t)} dan · ${since(l)}${l.purpose ? ' · ' + H(l.purpose) : ''}`).join('\n'); }
function bLate() { const day = local().day, late = (D().loans || []).filter(l => !l.back && l.date < day), ms = missOpen();
  if (!late.length && !ms.length) return '✅ Qaytarilmagan noutbuk va yo‘qolgan aksessuar yo‘q.';
  let t = '⚠️ <b>Nazorat talab qiladi</b>\n';
  if (late.length) t += `\n💻 <b>Oldingi kunlardan qaytmagan: ${late.length} ta</b>\n` + late.map(l => `• <b>${H(l.id)}</b> — ${who2(l.person, l.role)} · ${fdd(l.date)} dan`).join('\n');
  if (ms.length) t += `\n\n🔌 <b>Aksessuari qaytmagan: ${ms.length} ta</b>\n` + ms.map(l => `• <b>${H(l.id)}</b> — ${who2(l.person, l.role)}: ${H(l.miss.join(', '))} (${fdd(l.bdate || l.date)})`).join('\n');
  return t; }
function bRep() { const R = (D().repairs || []).filter(r => !r.back); if (!R.length) return '✅ Ta’mirda noutbuk yo‘q.';
  return `🔧 <b>Ta’mirda: ${R.length} ta</b>\n\n` + R.map(r => `• <b>${H(r.id)}</b> — ${H(r.issue)}\n   ${fdd(r.sent)} dan`).join('\n'); }
function bLib() { const lb = LB(), day = local().day, lo = (lb.loans || []).filter(l => !l.bdate), late = lo.filter(l => l.due && l.due < day);
  let t = `📚 <b>Kutubxona</b>\n\n• Kitoblar: ${(lb.books || []).length} ta\n• Javonda: ${(lb.books || []).length - lo.length} ta\n• O‘quvchilarda: ${lo.length} ta\n• Bugun berildi: ${(lb.loans || []).filter(l => l.date === day).length} · qaytdi: ${(lb.loans || []).filter(l => l.bdate === day).length}`;
  if (late.length) t += `\n\n⏰ <b>Muddati o‘tgan: ${late.length} ta</b>\n` + late.slice(0, 40).map(l => `• ${H(l.code)} «${H(l.title)}» — ${H(l.person)} (muddat ${fdd(l.due)})`).join('\n');
  return t; }
function bToday() { const d = D(), day = local().day, E = [];
  (d.loans || []).forEach(l => { if (l.date === day) E.push([l.t, '⬆️', l, '']); if (l.back && (l.bdate || l.date) === day) E.push([l.back, '⬇️', l, (l.miss || []).length ? ' ⚠️ ' + l.miss.join(', ') + ' yo‘q' : '']); });
  E.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  if (!E.length) return `📅 <b>${fdd(day)}</b>\nBugun hali harakat bo‘lmadi.`;
  return `📅 <b>Bugungi hisobot — ${fdd(day)}</b>\nBerildi: ${E.filter(e => e[1] === '⬆️').length} · Qaytdi: ${E.filter(e => e[1] === '⬇️').length}\n\n` + E.slice(-60).map(e => `${H(e[0])} ${e[1]} <b>${H(e[2].id)}</b> — ${who2(e[2].person, e[2].role)}${H(e[3])}`).join('\n'); }
function bNP(n) { const id = 'NP ' + String(n).padStart(2, '0'), d = D(), x = (d.laptops || []).find(l => l.id === id); if (!x) return `❓ ${id} topilmadi.`;
  const o = (d.loans || []).find(l => l.id === id && !l.back), H5 = (d.loans || []).filter(l => l.id === id).slice(-5).reverse();
  const where = x.group === 'room' ? (o ? `🟡 Berilgan: ${who2(o.person, o.role)}, ${o.date === local().day ? 'bugun ' + H(o.t) : fdd(o.date)} dan` : inRep(id) ? '🔧 Ta’mirda' : '🟢 Xonada') : (x.holder ? `👤 Biriktirilgan: ${who2(x.holder)}` : '⚪ Hech kimga biriktirilmagan');
  return `💻 <b>${id}</b>\n${H(x.model || 'Model kiritilmagan')}${x.sn ? ' · S/N ' + H(x.sn) : ''}\nHolati: ${H(x.cond || '—')}\n${where}` + (H5.length ? `\n\n<b>So‘nggi harakatlar:</b>\n` + H5.map(l => `• ${fdd(l.date)} ${H(l.t)}→${H(l.back || '—')} ${who2(l.person, l.role)}`).join('\n') : ''); }
function bBook(n) { const code = 'K' + String(n).padStart(3, '0'), lb = LB(), b = (lb.books || []).find(k => k.code === code); if (!b) return `❓ ${code} topilmadi.`;
  const o = (lb.loans || []).find(l => l.code === code && !l.bdate);
  return `📖 <b>${code}</b> — «${H(b.title)}»\n${H(b.author || '')}\n${o ? `🟡 O‘quvchida: ${H(o.person)}, ${fdd(o.date)} dan${o.due ? ' · muddat ' + fdd(o.due) : ''}` : '🟢 Javonda'}`; }
function bPerson(q) { const d = D(), lq = q.toLowerCase(), P = (d.persons || []).filter(p => p.name.toLowerCase().includes(lq)).slice(0, 5);
  if (!P.length) return null;
  return P.map(p => { const a = (d.laptops || []).filter(x => x.holder === p.name && x.group !== 'room').map(x => x.id), o = (d.loans || []).filter(l => !l.back && l.person === p.name);
    return `👤 <b>${H(p.name)}</b>${p.role ? ' — ' + H(p.role) : ''}${p.dept ? '\n' + H(p.dept) : ''}\nBiriktirilgan: ${a.length ? a.join(', ') : '—'}\nHozir xonadan olgan: ${o.length ? o.map(l => l.id + ' (' + (l.date === local().day ? 'bugun ' + l.t : fdd(l.date)) + ')').join(', ') : '—'}`; }).join('\n\n'); }
const HELP = `🤖 <b>IT Live boti</b> — noutbuk va kutubxona nazorati\n\n/holat — umumiy holat\n/berilgan — hozir xonadan berilganlar\n/qaytmagan — qaytmagan noutbuk va aksessuarlar\n/tamir — ta’mirdagilar\n/kutubxona — kitoblar holati\n/bugun — bugungi hisobot\n\n🔎 Qidirish: noutbuk raqami (<code>NP 05</code> yoki <code>5</code>), kitob kodi (<code>K004</code>) yoki xodim ismi (<code>Pardayev</code>).`;
async function tgHandle(m) {
  const chat = m.chat && m.chat.id; if (!chat) return; const text = String(m.text || '').trim(), c = tgCfg();
  const st = /^\/start(?:@\w+)?\s*(\S*)/i.exec(text);
  if (st) {
    const code = st[1]; const raw = { ...tgRaw() }, inv = (raw.invites || {})[code];
    if (code && inv && inv.exp > Date.now() && !tgAuth(chat)) {
      const name = m.chat.title || [m.chat.first_name, m.chat.last_name].filter(Boolean).join(' ') || m.chat.username || String(chat);
      raw.viewers = [...(raw.viewers || []).filter(v => String(v.id) !== String(chat)), { id: String(chat), name, role: inv.role || 'Kuzatuvchi', since: local().day, daily: true }];
      delete raw.invites[code]; await tgSave(raw);
      await tgTo(chat, `✅ <b>Xush kelibsiz, ${H(name)}!</b>\nSiz IT Live botiga <b>${H(inv.role || 'kuzatuvchi')}</b> sifatida ulandingiz. Har kuni kun yakuni hisoboti keladi, istalgan vaqtda pastdagi tugmalar orqali holatni ko‘rasiz.`, KB);
      if (c.chat) await tgTo(c.chat, `👤 ${H(name)} botga <b>${H(inv.role || 'kuzatuvchi')}</b> sifatida ulandi.`).catch(() => {});
      return tgTo(chat, bHolat(), KB);
    }
    if (!c.chat) { raw.chat = String(chat); raw.chatName = m.chat.title || [m.chat.first_name, m.chat.last_name].filter(Boolean).join(' ') || String(chat); await tgSave(raw); console.log('Telegram: chat ulandi', chat);
      return tgTo(chat, '✅ <b>IT Live ulandi!</b> Siz — administrator. Bu chatga kunlik to‘liq zaxira va kun yakuni eslatmasi keladi.\n\n' + HELP, KB); }
    if (tgAuth(chat)) return tgTo(chat, HELP, KB);
    return tgTo(chat, code ? '⛔ Taklif havolasi eskirgan yoki ishlatilgan. Administratordan yangisini so‘rang.' : '⛔ Bu bot yopiq. Ulanish uchun administrator bergan taklif havolasini oching.');
  }
  if (!tgAuth(chat)) return tgTo(chat, '⛔ Ruxsat yo‘q. Administrator bergan taklif havolasi orqali ulaning.');
  const t = text.replace(/^\//, '').replace(/@\w+$/, '').toLowerCase(), has = (...k) => k.some(x => t === x || t.includes(x));
  let out;
  if (has('holat', '📊')) out = bHolat();
  else if (has('berilgan', '💻')) out = bOut();
  else if (has('qaytmagan', '⚠')) out = bLate();
  else if (has('tamir', 'ta’mir', "ta'mir", '🔧')) out = bRep();
  else if (has('kutubxona', '📚')) out = bLib();
  else if (has('bugun', 'hisobot', '📅')) out = bToday();
  else if (has('yordam', 'help', '❓', 'menu')) out = HELP;
  else { let mm;
    if ((mm = /^(?:np)?\s*-?\s*(\d{1,3})$/i.exec(t))) out = bNP(+mm[1]);
    else if ((mm = /^(?:kt|k)\s*-?\s*(\d{1,4})$/i.exec(t))) out = bBook(+mm[1]);
    else if (t.length >= 3) out = bPerson(text) || `🔎 “${H(text)}” bo‘yicha hech narsa topilmadi.\n\n` + HELP;
    else out = HELP; }
  return tgTo(chat, out, KB);
}

/* ---------- Uyg'oq ushlash: Render bepul tarifida, pulsiz ----------
   Render bepul serveri 15 daqiqa kiruvchi so'rov bo'lmasa uxlaydi, keyingi kirishda 30–50 soniya uyg'onadi (502 xatosi shundan).
   Ish vaqtida server har 9 daqiqada o'zining tashqi manziliga (/healthz) so'rov yuboradi: so'rov Render orqali qaytib keladi
   va kiruvchi trafik hisoblanadi, server uxlamaydi. Kechasi va dam olish kunlari (kalendar bo'yicha) ping yo'q — server uxlaydi,
   bepul 750 soat/oy limiti tejaladi (~12,5 soat × 26 ish kuni ≈ 330 soat). Ertalab birinchi uyg'otishni GitHub Actions qiladi.
   Ish vaqti: 08:00–20:00 (Toshkent). Server 08:00 da allaqachon tayyor turishi uchun ping AWAKE_FROM dan 30 daqiqa oldin boshlanadi;
   oxirgi ping 20:00 gacha, Render undan keyin yana ~15 daqiqa kutib uxlaydi.
   Sozlash (ixtiyoriy): AWAKE_FROM=08:00, AWAKE_TO=20:00 (Toshkent vaqti), o'chirish: KEEP_AWAKE=0 */
const AWAKE_FROM = /^\d\d:\d\d$/.test(process.env.AWAKE_FROM || '') ? process.env.AWAKE_FROM : '08:00';
const AWAKE_TO = /^\d\d:\d\d$/.test(process.env.AWAKE_TO || '') ? process.env.AWAKE_TO : '20:00';
const hmShift = (hm, m) => { const [h, mm] = hm.split(':').map(Number), t = Math.max(0, h * 60 + mm + m); return String(t / 60 | 0).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
const AWAKE_START = hmShift(AWAKE_FROM, -30);   // 08:00 → 07:30 dan ping
const awakeNow = () => { const L = local(); return L.hm >= AWAKE_START && L.hm < AWAKE_TO && dayInfoS(L.day).w; };
function keepAwake() {
  const base = (process.env.RENDER_EXTERNAL_URL || process.env.KEEP_AWAKE_URL || '').replace(/\/+$/, '');
  if (!/^https?:\/\//.test(base) || process.env.KEEP_AWAKE === '0') return;          // kompyuterda (lokal) ishlamaydi
  const mod = base.startsWith('https:') ? https : http;
  const ping = () => {
    if (!awakeNow()) return;
    const rq = mod.get(base + '/healthz', { timeout: 20000, headers: { 'User-Agent': 'itlive-keepawake' } }, rs => rs.resume());
    rq.on('timeout', () => rq.destroy(new Error('javob kelmadi'))); rq.on('error', e => console.error('Uyg‘oq ushlash:', e.message));
  };
  setInterval(ping, 9 * 60e3); setTimeout(ping, 30e3);
  console.log(`Uyg‘oq ushlash: ish kunlari ${AWAKE_FROM}–${AWAKE_TO} (Toshkent; ping ${AWAKE_START} dan), har 9 daqiqada → ${base}/healthz`);
}

/* ---------- Ochiq katalog (loginsiz). O'quvchi ismlari HECH QACHON chiqmaydi ---------- */
let pub = { key: '', t: 0, body: '' };
const pubHits = new Map(); setInterval(() => pubHits.clear(), 60000).unref();
function pubBooks() {
  const L = mem.lib ? mem.lib.data : { books: [], loans: [] };
  const key = (mem.lib ? mem.lib.ver : 0) + '|' + (process.env.LIB_NAME || '');
  if (pub.key === key && Date.now() - pub.t < 15000) return pub.body;
  const open = new Map(); (L.loans || []).forEach(l => { if (!l.bdate) open.set(l.code, l); });
  const books = (L.books || []).map(b => { const o = open.get(b.code); return { c: b.code, t: b.title || '', a: b.author || '', cat: b.cat || '', y: b.year || '', l: b.lang || '', s: b.shelf || '', d: b.desc || '', n: b.note || '', added: b.added || '', st: o ? 'out' : 'free', since: o ? o.date || '' : '', due: o && o.due ? o.due : '' }; });
  const out = books.filter(b => b.st === 'out').length;
  pub = { key, t: Date.now(), body: JSON.stringify({ name: process.env.LIB_NAME || 'IT Live Kutubxonasi', total: books.length, free: books.length - out, out, cats: [...new Set(books.map(b => b.cat).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'uz')), books }) };
  return pub.body;
}

/* ---------- Statik fayllar: fayl `public` ichiga ham, repo ildiziga ham tushsa — yangisi (build raqami kattasi) tanlanadi ---------- */
const ROOT_OK = new Set(['index.html', 'kitoblar.html', 'sw.js', 'manifest.webmanifest', 'kitoblar.webmanifest']);
const isFile = f => { try { return fs.statSync(f).isFile(); } catch (e) { return false; } };
const buildOf = f => { try { const m = /build:(\d+)/.exec(fs.readFileSync(f, 'utf8').slice(0, 400)); return m ? +m[1] : 0; } catch (e) { return -1; } };
const resolved = new Map();
function resolveStatic(rel) {
  if (resolved.has(rel)) return resolved.get(rel);
  const name = rel.replace(/^\//, ''), c = [], a = path.normalize(path.join(PUB, rel));
  if (a.startsWith(PUB + path.sep) && isFile(a)) c.push(a);
  if (ROOT_OK.has(name) && isFile(path.join(__dirname, name))) c.push(path.join(__dirname, name));
  let r = c[0] || null;
  if (c.length === 2 && /\.(html|js)$/.test(name) && buildOf(c[1]) > buildOf(c[0])) r = c[1];
  resolved.set(rel, r); return r;
}

/* ---------- HTTP ---------- */
const send = (res, code, obj, hdr) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...hdr }); res.end(JSON.stringify(obj)); };
const body = (req, max = 8e6) => new Promise((ok, no) => { let n = 0, c = []; req.on('data', d => { n += d.length; if (n > max) { no(new Error('big')); req.destroy(); } else c.push(d); }); req.on('end', () => { try { ok(JSON.parse(Buffer.concat(c).toString() || '{}')); } catch (e) { no(e); } }); });

async function api(req, res, url) {
  const ip = String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() || req.socket.remoteAddress || '';
  const secure = (req.headers['x-forwarded-proto'] || '') === 'https';
  const p = url.pathname;
  if (p === '/api/public/books' && req.method === 'GET') {
    const n = (pubHits.get(ip) || 0) + 1; pubHits.set(ip, n);
    if (n > 120) return send(res, 429, { error: 'Juda ko‘p so‘rov' });
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=15' }); return res.end(pubBooks());
  }
  if (p === '/api/login' && req.method === 'POST') {
    const left = lockLeft(ip);
    if (left) return send(res, 429, { error: 'Ko‘p noto‘g‘ri urinish. ' + human(left) + ' kuting', wait: Math.ceil(left / 1e3) });
    const b = await body(req), a = mem.auth.data;
    if (globalFails() > 50) await wait(2000);
    if (String(b.u || '').trim() === a.u && okPw(a, String(b.p || ''))) { fails.delete(ip); return send(res, 200, { ok: 1, u: a.u, t: Date.now() }, { 'Set-Cookie': mkCookie(a.u, secure) }); }
    fail(ip); await wait(600);
    const now = lockLeft(ip);
    if (now) { console.warn('Login bloklandi:', ip, human(now)); return send(res, 429, { error: 'Ko‘p noto‘g‘ri urinish. ' + human(now) + ' kuting', wait: Math.ceil(now / 1e3) }); }
    return send(res, 401, { error: 'Login yoki parol noto‘g‘ri' });
  }
  if (p === '/api/logout' && req.method === 'POST') return send(res, 200, { ok: 1 }, { 'Set-Cookie': 'sid=; HttpOnly; Path=/; Max-Age=0' });
  if (p === '/api/tg/hook' && req.method === 'POST') {           // Telegram'dan keladi (sessiyasiz, maxfiy sarlavha bilan)
    const c = tgCfg(); if (!c.hookSecret || req.headers['x-telegram-bot-api-secret-token'] !== c.hookSecret) return send(res, 403, { error: 'no' });
    const b = await body(req).catch(() => ({})); send(res, 200, { ok: 1 });
    if (b && b.message) tgHandle(b.message).catch(e => console.error('Telegram bot:', e.message)); return;
  }
  const u = who(req);
  if (u && !tgRaw().url && /^https$/.test(req.headers['x-forwarded-proto'] || '') && req.headers.host && !/localhost|127\./.test(req.headers.host)) { const r0 = { ...tgRaw(), url: 'https://' + req.headers.host }; tgSave(r0).then(() => tgEnsure().catch(e => console.error('Telegram:', e.message))); }
  if (p === '/api/me') return u ? send(res, 200, { u, t: Date.now() }) : send(res, 401, { error: 'login' });
  if (!u) return send(res, 401, { error: 'login' });
  if (p === '/api/password' && req.method === 'POST') {
    const b = await body(req), a = mem.auth.data;
    if (!okPw(a, String(b.cur || ''))) return send(res, 403, { error: 'Joriy parol noto‘g‘ri' });
    const nu = String(b.u || '').trim(), np = String(b.p || '');
    if (nu.length < 3) return send(res, 400, { error: 'Login kamida 3 belgi' });
    if (np && np.length < 6) return send(res, 400, { error: 'Parol kamida 6 belgi' });
    mem.auth = { ver: mem.auth.ver + 1, data: np ? mkAuth(nu, np) : { ...a, u: nu } }; await persist('auth');
    return send(res, 200, { ok: 1 }, { 'Set-Cookie': mkCookie(nu, secure) });
  }
  if (p === '/api/tg' && req.method === 'GET') return send(res, 200, tgPub());
  if (p === '/api/tg' && req.method === 'POST') {
    const b = await body(req), c = { ...tgRaw() };
    if (typeof b.token === 'string' && b.token.trim()) { if (!/^\d{5,}:[\w-]{20,}$/.test(b.token.trim())) return send(res, 400, { error: 'Token noto‘g‘ri ko‘rinishda (masalan: 123456:ABC-...)' }); c.token = b.token.trim(); }
    if (b.clear) { const k0 = b.clear === 'all' ? {} : { ...tgRaw() }; delete k0.chat; delete k0.chatName; delete k0.last; delete k0.err; await tgSave(k0); return send(res, 200, tgPub()); }
    if (b.chat !== undefined) c.chat = String(b.chat).trim();
    for (const k of ['backup', 'remind']) if (b[k] !== undefined) c[k] = !!b[k];
    for (const k of ['rtime', 'btime']) if (/^\d\d:\d\d$/.test(b[k] || '')) c[k] = b[k];
    if (b.chat !== undefined && c.chat !== tgRaw().chat) delete c.chatName;
    await tgSave(c); try { await tgEnsure(true); } catch (e) { }
    return send(res, 200, tgPub());
  }
  if (p === '/api/tg/invite' && req.method === 'POST') {
    const b = await body(req), raw = { ...tgRaw() }, code = crypto.randomBytes(9).toString('base64url'); raw.invites = Object.fromEntries(Object.entries(raw.invites || {}).filter(([, v]) => v.exp > Date.now()));
    raw.invites[code] = { exp: Date.now() + 7 * 864e5, role: String(b.role || 'Direktor').slice(0, 40) }; await tgSave(raw);
    try { await tgEnsure(); } catch (e) {}
    const bu = tgRaw().botUser; return send(res, 200, { code, link: bu ? `https://t.me/${bu}?start=${code}` : '', bot: bu || '', exp: raw.invites[code].exp });
  }
  if (p === '/api/tg/viewer' && req.method === 'POST') {
    const b = await body(req), raw = { ...tgRaw() }; raw.viewers = (raw.viewers || []).map(v => String(v.id) === String(b.id) ? { ...v, daily: b.daily === undefined ? v.daily : !!b.daily } : v).filter(v => !(b.del && String(v.id) === String(b.id)));
    await tgSave(raw); return send(res, 200, tgPub());
  }
  if (p === '/api/tg/link' && req.method === 'POST') {
    try { const h = await tgLink(); return send(res, 200, { linked: !!h, ...tgPub() }); } catch (e) { return send(res, 400, { error: e.message }); }
  }
  if (p === '/api/tg/find' && req.method === 'POST') {
    try { const up = await tgCall('getUpdates', { limit: 50 }); const seen = new Map();
      for (const x of up) { const m = x.message || x.channel_post || x.my_chat_member; const ch = m && m.chat; if (ch) seen.set(ch.id, { id: String(ch.id), name: ch.title || [ch.first_name, ch.last_name].filter(Boolean).join(' ') || ch.username || String(ch.id), type: ch.type }); }
      return send(res, 200, { chats: [...seen.values()] }); } catch (e) { return send(res, 400, { error: e.message }); }
  }
  if (p === '/api/tg/test' && req.method === 'POST') {
    const b = await body(req);
    try { if (b.what === 'backup') await tgBackup('manual'); else if (b.what === 'remind') await tgSend(remindText() || '✅ IT Live: hozir qaytarilmagan noutbuk va muddati o‘tgan kitob yo‘q.'); else await tgSend('✅ <b>IT Live</b> ulanishi ishlayapti. Bu chatga kunlik zaxira va eslatmalar keladi.'); return send(res, 200, { ok: 1 }); }
    catch (e) { return send(res, 400, { error: e.message }); }
  }
  if (p === '/api/photo' && req.method === 'POST') {
    const b = await body(req, 4e6), m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.data || ''));
    if (!m) return send(res, 400, { error: 'Rasm JPEG bo‘lishi kerak' });
    const buf = Buffer.from(m[1], 'base64'); if (buf.length > 2.5e6) return send(res, 413, { error: 'Rasm juda katta' });
    const id = crypto.randomBytes(10).toString('hex'); await phPut(id, buf); return send(res, 200, { id });
  }
  if (p.startsWith('/api/photo/') && req.method === 'GET') {
    const id = p.slice(11); if (!PHID.test(id)) return send(res, 404, { error: 'yo‘q' });
    const buf = await phGet(id); if (!buf) return send(res, 404, { error: 'yo‘q' });
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': buf.length, 'Cache-Control': 'private, max-age=31536000, immutable' }); return res.end(buf);
  }
  if (p === '/api/export' && req.method === 'GET') {
    const d = new Date().toISOString().slice(0, 10);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="itlive-kochirish-${d}.json"`, 'Cache-Control': 'no-store' });
    const ex = exportAll(req.headers.host); ex.photos = Object.fromEntries((await phAll()).map(([k, v]) => [k, v.toString('base64')]));
    return res.end(JSON.stringify(ex));
  }
  if (p === '/api/import' && req.method === 'POST') {
    const b = await body(req, 40e6), x = parseImport(b && b.file);
    if (!x || (!x.nb && !x.lib)) return send(res, 400, { error: 'Fayl IT Live zaxirasi emas yoki buzilgan' });
    if (b.only === 'nb') x.lib = null; if (b.only === 'lib') { x.nb = null; x.photos = null; }
    await importAll(x, u);
    return send(res, 200, { ok: 1, counts: counts(x.nb, x.lib), nb: mem.nb ? mem.nb.ver : 0, lib: mem.lib ? mem.lib.ver : 0 });
  }
  if (p === '/api/backups') return send(res, 200, { days: Object.keys(mem.bak ? mem.bak.data : {}).sort() });
  if (p === '/api/backup') {
    const d = url.searchParams.get('d'), k = url.searchParams.get('k'), x = mem.bak && mem.bak.data[d];
    if (!x || !['nb', 'lib'].includes(k) || !x[k]) return send(res, 404, { error: 'topilmadi' });
    res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="${k === 'nb' ? 'noutbuk' : 'kutubxona'}-zaxira-${d}.json"`, 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(x[k]));
  }
  const m = /^\/api\/data\/(nb|lib)$/.exec(p);
  if (m) {
    const key = m[1], cur = mem[key];
    if (req.method === 'GET') {
      const since = +url.searchParams.get('since');
      if (!cur) return send(res, 200, { ver: 0, data: null, t: Date.now() });
      return send(res, 200, since === cur.ver ? { ver: cur.ver, same: 1, t: Date.now() } : { ver: cur.ver, data: cur.data, t: Date.now() });
    }
    if (req.method === 'PUT') {
      const b = await body(req); if (!KEYS[key](b.data)) return send(res, 400, { error: 'Noto‘g‘ri ma’lumot' });
      delete b.data.auth;
      const merged = cur && +b.base !== cur.ver ? merge(key, cur.data, b.data) : b.data;
      mem[key] = { ver: (cur ? cur.ver : 0) + 1, data: merged }; await persist(key);
      return send(res, 200, { ver: mem[key].ver, data: merged, merged: !!(cur && +b.base !== cur.ver), t: Date.now() });
    }
  }
  send(res, 404, { error: 'topilmadi' });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if ((req.headers['x-forwarded-proto'] || '') === 'https') res.setHeader('Strict-Transport-Security', 'max-age=15552000');
    if (url.pathname === '/healthz') {
      if (!url.searchParams.has('deep')) { res.writeHead(200); return res.end('ok'); }   // uyg'oq ushlash ping'i — tez javob
      // Nazorat uchun chuqur tekshiruv: baza javob beryaptimi, saqlanmay qolgan yozuv bormi (maxfiy ma'lumot qaytarilmaydi)
      let dbOk = true;
      if (pool) { try { await Promise.race([pool.query('select 1'), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 8000))]); } catch (e) { dbOk = false; console.error('Nazorat: baza javob bermadi:', e.message); } }
      const h = { ok: dbOk && retry.size === 0, baza: pool ? 'postgres' : 'fayl', bazaOk: dbOk, kutilayotganYozuv: retry.size, malumot: Object.keys(mem).length, ishlayapti: Math.round(process.uptime()) };
      res.writeHead(h.ok ? 200 : 503, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(JSON.stringify(h));
    }
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    const rel = url.pathname === '/' ? '/index.html' : url.pathname === '/kitoblar' ? '/kitoblar.html' : decodeURIComponent(url.pathname);
    const f = resolveStatic(rel);
    if (!f) { res.writeHead(404); return res.end('Topilmadi'); }
    const ext = path.extname(f);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' || f.endsWith('sw.js') ? 'no-cache' : 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'Permissions-Policy': 'camera=(self)' });
    fs.createReadStream(f).pipe(res);
  } catch (e) { console.error(e.message); if (!res.headersSent) send(res, 500, { error: 'Server xatosi' }); }
});
const cli = process.argv[2];
if (cli === '--import' || cli === '--export' || cli === '--verify') {
  storeInit().then(async () => {
    const f = process.argv[3]; if (!f) throw new Error('Fayl nomini kiriting: node server.js ' + cli + ' zaxira.json');
    if (cli === '--export') { const ex = exportAll('cli'); ex.photos = Object.fromEntries((await phAll()).map(([k, v]) => [k, v.toString('base64')])); fs.writeFileSync(f, JSON.stringify(ex)); console.log('Eksport tayyor:', f, JSON.stringify(exportAll().counts)); }
    else if (cli === '--verify') { const x = parseImport(JSON.parse(fs.readFileSync(f, 'utf8'))); if (!x) throw new Error('Fayl IT Live zaxirasi emas');
      const want = counts(x.nb, x.lib), have = counts(mem.nb && x.nb ? mem.nb.data : null, mem.lib && x.lib ? mem.lib.data : null); let ok = true;
      console.log('Tekshiruv (fayl → baza):'); for (const k of Object.keys(want)) { const m = want[k] === have[k]; ok = ok && m; console.log((m ? '  ✔ ' : '  ✘ ') + k.padEnd(16) + String(want[k]).padStart(6) + ' → ' + have[k]); }
      console.log(ok ? 'NATIJA: HAMMASI MOS — ma\'lumot aniq kiritilgan' : 'NATIJA: MOS EMAS — import qaytadan bajarilsin'); process.exit(ok ? 0 : 2); }
    else { const x = parseImport(JSON.parse(fs.readFileSync(f, 'utf8'))); if (!x || (!x.nb && !x.lib)) throw new Error('Fayl IT Live zaxirasi emas');
      await importAll(x, 'cli'); await chain; console.log('Import tugadi:', JSON.stringify(counts(x.nb, x.lib))); }
    process.exit(0);
  }).catch(e => { console.error('Xato:', e.message); process.exit(1); });
} else
storeInit().then(autoImport).then(() => { authInit(); setTimeout(snapDaily, 5000); setInterval(snapDaily, 3600e3); setTimeout(tgTick, 8000); setInterval(tgTick, 60e3); keepAwake(); server.listen(PORT, () => console.log('IT Live: http://localhost:' + PORT)); }).catch(e => { console.error('Boshlanmadi:', e); process.exit(1); });
