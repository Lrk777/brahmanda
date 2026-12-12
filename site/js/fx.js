/* ---------- effects pack ----------
   cosmicFig  : a deity image with galaxies swirling inside its silhouette and an aura of its own light
   stardust   : a trail of gold dust behind the cursor (desktop only)
   letters    : headings that rise letter by letter
   magnetic   : buttons that lean toward the cursor
   All of it stands down under prefers-reduced-motion. */
function cosmicFig(name, alt, toneName){
  const tn = G.deities.tones[toneName] || G.deities.tones.vishnu, src = `deities/${name}.webp`;
  const m = `-webkit-mask-image:url(${src});mask-image:url(${src})`;
  return `<div class="cfig" style="--t0:${tn[0]};--t1:${tn[1]};--t2:${tn[2]};--t3:${tn[3]}">`
    + `<img class="aura" src="${src}" alt="" aria-hidden="true">`
    + `<img class="main" src="${src}" alt="${esc(alt)}">`
    + `<i class="neb" style="${m}" aria-hidden="true"></i><i class="glint" style="${m}" aria-hidden="true"></i></div>`;
}

/* letters: wrap each grapheme so it can rise on its own beat (words stay unbroken) */
function letters(el){
  if (!el || el.dataset.split) return; el.dataset.split = '1';
  const seg = window.Intl && Intl.Segmenter ? new Intl.Segmenter(undefined, {granularity:'grapheme'}) : null;
  const gs = w => seg ? [...seg.segment(w)].map(s => s.segment) : Array.from(w);
  let i = 0; el.setAttribute('aria-label', el.textContent);
  el.innerHTML = el.textContent.split(' ').map(w => `<span class="w" aria-hidden="true">${gs(w).map(c => `<span class="l" style="--i:${i++}">${esc(c)}</span>`).join('')}</span>`).join(' ');
}

/* stardust */
const dust = (() => {
  const c = $('#dust'), g = c.getContext('2d'), P = []; let on = false;
  function size(){ c.width = innerWidth*DPR; c.height = innerHeight*DPR; c.style.width = innerWidth + 'px'; c.style.height = innerHeight + 'px'; }
  function tick(){
    g.setTransform(DPR,0,0,DPR,0,0); g.clearRect(0, 0, innerWidth, innerHeight); g.globalCompositeOperation = 'lighter';
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.life -= 1/60; if (p.life <= 0) { P.splice(i, 1); continue; }
      p.x += p.vx; p.y += p.vy; p.vy += .02; const a = p.life/p.max;
      g.fillStyle = `rgba(${p.c},${a*.85})`; g.beginPath(); g.arc(p.x, p.y, p.s*a + .3, 0, 6.283); g.fill(); }
    if (P.length) requestAnimationFrame(tick); else on = false;
  }
  addEventListener('pointermove', e => {
    if (RM || e.pointerType !== 'mouse') return;
    for (let k = 0; k < 2; k++) P.push({x: e.clientX + rand(-3, 3), y: e.clientY + rand(-3, 3), vx: rand(-.5, .5), vy: rand(-.9, .1), s: rand(.8, 2.2), life: rand(.5, 1.1), max: 1.1, c: Math.random() < .7 ? '255,214,140' : '170,190,255'});
    if (P.length > 160) P.splice(0, P.length - 160);
    if (!on) { on = true; requestAnimationFrame(tick); }
  }, {passive:true});
  addEventListener('resize', size); size();
})();

/* magnetic buttons */
if (!RM) {
  document.addEventListener('pointermove', e => {
    const b = e.target.closest && e.target.closest('.btn'); if (!b || e.pointerType !== 'mouse') return;
    const r = b.getBoundingClientRect(); b.style.transform = `translate(${((e.clientX - r.left)/r.width - .5)*10}px, ${((e.clientY - r.top)/r.height - .5)*8}px)`;
  });
  document.addEventListener('pointerout', e => { const b = e.target.closest && e.target.closest('.btn'); if (b && !b.contains(e.relatedTarget)) b.style.transform = ''; });
}
