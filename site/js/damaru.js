/* ---------- sound: ḍamaru strikes, tānpurā drone, temple bell (all synthesised, no files) ---------- */
const Sound = (() => {
  let ac = null, master = null, noise = null, loop = 0, on = true;
  try { on = localStorage.getItem('brahmanda.sound') !== '0'; } catch(e) {}
  function ensure(){
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); master = ac.createGain(); master.gain.value = on ? 1 : 0; master.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate*.5, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random()*2-1; }
    if (ac.state === 'suspended') ac.resume(); return ac;
  }
  function env(g, t, peak, dec){ g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t+.004); g.gain.exponentialRampToValueAtTime(.0001, t+dec); }
  /* one head of the drum: a pitched membrane that drops in pitch, plus the slap of the bead */
  function strike(side, gain=1){ if (!ensure()) return; const t = ac.currentTime, f0 = side ? 300 : 236;
    const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f0*1.7, t); o.frequency.exponentialRampToValueAtTime(f0*.6, t+.17); env(g, t, .5*gain, .24); o.connect(g).connect(master); o.start(t); o.stop(t+.26);
    const n = ac.createBufferSource(), bp = ac.createBiquadFilter(), ng = ac.createGain(); n.buffer = noise; bp.type = 'bandpass'; bp.frequency.value = side ? 2100 : 1600; bp.Q.value = 1.4; env(ng, t, .32*gain, .07); n.connect(bp).connect(ng).connect(master); n.start(t); n.stop(t+.08); }
  /* a plucked tānpurā string: two detuned saws through a soft low-pass, long decay */
  function pluck(f, gain){ const t = ac.currentTime, lp = ac.createBiquadFilter(), g = ac.createGain(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(700, t+3); lp.connect(g).connect(master);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain, t+.03); g.gain.exponentialRampToValueAtTime(.0001, t+4.2);
    for (const d of [1, 1.0035]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f*d; o.connect(lp); o.start(t); o.stop(t+4.3); } }
  function drone(){ if (!ensure() || loop) return; const seq = [196, 261.63, 261.63, 130.81]; let i = 0;  // Pa Sa Sa Sa
    const hum = ac.createOscillator(), hg = ac.createGain(); hum.frequency.value = 65.4; hg.gain.setValueAtTime(0, ac.currentTime); hg.gain.linearRampToValueAtTime(.05, ac.currentTime+5); hum.connect(hg).connect(master); hum.start();
    loop = setInterval(() => { if (document.hidden) return; pluck(seq[i++ % 4], .028); }, 1300); }
  function bell(f=620, gain=.12){ if (!ensure()) return; const t = ac.currentTime; for (const [m, a, d] of [[1, 1, 2.6], [2.76, .45, 1.6], [5.4, .25, .9], [8.9, .12, .5]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f*m; env(g, t, gain*a, d); o.connect(g).connect(master); o.start(t); o.stop(t+d+.05); } }
  function thud(){ if (!ensure()) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(60, t+.25); env(g, t, .35, .3); o.connect(g).connect(master); o.start(t); o.stop(t+.32); }
  function set(v){ on = v; try { localStorage.setItem('brahmanda.sound', v ? '1' : '0'); } catch(e) {} if (master) master.gain.setTargetAtTime(v ? 1 : 0, ac.currentTime, .08); if (v) drone(); markSound(); }
  /* the śaṅkha: a conch's breathy horn, swelling then fading */
  function conch(){ if (!ensure()) return; const t = ac.currentTime, lp = ac.createBiquadFilter(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
    lp.type = 'lowpass'; lp.Q.value = 5; lp.frequency.setValueAtTime(420, t); lp.frequency.linearRampToValueAtTime(1400, t+.45); lp.frequency.linearRampToValueAtTime(900, t+2.2);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t+.4); g.gain.setValueAtTime(.16, t+1.5); g.gain.exponentialRampToValueAtTime(.0001, t+2.5);
    lfo.frequency.value = 5.2; lg.gain.value = 2.5; lfo.connect(lg); lp.connect(g).connect(master);
    for (const f of [220, 221.6, 440.5]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f*.96, t); o.frequency.linearRampToValueAtTime(f, t+.35); lg.connect(o.frequency); o.connect(lp); o.start(t); o.stop(t+2.6); }
    lfo.start(t); lfo.stop(t+2.6); }
  return { strike, drone, bell, thud, conch, set, tap: i => strike(i % 2, .35), get on(){ return on; }, get live(){ return !!ac; } };
})();
function markSound(){ const b = $('#snd'); if (!b) return; b.setAttribute('aria-pressed', String(Sound.on)); b.setAttribute('aria-label', Sound.on ? 'Mute sound' : 'Turn sound on'); b.innerHTML = Sound.on ? '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="m17 9 5 6M22 9l-5 6"/></svg>'; }

/* ---------- intro: Śiva's ḍamaru ----------
   Tradition (Nandikeśvara's Kāśikā) tells that at the end of his dance Śiva sounded the
   ḍamaru fourteen times, and from it came the fourteen Māheśvara Sūtras, the sounds of Sanskrit. */
const SUTRAS = ['अइउण्','ऋऌक्','एओङ्','ऐऔच्','हयवरट्','लण्','ञमङणनम्','झभञ्','घढधष्','जबगडदश्','खफछठथचटतव्','कपय्','शषसर्','हल्'];
const dam = {hits:[], words:[], sparks:[], flash:0, twist:0, n:0};
function strikeDamaru(){
  const again = sg.live && st.intro === 'done';          // the story reopened from the Cosmos door: the drum plays again
  if ((st.intro !== 'egg' && !again) || dam.playing) return;
  dam.playing = true; dam.words.length = 0; dam.sparks.length = 0;
  if (!again) { st.intro = 'crack'; st.introT = performance.now(); }
  Sound.drone();
  if (RM) { sg.live ? sagaAfterDrum() : burst(); return; }
  let at = 0; SUTRAS.forEach((w, i) => { at += i < 4 ? 300 : Math.max(120, 260 - i*12); setTimeout(() => {
    const side = i % 2; Sound.strike(side, 1); dam.n = i + 1; const t = performance.now(); dam.hits.push({side, t});
    const a = -Math.PI/2 + (i - 6.5)*.36 + rand(-.08,.08); dam.words.push({w, a, t, d: rand(.9, 1.15)});
    for (let k = 0; k < 14; k++) dam.sparks.push({a: rand(0, 6.283), v: rand(.15, .55), t, side});
    if (i === SUTRAS.length - 1) setTimeout(sg.live ? sagaAfterDrum : burst, 420);
  }, at); });
}
function drawIntro(t){
  const g = fctx; g.setTransform(DPR,0,0,DPR,0,0); g.clearRect(0,0,W,H);
  if (st.intro === 'done' && !(sg.live && (dam.playing || dam.words.length))) return;
  // in the story the drum is Śiva's own: the sounds burst from him, no drawn drum
  const cx = sg.live && W >= 900 ? W*.6 : W/2, cy = sg.live ? H*(W > 860 ? .4 : .32) : H*.5, R = Math.min(W, H)*(sg.live ? .1 : .12);
  if (st.intro === 'egg' || st.intro === 'crack' || sg.live) {
    const playing = st.intro === 'crack' || dam.playing, last = dam.hits[dam.hits.length-1];
    const kick = last ? Math.exp(-(t - last.t)/90) : 0;
    const tw = playing ? (last && last.side ? 1 : -1)*.32*(1 - kick*.4) : .14*Math.sin(t/900);
    dam.twist = lerp(dam.twist, tw, .25);
    // breathing aura + rings from each strike
    if (!sg.live) g.drawImage(sprite('#ffcf6b'), cx-R*3.6, cy-R*3.6, R*7.2, R*7.2);
    if (!sg.live) for (let i = 0; i < 4; i++) { const ph = (t/2800 + i/4) % 1; g.strokeStyle = `rgba(231,181,74,${.3*(1-ph)})`; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R*(1.4 + ph*2.8), 0, 6.283); g.stroke(); }
    for (const h of dam.hits) { const q = (t - h.t)/900; if (q > 1) continue; const hx = sg.live ? cx : cx + (h.side ? 1 : -1)*R*.95; g.strokeStyle = `rgba(255,214,140,${.8*(1-q)})`; g.lineWidth = 2*(1-q) + .5; g.beginPath(); g.arc(hx, cy, R*(.3 + q*3.2), 0, 6.283); g.stroke(); }
    // trident and drum (only when the drum stands alone, outside the story)
    if (!sg.live) { g.save(); g.translate(cx, cy); { g.strokeStyle = 'rgba(246,213,138,.85)'; g.lineWidth = Math.max(2, R*.05); g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, R*2.6); g.lineTo(0, -R*2.05); g.moveTo(-R*.62, -R*1.45); g.quadraticCurveTo(-R*.6, -R*.95, 0, -R*.95); g.quadraticCurveTo(R*.6, -R*.95, R*.62, -R*1.45);
    g.moveTo(-R*.62, -R*1.45); g.lineTo(-R*.5, -R*2.05); g.moveTo(R*.62, -R*1.45); g.lineTo(R*.5, -R*2.05); g.stroke();
    g.fillStyle = '#f6d58a'; for (const x of [-R*.5, 0, R*.5]) { g.beginPath(); g.moveTo(x - R*.09, -R*2.0); g.lineTo(x, -R*2.32); g.lineTo(x + R*.09, -R*2.0); g.fill(); } }
    // the ḍamaru, twisting at the wrist
    g.rotate(dam.twist);
    const hw = R*1.05, hh = R*.72, waist = R*.16;
    const body = g.createLinearGradient(-hw, 0, hw, 0); for (const [o, c] of [[0,'#0b1e3a'],[.3,'#1f5f86'],[.45,'#7a4fd0'],[.5,'#ffd27a'],[.55,'#7a4fd0'],[.7,'#1f5f86'],[1,'#0b1e3a']]) body.addColorStop(o, c);
    g.fillStyle = body; g.beginPath(); g.moveTo(-hw, -hh); g.lineTo(-waist, -waist*1.1); g.lineTo(waist, -waist*1.1); g.lineTo(hw, -hh); g.lineTo(hw, hh); g.lineTo(waist, waist*1.1); g.lineTo(-waist, waist*1.1); g.lineTo(-hw, hh); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,230,170,.55)'; g.lineWidth = 1; for (let k = 1; k < 6; k++) { const x = -hw + (hw - waist)*k/6, y = lerp(hh, waist*1.1, k/6); g.beginPath(); g.moveTo(x, -y); g.lineTo(-x, y); g.moveTo(x, y); g.lineTo(-x, -y); g.stroke(); }
    for (const side of [-1, 1]) { const hit = last && (last.side ? 1 : -1) === side ? kick : 0; const mg = g.createRadialGradient(side*hw, 0, 0, side*hw, 0, hh); mg.addColorStop(0, `rgba(255,${240 + 15*hit},${210 + 45*hit},1)`); mg.addColorStop(.35, 'rgba(160,190,255,.95)'); mg.addColorStop(1, 'rgba(60,40,140,.95)');
      g.fillStyle = mg; g.beginPath(); g.ellipse(side*hw, 0, R*.2, hh, 0, 0, 6.283); g.fill(); g.strokeStyle = 'rgba(255,214,140,.9)'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.85)'; for (let k = 0; k < 14; k++) { const a = k*.9 + t/700*side, rr = hh*(.15 + k*.055); g.fillRect(side*hw + Math.cos(a)*R*.2*rr/hh - .8, Math.sin(a)*rr - .8, 1.6, 1.6); } }
    g.fillStyle = '#e7b54a'; g.fillRect(-waist*1.25, -waist*1.3, waist*2.5, waist*2.6);
    // two beads on cords swing to the struck head
    const sw = playing ? (last && last.side ? 1 : -1)*(1 - kick*.15) : Math.sin(t/450)*.5;
    for (const k of [-1, 1]) { const ang = sw*1.05 + k*.12, L = R*1.0; const bx = Math.sin(ang)*L, by = Math.cos(ang)*L*.55 + R*.1;
      g.strokeStyle = '#f6d58a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, waist); g.quadraticCurveTo(bx*.5, by*.9, bx, by); g.stroke(); g.fillStyle = '#ffe9b8'; g.beginPath(); g.arc(bx, by, R*.075, 0, 6.283); g.fill(); }
    g.restore(); }
    // sparks and the sūtras flying out
    for (let i = dam.sparks.length-1; i >= 0; i--) { const s = dam.sparks[i], q = (t - s.t)/1100; if (q > 1) { dam.sparks.splice(i,1); continue; } const d = R*(1 + q*6*s.v*3); g.fillStyle = `rgba(255,220,150,${1-q})`; g.fillRect(cx + (sg.live ? 0 : (s.side ? 1 : -1)*R*.9) + Math.cos(s.a)*d - 1, cy + Math.sin(s.a)*d - 1, 2.4, 2.4); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const w of dam.words) { const q = clamp((t - w.t)/2600, 0, 1); const d = R*(1.4 + outExpo(q)*2.6*w.d); g.globalAlpha = q < .8 ? 1 : (1 - q)*5; g.fillStyle = '#ffe2a6'; g.font = `${Math.round(R*.34)}px "Tiro Devanagari Sanskrit"`; g.fillText(w.w, cx + Math.cos(w.a)*d, cy + Math.sin(w.a)*d); }
    g.globalAlpha = 1;
    if (playing && dam.n) { g.fillStyle = 'rgba(244,233,207,.7)'; g.font = '600 14px "Source Sans 3"'; g.fillText(`${dam.n} of 14 · Māheśvara Sūtras`, cx, cy + R*2.95); }
  }
  if (dam.flash > 0) { const a = dam.flash*Math.max(0, 1 - (t - st.introT)/600); if (a <= 0) dam.flash = 0; else { g.fillStyle = `rgba(255,246,220,${a})`; g.fillRect(0,0,W,H); } }
}
function burst(){
  st.intro = 'settle'; st.introT = performance.now(); dam.flash = RM ? 0 : 1; Sound.bell(392, .14);
  N.forEach(n => { n.delay = Math.hypot(n.x, n.y)/1500*.45 + Math.random()*.15; n.ip = [0,0]; n.ia = 0; });
  Object.assign(cam, pose(view), {dist: pose(view).dist*.22, pitch: view === 'chart' ? 1.565 : 1.2}); flyTo(pose(view), RM ? 0 : 3400);
  document.body.classList.remove('saga-on');
  setTimeout(() => { $('#top').classList.remove('gone'); $('#alm').classList.remove('gone'); $('#hint').classList.remove('gone'); }, RM ? 0 : 1600);
}
function updateIntro(t){
  if (st.intro !== 'settle') { st.chart = st.intro === 'done' ? 1 : 0; return; }
  const p = RM ? 1 : clamp((t - st.introT)/3400, 0, 1);
  st.chart = ease(clamp(p*1.25 - .1, 0, 1));
  for (const n of N) { const q = clamp((p - n.delay)/(1 - n.delay*.9), 0, 1); const e = outBack(q); n.ip = [n.x*e, n.y*e]; n.ia = clamp(q*3, 0, 1); }
  if (p >= 1) { st.intro = 'done'; N.forEach(n => { delete n.ip; delete n.ia; }); try { sessionStorage.setItem('brahmanda.seen','1'); } catch(e) {} }
}
