/* Wonders: the ten descents, cosmic time, and the word-treasury (kośa) */
const WX = {el: null, tab: 'avatara', raf: 0, obs: null};
const wxt = k => ({
  en: {title:'Wonders', avatara:'Ten Descents', kala:'Cosmic Time', kosha:'Kośa', back:'← Sky', open:'Open card', age:'Age', find:'Find a word', none:'No word matches.'},
  hi: {title:'अद्भुत', avatara:'दशावतार', kala:'काल', kosha:'कोश', back:'← आकाश', open:'कार्ड खोलें', age:'युग', find:'कोई शब्द खोजें', none:'कोई शब्द नहीं मिला।'}
})[lang][k];

function wxEnsure(){
  if (WX.el) return;
  const s = document.createElement('section'); s.className = 'libx wx'; s.id = 'wx'; s.hidden = true; s.setAttribute('aria-label', 'Wonders');
  s.innerHTML = `<div class="lxbar"><button class="btn sm ghost" id="wxBack"></button><nav class="wtabs" id="wxTabs" role="tablist"></nav></div><div class="lxb" id="wxBody" tabindex="-1"></div>`;
  document.body.appendChild(s); WX.el = s;
  s.querySelector('#wxBack').onclick = () => { location.hash = 'explore'; };
  s.querySelector('#wxTabs').addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (b) wxShow(b.dataset.w); });
}
function wxOpen(){
  wxEnsure(); WX.el.hidden = false; document.body.classList.add('lib-on'); leaf.classList.remove('open');
  requestAnimationFrame(() => WX.el.classList.add('on')); wxShow(WX.tab);
}
function wxClose(){
  if (!WX.el) return; WX.el.classList.remove('on'); cancelAnimationFrame(WX.raf); if (WX.obs) WX.obs.disconnect();
  if (!document.querySelector('#libx.on')) document.body.classList.remove('lib-on');
  setTimeout(() => { if (!WX.el.classList.contains('on')) WX.el.hidden = true; }, 420);
}
function wxShow(tab){
  WX.tab = tab; cancelAnimationFrame(WX.raf); if (WX.obs) WX.obs.disconnect();
  $('#wxBack').textContent = wxt('back');
  $('#wxTabs').innerHTML = ['avatara', 'kala', 'kosha'].map(k => `<button role="tab" data-w="${k}" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}">${wxt(k)}</button>`).join('');
  const body = $('#wxBody'); body.scrollTop = 0;
  if (tab === 'avatara') avataraUI(body); else if (tab === 'kala') kalaUI(body); else koshaUI(body);
}

/* ---------- the ten descents: each name gathers itself out of scattered light ---------- */
const DASA = [
  ['matsya', 'Satya'], ['kurma', 'Satya'], ['varaha', 'Satya'], ['narasimha', 'Satya'], ['vamana', 'Tretā'],
  ['parashurama', 'Tretā'], ['rama', 'Tretā'], ['krishna', 'Dvāpara'], ['balarama', 'Dvāpara'], ['kalki', 'Kali']
];
const YUGA_HI = {Satya:'सत्य युग', 'Tretā':'त्रेता युग', 'Dvāpara':'द्वापर युग', Kali:'कलियुग'};
const AV_HUE = [200, 160, 28, 18, 45, 8, 210, 230, 190, 280];
function avataraUI(body){
  const hi = lang === 'hi';
  body.innerHTML = `<div class="avx">
    <header class="avh rise"><div class="k">${hi ? 'दशावतार' : 'Daśāvatāra'}</div><h1>${hi ? 'जब-जब धर्म घटता है' : 'Whenever dharma fades'}</h1>
    <p>${hi ? 'विष्णु दस बार उतरते हैं, हर युग में एक नया रूप। नीचे स्क्रॉल करें और हर नाम को प्रकाश से बनते देखें।' : 'Viṣṇu descends ten times, a new form for each age. Scroll down and watch each name gather out of light.'}</p>
    <small>Bhagavad Gītā 4.7–8 · Bhāgavata Purāṇa 1.3</small></header>
    ${DASA.map(([id, yuga], i) => { const n = byId[id]; if (!n) return '';
      const img = n.da ? `deities/${n.da}.webp` : n.art ? `art/${n.art}.jpg` : '';
      return `<article class="av" data-i="${i}" style="--h:${AV_HUE[i]}">
        <div class="num">${String(i + 1).padStart(2, '0')}</div>
        <canvas class="pn" aria-label="${esc(n.d)}" role="img"></canvas>
        <div class="avb">${img ? `<div class="avimg"><img src="${img}" alt="" loading="lazy" decoding="async"></div>` : ''}
          <div><h2>${esc(hi ? n.d : n.n)}<span>${esc(hi ? n.n : n.d)}</span></h2>
          <div class="yuga">${wxt('age')}: ${hi ? YUGA_HI[yuga] : yuga + ' Yuga'}</div>
          <p class="epi">${esc(L(n.e))}</p><p>${esc(L(n.t))}</p>
          <button class="btn sm" data-open="${id}">${wxt('open')}</button></div></div>
      </article>`; }).join('')}
    <footer class="avf rise"><p>${hi ? 'सूचियाँ भिन्न हैं: कई में नौवें अवतार के रूप में बलराम के स्थान पर बुद्ध गिने जाते हैं।' : 'Lists differ: many count the Buddha as the ninth descent in place of Balarāma.'}</p></footer>
  </div>`;
  body.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { const n = byId[b.dataset.open]; location.hash = 'explore'; setTimeout(() => openFigure(n), 60); });
  const live = new Set();
  WX.obs = new IntersectionObserver(es => es.forEach(e => {
    const c = e.target.querySelector('canvas.pn');
    if (e.isIntersecting) { if (!c.ps) gather(c, byId[DASA[+e.target.dataset.i][0]].d, AV_HUE[+e.target.dataset.i]); live.add(c); }
    else live.delete(c);
  }), {root: body, threshold: .25});
  body.querySelectorAll('.av').forEach(a => WX.obs.observe(a));
  const tick = now => { for (const c of live) drawGather(c, now); WX.raf = requestAnimationFrame(tick); };
  WX.raf = requestAnimationFrame(tick);
}
function gather(c, text, hue){
  const dpr = Math.min(devicePixelRatio || 1, 2), W = c.clientWidth, H = c.clientHeight;
  c.width = W * dpr; c.height = H * dpr;
  const o = document.createElement('canvas'); o.width = W; o.height = H; const x = o.getContext('2d');
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  let fs = Math.min(H * .78, W / Math.max(2.2, text.length * .62));
  x.font = `700 ${fs}px "Noto Serif Devanagari", "Tiro Devanagari Sanskrit", serif`; x.fillText(text, W / 2, H / 2);
  const d = x.getImageData(0, 0, W, H).data, step = W < 500 ? 2 : 3, ps = [];
  for (let y = 0; y < H; y += step) for (let xx = 0; xx < W; xx += step) if (d[(y * W + xx) * 4 + 3] > 140)
    ps.push({tx: xx, ty: y, x: Math.random() * W, y: Math.random() * H, s: .8 + Math.random() * 1.4, p: Math.random() * 6.28});
  c.ps = ps; c.t0 = performance.now(); c.hue = hue; c.dpr = dpr; c.W = W; c.H = H;
}
function drawGather(c, now){
  const g = c.getContext('2d'), k = RM ? 1 : Math.min(1, (now - c.t0) / 1800), e = 1 - Math.pow(1 - k, 3);
  g.setTransform(c.dpr, 0, 0, c.dpr, 0, 0); g.clearRect(0, 0, c.W, c.H); g.globalCompositeOperation = 'lighter';
  for (const p of c.ps) {
    const w = Math.sin(now / 700 + p.p) * (1 - e * .85) * 3;
    const x = p.x + (p.tx - p.x) * e + w, y = p.y + (p.ty - p.y) * e + Math.cos(now / 900 + p.p) * .6;
    const a = .35 + .55 * e * (.75 + .25 * Math.sin(now / 400 + p.p));
    g.fillStyle = `hsla(${c.hue + p.s * 14},90%,${62 + p.s * 12}%,${a})`;
    g.beginPath(); g.arc(x, y, p.s, 0, 6.283); g.fill();
  }
  g.globalCompositeOperation = 'source-over';
}

/* ---------- cosmic time: where today sits in Brahmā's life ---------- */
const KALI_EPOCH = Date.UTC(-3101, 1, 18);            // 18 February 3102 BCE, the traditional start of the Kali age
const YR = 365.2425 * 864e5;
const MAHA = 4320000, YUGAS = [['Satya', 1728000], ['Tretā', 1296000], ['Dvāpara', 864000], ['Kali', 432000]];
const KALPA = 4320000000;
function kalaNow(){
  const kali = (Date.now() - KALI_EPOCH) / YR;
  const inMaha = 3888000 + kali;                                     // three ages past, plus Kali so far
  const inKalpa = 6 * 71 * MAHA + 7 * 1728000 + 27 * MAHA + inMaha;  // 6 manvantaras + 7 junctions + 27 mahāyugas
  return {kali, inMaha, inKalpa, brahma: 50 + inKalpa / KALPA / 720};  // 50 years gone; a year of Brahmā = 360 days and 360 nights
}
function kalaUI(body){
  const hi = lang === 'hi', f = x => Math.floor(x).toLocaleString(hi ? 'hi-IN' : 'en-US');
  body.innerHTML = `<div class="kala">
    <div class="kring"><canvas id="kc" aria-hidden="true"></canvas><div class="kmid"><b id="kk"></b><span>${hi ? 'कलियुग के बीते वर्ष' : 'years into the Kali age'}</span></div></div>
    <div class="kinfo rise">
      <div class="k">${hi ? 'आप यहाँ हैं' : 'You are here'}</div>
      <h1>${hi ? 'ब्रह्मा के जीवन का एक क्षण' : 'One moment in the life of Brahmā'}</h1>
      <ol class="klist">
        <li style="--c:#e7b54a"><b>${hi ? 'ब्रह्मा का जीवन' : "Brahmā's life"}</b><span>${hi ? '100 दिव्य वर्षों में से 51वाँ वर्ष, पहला दिन' : 'Year 51 of 100, its first day'}</span></li>
        <li style="--c:#ff9a3c"><b>${hi ? 'कल्प (ब्रह्मा का एक दिन)' : 'Kalpa (one day of Brahmā)'}</b><span>${hi ? `श्वेतवराह कल्प · ${f(kalaNow().inKalpa)} वर्ष बीते, 4,32,00,00,000 में से` : `Śvetavarāha kalpa · ${f(kalaNow().inKalpa)} of 4,320,000,000 years`}</span></li>
        <li style="--c:#7fd1ff"><b>${hi ? 'मन्वन्तर' : 'Manvantara'}</b><span>${hi ? '14 में से सातवाँ, वैवस्वत मनु का; 71 में से 28वाँ महायुग' : '7th of 14, of Vaivasvata Manu; mahāyuga 28 of 71'}</span></li>
        <li style="--c:#c99bff"><b>${hi ? 'महायुग' : 'Mahāyuga'}</b><span>${hi ? 'सत्य 17,28,000 · त्रेता 12,96,000 · द्वापर 8,64,000 · कलि 4,32,000 वर्ष' : 'Satya 1,728,000 · Tretā 1,296,000 · Dvāpara 864,000 · Kali 432,000 years'}</span></li>
        <li style="--c:#ff6b6b"><b>${hi ? 'कलियुग' : 'Kali Yuga'}</b><span>${hi ? '3102 ई.पू. में आरम्भ, कृष्ण के प्रस्थान के साथ · ' : 'Began 3102 BCE, as Kṛṣṇa left the world · '}<em id="kleft"></em></span></li>
      </ol>
      <p class="ksrc">Viṣṇu Purāṇa 1.3 · Bhagavad Gītā 8.17 · Sūrya Siddhānta 1.13–23 · Āryabhaṭīya 3.10</p>
      <p class="knote">${hi ? 'ये परम्परागत पौराणिक गणनाएँ हैं, आधुनिक भूविज्ञान या ब्रह्माण्ड विज्ञान की तिथियाँ नहीं।' : 'These are the traditional Purāṇic reckonings, not dates from modern geology or cosmology.'}</p>
    </div></div>`;
  const c = $('#kc'), g = c.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 2);
  const size = () => { const s = c.clientWidth; c.width = c.height = s * dpr; };
  size();
  const rings = n => [
    {r: .46, v: (n.brahma) / 100, c: '#e7b54a', label: 'Brahmā'},
    {r: .39, v: n.inKalpa / KALPA, c: '#ff9a3c'},
    {r: .32, v: n.inMaha / MAHA, c: '#c99bff', seg: true},
    {r: .25, v: n.kali / 432000, c: '#ff6b6b'}
  ];
  const t0 = performance.now();
  const draw = now => {
    if (!c.isConnected) return;
    const n = kalaNow(), S = c.width, C = S / 2, grow = RM ? 1 : Math.min(1, (now - t0) / 2200), ez = 1 - Math.pow(1 - grow, 3);
    g.clearRect(0, 0, S, S); g.lineCap = 'round';
    for (let i = 0; i < 90; i++) { const a = i * 2.39996 + now / 60000, r = S * (.08 + (i * 37 % 100) / 100 * .42); g.fillStyle = `rgba(255,240,210,${.15 + .25 * Math.sin(now / 900 + i)})`; g.fillRect(C + Math.cos(a) * r, C + Math.sin(a) * r, dpr, dpr); }
    for (const R of rings(n)) {
      const r = R.r * S, start = -Math.PI / 2;
      g.lineWidth = S * .022; g.strokeStyle = 'rgba(231,181,74,.12)'; g.beginPath(); g.arc(C, C, r, 0, 6.283); g.stroke();
      if (R.seg) { let acc = 0; YUGAS.forEach(([, len], i) => { const a0 = start + acc / MAHA * 6.283, a1 = start + (acc + len) / MAHA * 6.283; g.strokeStyle = `rgba(201,155,255,${.18 + i * .06})`; g.beginPath(); g.arc(C, C, r, a0 + .02, a1 - .02); g.stroke(); acc += len; }); }
      const end = start + Math.max(.004, R.v) * 6.283 * ez;
      g.strokeStyle = R.c; g.shadowColor = R.c; g.shadowBlur = 14 * dpr; g.beginPath(); g.arc(C, C, r, start, end); g.stroke(); g.shadowBlur = 0;
      const px = C + Math.cos(end) * r, py = C + Math.sin(end) * r, pulse = 1 + .35 * Math.sin(now / 300);
      g.fillStyle = '#fff'; g.beginPath(); g.arc(px, py, S * .009 * pulse, 0, 6.283); g.fill();
    }
    $('#kk').textContent = n.kali.toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-US', {minimumFractionDigits: 7, maximumFractionDigits: 7});
    $('#kleft').textContent = lang === 'hi' ? `शेष ${f(432000 - n.kali)} वर्ष` : `${f(432000 - n.kali)} years remain`;
    WX.raf = requestAnimationFrame(draw);
  };
  WX.raf = requestAnimationFrame(draw);
  addEventListener('resize', size, {once: true});
}

/* ---------- kośa: the word-treasury ---------- */
function koshaUI(body){
  const hi = lang === 'hi', K = G.kosha || [];
  body.innerHTML = `<div class="kosha"><header class="rise"><div class="k">${hi ? 'शब्दकोश' : 'The word-treasury'}</div><h1>${hi ? 'कोश' : 'Kośa'}</h1>
    <p>${hi ? `${K.length} शब्द जो इस ब्रह्माण्ड को खोलते हैं।` : `${K.length} words that open this cosmos.`}</p>
    <input type="search" id="kq" placeholder="${wxt('find')}" aria-label="${wxt('find')}"></header><div class="kgrid" id="kg"></div></div>`;
  const fold = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const paint = q => {
    const f = fold(q.trim()), hits = K.filter(w => !f || fold(w[0]).includes(f) || w[1].includes(q.trim()) || fold(w[2]).includes(f) || w[3].includes(q.trim()));
    $('#kg').innerHTML = hits.length ? hits.map((w, i) => `<article class="kw rise" style="animation-delay:${Math.min(i, 16) * 30}ms"><div class="dev">${esc(w[1])}</div><h3>${esc(w[0])}</h3><p>${esc(hi ? w[3] : w[2])}</p></article>`).join('') : `<p class="empty">${wxt('none')}</p>`;
  };
  paint(''); $('#kq').oninput = e => paint(e.target.value);
}
