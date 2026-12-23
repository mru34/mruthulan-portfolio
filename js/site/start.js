// Starts the 3D page, unless this browser is to have the plain one (the class is set in the page's <head>). If the 3D
// cannot start after all (no WebGL, a file that never came), the plain page is still there underneath: show it.
const root = document.documentElement;
const start = () => import('./app.js').catch((e) => {
  // a script that did not arrive (a busy server) usually does the second time
  try { if (/fetch|import/i.test(e.message) && !sessionStorage.again) { sessionStorage.again = 1; location.reload(); return; } } catch { /* no storage */ }
  root.classList.add('plain'); root.classList.remove('opening', 'falling'); console.warn('Showing the plain page:', e); });
// the name is painted first, in its own font: starting the 3D keeps the browser too busy to paint anything for a second or more
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), next = () => new Promise((r) => requestAnimationFrame(r));
const painted = async () => {
  await next(); const el = document.querySelector('.flaps b, h1');
  if (el) { const s = getComputedStyle(el); await Promise.race([document.fonts.load(`${s.fontWeight} 20px ${s.fontFamily}`).catch(() => {}), wait(900)]); }
  await next(); await next(); await wait(0);
};
if (!root.classList.contains('plain')) { if (document.hidden) start(); else painted().then(start); }
