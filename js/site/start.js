// Starts the 3D page, unless this browser is to have the plain one (the class is set in the page's <head>). If the 3D
// cannot start after all (no WebGL, a file that never came), the plain page is still there underneath: show it.
import './film.js';
const root = document.documentElement, wait = (ms) => new Promise((r) => setTimeout(r, ms)), next = () => new Promise((r) => requestAnimationFrame(r));
const start = () => import('./app.js').catch((e) => {
  // a script that did not arrive (a busy server) usually does the second time
  try { if (/fetch|import/i.test(e.message) && !sessionStorage.again) { sessionStorage.again = 1; location.reload(); return; } } catch { /* no storage */ }
  root.classList.add('plain'); root.classList.remove('on', 'ready', 'going', 'dark'); console.warn('Showing the plain page:', e); });
// the words are on the screen first: starting the 3D keeps the browser too busy to paint anything for a while
const painted = async () => { for (let i = 0; i < 60 && !root.classList.contains('on'); i++) await wait(16); await next(); await wait(0); };
if (!root.classList.contains('plain')) { if (document.hidden) start(); else painted().then(start); }
