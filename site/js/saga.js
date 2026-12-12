/* ---------- the Trimūrti scroll: Śiva's drum → Brahmā on the lotus → Viṣṇu's cosmic form → the cosmos ----------
   One sticky stage; scroll position drives everything. Each deity turns in 3D to face you as its scene
   arrives and turns away as it leaves, and leans toward your cursor (the "turn"). Behind: a nebula in
   that deity's colours with a gold back-light; in front: rising sparks and orbiting planets. */
const $$ = q => [...document.querySelectorAll(q)];
const DE = G.deities, TONE = DE.tones;
const sagaEl = $('#saga'), stage = $('#stage'), nb = $('#nebB'), nf = $('#nebF');
const nbx = nb.getContext('2d'), nfx = nf.getContext('2d');
const SCENES = [
  {tone:'shiva',  img: DE.saga.shiva,  head:.32},
  {tone:'brahma', img: DE.saga.brahma, head:.18},
  {tone:'vishnu', img: DE.saga.vishnu, head:.24},
  {tone:'vishnu', img: null,           head:.5}
];
const sg = {s:0, px:0, py:0, sparks:[], planets:[], petals:[], streaks:[], warp:0, live:true, last:-1, W:0, H:0};
const hex = h => [1,3,5].map(i => parseInt(h.slice(i, i+2), 16));
const mixc = (a, b, f) => a.map((v, i) => Math.round(v + (b[i] - v)*f));
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/* the scenes' figures, plus the Viśvarūpa echoes: the form repeated in a fan, many faces and arms */
$$('#saga .deity').forEach((fig, i) => {
  const name = SCENES[i].img; if (!name) return;
  const ph = fig.querySelector('.ph'); ph.outerHTML = cosmicFig(name, ph.dataset.alt, SCENES[i].tone);
  if (i === 2) { const fan = fig.querySelector('.fan'); for (let k = -5; k <= 5; k++) if (k) { const e = document.createElement('img'); e.src = `deities/${name}.webp`; e.alt = ''; e.style.setProperty('--k', k); fan.appendChild(e); } }
});
$$('#saga .cap h1, #saga .cap h2').forEach(letters);
if (DE.saga.sadashiva) { const sd = $('#saga .sada'); if (sd) sd.innerHTML = `<img src="deities/${DE.saga.sadashiva}.webp" alt="">`; }
/* Sadāśiva drifts against the cursor, so the dancer seems to stand in front of him */
const sadaEl = $('#saga .sada');
const v1112 = (() => { for (const p of (G.library || [])) for (const v of p.verses) if (/11\.12$/.test(v.label) && /Gītā/.test(v.label)) return v; })();
if (v1112) { $('#vDev').textContent = v1112.dev; $('#vEn').textContent = v1112.en; $('#vSrc').textContent = `${v1112.label}${v1112.tr ? ' · tr. ' + v1112.tr : ''}`; }

function sagaSize(){
  sg.W = innerWidth; sg.H = innerHeight;
  for (const c of [nb, nf]) { c.width = sg.W*DPR; c.height = sg.H*DPR; c.style.width = sg.W + 'px'; c.style.height = sg.H + 'px'; }
  sg.planets = [0,1,2,3].map(i => ({r: (.24 + i*.07), sp: (.07 + i*.025)*(i % 2 ? -1 : 1), ph: i*1.7, size: [9, 5, 14, 6][i], tilt: .28 + i*.05, hue: i}));
}
function sagaProgress(){ const max = sagaEl.scrollHeight - sagaEl.clientHeight; return max > 0 ? sagaEl.scrollTop/max*(SCENES.length - 1) : 0; }

sagaEl.addEventListener('scroll', () => { sg.s = sagaProgress(); const i = Math.round(sg.s); if (i !== sg.last) { onScene(i, sg.last); sg.last = i; } }, {passive:true});
sagaEl.addEventListener('pointermove', e => { sg.px = e.clientX/innerWidth*2 - 1; sg.py = e.clientY/innerHeight*2 - 1; });
function onScene(i, prev){
  $$('#rail button').forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
  if (prev < 0 || !Sound.live) return;
  if (i === 1) Sound.bell(523, .1);          // Brahmā: a temple bell
  if (i === 2) Sound.conch();                 // Viṣṇu: the śaṅkha
  if (i === 3) Sound.bell(392, .12);
}
$$('#rail button').forEach((b, k) => b.onclick = () => goScene(k));
function goScene(k){ const max = sagaEl.scrollHeight - sagaEl.clientHeight; sagaEl.scrollTo({top: max*k/(SCENES.length - 1), behavior: RM ? 'auto' : 'smooth'}); }

/* the turn: arriving, the figure is turned aside; at centre it faces you; leaving, it turns away */
function place(){
  $$('#saga .sc').forEach((sc, i) => {
    const q = sg.s - i, a = clamp(1 - Math.abs(q)*1.35, 0, 1);
    sc.style.opacity = a.toFixed(3); sc.style.visibility = a > .01 ? 'visible' : 'hidden';
    sc.classList.toggle('on', Math.abs(q) < .5);
    const fig = sc.querySelector('.turn'); if (!fig) return;
    const ry = RM ? 0 : -q*42 + sg.px*10, rx = RM ? 0 : sg.py*-5 + Math.abs(q)*6;
    fig.style.transform = `translate3d(${(RM ? 0 : q*-6).toFixed(2)}vw, ${(q*-5).toFixed(2)}vh, 0) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) scale(${(1 - Math.abs(q)*.12).toFixed(3)})`;
  });
  $('#fx').style.opacity = clamp(1 - sg.s*1.6, 0, 1).toFixed(3);
  if (sadaEl && !RM) sadaEl.style.transform = `translate(calc(-50% + ${(-sg.px*18).toFixed(1)}px), calc(-50% + ${(-sg.py*12 - sg.s*60).toFixed(1)}px)) scale(${(1 + sg.s*.25).toFixed(3)})`;
  $('#saga .cue').style.opacity = sg.s > .15 ? '0' : '';   // the ḍamaru belongs to Śiva's scene
}

function toneAt(s){ const i = clamp(Math.floor(s), 0, SCENES.length - 2), f = ease(clamp(s - i, 0, 1)); const a = TONE[SCENES[i].tone], b = TONE[SCENES[i+1].tone]; return a.map((c, k) => mixc(hex(c), hex(b[k]), f)); }

function drawSaga(t){
  if (!sg.live) return;
  requestAnimationFrame(drawSaga);
  if (sg.warp && t - sg.warp > 900) return;
  place();
  const {W, H} = sg, tc = toneAt(sg.s), cx = W/2 + sg.px*-12, i = Math.round(clamp(sg.s, 0, SCENES.length - 1)), sc = SCENES[i];
  const hy = H*(.12 + sc.head*.7);
  for (const g of [nbx, nfx]) { g.setTransform(DPR,0,0,DPR,0,0); g.clearRect(0,0,W,H); }
  // nebula: drifting clouds in the deity's colours
  nbx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 6; k++) {
    const a = t/9000 + k*1.05, r = Math.max(W, H)*(.28 + .06*(k % 3));
    const x = cx + Math.cos(a*(k % 2 ? 1 : -.7))*W*.22, y = H*.5 + Math.sin(a*.8 + k)*H*.2;
    const g = nbx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(tc[k % 2 ? 1 : 2], .16)); g.addColorStop(1, rgba(tc[0], 0));
    nbx.fillStyle = g; nbx.fillRect(0, 0, W, H);
  }
  // gold back-light behind the head, breathing
  const br = Math.min(W, H)*(.34 + .02*Math.sin(t/1400));
  let g = nbx.createRadialGradient(cx, hy, 0, cx, hy, br); g.addColorStop(0, 'rgba(255,226,150,.55)'); g.addColorStop(.35, rgba(tc[2], .22)); g.addColorStop(1, 'rgba(0,0,0,0)');
  nbx.fillStyle = g; nbx.fillRect(0, 0, W, H);
  // rays of light turning slowly
  if (!RM) { nbx.save(); nbx.translate(cx, hy); nbx.rotate(t/26000); for (let k = 0; k < 24; k++) { nbx.rotate(Math.PI/12); const L = br*(1.6 + .5*Math.sin(k*2.3 + t/1800)); const lg = nbx.createLinearGradient(0, 0, L, 0); lg.addColorStop(0, rgba(tc[3], .14)); lg.addColorStop(1, rgba(tc[3], 0)); nbx.fillStyle = lg; nbx.beginPath(); nbx.moveTo(0, 0); nbx.lineTo(L, -L*.025); nbx.lineTo(L, L*.025); nbx.fill(); } nbx.restore(); }
  nbx.globalCompositeOperation = 'source-over';
  // a spotlight that follows the cursor
  if (!RM) { const lx = (sg.px + 1)/2*W, ly = (sg.py + 1)/2*H, lg = nbx.createRadialGradient(lx, ly, 0, lx, ly, Math.min(W, H)*.45); lg.addColorStop(0, rgba(tc[3], .16)); lg.addColorStop(1, 'rgba(0,0,0,0)'); nbx.globalCompositeOperation = 'lighter'; nbx.fillStyle = lg; nbx.fillRect(0, 0, W, H); nbx.globalCompositeOperation = 'source-over'; }
  // lotus petals drift down around Brahmā
  const pw = clamp(1 - Math.abs(sg.s - 1)*1.4, 0, 1);
  if (!RM && pw > .05 && sg.petals.length < 46 && Math.random() < .35) sg.petals.push({x: rand(0, W), y: -20, vy: rand(22, 48), vx: rand(-14, 14), r: rand(0, 6.28), vr: rand(-1.2, 1.2), s: rand(6, 13)});
  for (let k = sg.petals.length - 1; k >= 0; k--) { const p = sg.petals[k]; p.y += p.vy/60; p.x += p.vx/60 + Math.sin(p.y/60)*.4; p.r += p.vr/60; if (p.y > H + 30) { sg.petals.splice(k, 1); continue; }
    nfx.save(); nfx.translate(p.x, p.y); nfx.rotate(p.r); nfx.globalAlpha = .85*pw; const pg = nfx.createLinearGradient(0, -p.s, 0, p.s); pg.addColorStop(0, '#ffd6e8'); pg.addColorStop(1, '#ff6fae');
    nfx.fillStyle = pg; nfx.beginPath(); nfx.moveTo(0, -p.s); nfx.quadraticCurveTo(p.s*.7, 0, 0, p.s); nfx.quadraticCurveTo(-p.s*.7, 0, 0, -p.s); nfx.fill(); nfx.restore(); }
  // warp: the leap into the cosmos
  if (sg.warp) { const q = clamp((t - sg.warp)/900, 0, 1); nfx.globalCompositeOperation = 'lighter';
    for (const w of sg.streaks) { const d0 = w.d*(1 + q*7), d1 = d0 + 40 + q*q*W*.6; nfx.strokeStyle = `rgba(230,236,255,${(1 - q)*.8})`; nfx.lineWidth = w.w; nfx.beginPath(); nfx.moveTo(W/2 + Math.cos(w.a)*d0, H/2 + Math.sin(w.a)*d0); nfx.lineTo(W/2 + Math.cos(w.a)*d1, H/2 + Math.sin(w.a)*d1); nfx.stroke(); }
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
  for (let k = sg.sparks.length - 1; k >= 0; k--) { const p = sg.sparks[k]; p.life += 1/60; if (p.life > p.max) { sg.sparks.splice(k, 1); continue; } p.y -= p.vy/60; p.x += p.vx/60 + Math.sin(p.life*2 + k)*.2; const a = Math.sin(p.life/p.max*Math.PI);
    nfx.fillStyle = rgba(mixc(tc[3], [255, 215, 140], .5), a*.9); nfx.beginPath(); nfx.arc(p.x, p.y, p.s, 0, 6.283); nfx.fill(); }
  nfx.globalCompositeOperation = 'source-over';
}

function sagaAfterDrum(){ st.intro = 'egg'; dam.hits.length = 0; setTimeout(() => goScene(1), 500); }
function closeSaga(then){
  if (!sg.live || sg.warp) return;
  if (sg.warp) return;
  sg.warp = performance.now(); sg.streaks = Array.from({length: RM ? 0 : 180}, () => ({a: rand(0, 6.283), d: rand(10, Math.min(sg.W, sg.H)*.4), w: rand(.6, 2.2)}));
  sagaEl.classList.add('gone'); $('#fx').style.opacity = ''; $('#fx').style.zIndex = '';
  setTimeout(() => { sagaEl.hidden = true; sg.live = false; }, RM ? 0 : 950);
  burst(); if (then) then();
}
$('#skip').onclick = () => closeSaga();
$('#enterC').onclick = () => closeSaga();
$('#enterJ').onclick = () => closeSaga(() => { location.hash = 'journeys'; });
$('#enter').onclick = () => { Sound.drone(); strikeDamaru(); };
addEventListener('resize', sagaSize);
sagaSize(); requestAnimationFrame(drawSaga);
