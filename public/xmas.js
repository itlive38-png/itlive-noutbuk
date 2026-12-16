/* IT Live — Yangi yil bezagi. 1-dekabrdan 14-yanvargacha o'zi yonadi, keyin o'zi o'chadi.
   Qor: yengil canvas, yashirin tabda to'xtaydi, "kamroq harakat" sozlamasini hurmat qiladi, tugma bilan o'chiriladi.
   Sinash uchun: ?xmas=1 (majburan yoqish) yoki ?xmas=0 (o'chirish). */
(function () {
  var q = location.search, d = new Date(), m = d.getMonth(), dd = d.getDate();
  var on = /xmas=1/.test(q) || (!/xmas=0/.test(q) && (m === 11 || (m === 0 && dd <= 14)));
  if (!on) return;
  var RED = '#F80000', reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var store = { get: function (k) { try { return localStorage.getItem(k) } catch (e) { return null } }, set: function (k, v) { try { localStorage.setItem(k, v) } catch (e) {} } };
  document.documentElement.classList.add('xmas');

  var css = '' +
    '.garland{position:fixed;left:0;right:0;top:0;height:30px;z-index:102;pointer-events:none;overflow:hidden}' +
    '.garland svg{position:absolute;left:0;top:0;width:100%;height:30px}' +
    '.garland i{position:absolute;top:0;width:9px;height:14px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;transform-origin:50% -4px;animation:gl 2.4s ease-in-out infinite}' +
    '.garland i:before{content:"";position:absolute;left:2px;top:-3px;width:5px;height:4px;border-radius:1px;background:#3a3a3a}' +
    '@keyframes gl{0%,100%{opacity:1;filter:brightness(1.15)}50%{opacity:.45;filter:brightness(.8)}}' +
    '.xhat{position:absolute;pointer-events:none;width:32px;height:28px;transform:rotate(-18deg);filter:drop-shadow(0 2px 2px rgba(0,0,0,.25))}' +
    '#snow{position:fixed;inset:0;width:100%;height:100%;z-index:101;pointer-events:none}' +
    'html.xmas header.side{padding-top:30px}html.xmas main{margin-top:12px}html.xmas #gate{padding-top:40px}html.xmas .tb{padding-top:calc(24px + env(safe-area-inset-top,0px))}html.xmas .tools{top:calc(81px + env(safe-area-inset-top,0px))}' +
    '.sfb .xtgl{flex:none;width:38px;padding:0}.sfb .xtgl span{display:none}' +
    '.xcard{position:relative;overflow:hidden;border-radius:16px;padding:18px 20px;margin-bottom:16px;color:#fff;background:radial-gradient(420px 160px at 100% 0,rgba(248,0,0,.55),transparent 70%),linear-gradient(135deg,#1b1b1f,#0c0c0e);box-shadow:0 10px 28px -12px rgba(0,0,0,.5);display:flex;align-items:center;gap:16px}' +
    '.xcard b{display:block;font-size:18px;letter-spacing:-.01em}.xcard p{margin:2px 0 0;color:rgba(255,255,255,.72);font-size:13.5px}' +
    '.xcard .xc{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}.xcard .xc span{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:6px 10px;font:600 12px/1.2 ui-monospace,Menlo,monospace;text-align:center;min-width:54px}.xcard .xc span em{display:block;font-style:normal;font-size:18px;color:#fff}' +
    '.xcard svg.tree{flex:none;width:64px;height:76px}.xcard:after{content:"";position:absolute;inset:0;background-image:radial-gradient(circle,rgba(255,255,255,.55) 1px,transparent 1.6px);background-size:26px 26px;opacity:.25;pointer-events:none}' +
    '.xtgl{display:inline-flex;align-items:center;justify-content:center}.xtgl.off{opacity:.45}' +
    '@media(max-width:880px){.garland{top:env(safe-area-inset-top,0px)}html.xmas header.side{padding-top:calc(26px + env(safe-area-inset-top,0px))}html.xmas main{margin-top:0}.xcard{padding:16px}.xcard svg.tree{width:48px;height:58px}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* Gulchambar */
  function garland() {
    var g = document.querySelector('.garland') || document.body.appendChild(Object.assign(document.createElement('div'), { className: 'garland' }));
    var w = innerWidth, gap = 34, n = Math.ceil(w / gap) + 1, cols = [RED, '#ffd23f', '#2ecc71', '#ffffff', '#3aa0ff'], path = 'M0 2', h = '';
    for (var i = 0; i < n; i++) { var x = i * gap; path += ' Q' + (x + gap / 2) + ' 14 ' + (x + gap) + ' 2'; }
    for (var j = 0; j < n; j++) {
      var cx = j * gap + gap / 2, c = cols[j % cols.length];
      h += '<i style="left:' + (cx - 4.5) + 'px;top:10px;background:' + c + ';box-shadow:0 0 8px 2px ' + c + '99;animation-delay:' + ((j % 5) * .45) + 's"></i>';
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

  /* Qor */
  var cv, ctx, flakes = [], raf = 0, snowOn = store.get('itl-snow') !== '0' && !reduce;
  function size() { if (!cv) return; var r = devicePixelRatio || 1; cv.width = innerWidth * r; cv.height = innerHeight * r; ctx.setTransform(r, 0, 0, r, 0, 0); }
  function mk(top) { return { x: Math.random() * innerWidth, y: top ? -10 : Math.random() * innerHeight, r: Math.random() * 2.2 + .8, s: Math.random() * .6 + .35, w: Math.random() * 6.28, a: Math.random() * .5 + .35 }; }
  function frame() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    var dark = matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark';
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i]; f.y += f.s; f.w += .012; f.x += Math.sin(f.w) * .35;
      if (f.y > innerHeight + 6) flakes[i] = mk(1);
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283);
      ctx.fillStyle = dark ? 'rgba(255,255,255,' + f.a + ')' : 'rgba(170,185,205,' + (f.a + .15) + ')'; ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  }
  function startSnow() {
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'snow'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv); ctx = cv.getContext('2d'); size(); addEventListener('resize', size); }
    var n = Math.min(90, Math.round(innerWidth * innerHeight / 16000)); flakes = []; for (var i = 0; i < n; i++) flakes.push(mk());
    cv.style.display = ''; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }
  function stopSnow() { cancelAnimationFrame(raf); raf = 0; if (cv) cv.style.display = 'none'; }
  document.addEventListener('visibilitychange', function () { if (!snowOn) return; document.hidden ? cancelAnimationFrame(raf) : (raf = requestAnimationFrame(frame)); });
  window.xmasSnow = function (v) { snowOn = v === undefined ? !snowOn : v; store.set('itl-snow', snowOn ? '1' : '0'); snowOn ? startSnow() : stopSnow(); document.querySelectorAll('.xtgl').forEach(function (b) { b.classList.toggle('off', !snowOn); b.title = snowOn ? 'Qorni o‘chirish' : 'Qorni yoqish' }); };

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
    garland(); hats(); cards(); if (snowOn) startSnow();
    document.querySelectorAll('.xtgl').forEach(function (b) { b.hidden = false; b.classList.toggle('off', !snowOn); });
    var rz; addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(garland, 200) });
    new MutationObserver(function () { hats(); cards(); }).observe(document.body, { childList: true, subtree: true });
    setInterval(cards, 30e3);
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go();
})();
