// Shared script for bibimbap.html, dumplings.html and chicken.html.
// Each page holds one dish. Moving between dishes slides the current page out,
// loads the next file, and slides it in from the same direction.
const PAGES = ['bibimbap.html', 'dumplings.html', 'chicken.html'];
const SLIDE_MS = 800;
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const idx = +document.body.dataset.page;
const sec = document.querySelector('.sec');
const track = document.getElementById('track');
const tabs = [...document.querySelectorAll('#tabs a')], line = document.getElementById('line');
let leaving = false, ready = false;

// ---------- gold underline under the active tab ----------
function placeLine(i, animate){
  const b = tabs[i], r = b.getBoundingClientRect(), p = b.parentElement.getBoundingClientRect();
  if (!animate) line.style.transition = 'none';
  line.style.width = r.width + 'px'; line.style.transform = `translateX(${r.left - p.left}px)`;
  if (!animate){ line.offsetWidth; line.style.transition = ''; }
}
function setTab(i){ tabs.forEach((b, k) => b.classList.toggle('on', k === i)); }

// ---------- dish clip: start still -> video (1x) -> holds on the finished plate ----------
function build(){
  const m = sec.querySelector('.media'), v = m.querySelector('video');
  if (sec.dataset.built) return; sec.dataset.built = 1;
  const reveal = parseFloat(sec.dataset.reveal);
  const finish = () => { m.classList.remove('playing'); m.classList.add('done'); sec.classList.add('shown'); };
  if (RM.matches){ finish(); return; }
  let shown = false;
  const show = () => { if (!shown){ shown = true; sec.classList.add('shown'); } };
  const tick = () => { if (v.currentTime >= reveal) show(); if (!v.ended && !m.classList.contains('done')) requestAnimationFrame(tick); };
  v.currentTime = 0;
  const p = v.play();
  if (p && p.catch) p.catch(finish);
  const onPlay = () => { m.classList.add('playing'); requestAnimationFrame(tick); };
  if (!v.paused) onPlay(); else v.addEventListener('playing', onPlay, { once:true });
  v.addEventListener('ended', () => { show(); finish(); }, { once:true });
  setTimeout(() => { if (!m.classList.contains('playing') && !m.classList.contains('done')) finish(); }, 9000); // failsafe
}
function buildWhenPlayable(){
  const v = sec.querySelector('video');
  if (v.readyState >= 3) build(); else { v.addEventListener('canplaythrough', build, { once:true }); setTimeout(build, 4000); }
}

// ---------- leaving: slide out, then load the other file ----------
function goTo(i){
  i = Math.max(0, Math.min(PAGES.length - 1, i));
  if (i === idx || leaving || !ready) return;
  leaving = true;
  const dir = i > idx ? 1 : -1;
  try { sessionStorage.setItem('menu-from', JSON.stringify({ from: idx, dir })); } catch (e) {}
  setTab(i); placeLine(i, true);
  sec.querySelector('video').pause();
  if (RM.matches){ location.href = PAGES[i]; return; }
  track.style.transform = `translateY(${-dir * 100}vh)`;
  setTimeout(() => { location.href = PAGES[i]; }, SLIDE_MS);
}
const step = dir => goTo(idx + dir);

// ---------- arriving: slide in from where the last page left ----------
let from = null;
try { from = JSON.parse(sessionStorage.getItem('menu-from')); sessionStorage.removeItem('menu-from'); } catch (e) {}
let lastStep = -1e9;
if (from && !RM.matches && from.from !== idx){
  placeLine(from.from, false);
  track.style.transition = 'none';
  track.style.transform = `translateY(${from.dir * 100}vh)`;
  track.offsetWidth;
  track.style.transition = '';
  requestAnimationFrame(() => {
    track.style.transform = 'translateY(0)';
    placeLine(idx, true);
  });
  lastStep = performance.now(); // ignore leftover trackpad momentum from the last page
  setTimeout(() => { ready = true; placeLine(idx, false); buildWhenPlayable(); }, SLIDE_MS);
} else {
  placeLine(idx, false);
  ready = true;
  buildWhenPlayable();
}

// Back/forward cache can restore a page mid-slide-out: put it back in place.
addEventListener('pageshow', e => {
  if (!e.persisted) return;
  leaving = false; ready = true;
  track.style.transition = 'none'; track.style.transform = 'translateY(0)'; track.offsetWidth; track.style.transition = '';
  setTab(idx); placeLine(idx, false);
});

// ---------- wheel: impulse + sustained detection, one dish per flick ----------
const wh = []; let lastEvt = -1e9, armed = true;
addEventListener('wheel', e => {
  e.preventDefault();
  let d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
  if (e.deltaMode === 1) d *= 33; else if (e.deltaMode === 2) d *= innerHeight;
  const now = performance.now(), a = Math.abs(d), gap = now - lastEvt;
  lastEvt = now;
  if (a < 1) return;
  if (gap > 180){ wh.length = 0; armed = true; }
  const prev = wh.slice(-4);
  const avg = prev.length ? prev.reduce((s, x) => s + x, 0) / prev.length : 0;
  wh.push(a); if (wh.length > 8) wh.shift();
  if (prev.length && a < prev[prev.length - 1] * 0.97) armed = true;
  const impulse = armed && (!prev.length || a > avg * 1.35 + 2);
  if (impulse) armed = false;
  const sustained = prev.length >= 2 && a >= avg * 0.98 && a >= 8 && now - lastStep >= 1100;
  if ((impulse && now - lastStep >= 400) || sustained){ lastStep = now; step(d > 0 ? 1 : -1); }
}, { passive:false });

// ---------- touch + keys ----------
let tx = 0, ty = 0, tOn = false;
addEventListener('touchstart', e => { const p = e.touches[0]; tx = p.clientX; ty = p.clientY; tOn = true; }, { passive:true });
addEventListener('touchmove', e => {
  if (!tOn) return; const p = e.touches[0], dx = p.clientX - tx, dy = p.clientY - ty;
  if (Math.abs(dy) > 40 && Math.abs(dy) > Math.abs(dx)){ tOn = false; step(dy < 0 ? 1 : -1); }
}, { passive:true });
addEventListener('touchend', () => { tOn = false; });
addEventListener('keydown', e => {
  if (['ArrowDown', 'PageDown', ' '].includes(e.key)){ e.preventDefault(); step(1); }
  if (['ArrowUp', 'PageUp'].includes(e.key)){ e.preventDefault(); step(-1); }
});

// ---------- buttons ----------
tabs.forEach((a, k) => a.addEventListener('click', e => { e.preventDefault(); goTo(k); }));
document.querySelectorAll('[data-next]').forEach(b => b.addEventListener('click', () => step(1)));
document.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', () => goTo(+b.dataset.goto)));
document.querySelectorAll('.step').forEach(st => {
  const q = st.querySelector('.qty');
  st.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => { q.textContent = Math.max(1, Math.min(9, +q.textContent + +b.dataset.q)); }));
});
document.querySelectorAll('.opts').forEach(o => o.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
  o.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
})));
addEventListener('resize', () => placeLine(idx, false));
document.fonts.ready.then(() => { if (ready && !leaving) placeLine(idx, false); });
