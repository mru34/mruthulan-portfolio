// Small things every page needs. The pages themselves are js/site.
(() => {
  // return visits: the service worker (sw.js, written by design/build_site.py) keeps the site's files in the browser.
  // Registered once the page has loaded, so it never competes with the first visit; not on localhost (it would hide
  // edits while working) unless asked for with ?sw=on. It asks each time whether there is a newer one (a release).
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if ('serviceWorker' in navigator && (!local || /[?&]sw=on\b/.test(location.search))) {
    addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').then((reg) => reg.update()).catch(() => {}); }, { once: true });
  }
  // which links are used, only for visitors who have not turned analytics off (analytics.js makes window.gtag then)
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-event]');
    if (el && typeof window.gtag === 'function') window.gtag('event', el.dataset.event, el.dataset.project ? { project: el.dataset.project } : {});
  }, true);
})();
