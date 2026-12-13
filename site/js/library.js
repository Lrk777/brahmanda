/* ---------- Library: shelves of placards -> book contents -> verse reader (books load on demand) ---------- */
const LX = {el:null, body:null, crumbs:null, cache:new Map(), text:null, bi:0, ci:0, hi:{}};
const TX = Object.fromEntries((G.shelves || []).flatMap(s => s.texts).map(t => [t.id, t]));

/* IAST -> Devanāgarī, for book and chapter names when Hindi is on */
const HW = {section:'अध्याय', sections:'अध्याय', canto:'सर्ग', chapter:'अध्याय', part:'अंश', book:'काण्ड', hymn:'सूक्त', the:'', of:'', and:'एवं', 'saṃhitā':'संहिता'};
const DV = {a:'अ',ā:'आ',i:'इ',ī:'ई',u:'उ',ū:'ऊ',ṛ:'ऋ',ṝ:'ॠ',e:'ए',ai:'ऐ',o:'ओ',au:'औ'};
const MT = {a:'',ā:'ा',i:'ि',ī:'ी',u:'ु',ū:'ू',ṛ:'ृ',ṝ:'ॄ',e:'े',ai:'ै',o:'ो',au:'ौ'};
const CN = {kh:'ख',gh:'घ',ch:'छ',jh:'झ',ṭh:'ठ',ḍh:'ढ',th:'थ',dh:'ध',ph:'फ',bh:'भ',sh:'श',k:'क',g:'ग',ṅ:'ङ',c:'च',j:'ज',ñ:'ञ',ṭ:'ट',ḍ:'ड',ṇ:'ण',t:'त',d:'द',n:'न',p:'प',b:'ब',m:'म',y:'य',r:'र',l:'ल',v:'व',w:'व',ś:'श',ṣ:'ष',s:'स',h:'ह',ḻ:'ळ',f:'फ',z:'ज',x:'क्स',q:'क'};
function deva(word){
  const w = word.toLowerCase().normalize('NFC'); let o = '', i = 0;
  const vowelAt = j => w.slice(j, j+2) in DV && w.slice(j, j+2).length === 2 ? w.slice(j, j+2) : (w[j] in DV ? w[j] : null);
  while (i < w.length) {
    const c2 = w.slice(i, i+2), c = c2 in CN && c2.length === 2 ? c2 : (w[i] in CN ? w[i] : null);
    if (c) { o += CN[c]; i += c.length; const v = vowelAt(i); if (v) { o += MT[v]; i += v.length; } else if (i < w.length && (w.slice(i,i+2) in CN || w[i] in CN)) o += '्'; else if (i >= w.length) o += ''; continue; }
    const v = vowelAt(i); if (v) { o += DV[v]; i += v.length; continue; }
    if (w[i] === 'ṃ' || w[i] === 'ṁ') o += 'ं'; else if (w[i] === 'ḥ') o += 'ः'; else if (/\d/.test(w[i])) o += '०१२३४५६७८९'[+w[i]]; else o += w[i];
    i++;
  }
  return o;
}
const hiName = s => lang !== 'hi' || /[ऀ-ॿ]/.test(s) ? s : s.split(/(\s+|[·,–—-])/).map(p => /^[\p{L}\d]+$/u.test(p) ? (p.toLowerCase() in HW ? HW[p.toLowerCase()] : deva(p)) : p).join('').replace(/\s{2,}/g, ' ').trim();

const LT = {
  en: {cosmos:'← Sky', lib:'Library', sub:(t, v) => `${t} sacred texts · ${v.toLocaleString('en-IN')} verses, in Devanāgarī, transliteration and English`, verses:'verses', books:'books', chapters:'chapters',
       read:'Begin reading', meet:'Meet it in the cosmos', src:'Source', tr:'Translation', ideas:'One idea, many texts', named:'named in', texts:'texts', prev:'← Previous', next:'Next →', loading:'Opening the book…',
       fail:'This book could not be opened. Check your connection and try again.', toHi:'Read in Hindi', hiing:'Translating…', noTr:'Sanskrit only: no English translation ships with this edition.', contents:'Contents', ofv:'verses', sk:'Skip to the verses'},
  hi: {cosmos:'← आकाश', lib:'ग्रंथालय', sub:(t, v) => `${t} पवित्र ग्रंथ · ${v.toLocaleString('hi-IN')} श्लोक, देवनागरी, लिप्यंतरण और अंग्रेज़ी में`, verses:'श्लोक', books:'खंड', chapters:'अध्याय',
       read:'पढ़ना आरंभ करें', meet:'ब्रह्माण्ड में देखें', src:'स्रोत', tr:'अनुवाद', ideas:'एक विचार, अनेक ग्रंथ', named:'नाम आता है', texts:'ग्रंथों में', prev:'← पिछला', next:'अगला →', loading:'ग्रंथ खुल रहा है…',
       fail:'यह खंड नहीं खुल सका। इंटरनेट जाँचें और फिर प्रयास करें।', toHi:'हिंदी में पढ़ें', hiing:'अनुवाद हो रहा है…', noTr:'केवल संस्कृत: इस संस्करण के साथ अनुवाद नहीं है।', contents:'विषय-सूची', ofv:'श्लोक', sk:'श्लोकों पर जाएँ'}
};
const lxt = k => LT[lang][k];
const coverSrc = c => !c ? '' : c.startsWith('d:') ? `deities/${c.slice(2)}.webp` : `art/${c.slice(2)}.jpg`;
const coverTone = c => { const d = c && c.startsWith('d:') && G.deities.images[c.slice(2)]; const tn = d && G.deities.tones[d.tone]; return tn || ['#1a1236', '#5a3d12', '#e7b54a', '#fff0c6']; };

function lxEnsure(){
  if (LX.el) return;
  const s = document.createElement('section'); s.id = 'libx'; s.className = 'libx'; s.hidden = true; s.setAttribute('aria-label', 'Library');
  s.innerHTML = `<div class="lxbar"><button class="btn sm ghost" id="lxBack"></button><nav class="crumbs" id="lxCrumbs" aria-label="Where you are"></nav></div><div class="lxb" id="lxBody" tabindex="-1"></div>`;
  document.body.appendChild(s); LX.el = s; LX.body = s.querySelector('#lxBody'); LX.crumbs = s.querySelector('#lxCrumbs');
  s.querySelector('#lxBack').onclick = () => { location.hash = 'explore'; };
  LX.body.addEventListener('click', e => {
    const go = e.target.closest('[data-go]'); if (go) { e.preventDefault(); const n = byId[go.dataset.go]; if (n) { lxClose(); location.hash = 'explore'; setTimeout(() => openFigure(n), 60); } return; }
    const t = e.target.closest('[data-tx]'); if (t) { lxText(t.dataset.tx); return; }
    const c = e.target.closest('[data-ch]'); if (c) { const [bi, ci] = c.dataset.ch.split('.').map(Number); lxRead(LX.text, bi, ci); return; }
    const cp = e.target.closest('[data-c]'); if (cp) { lxConcept(G.concepts[+cp.dataset.c]); }
  });
  LX.crumbs.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; b.dataset.k === 'home' ? lxHome() : lxText(LX.text); });
}
function lxOpen(){ lxEnsure(); LX.el.hidden = false; document.body.classList.add('lib-on'); leaf.classList.remove('open'); requestAnimationFrame(() => LX.el.classList.add('on')); }
function lxClose(){ if (!LX.el) return; LX.el.classList.remove('on'); document.body.classList.remove('lib-on'); setTimeout(() => { if (!LX.el.classList.contains('on')) LX.el.hidden = true; }, 420); }
function lxCrumbs(parts){ $('#lxBack').textContent = lxt('cosmos'); LX.crumbs.innerHTML = parts.map(([k, label], i) => i < parts.length - 1 ? `<button data-k="${k}">${esc(label)}</button><span aria-hidden="true">›</span>` : `<b>${esc(label)}</b>`).join(''); }
function lxPaint(html){ LX.body.innerHTML = html; LX.body.scrollTop = 0; LX.body.querySelectorAll('.rise').forEach((el, i) => el.style.animationDelay = Math.min(i, 18) * 40 + 'ms'); }

function lxHome(){
  lxOpen(); LX.text = null;
  const all = Object.values(TX), V = all.reduce((a, t) => a + t.verses, 0);
  lxCrumbs([['home', lxt('lib')]]);
  lxPaint(`<header class="lxhero"><div class="k">ग्रंथालय · Granthālaya</div><h1>${lang === 'hi' ? 'पवित्र ग्रंथ' : 'The Sacred Texts'}</h1><p>${esc(lxt('sub')(all.length, V))}</p></header>
  ${G.shelves.map(s => `<section class="shelf2"><h2>${esc(lang === 'hi' ? s.hi : s.t)}</h2><div class="plac">${s.texts.map(t => placard(t)).join('')}</div></section>`).join('')}
  ${G.concepts && G.concepts.length ? `<section class="shelf2"><h2>${esc(lxt('ideas'))}</h2><div class="ideas">${G.concepts.map((c, i) => `<button class="rise" data-c="${i}"><b>${esc(c.name)}</b><span>${esc(lxt('named'))} ${c.texts.length} ${esc(lxt('texts'))}</span></button>`).join('')}</div></section>` : ''}`);
  lxTilt();
}
function placard(t){
  const tn = coverTone(t.cover);
  return `<button class="pc rise" data-tx="${t.id}" style="--t0:${tn[0]};--t1:${tn[1]};--t2:${tn[2]};--t3:${tn[3]}">
    <span class="pimg"><img src="${coverSrc(t.cover)}" alt="" loading="lazy"></span><span class="pglow" aria-hidden="true"></span>
    <span class="ptx"><span class="pdev">${esc(lang === 'hi' ? t.t : t.hi)}</span><b>${esc(lang === 'hi' ? t.hi : t.t)}</b><em>${esc(lang === 'hi' && t.bhi ? t.bhi : t.blurb)}</em>
    <span class="pmeta">${t.verses.toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN')} ${esc(lxt('verses'))} · ${t.books.length} ${esc(lxt(t.books.length > 1 ? 'books' : 'chapters'))}</span></span></button>`;
}
function lxTilt(){
  if (RM) return;
  LX.body.querySelectorAll('.pc').forEach(c => { c.onpointermove = e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left)/r.width - .5, y = (e.clientY - r.top)/r.height - .5; c.style.transform = `perspective(700px) rotateY(${x*10}deg) rotateX(${-y*8}deg) translateY(-4px)`; c.style.setProperty('--mx', (x+.5)*100 + '%'); c.style.setProperty('--my', (y+.5)*100 + '%'); }; c.onpointerleave = () => { c.style.transform = ''; }; });
}
function lxText(id){
  const t = TX[id]; if (!t) return lxHome(); lxOpen(); LX.text = id;
  const tn = coverTone(t.cover), node = t.node && byId[t.node];
  lxCrumbs([['home', lxt('lib')], ['text', lang === 'hi' ? t.hi : t.t]]);
  lxPaint(`<header class="lxtext" style="--t0:${tn[0]};--t1:${tn[1]};--t2:${tn[2]};--t3:${tn[3]}"><img src="${coverSrc(t.cover)}" alt=""><div>
    <div class="pdev">${esc(lang === 'hi' ? t.t : t.hi)}</div><h1>${esc(lang === 'hi' ? t.hi : t.t)}</h1><p>${esc(lang === 'hi' && t.bhi ? t.bhi : t.blurb)}</p>
    <p class="cred">${esc(lxt('src'))}: ${esc(t.src)}${t.tr.length ? ` · ${esc(lxt('tr'))}: ${t.tr.map(esc).join(', ')}` : ''}</p>
    <div class="row"><button class="btn" data-ch="0.0">${esc(lxt('read'))}</button>${node ? `<button class="btn ghost" data-go="${node.id}">${esc(lxt('meet'))}</button>` : ''}</div></div></header>
  <div class="toc">${t.books.map((b, bi) => `<details ${t.books.length < 3 || bi === 0 ? 'open' : ''}><summary><b>${esc(hiName(b.n))}</b><span>${b.c.length} ${esc(lxt('chapters'))} · ${b.c.reduce((a, c) => a + c[1], 0).toLocaleString()} ${esc(lxt('ofv'))}</span></summary>
    <div class="chips">${b.c.map((c, ci) => `<button data-ch="${bi}.${ci}" title="${c[1]} ${esc(lxt('ofv'))}">${esc(hiName(c[0]))}</button>`).join('')}</div></details>`).join('')}</div>`);
}
async function lxBook(id, bi){
  const k = id + '-' + bi; if (LX.cache.has(k)) return LX.cache.get(k);
  const p = fetch(`lib/${k}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  LX.cache.set(k, p); p.catch(() => LX.cache.delete(k)); return p;
}
async function lxRead(id, bi, ci){
  const t = TX[id]; if (!t) return; lxOpen(); LX.text = id; LX.bi = bi; LX.ci = ci;
  const b = t.books[bi], cname = b.c[ci][0];
  lxCrumbs([['home', lxt('lib')], ['text', lang === 'hi' ? t.hi : t.t], ['ch', `${hiName(b.n)} · ${hiName(cname)}`]]);
  lxPaint(`<p class="empty">${esc(lxt('loading'))}</p>`);
  let chs; try { chs = await lxBook(id, bi); } catch (e) { lxPaint(`<p class="empty">${esc(lxt('fail'))}</p><button class="btn" data-ch="${bi}.${ci}">↻</button>`); return; }
  if (LX.text !== id || LX.bi !== bi || LX.ci !== ci) return;
  const ch = chs[ci], hasEn = ch.v.some(v => v[3]);
  const flat = t.books.flatMap((bb, x) => bb.c.map((_, y) => [x, y])), at = flat.findIndex(([x, y]) => x === bi && y === ci);
  const nav = `<div class="rnav">${at > 0 ? `<button class="btn sm ghost" data-ch="${flat[at-1].join('.')}">${esc(lxt('prev'))}</button>` : '<span></span>'}${at < flat.length - 1 ? `<button class="btn sm" data-ch="${flat[at+1].join('.')}">${esc(lxt('next'))}</button>` : ''}</div>`;
  const hiKey = `${id}-${bi}-${ci}`, hiT = LX.hi[hiKey];
  lxPaint(`<article class="reader"><header><div class="pdev">${esc(t.hi)}</div><h1>${esc(hiName(cname))}</h1><div class="epi">${esc(lang === 'hi' ? t.hi : t.t)} · ${esc(hiName(b.n))} · ${ch.v.length} ${esc(lxt('ofv'))}</div>
    ${hasEn ? '' : `<p class="empty">${esc(lxt('noTr'))}</p>`}
    ${hasEn && canTranslate() && lang === 'hi' && !hiT ? `<button class="btn sm" id="lxHi">${esc(lxt('toHi'))}</button>` : ''}</header>
    <ol class="vr2">${ch.v.map((v, i) => `<li class="rise"><div class="loc">${esc(v[0])}${v[4] ? ` · ${esc(v[4])}` : ''}</div>${v[1] ? `<div class="dev">${esc(v[1]).replace(/\n/g, '<br>')}</div>` : ''}${v[2] ? `<em>${esc(v[2])}</em>` : ''}${hiT && hiT[i] ? `<p class="hi">${esc(hiT[i])}</p>` : ''}${v[3] ? `<p>${esc(v[3])}</p>` : ''}${v[5] ? `<div class="who">${v[5].filter(x => byId[x]).map(x => `<a data-go="${x}" href="#explore">${esc(lang === 'hi' ? byId[x].d : byId[x].n)}</a>`).join('')}</div>` : ''}</li>`).join('')}</ol>
    ${t.tr.length ? `<p class="cred">${esc(lxt('tr'))}: ${t.tr.map(esc).join(', ')} · ${esc(t.src)}</p>` : `<p class="cred">${esc(lxt('src'))}: ${esc(t.src)}</p>`}${nav}</article>`);
  const people = [...new Set(ch.v.flatMap(v => v[5] || []))].map(x => byId[x]).filter(Boolean);
  if (people.length) { st.focus = new Set(people); }
  const hb = $('#lxHi'); if (hb) hb.onclick = async () => {
    hb.disabled = true; hb.textContent = lxt('hiing');
    const out = await translateHi(ch.v.map(v => v[3] || ''));
    if (out) { LX.hi[hiKey] = out; lxRead(id, bi, ci); } else { hb.disabled = false; hb.textContent = lxt('toHi'); }
  };
}
function lxConcept(c){
  lxOpen(); lxCrumbs([['home', lxt('lib')], ['c', c.name]]);
  lxPaint(`<article class="reader"><header><h1>${esc(c.name)}</h1><div class="epi">${esc(lxt('named'))} ${c.texts.length} ${esc(lxt('texts'))}</div></header>
  <ol class="vr2">${c.texts.map(a => `<li class="rise"><div class="loc">${esc(a.text)}${a.url ? ` · <a class="lk" href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.label || '')} ↗</a>` : ''}</div>${a.dev ? `<div class="dev">${esc(a.dev)}</div>` : ''}${a.en ? `<p>${esc(a.en)}</p>` : ''}${a.ties.length ? `<p class="cred">${a.ties.map(esc).join(' · ')}</p>` : ''}</li>`).join('')}</ol></article>`);
}
/* every verse in one text that names a figure (from the build-time tags) */
async function lxNamed(id, n){
  const t = TX[id]; if (!t) return; lxOpen(); LX.text = id;
  lxCrumbs([['home', lxt('lib')], ['text', lang === 'hi' ? t.hi : t.t], ['n', lang === 'hi' ? n.d : n.n]]);
  lxPaint(`<p class="empty">${esc(lxt('loading'))}</p>`);
  const hits = [];
  for (let bi = 0; bi < t.books.length && hits.length < 80; bi++) {
    let chs; try { chs = await lxBook(id, bi); } catch (e) { continue; }
    chs.forEach((ch, ci) => ch.v.forEach(v => { if (v[5] && v[5].includes(n.id) && hits.length < 80) hits.push([bi, ci, ch.n, v]); }));
  }
  lxPaint(`<article class="reader"><header><div class="pdev">${esc(n.d)}</div><h1>${esc(n.n)}</h1><div class="epi">${esc(lang === 'hi' ? t.hi : t.t)} · ${(n.nv[id] || 0).toLocaleString()} ${esc(lxt('ofv'))}</div></header>
  <ol class="vr2">${hits.map(([bi, ci, cn, v]) => `<li class="rise"><div class="loc"><button class="lk" data-ch="${bi}.${ci}">${esc(hiName(t.books[bi].n))} · ${esc(hiName(cn))} · ${esc(v[0])}</button></div>${v[1] ? `<div class="dev">${esc(v[1])}</div>` : ''}${v[3] ? `<p>${esc(v[3]).replace(new RegExp(`(${n.n.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[.*+?^${}()|[\]\\]/g, '')})`, 'gi'), '<mark>$1</mark>')}</p>` : ''}</li>`).join('')}</ol></article>`);
}
/* Hindi, in order: the built-in dictionary (every figure, link, journey, quiz and key verse),
   then the browser's own on-device translator, then the page's Claude access where it has one */
const HI_CACHE = new Map();
let HI_DICT = null, hiDev = null;
const hiDict = () => HI_DICT || (HI_DICT = fetch('lib/hi.json').then(r => r.ok ? r.json() : {}).catch(() => ({})));
const hasDevice = () => typeof self !== 'undefined' && 'Translator' in self;
const canTranslate = () => !!sample || hasDevice();
async function deviceHi(lines){
  try {
    if (!hiDev) hiDev = self.Translator.create({sourceLanguage:'en', targetLanguage:'hi'});
    const tr = await hiDev; const out = [];
    for (const l of lines) out.push(l ? await tr.translate(l) : '');
    return out;
  } catch (e) { hiDev = null; return null; }
}
async function translateHi(lines){
  const key = lines.join('␞'); if (HI_CACHE.has(key)) return HI_CACHE.get(key);
  const D = await hiDict();
  const out = lines.map(l => D[l] || D[l.replace(/…$/, '')] || '');
  const todo = lines.map((l, i) => l && !out[i] ? i : -1).filter(i => i >= 0);
  if (todo.length) {
    const rest = hasDevice() ? await deviceHi(todo.map(i => lines[i])) : sample ? await claudeHi(todo.map(i => lines[i])) : null;
    if (rest) todo.forEach((i, k) => { out[i] = rest[k] || ''; });
  }
  HI_CACHE.set(key, out); return out;
}
async function claudeHi(lines){
  const out = [];
  for (let i = 0; i < lines.length; i += 25) {
    const part = lines.slice(i, i + 25);
    try {
      const r = await sample([{role:'user', content:`Translate each numbered line into simple, natural Hindi (Devanāgarī). Keep proper names in their usual Hindi spelling. Reply with exactly ${part.length} lines, each starting with its number and a period, nothing else.\n\n${part.map((l, k) => `${k+1}. ${l.replace(/\s+/g, ' ')}`).join('\n')}`}], {modelTier:'fast'});
      const got = {}; String(r.text || '').split('\n').forEach(l => { const m = l.match(/^\s*(\d+)[.)]\s*(.*)$/); if (m) got[+m[1]] = m[2].trim(); });
      part.forEach((_, k) => out.push(part[k] ? (got[k+1] || '') : ''));
    } catch (e) { if (e && e.code === 'not_granted') sample = null; return out.length ? out.concat(Array(lines.length - out.length).fill('')) : null; }
  }
  return out;
}
function libraryUI(){ st.sel = null; setFocus(null); st.path = null; lxHome(); }

/* Hindi for generated text: [data-hi="r"] is replaced, [data-hi="a"] gets a Hindi line beneath (keeps its links) */
async function hiPass(root){
  if (lang !== 'hi' || !root) return;
  const els = [...root.querySelectorAll('[data-hi]')].filter(e => !e.dataset.hidone && (e.dataset.src || e.textContent).trim());
  if (!els.length) return;
  root.classList.add('hi-busy');
  const out = await translateHi(els.map(e => (e.dataset.src || e.textContent).trim()));
  root.classList.remove('hi-busy');
  if (!out || lang !== 'hi') return;
  els.forEach((e, i) => { if (!out[i] || !e.isConnected) return; e.dataset.hidone = '1';
    if (e.dataset.hi === 'r') e.textContent = out[i]; else e.insertAdjacentHTML('beforeend', `<span class="hil">${esc(out[i])}</span>`); });
}
