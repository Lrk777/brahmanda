/* ---------- 3D sky: one scene, two camera poses ----------
   The kuṇḍalī is the floor (y = 0). In "cosmos" the camera tilts and orbits and every
   figure rises to its loka (asuras sink to pātāla). In "chart" the camera looks straight
   down and heights flatten, so the birth-chart reads as before. */
const sky = $('#sky'), ctx = sky.getContext('2d'), fx = $('#fx'), fctx = fx.getContext('2d');
let W = 0, H = 0, DPR = 1, F = 800;
const cam = {tx:0, ty:60, tz:0, yaw:.6, pitch:.46, dist:3600, ox:0, oy:0};
let tween = null, view = 'cosmos', chartT = 0, lastInput = 0;
const TIER = {brahman:150, divya:360, deva:300, devi:270, avatara:210, rishi:130, acharya:80, raja:30, grantha:0, asura:-280};
const hash01 = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 1000 / 1000; };
N.forEach(n => { n.h = TIER[n.c] + (n.c === 'brahman' ? 0 : (hash01(n.id) - .5) * 120); });

const sprites = {};
function sprite(col){ if (sprites[col]) return sprites[col]; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64,64,0,64,64,64); gr.addColorStop(0,col); gr.addColorStop(.18,col+'cc'); gr.addColorStop(.45,col+'33'); gr.addColorStop(1,col+'00'); g.fillStyle = gr; g.fillRect(0,0,128,128); return sprites[col] = c; }

/* ---------- state ---------- */
const st = {sel:null, focus:null, path:null, ghosts:[], journey:null, intro:'egg', introT:0, chart:0, mode:'explore'};
function setFocus(n){ st.focus = n ? new Set([n, ...n.adj.map(e => e.a===n ? e.b : e.a)]) : null; }

/* ---------- camera ---------- */
let B = null;
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const unit = v => { const l = Math.hypot(...v) || 1; return [v[0]/l, v[1]/l, v[2]/l]; };
function basis(){
  const cp = Math.cos(cam.pitch), C = [cam.tx + cam.dist*cp*Math.sin(cam.yaw), cam.ty + cam.dist*Math.sin(cam.pitch), cam.tz + cam.dist*cp*Math.cos(cam.yaw)];
  const f = unit([cam.tx-C[0], cam.ty-C[1], cam.tz-C[2]]), r = unit(cross(f, [0,1,0])), u = cross(r, f); B = {C, f, r, u};
}
/* world -> [sx, sy, scale, depth] or null when behind the camera */
function P(x, y, z){ const dx = x-B.C[0], dy = y-B.C[1], dz = z-B.C[2]; const d = dx*B.f[0]+dy*B.f[1]+dz*B.f[2]; if (d < 30) return null; const s = F/d;
  return [W/2 + cam.ox + (dx*B.r[0]+dy*B.r[1]+dz*B.r[2])*s, H/2 + cam.oy - (dx*B.u[0]+dy*B.u[1]+dz*B.u[2])*s, s, d]; }
const fitDist = () => F*1120/(Math.min(W, H-90)/2);
const sFit = () => F/fitDist();
function wpos(n){ const x = n.ip ? n.ip[0] : n.x, z = n.ip ? n.ip[1] : n.y; return [x, n.h*(1-chartT)*(n.ia ?? 1), z]; }
function pose(v){ return v === 'chart' ? {tx:0, ty:0, tz:0, yaw:0, pitch:1.565, dist:fitDist(), ox:0, oy:-10} : {tx:0, ty:60, tz:0, yaw:cam.yaw, pitch:.5, dist:fitDist()*1.08, ox:0, oy:H*.06}; }
function flyTo(to, dur=1100){ if (RM) dur = 0; const from = {...cam}; let dy = (to.yaw ?? cam.yaw) - cam.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); tween = {from, to:{...cam, ...to, yaw: cam.yaw + dy}, t0:performance.now(), dur}; }
function home(){ flyTo(pose(view)); }
function sideOffset(){ return innerWidth > 860 ? {ox:-210, oy:0} : {ox:0, oy:-H*.22}; }
/* bring a set of figures into view, leaving room for the side panel */
function focus(nodes, dur=1100){
  const ps = nodes.map(n => [n.x, n.h*(1-chartT), n.y]); const c = [0,1,2].map(i => ps.reduce((a,p) => a+p[i], 0)/ps.length);
  const spread = Math.max(nodes.length > 1 ? 300 : 620, ...ps.map(p => Math.hypot(p[0]-c[0], p[2]-c[2])*1.25));
  const room = innerWidth > 860 ? (W-440)/2 : Math.min(W, H*.45)/2;
  flyTo({tx:c[0], ty:c[1], tz:c[2], dist: clamp(F*spread/room, 700, fitDist()*1.6), ...sideOffset()}, dur);
}
function setView(v){ if (v === view) return; view = v; try { localStorage.setItem('brahmanda.view', v); } catch(e) {} document.querySelectorAll('#viewT button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v))); if (st.sel) focus([st.sel]); else home(); }

/* ---------- far stars (a sphere around the scene) ---------- */
let stars = [];
function makeStars(){ stars = Array.from({length: 1100}, () => { const u = rand(-1,1), a = rand(0,6.283), r = Math.sqrt(1-u*u); return {x:Math.cos(a)*r*14000, y:u*14000, z:Math.sin(a)*r*14000, r:Math.random()*1.4+.3, a:Math.random()*.7+.2, f:rand(.5,2), ph:rand(0,6.3)}; }); }
function resize(){
  DPR = Math.min(1.5, devicePixelRatio||1); W = innerWidth; H = innerHeight; F = Math.min(W, H)*1.15;
  for (const c of [sky, fx]) { c.width = W*DPR; c.height = H*DPR; c.style.width = W+'px'; c.style.height = H+'px'; }
  if (!tween) Object.assign(cam, pose(view), st.sel ? {} : {});
  placeHouseLabels();
}

/* ---------- backdrop: the cosmic form behind everything ---------- */
const ART = {}; /* name -> feathered canvas */
function feather(img, soft){ const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'destination-in'; const R = Math.min(c.width, c.height)*.58; const gr = g.createRadialGradient(c.width/2, c.height*.45, R*soft, c.width/2, c.height*.45, R); gr.addColorStop(0,'#000'); gr.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0,0,c.width,c.height); return c; }
for (const [k, file] of [['viśvarūpa', G.deities.saga.vishnu], ['brahmā', G.deities.figures.brahma], ['śiva', 'shiva-cosmic']]) { const im = new Image(); im.onload = () => { ART[k] = im; }; im.src = `deities/${file}.webp`; }
const meteors = []; let nextMeteor = 0;
function drawMeteors(t){
  if (RM || chartT > .5) return;
  if (t > nextMeteor) { nextMeteor = t + rand(2500, 7000); const a = rand(.35, .75); meteors.push({x: rand(W*.1, W*.9), y: rand(-20, H*.3), a, v: rand(700, 1200), t0: t, L: rand(80, 200)}); }
  for (let i = meteors.length - 1; i >= 0; i--) { const m = meteors[i], q = (t - m.t0)/1000; if (q > 1.1) { meteors.splice(i, 1); continue; }
    const x = m.x + Math.cos(m.a)*m.v*q, y = m.y + Math.sin(m.a)*m.v*q, g = ctx.createLinearGradient(x, y, x - Math.cos(m.a)*m.L, y - Math.sin(m.a)*m.L);
    g.addColorStop(0, `rgba(255,248,230,${.9*(1 - q/1.1)})`); g.addColorStop(1, 'rgba(255,248,230,0)'); ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(m.a)*m.L, y - Math.sin(m.a)*m.L); ctx.stroke(); }
}
function drawBackdrop(t){
  const a = (1 - chartT) * clamp(st.chart, 0, 1); if (a <= .01) return;
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  const par = Math.sin(cam.yaw)*W*.03, breathe = RM ? 1 : 1 + .012*Math.sin(t/2600);
  const v = ART['viśvarūpa']; if (v) { const h = H*1.1*breathe, w = h*v.width/v.height, x = W/2 + cam.ox*.4 + par, y = H*.47 + cam.oy*.3;
    // the cosmic form: the figure repeated in a slow fan, many faces and arms
    for (let k = -4; k <= 4; k++) { if (!k) continue; ctx.save(); ctx.translate(x, y + h*.42); ctx.rotate(k*.2 + (RM ? 0 : Math.sin(t/7000)*.03*k)); ctx.globalAlpha = .06*a; ctx.drawImage(v, -w/2, -h*.92, w, h); ctx.restore(); }
    ctx.globalAlpha = .34*a; ctx.drawImage(v, x - w/2, y - h/2, w, h); }
  if (W > 1100) for (const [k, side] of [['brahmā', -1], ['śiva', 1]]) { const im = ART[k]; if (!im) continue; const h = H*.5, w = h*im.width/im.height; ctx.globalAlpha = .2*a; ctx.drawImage(im, W/2 + side*W*.36 - w/2 + par*1.6 + cam.ox*.2, H*.42 - h/2, w, h); }
  ctx.restore();
  // keep the middle dark enough for the stars to read
  const vg = ctx.createRadialGradient(W/2, H*.55, 0, W/2, H*.55, Math.min(W, H)*.6); vg.addColorStop(0, `rgba(6,5,26,${.55*a})`); vg.addColorStop(1, 'rgba(6,5,26,0)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

/* ---------- floor: the kuṇḍalī ---------- */
const C = 1000, SEG = [[-C,-C,C,-C],[C,-C,C,C],[C,C,-C,C],[-C,C,-C,-C],[-C,-C,C,C],[C,-C,-C,C],[0,-C,C,0],[C,0,0,C],[0,C,-C,0],[-C,0,0,-C]];
function line3(a, b, steps=1){ let p0 = P(...a); for (let i = 1; i <= steps; i++) { const q = i/steps; const p1 = P(lerp(a[0],b[0],q), lerp(a[1],b[1],q), lerp(a[2],b[2],q)); if (p0 && p1) { ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); } p0 = p1; } }
function drawFloor(p){
  if (p <= 0) return;
  ctx.lineCap = 'round';
  for (const r of REALMS) { const pts = r.poly.map(q => P(q[0], 0, q[1])); if (pts.some(x => !x)) continue; const c = P(r.cx, 0, r.cy); if (!c) continue;
    const g = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], 520*c[2]); g.addColorStop(0, r.col + Math.round(.08*255*p).toString(16).padStart(2,'0')); g.addColorStop(1, r.col + '00');
    ctx.fillStyle = g; ctx.beginPath(); pts.forEach((q,i) => i ? ctx.lineTo(q[0],q[1]) : ctx.moveTo(q[0],q[1])); ctx.closePath(); ctx.fill(); }
  const o = 34;
  ctx.strokeStyle = `rgba(231,181,74,${.22*p})`; ctx.lineWidth = 1; ctx.beginPath();
  line3([-C-o,0,-C-o],[C+o,0,-C-o],4); line3([C+o,0,-C-o],[C+o,0,C+o],4); line3([C+o,0,C+o],[-C-o,0,C+o],4); line3([-C-o,0,C+o],[-C-o,0,-C-o],4);
  for (let v = -C; v <= C; v += 50) { const t = (v%250===0 ? 16 : 7)*p; line3([v,0,-C-o],[v,0,-C-o+t]); line3([v,0,C+o],[v,0,C+o-t]); line3([-C-o,0,v],[-C-o+t,0,v]); line3([C+o,0,v],[C+o-t,0,v]); }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(231,181,74,.62)'; ctx.lineWidth = 1.3; ctx.beginPath();
  SEG.forEach((s,i) => { const q = clamp(p*SEG.length - i*.6, 0, 1); if (q <= 0) return; line3([s[0],0,s[1]], [lerp(s[0],s[2],q),0,lerp(s[1],s[3],q)], 6); });
  ctx.stroke();
}
function drawHouseLabels(p){
  if (p < .3) return;
  for (const r of REALMS) {
    const q = P(r.lx, 0, r.ly); if (!q) continue; const [x, y, s] = q;
    const fs = clamp(40*s, 11, 34), es = clamp(fs*.42, 11, 15), lines = r.lines || [r.n];
    ctx.globalAlpha = clamp((p-.3)/.7, 0, 1) * (st.focus ? .35 : .85) * (chartT > .5 || !r.clear ? 1 : .8);
    if (!r.clear) { const pw = 150, ph = fs*1.5 + lines.length*15 + 10, cy = y + ph*.2; const gr = ctx.createRadialGradient(x, cy, 0, x, cy, pw); gr.addColorStop(0,'rgba(6,5,26,.82)'); gr.addColorStop(.6,'rgba(6,5,26,.5)'); gr.addColorStop(1,'rgba(6,5,26,0)'); ctx.save(); ctx.fillStyle = gr; ctx.translate(x, cy); ctx.scale(1, ph/pw*1.2); ctx.translate(-x, -cy); ctx.fillRect(x-pw, cy-pw, 2*pw, 2*pw); ctx.restore(); }
    ctx.textAlign = 'center'; ctx.fillStyle = '#e7b54a'; ctx.font = `${fs}px "Tiro Devanagari Sanskrit"`; ctx.fillText(r.d, x, y);
    ctx.fillStyle = '#bdb093'; ctx.font = `600 ${es}px "Source Sans 3"`; lines.forEach((l, i) => ctx.fillText(l, x, y + fs*.62 + i*es*1.1));
  }
  ctx.globalAlpha = 1;
}
/* each house name goes to the clearest open spot inside its house, away from stars and their names */
function inPoly(x, y, poly){ let c = false; for (let i = 0, j = poly.length-1; i < poly.length; j = i++) { const [xi,yi] = poly[i], [xj,yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj-xi)*(y-yi)/(yj-yi) + xi) c = !c; } return c; }
function placeHouseLabels(){
  const k = sFit(), fs = clamp(40*k, 11, 34), es = clamp(fs*.42, 11, 15), g = ctx;
  g.save(); g.font = '600 13px "Source Sans 3"';
  const boxes = N.map(n => { const named = n.k >= 10, r = n.r0*1.4; const hw = Math.max(r, named ? (g.measureText(n.n).width/2 + 5)/k : 0); return [n.x-hw, n.y-r, n.x+hw, n.y + (named ? r*.9 + 22/k : r)]; });
  const fit = (r, lines) => {
    g.font = `${fs}px "Tiro Devanagari Sanskrit"`; let w = g.measureText(r.d).width;
    g.font = `600 ${es}px "Source Sans 3"`; for (const l of lines) w = Math.max(w, g.measureText(l).width);
    const hw = (w/2 + 8)/k, up = (fs*.85 + 6)/k, down = ((lines.length ? fs*.62 + es*(lines.length + .1) : fs*.25) + 8)/k;
    const xs = r.poly.map(q => q[0]), ys = r.poly.map(q => q[1]); let best = null, bs = -Infinity;
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 20) for (let y = Math.min(...ys); y <= Math.max(...ys); y += 20) {
      const R = [x-hw, y-up, x+hw, y+down];
      if (!inPoly(R[0],R[1],r.poly) || !inPoly(R[2],R[1],r.poly) || !inPoly(R[0],R[3],r.poly) || !inPoly(R[2],R[3],r.poly)) continue;
      let d = Infinity, over = 0; for (const b of boxes) { const dx = Math.max(0, b[0]-R[2], R[0]-b[2]), dy = Math.max(0, b[1]-R[3], R[1]-b[3]); d = Math.min(d, Math.hypot(dx, dy)); if (!d) over += (Math.min(b[2],R[2]) - Math.max(b[0],R[0])) * (Math.min(b[3],R[3]) - Math.max(b[1],R[1])); else if (d < bs) break; }
      // clear spots score above 0 (more room is better); crowded ones below 0 (less overlap is better)
      const sc = (d ? Math.min(d, 40/k) : -over/(hw*(up+down))) - Math.hypot(x - r.cx, y - r.cy)*.004;
      if (sc > bs) { bs = sc; best = [x, y]; }
    }
    return best ? {at: best, clear: bs > 0} : null;
  };
  for (const r of REALMS) {
    // full name, then wrapped, then the Devanagari alone (small screens)
    const words = r.n.split(' '), mid = Math.ceil(words.length/2);
    const opts = [[r.n], ...(words.length > 1 ? [[words.slice(0, mid).join(' '), words.slice(mid).join(' ')]] : []), []];
    const tries = opts.map(l => [l, fit(r, l)]).filter(t => t[1]);
    const pick = tries.find(t => t[1].clear && t[0].length) || tries.find(t => t[0].length) || tries[0];
    if (pick) { [r.lx, r.ly] = pick[1].at; r.lines = pick[0]; r.clear = pick[1].clear; }
  }
  g.restore();
}

/* ---------- edges ---------- */
const mid3 = (a, b, e) => { const s = (e.i%2 ? 1 : -1)*.14; const dx = b[0]-a[0], dz = b[2]-a[2]; return [(a[0]+b[0])/2 - dz*s, (a[1]+b[1])/2 + 40*(1-chartT), (a[2]+b[2])/2 + dx*s]; };
function curvePts(e, from, q=1, steps=10){ const A = wpos(from), Bp = wpos(e.a === from ? e.b : e.a), M = mid3(wpos(e.a), wpos(e.b), e); const out = [];
  for (let i = 0; i <= Math.ceil(steps*q); i++) { const t = Math.min(q, i/steps), u = 1-t; out.push(P(u*u*A[0]+2*u*t*M[0]+t*t*Bp[0], u*u*A[1]+2*u*t*M[1]+t*t*Bp[1], u*u*A[2]+2*u*t*M[2]+t*t*Bp[2])); } return out; }
function strokePts(pts){ let pen = false; for (const p of pts) { if (!p) { pen = false; continue; } pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } }
function drawEdges(p){
  const dim = !!(st.focus || st.path);
  for (const pass of [1, 0]) {
    ctx.beginPath(); for (const e of E) if (e.text === !!pass) strokePts(curvePts(e, e.a, 1, 6));
    ctx.setLineDash(pass ? [] : [5, 5]); ctx.strokeStyle = `rgba(231,181,74,${(dim ? .035 : .1)*p})`; ctx.lineWidth = 1; ctx.stroke();
  }
  if (st.sel) for (const e of st.sel.adj) { ctx.beginPath(); strokePts(curvePts(e, e.a, 1, 12)); ctx.setLineDash(e.text ? [] : [6,5]); ctx.strokeStyle = 'rgba(246,213,138,.75)'; ctx.lineWidth = e.text ? 1.6 : 1.1; ctx.stroke(); }
  ctx.setLineDash([]);
}
function drawPath(t){
  const Pa = st.path; if (!Pa) return;
  for (const g of st.ghosts) { ctx.beginPath(); g.edges.forEach((e, i) => strokePts(curvePts(e, g.nodes[i], 1, 12))); ctx.setLineDash([8,7]); ctx.strokeStyle = 'rgba(224,72,47,.4)'; ctx.lineWidth = 1.4; ctx.stroke(); }
  ctx.setLineDash([]);
  const lit = RM ? Pa.edges.length : clamp((t - Pa.t0)/650, 0, Pa.edges.length);
  if (Pa.lit !== undefined && Math.floor(lit) > Math.floor(Pa.lit) && Math.floor(lit) <= Pa.edges.length) Sound.tap(Math.floor(lit));
  Pa.edges.forEach((e, i) => { const q = clamp(lit - i, 0, 1); if (q <= 0) return; ctx.beginPath(); strokePts(curvePts(e, Pa.nodes[i], q, 18));
    ctx.strokeStyle = 'rgba(224,72,47,.28)'; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = '#ff6a4a'; ctx.lineWidth = 2.2; ctx.stroke(); });
  if (!RM && lit < Pa.edges.length) { const i = Math.floor(lit), pts = curvePts(Pa.edges[i], Pa.nodes[i], lit - i, 18), h = pts[pts.length-1]; if (h) ctx.drawImage(sprite('#ffb066'), h[0]-26, h[1]-26, 52, 52); }
  Pa.lit = lit;
  Pa.nodes.slice(0, Math.floor(lit) + 1).forEach(n => { if (!n.sp) return; const r = Math.max(5, n.r0*n.sp[2]*1.5); ctx.drawImage(sprite('#ff8a5c'), n.sp[0]-r*5, n.sp[1]-r*5, r*10, r*10); ctx.fillStyle = '#ffe0d0'; ctx.beginPath(); ctx.arc(n.sp[0], n.sp[1], r*.4, 0, 6.283); ctx.fill(); });
}

/* ---------- nodes + labels ---------- */
let order = [];
function drawNodes(t){
  for (const n of N) n.sp = P(...wpos(n));
  order = N.filter(n => n.sp).sort((a,b) => b.sp[3] - a.sp[3]);
  for (const n of order) {
    let a = 1; if (st.focus && !st.focus.has(n)) a = .16; if (st.path && !st.path.nodes.includes(n)) a = Math.min(a, .14); if (n.ia !== undefined) a *= n.ia;
    const fog = clamp(1.25 - n.sp[3]/(cam.dist*2.2), .35, 1); const tw = n.c === 'brahman' ? 1 + .12*Math.sin(t/600) : 1;
    const r = Math.max(1.6, n.r0*n.sp[2]*tw*(1 + .35*(1-chartT))); const [x, y] = n.sp; ctx.globalAlpha = a*fog;
    const s = r*5.2; ctx.drawImage(sprite(n.col), x-s, y-s, 2*s, 2*s);
    ctx.fillStyle = n.col; ctx.beginPath(); ctx.arc(x, y, r*.62, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.arc(x, y, r*.26, 0, 6.283); ctx.fill();
    if (chartT < .9 && n.ia === undefined && n.c !== 'brahman') { const f = P(n.x, 0, n.y); if (f) { ctx.globalAlpha = a*.12*(1-chartT); ctx.strokeStyle = n.col; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(f[0], f[1]); ctx.stroke(); } }
  }
  ctx.globalAlpha = 1;
}
function brackets(n, t){
  if (!n.sp) return; const [x, y, s] = n.sp; const k = RM ? 1 : outExpo(clamp((t - n.selT)/450, 0, 1));
  const R = lerp(70, Math.max(16, n.r0*s*2.2), k), L = R*.45; ctx.strokeStyle = '#ff9a3c'; ctx.lineWidth = 2; ctx.globalAlpha = k; ctx.beginPath();
  for (const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]) { ctx.moveTo(x+sx*R, y+sy*(R-L)); ctx.lineTo(x+sx*R, y+sy*R); ctx.lineTo(x+sx*(R-L), y+sy*R); }
  ctx.stroke(); ctx.globalAlpha = 1;
}
function drawLabels(){
  const rects = [], show = [], sf = sFit();
  const must = new Set([st.sel, ...(st.path ? st.path.nodes : []), st.journey && st.journey.cur].filter(Boolean));
  for (const n of order) { const s = n.sp[2]; let pr = 0;
    if (must.has(n)) pr = 1000; else if (st.focus) { if (st.focus.has(n)) pr = 500 + n.k; else continue; } else if (st.path) continue;
    else if (s*n.r0 > 7.5 || s > 2.4*sf || (n.k >= 10 && s > sf*.9) || (n.c === 'grantha' && s > sf*1.6)) pr = n.k + (n.c === 'brahman' ? 100 : 0) + s*10; else continue;
    show.push([pr, n]); }
  show.sort((a,b) => b[0]-a[0]);
  for (const [pr, n] of show) { const [x, y, s] = n.sp; const fs = pr >= 1000 ? 15 : 13; ctx.font = `${pr>=1000?700:600} ${fs}px "Source Sans 3"`;
    const w = ctx.measureText(n.n).width, ly = y + n.r0*s*.9 + 15, r = [x-w/2-3, ly-fs, w+6, fs+5];
    if (pr < 1000 && rects.some(q => r[0] < q[0]+q[2] && r[0]+r[2] > q[0] && r[1] < q[1]+q[3] && r[1]+r[3] > q[1])) continue;
    rects.push(r); ctx.fillStyle = 'rgba(6,5,26,.65)'; ctx.fillRect(r[0], r[1]+1, r[2], r[3]); ctx.fillStyle = pr >= 1000 ? '#fff4dc' : '#e9dfc4'; ctx.textAlign = 'center'; ctx.fillText(n.n, x, ly); }
}

/* ---------- main loop ---------- */
const momentOpen = () => !$('#quiz').hidden || !$('#versus').hidden || !$('#mellow').hidden;
let lt = 0;
function frame(t){
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (t - lt)/1000 || 0); lt = t;
  if (tween) { const q = tween.dur ? clamp((t - tween.t0)/tween.dur, 0, 1) : 1; const e = st.intro === 'settle' ? outExpo(q) : ease(q); for (const k of Object.keys(tween.to)) cam[k] = lerp(tween.from[k], tween.to[k], e); if (q >= 1) tween = null; }
  chartT = clamp(chartT + (view === 'chart' ? dt : -dt)*1.6, 0, 1);
  if (!RM && view === 'cosmos' && !tween && st.intro === 'done' && !st.sel && !st.journey && t - lastInput > 5000 && !drag) cam.yaw += dt*.035;
  updateIntro(t);
  if (momentOpen()) return;
  basis();
  ctx.setTransform(DPR,0,0,DPR,0,0);
  const bg = ctx.createRadialGradient(W/2, H*.5, 0, W/2, H*.5, Math.max(W,H)*.75); bg.addColorStop(0,'#16133d'); bg.addColorStop(.6,'#0b0a24'); bg.addColorStop(1,'#05041a'); ctx.fillStyle = bg; ctx.fillRect(0,0,W,H);
  const warp = st.intro === 'settle' && !RM ? 1 - clamp((t - st.introT)/1500, 0, 1) : 0;
  for (const s of stars) { const p = P(s.x + cam.tx, s.y + cam.ty, s.z + cam.tz); if (!p) continue; const a = RM ? s.a : s.a*(.65 + .35*Math.sin(t/1000*s.f + s.ph)); ctx.fillStyle = `rgba(255,246,225,${a})`;
    if (warp > 0) { ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = s.r; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + (p[0]-W/2)*warp*.35, p[1] + (p[1]-H/2)*warp*.35); ctx.stroke(); } else ctx.fillRect(p[0], p[1], s.r, s.r); }
  if (st.intro === 'settle' || st.intro === 'done') {
    drawBackdrop(t); drawMeteors(t); drawFloor(st.chart); drawEdges(st.chart);
    drawNodes(t);
    const b = byId.brahman; if (b && b.sp && !RM && st.intro === 'done') { const f = 1 + .25*Math.sin(t/600), r = b.r0*b.sp[2]*3.4*f; ctx.globalAlpha = st.focus && !st.focus.has(b) ? .15 : .55; ctx.drawImage(sprite('#fff2c6'), b.sp[0]-r, b.sp[1]-r, 2*r, 2*r); ctx.globalAlpha = 1; }
    drawHouseLabels(st.chart); drawPath(t); drawLabels();
    if (st.sel) brackets(st.sel, t);
  }
  drawIntro(t);
}

/* ---------- picking + gestures ---------- */
function nodeAt(sx, sy){ let best = null, bd = 1e9; for (const n of order) { const [x, y, s] = n.sp; const d = Math.hypot(x-sx, y-sy); const lim = Math.max(12, n.r0*s*1.3); if (d < lim && d < bd) { best = n; bd = d; } } return best; }
const ptrs = new Map(); let drag = null, pinch = null;
sky.addEventListener('pointerdown', e => { lastInput = performance.now(); if (st.intro === 'egg') { strikeDamaru(); return; } sky.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); tween = null;
  if (ptrs.size === 1) drag = {x:e.clientX, y:e.clientY, c:{...cam}, moved:0, pan: view === 'chart' || e.shiftKey || e.button === 2};
  if (ptrs.size === 2) { const [a,b] = [...ptrs.values()]; pinch = {d:Math.hypot(a[0]-b[0], a[1]-b[1]), dist:cam.dist}; drag = null; } });
sky.addEventListener('contextmenu', e => e.preventDefault());
sky.addEventListener('pointermove', e => {
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && ptrs.size === 2) { const [a,b] = [...ptrs.values()]; cam.dist = clamp(pinch.dist*pinch.d/Math.hypot(a[0]-b[0], a[1]-b[1]), 500, fitDist()*2.2); return; }
  if (drag) { lastInput = performance.now(); const dx = e.clientX-drag.x, dy = e.clientY-drag.y; drag.moved = Math.max(drag.moved, Math.hypot(dx,dy));
    if (drag.pan) { const w = drag.c.dist/F; cam.tx = drag.c.tx - (dx*B.r[0] - dy*(view === 'chart' ? -B.u[0] : 0))*w; cam.tz = drag.c.tz - (dx*B.r[2] + dy*(view === 'chart' ? B.u[2] : 0))*w*(view === 'chart' ? 1 : 1); if (view !== 'chart') cam.ty = drag.c.ty + dy*w; }
    else { cam.yaw = drag.c.yaw - dx*.005; cam.pitch = clamp(drag.c.pitch + dy*.004, .08, 1.45); }
    return; }
  if (st.intro !== 'done') return;
  const n = nodeAt(e.clientX, e.clientY); sky.style.cursor = n ? 'pointer' : 'grab';
  const tip = $('#tip'); if (n && e.pointerType === 'mouse') { tip.hidden = false; tip.style.left = e.clientX+'px'; tip.style.top = e.clientY+'px'; tip.innerHTML = `${esc(n.n)}<span class="dev">${esc(n.d)}</span>`; } else tip.hidden = true;
});
sky.addEventListener('pointerup', e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
  if (drag && drag.moved < 6 && st.intro === 'done') { const n = nodeAt(e.clientX, e.clientY); if (n) openFigure(n); else if (st.sel) closeLeaf(); }
  drag = null; });
sky.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); drag = null; pinch = null; });
sky.addEventListener('wheel', e => { e.preventDefault(); if (st.intro !== 'done') return; tween = null; lastInput = performance.now(); cam.dist = clamp(cam.dist*Math.exp(e.deltaY*.0012), 500, fitDist()*2.2); }, {passive:false});
