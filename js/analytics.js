// Google Analytics runs for every visitor, without asking. It can be turned off on the privacy page, and somebody who
// said no when the site still asked stays off. It is fetched once the page is up and the browser has nothing to do, so it
// never holds up the opening or a scroll; what happens before that waits in dataLayer. Only the published site counts.
(() => {
  const measurementId = 'G-FSK2WF40K9', storageKey = 'mruthulan-analytics-choice', button = document.querySelector('#analytics-change'), status = document.querySelector('#analytics-status');
  const allowed = () => { try { return localStorage.getItem(storageKey) !== 'deny'; } catch { return true; } }, counts = /(^|\.)mruthulan\.com$/.test(location.hostname);
  const show = () => { if (!button) return; status.textContent = allowed() ? 'Analytics is on for this browser.' : 'Analytics is off for this browser.'; button.textContent = allowed() ? 'Turn analytics off' : 'Turn analytics on'; };
  const load = () => {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', measurementId, { allow_google_signals: false, allow_ad_personalization_signals: false });
    const fetchIt = () => { const script = document.createElement('script'); script.async = true; script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`; document.head.append(script); };
    const whenIdle = () => (window.requestIdleCallback ? requestIdleCallback(fetchIt, { timeout: 3000 }) : setTimeout(fetchIt, 1200));
    if (document.readyState === 'complete') whenIdle(); else addEventListener('load', whenIdle, { once: true });
  };
  show();
  if (allowed() && counts) load();
  button?.addEventListener('click', () => {
    const on = !allowed();
    try { localStorage.setItem(storageKey, on ? 'allow' : 'deny'); } catch { /* Storage may be unavailable. */ }
    location.reload(); // what is already running stops with the page
  });
})();
