// Starts the 3D page, unless this browser is to have the plain one (the class is set in the page's <head>). If the 3D
// cannot start after all (no WebGL, a file that never came), the plain page is still there underneath: show it.
const root = document.documentElement;
const start = () => import('./app.js').catch((e) => { root.classList.add('plain'); root.classList.remove('opening', 'falling'); console.warn('Showing the plain page:', e); });
// the name is painted first: starting the 3D keeps the browser too busy to paint anything for a while
if (!root.classList.contains('plain')) { if (document.hidden) start(); else requestAnimationFrame(() => setTimeout(start, 0)); }
