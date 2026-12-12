/* ---------- the Cosmos story: Śiva's dance → the sūtras → Brahmā → a day of Brahmā → Viṣṇu → Viśvarūpa → the Trimūrti ----------
   One sticky stage; scroll position drives everything, eased so it glides instead of jumping. Each deity turns in 3D to face
   you as its scene arrives and turns away as it leaves, and leans toward your cursor (the "turn"). "Play the story" glides
   through the scenes on its own; any wheel, swipe or key hands control back. The story can be reopened from the Cosmos door. */
const $$ = q => [...document.querySelectorAll(q)];
const DE = G.deities, TONE = DE.tones;
const sagaEl = $('#saga'), stage = $('#stage'), nb = $('#nebB'), nf = $('#nebF');
const nbx = nb.getContext('2d'), nfx = nf.getContext('2d');
const SCENES = [
  {tone:'shiva',  img: DE.saga.shiva,     head:.32, dwell: 9000},
  {tone:'fire',   img: DE.saga.sutras,    head:.28, dwell: 10000},
  {tone:'brahma', img: DE.saga.brahma,    head:.16, dwell: 10000},
  {tone:'sun',    img: null,              head:.46, dwell: 12000},
  {tone:'vishnu', img: DE.saga.vishnu,    head:.24, dwell: 12000},
  {tone:'storm',  img: DE.saga.visvarupa, head:.26, dwell: 12000},
  {tone:'vishnu', img: null,              head:.5,  dwell: 0}
];
const LAST = SCENES.length - 1;
const SDPR = Math.min(1.5, devicePixelRatio || 1);   // the nebula is soft by nature; keep its canvases light
const sg = {s:0, ts:0, px:0, py:0, sparks:[], planets:[], petals:[], streaks:[], warp:0, live:true, last:-1, W:0, H:0, lt:0, glide:null, auto:null};
const hex = h => [1,3,5].map(i => parseInt(h.slice(i, i+2), 16));
const mixc = (a, b, f) => a.map((v, i) => Math.round(v + (b[i] - v)*f));
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/* the scenes' figures, plus the Viśvarūpa echoes: the form repeated in a fan, many faces */
$$('#saga .sc').forEach((sc, i) => {
  const fig = sc.querySelector('.deity'), name = SCENES[i].img; if (!fig || !name) return;
  const ph = fig.querySelector('.ph'); ph.outerHTML = cosmicFig(name, ph.dataset.alt, SCENES[i].tone);
  const fan = fig.querySelector('.fan'); if (fan) for (let k = -5; k <= 5; k++) if (k) { const e = document.createElement('img'); e.src = `deities/${name}.webp`; e.alt = ''; e.style.setProperty('--k', k); fan.appendChild(e); }
});
$$('#saga .cap h1, #saga .cap h2').forEach(letters);
if (DE.saga.sadashiva) { const sd = $('#saga .sada'); if (sd) sd.innerHTML = `<img src="deities/${DE.saga.sadashiva}.webp" alt="">`; }
const sadaEl = $('#saga .sada');
/* the fourteen sūtras in a ring around the dancer; the four Vedas at Brahmā's four quarters */
$('#saga .ring.sut').innerHTML = SUTRAS.map((w, i) => `<span style="--a:${(i/14*360).toFixed(1)}deg;--i:${i}">${w}</span>`).join('');
$$('#saga .ring.veda span').forEach((e, i) => { e.style.setProperty('--a', `${i*90 - 45}deg`); e.style.setProperty('--i', i*2); });
/* the three of the Trimūrti */
$('#tri').innerHTML = (DE.saga.tri || []).map((n, i) => `<figure style="--g:${TONE[['brahma','vishnu','shiva'][i]][2]}"><img src="deities/${n}.webp" alt=""></figure>`).join('');
/* the wheel of ages: 1,000 ticks (great ages) around four arcs in the ratio 4:3:2:1 (Kṛta, Tretā, Dvāpara, Kali) */
(() => {
  const R = 300, c = 340, arc = (r, a0, a1) => { const p = a => [c + r*Math.cos(a), c + r*Math.sin(a)]; const [x0, y0] = p(a0), [x1, y1] = p(a1); return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; };
  let ticks = ''; for (let i = 0; i < 1000; i++) { const a = i/1000*6.2832, L = i % 100 ? (i % 10 ? 7 : 14) : 26; ticks += `M${(c + R*Math.cos(a)).toFixed(1)} ${(c + R*Math.sin(a)).toFixed(1)}L${(c + (R + L)*Math.cos(a)).toFixed(1)} ${(c + (R + L)*Math.sin(a)).toFixed(1)}`; }
  const ages = [['कृत', 'Kṛta', '1,728,000', 4, '#ffe9a8'], ['त्रेता', 'Tretā', '1,296,000', 3, '#ffc76a'], ['द्वापर', 'Dvāpara', '864,000', 2, '#ff9a3c'], ['कलि', 'Kali', '432,000', 1, '#e0482f']];
  let a = -Math.PI/2, segs = '';
  for (const [d, n, y, w, col] of ages) { const a1 = a + w/10*6.2832 - .03, m = (a + a1)/2;
    segs += `<path d="${arc(222, a + .015, a1)}" stroke="${col}" stroke-width="30" fill="none" opacity=".85"/>`
      + `<text class="kd" x="${(c + 168*Math.cos(m)).toFixed(1)}" y="${(c + 168*Math.sin(m)).toFixed(1)}" text-anchor="middle" font-size="26">${d}</text>`
      + `<text x="${(c + 168*Math.cos(m)).toFixed(1)}" y="${(c + 168*Math.sin(m) + 22).toFixed(1)}" text-anchor="middle" font-size="13" opacity=".85">${n} · ${y}</text>`;
    a = a1 + .03; }
  $('#kalpa').innerHTML = `<svg viewBox="0 0 680 680"><g class="spin"><path d="${ticks}" stroke="#e7b54a" stroke-width="1.2" opacity=".75"/></g>
    <circle cx="${c}" cy="${c}" r="${R - 12}" fill="none" stroke="rgba(231,181,74,.3)"/><g class="spin r">${segs}</g>
    <circle cx="${c}" cy="${c}" r="112" fill="rgba(6,5,26,.72)" stroke="rgba(231,181,74,.5)"/>
    <text class="kd" x="${c}" y="${c - 22}" text-anchor="middle" font-size="30">ब्रह्मा का एक दिन</text>
    <text x="${c}" y="${c + 10}" text-anchor="middle" font-size="15">one day of Brahmā</text>
    <text x="${c}" y="${c + 34}" text-anchor="middle" font-size="15" opacity=".8">1,000 great ages</text>
    <text x="${c}" y="${c + 56}" text-anchor="middle" font-size="15" opacity=".8">4.32 billion years</text></svg>`;
})();
const v1112 = (() => { for (const p of (G.library || [])) for (const v of p.verses) if (/11\.12$/.test(v.label) && /Gītā/.test(v.label)) return v; })();
if (v1112) { $('#vDev').textContent = v1112.dev; $('#vEn').textContent = v1112.en; $('#vSrc').textContent = `${v1112.label}${v1112.tr ? ' · tr. ' + v1112.tr : ''}`; }

function sagaSize(){
  sg.W = innerWidth; sg.H = innerHeight;
  for (const c of [nb, nf]) { c.width = sg.W*SDPR; c.height = sg.H*SDPR; c.style.width = sg.W + 'px'; c.style.height = sg.H + 'px'; }
  sg.planets = [0,1,2,3].map(i => ({r: (.24 + i*.07), sp: (.07 + i*.025)*(i % 2 ? -1 : 1), ph: i*1.7, size: [9, 5, 14, 6][i], tilt: .28 + i*.05, hue: i}));
}
const maxScroll = () => Math.max(1, sagaEl.scrollHeight - sagaEl.clientHeight);
sagaEl.addEventListener('scroll', () => { sg.ts = sagaEl.scrollTop/maxScroll()*LAST; const i = Math.round(sg.ts); if (i !== sg.last) { onScene(i, sg.last); sg.last = i; } }, {passive:true});
stage.addEventListener('scroll', () => { stage.scrollTop = 0; stage.scrollLeft = 0; });   // focus must never scroll the stage inside its frame
sagaEl.addEventListener('pointermove', e => { sg.px = e.clientX/innerWidth*2 - 1; sg.py = e.clientY/innerHeight*2 - 1; });
/* any hand on the wheel takes over from the auto-play */
for (const ev of ['wheel', 'touchstart', 'keydown']) sagaEl.addEventListener(ev, () => { sg.glide = null; stopAuto(); }, {passive:true});
function onScene(i, prev){
  $$('#rail button').forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
  if (prev < 0 || !Sound.live) return;
  if (i === 1) SUTRAS.forEach((_, k) => setTimeout(() => { if (Math.round(sg.ts) === 1) Sound.strike(k % 2, .3); }, 300 + k*170));
  if (i === 2) Sound.bell(523, .1);          // Brahmā: a temple bell
  if (i === 3) Sound.bell(330, .08);
  if (i === 4 || i === 5) Sound.conch();     // Viṣṇu: the śaṅkha
  if (i === 6) Sound.bell(392, .12);
}
$$('#rail button').forEach((b, k) => b.onclick = () => { stopAuto(); goScene(k); });
/* a slow, eased glide between scenes (the browser's own smooth scroll is too quick for this) */
function goScene(k, dur = 2400){ k = clamp(k, 0, LAST); if (RM) { sagaEl.scrollTop = maxScroll()*k/LAST; return; } sg.glide = {from: sagaEl.scrollTop, to: maxScroll()*k/LAST, t0: performance.now(), dur}; }
function stepGlide(t){ const g = sg.glide; if (!g) return; const q = clamp((t - g.t0)/g.dur, 0, 1); sagaEl.scrollTop = lerp(g.from, g.to, ease(q)); if (q >= 1) sg.glide = null; }
/* auto-play: dwell on each scene, then glide on; stops at the Trimūrti */
const playBtn = $('#play');
function markPlay(on){ playBtn.setAttribute('aria-pressed', String(on)); playBtn.querySelector('span').textContent = on ? 'Pause' : 'Play the story'; }
function startAuto(from = Math.round(sg.ts)){ stopAuto(); markPlay(true); const next = i => { if (i >= LAST) { stopAuto(); return; } sg.auto = setTimeout(() => { goScene(i + 1); next(i + 1); }, SCENES[i].dwell); }; next(from); }
function stopAuto(){ clearTimeout(sg.auto); sg.auto = null; markPlay(false); }
playBtn.onclick = () => { if (sg.auto) stopAuto(); else { if (Math.round(sg.ts) >= LAST) { goScene(0, 3200); setTimeout(() => startAuto(0), 3300); } else startAuto(); } };

/* the turn: arriving, the figure is turned aside; at centre it faces you; leaving, it turns away */
function place(){
  $$('#saga .sc').forEach((sc, i) => {
    const q = sg.s - i, a = clamp(1 - Math.abs(q)*1.15, 0, 1), ea = a*a*(3 - 2*a);
    sc.style.opacity = ea.toFixed(3); sc.style.visibility = ea > .005 ? 'visible' : 'hidden';
    sc.classList.toggle('on', Math.abs(q) < .45);
    const fig = sc.querySelector('.turn'); if (!fig) return;
    const ry = RM ? 0 : -q*38 + sg.px*9, rx = RM ? 0 : sg.py*-4 + Math.abs(q)*5;
    fig.style.transform = `translate3d(${(RM ? 0 : q*-5).toFixed(2)}vw, ${(q*-4).toFixed(2)}vh, 0) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) scale(${(1 - Math.abs(q)*.1).toFixed(3)})`;
  });
  $('#fx').style.opacity = clamp(1 - sg.s*1.6, 0, 1).toFixed(3);
  if (sadaEl && !RM) sadaEl.style.transform = `translate(calc(-50% + ${(-sg.px*18).toFixed(1)}px), calc(-50% + ${(-sg.py*12 - sg.s*60).toFixed(1)}px)) scale(${(1 + sg.s*.25).toFixed(3)})`;
  $('#saga .cue').style.opacity = sg.s > .15 ? '0' : '';
}

function toneAt(s){ const i = clamp(Math.floor(s), 0, LAST - 1), f = ease(clamp(s - i, 0, 1)); const a = TONE[SCENES[i].tone], b = TONE[SCENES[i+1].tone]; return a.map((c, k) => mixc(hex(c), hex(b[k]), f)); }

function drawSaga(t){
  if (!sg.live) return;
  requestAnimationFrame(drawSaga);
  if (sg.warp && t - sg.warp > 1500) return;
  const dt = Math.min(.05, (t - sg.lt)/1000 || .016); sg.lt = t;
  stepGlide(t);
  sg.s = RM ? sg.ts : sg.s + (sg.ts - sg.s)*(1 - Math.exp(-dt*5));   // eased follow: the story glides, never jumps
  if (Math.abs(sg.ts - sg.s) < .0005) sg.s = sg.ts;
  place();
  const i = Math.round(clamp(sg.s, 0, LAST)), sc = SCENES[i], {W, H} = sg, tc = toneAt(sg.s), cx = W*(W >= 900 && i < LAST ? .6 : .5) + sg.px*-12;
  const hy = H*(.12 + sc.head*.7);
  for (const g of [nbx, nfx]) { g.setTransform(SDPR,0,0,SDPR,0,0); g.clearRect(0,0,W,H); }
  nbx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 6; k++) {
    const a = t/9000 + k*1.05, r = Math.max(W, H)*(.28 + .06*(k % 3));
    const x = cx + Math.cos(a*(k % 2 ? 1 : -.7))*W*.22, y = H*.5 + Math.sin(a*.8 + k)*H*.2;
    const g = nbx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(tc[k % 2 ? 1 : 2], .16)); g.addColorStop(1, rgba(tc[0], 0));
    nbx.fillStyle = g; nbx.fillRect(0, 0, W, H);
  }
  const br = Math.min(W, H)*(.34 + .02*Math.sin(t/1400));
  let g = nbx.createRadialGradient(cx, hy, 0, cx, hy, br); g.addColorStop(0, 'rgba(255,226,150,.5)'); g.addColorStop(.35, rgba(tc[2], .2)); g.addColorStop(1, 'rgba(0,0,0,0)');
  nbx.fillStyle = g; nbx.fillRect(0, 0, W, H);
  if (!RM) { nbx.save(); nbx.translate(cx, hy); nbx.rotate(t/26000); for (let k = 0; k < 24; k++) { nbx.rotate(Math.PI/12); const L = br*(1.6 + .5*Math.sin(k*2.3 + t/1800)); const lg = nbx.createLinearGradient(0, 0, L, 0); lg.addColorStop(0, rgba(tc[3], .13)); lg.addColorStop(1, rgba(tc[3], 0)); nbx.fillStyle = lg; nbx.beginPath(); nbx.moveTo(0, 0); nbx.lineTo(L, -L*.025); nbx.lineTo(L, L*.025); nbx.fill(); } nbx.restore(); }
  nbx.globalCompositeOperation = 'source-over';
  if (!RM) { const lx = (sg.px + 1)/2*W, ly = (sg.py + 1)/2*H, lg = nbx.createRadialGradient(lx, ly, 0, lx, ly, Math.min(W, H)*.45); lg.addColorStop(0, rgba(tc[3], .14)); lg.addColorStop(1, 'rgba(0,0,0,0)'); nbx.globalCompositeOperation = 'lighter'; nbx.fillStyle = lg; nbx.fillRect(0, 0, W, H); nbx.globalCompositeOperation = 'source-over'; }
  // lotus petals drift down around Brahmā
  const pw = clamp(1 - Math.abs(sg.s - 2)*1.3, 0, 1);
  if (!RM && pw > .05 && sg.petals.length < 46 && Math.random() < .35) sg.petals.push({x: rand(0, W), y: -20, vy: rand(22, 48), vx: rand(-14, 14), r: rand(0, 6.28), vr: rand(-1.2, 1.2), s: rand(6, 13)});
  for (let k = sg.petals.length - 1; k >= 0; k--) { const p = sg.petals[k]; p.y += p.vy*dt; p.x += p.vx*dt + Math.sin(p.y/60)*.4; p.r += p.vr*dt; if (p.y > H + 30) { sg.petals.splice(k, 1); continue; }
    nfx.save(); nfx.translate(p.x, p.y); nfx.rotate(p.r); nfx.globalAlpha = .85*pw; const pg = nfx.createLinearGradient(0, -p.s, 0, p.s); pg.addColorStop(0, '#ffd6e8'); pg.addColorStop(1, '#ff6fae');
    nfx.fillStyle = pg; nfx.beginPath(); nfx.moveTo(0, -p.s); nfx.quadraticCurveTo(p.s*.7, 0, 0, p.s); nfx.quadraticCurveTo(-p.s*.7, 0, 0, -p.s); nfx.fill(); nfx.restore(); }
  // warp: the leap into the cosmos
  if (sg.warp) { const q = clamp((t - sg.warp)/1400, 0, 1), e = q*q; nfx.globalCompositeOperation = 'lighter';
    for (const w of sg.streaks) { const d0 = w.d*(1 + e*7), d1 = d0 + 40 + e*W*.6; nfx.strokeStyle = `rgba(230,236,255,${(1 - q)*.8})`; nfx.lineWidth = w.w; nfx.beginPath(); nfx.moveTo(W/2 + Math.cos(w.a)*d0, H/2 + Math.sin(w.a)*d0); nfx.lineTo(W/2 + Math.cos(w.a)*d1, H/2 + Math.sin(w.a)*d1); nfx.stroke(); }
    nfx.globalCompositeOperation = 'source-over'; if (q >= 1) { sg.live = false; nbx.clearRect(0, 0, W, H); nfx.clearRect(0, 0, W, H); } }
  // planets orbiting the figure: behind on the far side, in front on the near side
  for (const p of sg.planets) {
    const a = p.ph + (RM ? 0 : t/1000*p.sp), x = cx + Math.cos(a)*W*p.r, y = H*.5 + Math.sin(a)*H*p.r*p.tilt, front = Math.sin(a) > 0, s = p.size*(front ? 1.15 : .8)*(Math.min(W, H)/800);
    const c = front ? nfx : nbx, pc = hex(TONE[['vishnu','brahma','devi','shiva'][p.hue]][2]);
    const pg = c.createRadialGradient(x - s*.4, y - s*.4, s*.1, x, y, s); pg.addColorStop(0, rgba(mixc(pc, [255,255,255], .6), 1)); pg.addColorStop(.7, rgba(pc, 1)); pg.addColorStop(1, rgba(mixc(pc, [0,0,0], .7), 1));
    c.globalAlpha = front ? .95 : .55; c.fillStyle = pg; c.beginPath(); c.arc(x, y, s, 0, 6.283); c.fill();
    if (p.hue === 2) { c.strokeStyle = rgba(pc, .6); c.lineWidth = 1; c.beginPath(); c.ellipse(x, y, s*2, s*.55, -.3, 0, 6.283); c.stroke(); }
    c.globalAlpha = 1;
  }
  // sparks drifting upward from the figure
  if (!RM && sg.sparks.length < 140) for (let k = 0; k < 3; k++) sg.sparks.push({x: cx + rand(-W*.2, W*.2), y: H*rand(.45, 1.02), vy: rand(14, 46), vx: rand(-8, 8), life: 0, max: rand(2.5, 6), s: rand(.6, 2.2)});
  nfx.globalCompositeOperation = 'lighter';
  for (let k = sg.sparks.length - 1; k >= 0; k--) { const p = sg.sparks[k]; p.life += dt; if (p.life > p.max) { sg.sparks.splice(k, 1); continue; } p.y -= p.vy*dt; p.x += p.vx*dt + Math.sin(p.life*2 + k)*.2; const a = Math.sin(p.life/p.max*Math.PI);
    nfx.fillStyle = rgba(mixc(tc[3], [255, 215, 140], .5), a*.9); nfx.beginPath(); nfx.arc(p.x, p.y, p.s, 0, 6.283); nfx.fill(); }
  nfx.globalCompositeOperation = 'source-over';
}

/* after the fourteen beats the story plays itself, slowly */
function sagaAfterDrum(){ if (st.intro === 'crack') st.intro = 'egg'; dam.hits.length = 0; dam.playing = false; setTimeout(() => { goScene(1, 2600); startAuto(1); }, 900); }
function closeSaga(then){
  if (!sg.live || sg.warp) return;
  stopAuto(); sg.glide = null;
  sg.warp = performance.now(); sg.streaks = Array.from({length: RM ? 0 : 180}, () => ({a: rand(0, 6.283), d: rand(10, Math.min(sg.W, sg.H)*.4), w: rand(.6, 2.2)}));
  sagaEl.classList.add('gone'); $('#fx').style.opacity = ''; $('#fx').style.zIndex = '';
  setTimeout(() => { sagaEl.hidden = true; sg.live = false; sagaEl.classList.remove('again'); }, RM ? 0 : 1450);
  burst(); if (then) then();
}
/* the Cosmos door: the story again, from the beginning, with the top bar still in reach */
function openSaga(){
  if (sg.live && !sg.warp) return;
  sg.warp = 0; sg.live = true; sg.s = sg.ts = 0; sg.last = -1; sg.petals.length = 0; sg.sparks.length = 0;
  sagaEl.hidden = false; sagaEl.classList.add('again'); sagaEl.scrollTop = 0;
  void sagaEl.offsetWidth; sagaEl.classList.remove('gone');   /* reflow first, so the fade-in still plays */
  leaf.classList.remove('open'); leaf.setAttribute('aria-hidden', 'true'); st.sel = null; st.path = null; setFocus(null);
  document.body.classList.add('saga-on'); $('#alm').classList.add('gone'); $('#hint').classList.add('gone'); $('#tip').hidden = true;
  requestAnimationFrame(drawSaga);
}
$('#skip').onclick = () => closeSaga();
$('#enterC').onclick = () => { if (st.mode === 'cosmos') { history.replaceState(null, '', '#explore'); st.mode = 'explore'; markDoors(); } closeSaga(); };
$('#enterJ').onclick = () => closeSaga(() => { location.hash = 'journeys'; });
$('#enter').onclick = () => { Sound.drone(); strikeDamaru(); };
addEventListener('resize', sagaSize);
sagaSize(); requestAnimationFrame(drawSaga);
