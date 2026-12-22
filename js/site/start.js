// Starts the 3D page, unless this browser is to have the plain one (the class is set in the page's <head>). If the 3D
// cannot start after all (no WebGL, a file that never came), the plain page is still there underneath: show it.
const root = document.documentElement;
if (!root.classList.contains('plain')) import('./app.js').catch((e) => { root.classList.add('plain'); console.warn('Showing the plain page:', e); });
