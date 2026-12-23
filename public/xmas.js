/* IT Live — Yangi yil bezagi. 1-dekabrdan 14-yanvargacha o'zi yonadi, keyin o'zi o'chadi.
   Qor: yengil canvas (faqat kartochkalar ortida), yashirin tabda to'xtaydi, "kamroq harakat" sozlamasini hurmat qiladi, tugma bilan o'chiriladi.
   Tugmalar ustida uyilgan qor qalpoqchalari — faqat CSS fon rasmi: bosish, matn va o'lchamlarga tegmaydi, chop etishda ko'rinmaydi.
   Sinash uchun: ?xmas=1 (majburan yoqish) yoki ?xmas=0 (o'chirish). */
(function () {
  var q = location.search, d = new Date(), m = d.getMonth(), dd = d.getDate();
  var on = /xmas=1/.test(q) || (!/xmas=0/.test(q) && (m === 11 || (m === 0 && dd <= 14)));
  if (!on) return;
  var RED = '#F80000', reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var store = { get: function (k) { try { return localStorage.getItem(k) } catch (e) { return null } }, set: function (k, v) { try { localStorage.setItem(k, v) } catch (e) {} } };
  var root = document.documentElement; root.classList.add('xmas');
  if (store.get('itl-snow') === '0') root.classList.add('xnosnow');

  var css = '' +
    '.garland{position:fixed;left:0;right:0;top:0;height:30px;z-index:102;pointer-events:none;overflow:hidden}' +
    '.garland svg{position:absolute;left:0;top:0;width:100%;height:30px}' +
    '.garland i{position:absolute;top:0;width:9px;height:14px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;transform-origin:50% -4px;animation:gl 3.8s ease-in-out infinite}' +
    '.garland i:before{content:"";position:absolute;left:2px;top:-3px;width:5px;height:4px;border-radius:1px;background:#3a3a3a}' +
    '@keyframes gl{0%,100%{opacity:1;filter:brightness(1.1)}50%{opacity:.62;filter:brightness(.86)}}' +
    '.xhat{position:absolute;pointer-events:none;width:32px;height:28px;transform:rotate(-18deg);filter:drop-shadow(0 2px 2px rgba(0,0,0,.25))}' +
    '#snow{z-index:-1!important}html.xmas body{background:transparent!important}' +
    'html.xmas{background:radial-gradient(1100px 520px at 50% -160px,rgba(110,150,215,.13),transparent 70%) fixed,var(--bg)}' +
    'html.xmas header.side{padding-top:30px}html.xmas main{margin-top:12px}html.xmas #gate{padding-top:40px}html.xmas .tb{padding-top:calc(24px + env(safe-area-inset-top,0px))}html.xmas .tools{top:calc(81px + env(safe-area-inset-top,0px))}' +
    '.sfb .xtgl{flex:none;width:38px;padding:0}.sfb .xtgl span{display:none}' +
    '.xcard{position:relative;overflow:hidden;border-radius:16px;padding:18px 20px;margin-bottom:16px;color:#fff;background:radial-gradient(420px 160px at 100% 0,rgba(248,0,0,.55),transparent 70%),linear-gradient(135deg,#1b1b1f,#0c0c0e);box-shadow:0 10px 28px -12px rgba(0,0,0,.5);display:flex;align-items:center;gap:16px}' +
    '.xcard b{display:block;font-size:18px;letter-spacing:-.01em}.xcard p{margin:2px 0 0;color:rgba(255,255,255,.72);font-size:13.5px}' +
    '.xcard .xc{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}.xcard .xc span{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:6px 10px;font:600 12px/1.2 ui-monospace,Menlo,monospace;text-align:center;min-width:54px}.xcard .xc span em{display:block;font-style:normal;font-size:18px;color:#fff}' +
    '.xcard svg.tree{flex:none;width:64px;height:76px}.xcard:after{content:"";position:absolute;inset:0;background-image:radial-gradient(circle,rgba(255,255,255,.55) 1px,transparent 1.6px);background-size:26px 26px;opacity:.25;pointer-events:none}' +
    '.xtgl{display:inline-flex;align-items:center;justify-content:center}.xtgl.off{opacity:.45}' +
    '@media print{.garland,#snow,.xhat,.xcard{display:none!important}}' +
    '@media(max-width:880px){.garland{top:env(safe-area-inset-top,0px)}html.xmas header.side{padding-top:calc(26px + env(safe-area-inset-top,0px))}html.xmas main{margin-top:0}.xcard{padding:16px}.xcard svg.tree{width:48px;height:58px}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* Gulchambar */
  function garland() {
    var g = document.querySelector('.garland') || document.body.appendChild(Object.assign(document.createElement('div'), { className: 'garland' }));
    var w = innerWidth, gap = 34, n = Math.ceil(w / gap) + 1, cols = [RED, '#ffd23f', '#2ecc71', '#ffffff', '#3aa0ff'], path = 'M0 2', h = '';
    for (var i = 0; i < n; i++) { var x = i * gap; path += ' Q' + (x + gap / 2) + ' 14 ' + (x + gap) + ' 2'; }
    for (var j = 0; j < n; j++) {
      var cx = j * gap + gap / 2, c = cols[j % cols.length];
      h += '<i style="left:' + (cx - 4.5) + 'px;top:10px;background:' + c + ';box-shadow:0 0 6px 1px ' + c + '88;animation-delay:' + ((j % 5) * .7) + 's"></i>';
    }
    g.innerHTML = '<svg viewBox="0 0 ' + w + ' 30" preserveAspectRatio="none"><path d="' + path + '" fill="none" stroke="#2b2b2b" stroke-width="1.4" opacity=".7"/></svg>' + h;
    if (reduce) g.querySelectorAll('i').forEach(function (e) { e.style.animation = 'none' });
  }

  /* Qorbobo qalpoqchasi — logodagi qizil "i" ustiga */
  var HAT = '<svg viewBox="0 0 64 56" xmlns="http://www.w3.org/2000/svg"><path d="M10 44C14 22 30 6 50 8c-6 6-8 14-6 22l4 14z" fill="' + RED + '"/><path d="M50 8c4 3 7 8 6 14" stroke="#c40000" stroke-width="3" fill="none"/><circle cx="56" cy="24" r="7" fill="#fff"/><rect x="4" y="40" width="50" height="13" rx="6.5" fill="#fff"/><rect x="4" y="46" width="50" height="7" rx="3.5" fill="#e9e9ee"/></svg>';
  function hats() {
    document.querySelectorAll('.wm').forEach(function (wm) {
      if (wm.dataset.hat) return; var p = wm.parentNode; if (!p) return;
      wm.dataset.hat = 1; if (getComputedStyle(p).position === 'static') p.style.position = 'relative';
      var h = document.createElement('span'); h.className = 'xhat'; h.innerHTML = HAT; p.appendChild(h);
      var place = function () { var r = wm.getBoundingClientRect(), pr = p.getBoundingClientRect(), s = r.height * .62; h.style.width = s * 1.15 + 'px'; h.style.height = s + 'px'; h.style.left = (r.left - pr.left - s * .2) + 'px'; h.style.top = (r.top - pr.top - s * .62) + 'px'; };
      place(); addEventListener('resize', place); setTimeout(place, 400);
    });
  }


  /* ---------- Qor qalpoqchalari: har bir tugma ustida uyilgan qor ----------
     Har bir tugma uchun qor uning aniq eni, balandligi va burchak radiusiga qarab chiziladi (SVG, ::before foni):
     tekis joyda qalin uyum, yumaloq yelkalarda yupqalashib osilib tushadi, katta tugmalarda bir-ikki tomchi.
     Naqsh tugma matnidan olinadi — bir tugma har safar bir xil, qo'shnilari har xil. Tugma o'lchami, bosilishi va matniga tegmaydi,
     barmoq/sichqoncha qorni sezmaydi (pointer-events:none), chop etishda ko'rinmaydi. Sahifa ochilganda qor asta uyiladi (bir marta). */
  var CE = 9, CAP_SEL = '.btn,.chip,.acts button,#msg button,.alrt .chs button,.pnbi,nav button:not(.mh button),#bb .fab,.bk,#th', capCache = new Map(), capRO = null, capped = new Set();
  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
  function r1(v) { return Math.round(v * 10) / 10; }
  function capSvg(W, Hb, r, seed, dark, drips) {
    var key = [W, Hb, r, seed, dark ? 1 : 0, drips ? 1 : 0].join('|'), hit = capCache.get(key); if (hit) return hit;
    var R = rng(seed + 1), rr = Math.max(0, Math.min(r, Hb / 2, W / 2)), ch = Math.ceil(CE + rr * .4 + 8);
    var n = Math.max(1, Math.round(W / 22)), B = [], D = [], base = 2.9 + R() * .8, i, x;
    for (i = 0; i < n; i++) B.push([(i + .5) / n * W + (R() - .5) * W / n * .7, 1 + R() * 2.3, 5 + R() * 7]);
    if (drips && Hb >= 38 && W >= 70) {
      var k = W > 170 ? 2 : 1, lo = rr + 8, hi = W - rr - 8;
      for (i = 0; i < k; i++) D.push([lo + (hi - lo) * ((i + .25 + R() * .5) / k), 2 + R() * 1.6, 1.5 + R() * .5]);
    }
    var step = W > 220 ? 1.5 : 1, xs = [], T = [], Bt = [];
    for (x = 0; x <= W + .01; x += step) {
      var xx = Math.min(x, W), dx = xx < rr ? rr - xx : xx > W - rr ? xx - (W - rr) : 0, cy = Math.sqrt(Math.max(0, rr * rr - dx * dx)),
        ye = rr - cy, ca = rr ? cy / rr : 1, tp = Math.min(1, Math.max(0, (ca - .6) / .36)); tp = tp * tp * (3 - 2 * tp);
      var h = base; for (i = 0; i < B.length; i++) h += B[i][1] * Math.exp(-Math.pow(xx - B[i][0], 2) / (2 * B[i][2] * B[i][2]));
      var d = 1.45 + .45 * Math.sin(xx * .19 + seed % 7) + .25 * Math.sin(xx * .53 + seed % 5);
      for (i = 0; i < D.length; i++) d += D[i][1] * Math.exp(-Math.pow(xx - D[i][0], 2) / (2 * D[i][2] * D[i][2]));
      h = Math.min(h, CE - .4) * Math.pow(tp, .8); d *= Math.pow(tp, .9);
      xs.push(xx); T.push(CE + ye - h); Bt.push(CE + ye + d);
    }
    var top = '', path = '';
    for (i = 0; i < xs.length; i++) top += (i ? 'L' : 'M') + r1(xs[i]) + ' ' + r1(T[i]);
    path = top; for (i = xs.length - 1; i >= 0; i--) path += 'L' + r1(xs[i]) + ' ' + r1(Bt[i]); path += 'Z';
    var c = dark ? { s: ['#f1f5fa', '#e4ebf4', '#c4d1e1', '#a9bad0'], halo: 'rgba(0,0,0,.35)', sh: 'rgba(0,0,0,.55)', rim: 'rgba(255,255,255,.9)' }
                 : { s: ['#ffffff', '#f9fbfe', '#dce6f2', '#c3d1e4'], halo: 'rgba(55,85,135,.42)', sh: 'rgba(24,52,95,.30)', rim: 'rgba(255,255,255,1)', line: 'rgba(110,140,185,.45)' };
    var e = CE / ch, svg = "<svg xmlns='http://www.w3.org/2000/svg' width='" + W + "' height='" + ch + "' viewBox='0 0 " + W + ' ' + ch + "' preserveAspectRatio='none'><defs>" +
      "<linearGradient id='g' gradientUnits='userSpaceOnUse' x1='0' y1='0' x2='0' y2='" + ch + "'><stop offset='0' stop-color='" + c.s[0] + "'/><stop offset='" + r1(e * .95 * 100) / 100 + "' stop-color='" + c.s[1] + "'/><stop offset='" + r1((e + 2.6 / ch) * 100) / 100 + "' stop-color='" + c.s[2] + "'/><stop offset='1' stop-color='" + c.s[3] + "'/></linearGradient>" +
      "<filter id='b' x='-10%' y='-60%' width='120%' height='220%'><feGaussianBlur stdDeviation='.85'/></filter></defs>" +
      "<path d='" + path + "' fill='" + c.halo + "' filter='url(#b)'/><path d='" + path + "' fill='" + c.sh + "' filter='url(#b)' transform='translate(0 1.4)'/>" +
      "<path d='" + path + "' fill='url(#g)'" + (c.line ? " stroke='" + c.line + "' stroke-width='.5'" : '') + "/><path d='" + top + "' fill='none' stroke='" + c.rim + "' stroke-width='.7' stroke-linecap='round' opacity='.85'/></svg>";
    var out = { u: 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")', h: ch };
    if (capCache.size > 600) capCache.clear(); capCache.set(key, out); return out;
  }
  function capBar(el, dark) {                         // telefondagi pastki tab-bar: shisha kapsula (::before) ustiga bitta uzun qor
    var cs = getComputedStyle(el, '::before'), W = Math.round(parseFloat(cs.width)), H = Math.round(parseFloat(cs.height));
    if (!(W > 40 && H > 20)) return;
    var c = capSvg(W, H, Math.round(H / 2), 7, dark, false);
    el.style.setProperty('--xcap', c.u); el.style.setProperty('--xch', c.h + 'px'); el.style.setProperty('--xbl', cs.left); el.style.setProperty('--xbw', W + 'px');
  }
  function capOne(el, dark) {
    if (!el.isConnected) { capRO && capRO.unobserve(el); capped.delete(el); return; }
    if (el.id === 'bb') return capBar(el, dark);
    var W = Math.round(el.offsetWidth), H = Math.round(el.offsetHeight); if (W < 16 || H < 12) return;
    var r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, idx = 0, p = el; while ((p = p.previousElementSibling)) idx++;
    var seed = hash((el.textContent || '').trim().slice(0, 40) + '|' + el.className + '|' + idx) % 24;
    var big = H >= 38 && H <= 64 && !el.classList.contains('sm') && !el.classList.contains('chip'), c = capSvg(W, H, Math.round(r), seed, dark, big);
    if (el.dataset.xcap === c.u.length + ':' + W + ':' + dark) return;
    el.style.setProperty('--xcap', c.u); el.style.setProperty('--xch', c.h + 'px'); el.style.setProperty('--xd', ((seed % 6) * .45).toFixed(2) + 's');
    el.dataset.xcap = c.u.length + ':' + W + ':' + dark;
  }
  function capWatch(n) {
    if (!capRO || n.nodeType !== 1) return;
    if (n.matches && n.matches(CAP_SEL)) { capRO.observe(n); capped.add(n); }
    if (n.querySelectorAll) n.querySelectorAll(CAP_SEL).forEach(function (b) { capRO.observe(b); capped.add(b); });
  }
  function capDrop(n) { if (n.nodeType !== 1 || !capRO) return; if (capped.has(n)) { capRO.unobserve(n); capped.delete(n); } if (n.querySelectorAll) n.querySelectorAll('[data-xcap]').forEach(function (b) { capRO.unobserve(b); capped.delete(b); }); }
  function capAll() { var dark = isDark(); capped.forEach(function (el) { capOne(el, dark); }); }
  function caps() {
    if (!window.ResizeObserver) return;
    var on = 'html.xmas:not(.xnosnow) ', L = CAP_SEL.split(','), A = function (tail) { return L.map(function (x) { return on + x + tail; }).join(','); };
    var st = document.createElement('style'); st.id = 'xcaps';
    st.textContent = '@media screen{' + A('') + '{position:relative}' +
      A('::before') + '{content:"";position:absolute;left:0;right:0;top:' + (-CE) + 'px;height:var(--xch,20px);pointer-events:none;background:var(--xcap,none) 0 0/100% 100% no-repeat;transform-origin:50% ' + CE + 'px;transition:transform .5s cubic-bezier(.3,1.5,.5,1)}' +
      A(':active::before') + '{transform:scaleY(.8);transition-duration:.12s}' +
      on + '.btn:disabled::before{opacity:.65}' +
      on + '#bb::after{content:"";position:absolute;left:var(--xbl,14px);width:var(--xbw,0);top:' + (-CE) + 'px;height:var(--xch,20px);pointer-events:none;background:var(--xcap,none) 0 0/100% 100% no-repeat}' +
      on + '.chips{padding-top:' + (CE + 2) + 'px;margin-top:-' + CE + 'px}' +        // gorizontal aylanadigan qatorda qor kesilmasin
      '@keyframes xpile{0%{transform:scale(.8,0);opacity:0}15%{opacity:1}100%{transform:none;opacity:1}}' +
      L.map(function (x) { return 'html.xmas.xfresh ' + x + '::before'; }).join(',') + '{animation:xpile 6s cubic-bezier(.22,.6,.3,1) var(--xd,0s) both}' +
      '}@media screen and (min-width:881px){' + on + 'nav button:not(.on)::before{content:none!important}}' +       // kompyuterda yon menyu zich ro'yxat: qor faqat tanlangan bo'limda
      '@media (prefers-reduced-motion:reduce){html.xmas.xfresh *::before{animation:none!important}}';
    document.head.appendChild(st);
    capRO = new ResizeObserver(function (en) { var dark = isDark(); en.forEach(function (e) { capOne(e.target, dark); }); });
    capWatch(document.body); var bb = document.getElementById('bb'); if (bb) { capRO.observe(bb); capped.add(bb); }
    new MutationObserver(function (ms) { ms.forEach(function (m) { m.removedNodes.forEach(capDrop); m.addedNodes.forEach(capWatch); }); }).observe(document.body, { childList: true, subtree: true });
    if (!reduce) { root.classList.add('xfresh'); setTimeout(function () { root.classList.remove('xfresh'); }, 11000); }
    new MutationObserver(capAll).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    var mq = matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', capAll); else if (mq.addListener) mq.addListener(capAll);
  }

  /* Qor — haqiqiy kristall qor parchalari: orqa fonda (kartochkalar ortida) uch qatlam chuqurlik + oldinda bir nechta katta xira parcha.
     Parchalar oldindan chizib qo'yiladi (sprite) — telefon ham qiynalmaydi. Shamol vaqti-vaqti bilan esadi. */
  var snowOn = store.get('itl-snow') !== '0' && !reduce, raf = 0, last = 0, wind = 0, windT = 0, windGoal = 0, L = [], SPR = { light: null, dark: null };
  function isDark() { var t = document.documentElement.dataset.theme; return t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches); }
  function crystal(sz, kind, col, glow) {                       // olti qirrali qor parchasi
    var c = document.createElement('canvas'), r = sz / 2, x = c.getContext('2d'); c.width = c.height = Math.ceil(sz + 8);
    x.translate(c.width / 2, c.height / 2); x.strokeStyle = col; x.lineCap = 'round'; x.shadowColor = glow; x.shadowBlur = sz > 14 ? 3 : 1.5;
    x.lineWidth = Math.max(1, sz / 16);
    for (var k = 0; k < 6; k++) {
      x.save(); x.rotate(k * Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -r);
      var B = kind === 0 ? [[.35, .32], [.6, .26], [.82, .16]] : kind === 1 ? [[.5, .42], [.78, .2]] : kind === 2 ? [[.3, .2], [.55, .36], [.75, .22]] : [[.62, .3]];
      for (var b = 0; b < B.length; b++) { var y = -r * B[b][0], l = r * B[b][1]; x.moveTo(0, y); x.lineTo(-l * .8, y - l * .55); x.moveTo(0, y); x.lineTo(l * .8, y - l * .55); }
      if (kind === 1) { x.moveTo(-r * .14, -r * .2); x.lineTo(r * .14, -r * .2); }
      x.stroke(); x.restore();
    }
    if (kind === 3) { x.beginPath(); for (var h = 0; h < 6; h++) { var a = h * Math.PI / 3; x.lineTo(Math.sin(a) * r * .32, -Math.cos(a) * r * .32); } x.closePath(); x.fillStyle = col; x.fill(); }
    x.beginPath(); x.arc(0, 0, Math.max(1, sz / 14), 0, 6.283); x.fillStyle = col; x.fill();
    return c;
  }
  function dot(sz, col) { var c = document.createElement('canvas'), x = c.getContext('2d'), r = sz / 2; c.width = c.height = Math.ceil(sz);
    var g = x.createRadialGradient(r, r, 0, r, r, r); g.addColorStop(0, col); g.addColorStop(.55, col.replace(/[\d.]+\)$/, '.55)')); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(0, 0, sz, sz); return c; }
  function sprites(dark) {
    var k = dark ? 'dark' : 'light'; if (SPR[k]) return SPR[k];
    var col = dark ? 'rgba(255,255,255,1)' : 'rgba(104,140,188,1)', glow = dark ? 'rgba(190,220,255,.9)' : 'rgba(255,255,255,1)', S = { c: [], d: [] };
    [10, 14, 20, 28, 40].forEach(function (sz) { for (var t = 0; t < 4; t++) S.c.push({ sz: sz, im: crystal(sz, t, col, glow) }); });
    [4, 6, 9].forEach(function (sz) { S.d.push({ sz: sz, im: dot(sz * 2, dark ? 'rgba(255,255,255,.95)' : 'rgba(118,150,195,.95)') }); });
    return SPR[k] = S;
  }
  function layer(id, z) { var c = document.getElementById(id); if (!c) { c = document.createElement('canvas'); c.id = id; c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:' + z; document.body.appendChild(c); } return { cv: c, x: c.getContext('2d'), f: [] }; }
  function size() { var r = Math.min(devicePixelRatio || 1, 2); L.forEach(function (l) { l.cv.width = innerWidth * r; l.cv.height = innerHeight * r; l.x.setTransform(r, 0, 0, r, 0, 0); }); }
  // d: 0 = uzoq (mayda nuqta), 1 = o'rta, 2 = yaqin (katta kristall), 3 = old qatlam
  function mk(d, top) {
    var W = innerWidth, Hh = innerHeight, S = sprites(isDark()), p;
    if (d === 0) p = S.d[Math.floor(Math.random() * S.d.length)];
    else { var pool = S.c.filter(function (s) { return d === 1 ? s.sz <= 14 : d === 2 ? s.sz >= 14 && s.sz <= 28 : s.sz >= 28; }); p = pool[Math.floor(Math.random() * pool.length)]; }
    var sp = [.35, .7, 1.15, 1.7][d];
    return { d: d, p: p, x: Math.random() * W, y: top ? -p.sz - Math.random() * 40 : Math.random() * Hh, v: sp * (.75 + Math.random() * .5), sw: Math.random() * 6.28, sws: .006 + Math.random() * .012, amp: (.2 + Math.random() * .5) * (d + 1) * .35,
      rot: Math.random() * 6.28, vr: (Math.random() - .5) * (d >= 2 ? .02 : .01), a: [.55, .75, .85, .26][d] * (.7 + Math.random() * .3), dark: isDark() };
  }
  function fill() {
    var area = innerWidth * innerHeight, m = innerWidth < 700 ? .85 : 1, B = L[0];
    B.f = [];
    var n0 = Math.round(area / 9000 * m), n1 = Math.round(area / 22000 * m), n2 = Math.round(area / 60000 * m), n3 = 0;
    for (var i = 0; i < Math.min(n0, 140); i++) B.f.push(mk(0)); for (i = 0; i < Math.min(n1, 70); i++) B.f.push(mk(1)); for (i = 0; i < Math.min(n2, 28); i++) B.f.push(mk(2));
  }
  function frame(t) {
    var dt = Math.min(3, last ? (t - last) / 16.67 : 1); last = t;
    if (t > windT) { windGoal = Math.random() < .35 ? (Math.random() - .35) * 2.2 : (Math.random() - .5) * .5; windT = t + 4000 + Math.random() * 7000; }   // shamol
    wind += (windGoal - wind) * .006 * dt;
    var dark = isDark(), W = innerWidth, Hh = innerHeight;
    for (var li = 0; li < L.length; li++) {
      var l = L[li], x = l.x; x.clearRect(0, 0, W, Hh);
      for (var i = 0; i < l.f.length; i++) {
        var f = l.f[i];
        if (f.dark !== dark) { l.f[i] = f = mk(f.d); }
        f.sw += f.sws * dt; f.y += f.v * dt; f.x += (Math.sin(f.sw) * f.amp + wind * (f.d + 1) * .45) * dt; f.rot += f.vr * dt;
        var s = f.p.sz;
        if (f.y > Hh + s) { l.f[i] = mk(f.d, 1); continue; }
        if (f.x > W + s) f.x = -s; else if (f.x < -s) f.x = W + s;
        x.globalAlpha = f.a;
        if (f.d === 0) x.drawImage(f.p.im, f.x - s, f.y - s);
        else { var c = Math.cos(f.rot), sn = Math.sin(f.rot), h = f.p.im.width / 2; x.setTransform(c * l.r, sn * l.r, -sn * l.r, c * l.r, f.x * l.r, f.y * l.r); x.drawImage(f.p.im, -h, -h); x.setTransform(l.r, 0, 0, l.r, 0, 0); }
      }
      x.globalAlpha = 1;
    }
    raf = requestAnimationFrame(frame);
  }
  function startSnow() {
    if (!L.length) {
      L = [layer('snow', 0)];
      size(); var rz; addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { size(); fill(); }, 250); });
    }
    L.forEach(function (l) { l.r = Math.min(devicePixelRatio || 1, 2); l.cv.style.display = ''; });
    fill(); last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }
  function stopSnow() { cancelAnimationFrame(raf); raf = 0; L.forEach(function (l) { l.cv.style.display = 'none'; }); }
  document.addEventListener('visibilitychange', function () { if (!snowOn) return; if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else { last = 0; raf = requestAnimationFrame(frame); } });
  window.xmasSnow = function (v) { var was = !root.classList.contains('xnosnow'); v = v === undefined ? !was : v; snowOn = v && !reduce; store.set('itl-snow', v ? '1' : '0'); root.classList.toggle('xnosnow', !v); snowOn ? startSnow() : stopSnow(); document.querySelectorAll('.xtgl').forEach(function (b) { b.classList.toggle('off', !v); b.title = v ? 'Qorni o‘chirish' : 'Qorni yoqish' }); };

  /* Tabrik kartochkasi: <div class="xslot"></div> bo'lgan joyga qo'yiladi */
  var TREE = '<svg class="tree" viewBox="0 0 64 76" xmlns="http://www.w3.org/2000/svg"><path d="M32 4l10 16h-5l11 16h-6l12 18H10l12-18h-6l11-16h-5z" fill="#1fa463"/><path d="M32 4l10 16h-5l11 16h-6l12 18H32z" fill="#178a52"/><rect x="27" y="54" width="10" height="12" rx="2" fill="#7a4a2a"/><path d="M32 0l2.6 5.4 5.9.8-4.3 4.1 1 5.8L32 13.4 26.8 16l1-5.8-4.3-4.1 5.9-.8z" fill="#ffd23f"/><circle cx="26" cy="30" r="2.6" fill="' + RED + '"/><circle cx="39" cy="40" r="2.6" fill="#ffd23f"/><circle cx="24" cy="47" r="2.6" fill="#fff"/><circle cx="42" cy="50" r="2.6" fill="' + RED + '"/><circle cx="33" cy="22" r="2.2" fill="#fff"/></svg>';
  function card() {
    var now = new Date(), y = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear(), ny = new Date(y, 0, 1), left = ny - now, body;
    if (left > 0) {
      var D = Math.floor(left / 864e5), H = Math.floor(left / 36e5) % 24, M = Math.floor(left / 6e4) % 60;
      body = '<b>Yangi ' + y + '-yil yaqinlashmoqda!</b><p>IT Live jamoasi barchani kirib kelayotgan bayram bilan tabriklaydi.</p><div class="xc"><span><em>' + D + '</em>kun</span><span><em>' + H + '</em>soat</span><span><em>' + M + '</em>daqiqa</span></div>';
    } else body = '<b>' + y + '-yil muborak bo‘lsin!</b><p>Yangi yilda yangi bilimlar, yangi marralar. IT Live jamoasidan samimiy tabriklar.</p>';
    return TREE + '<div>' + body + '</div>';
  }
  function cards() { document.querySelectorAll('.xslot').forEach(function (s) { if (!s.firstChild || s.dataset.t !== String(Math.floor(Date.now() / 6e4))) { s.className = 'xslot xcard'; s.innerHTML = card(); s.dataset.t = Math.floor(Date.now() / 6e4); } }); }

  function go() {
    garland(); hats(); cards(); caps(); if (snowOn) startSnow();
    document.querySelectorAll('.xtgl').forEach(function (b) { var v = !root.classList.contains('xnosnow'); b.hidden = false; b.classList.toggle('off', !v); b.title = v ? 'Qorni o‘chirish' : 'Qorni yoqish'; });
    var rz; addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(garland, 200) });
    new MutationObserver(function () { hats(); cards(); }).observe(document.body, { childList: true, subtree: true });
    setInterval(cards, 30e3);
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go();
})();
