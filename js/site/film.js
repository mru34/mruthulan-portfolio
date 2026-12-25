// A recording of a live app, over the page. The link goes to the film itself, so it also works without any of this.
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-film]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || !window.HTMLDialogElement) return;
  e.preventDefault(); e.stopPropagation();
  const box = document.createElement('dialog'), v = document.createElement('video'), x = document.createElement('button');
  box.className = 'cinema'; box.setAttribute('aria-label', `Recording of ${document.title}`); x.className = 'go'; x.textContent = 'Close';
  Object.assign(v, { src: a.href, controls: true, muted: true, playsInline: true, loop: true });
  box.append(v, x); document.body.append(box); box.showModal(); v.play().catch(() => {});
  const shut = () => box.close();
  box.addEventListener('click', (ev) => { if (ev.target === box || ev.target === x) shut(); });
  // the page behind stays where it is: it listens for these on the window
  box.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (/^(Page|Home|End)|^Arrow(Up|Down)$/.test(ev.key) || (ev.target !== v && /^Arrow/.test(ev.key))) ev.preventDefault(); });
  for (const t of ['wheel', 'touchmove']) box.addEventListener(t, (ev) => { ev.preventDefault(); ev.stopPropagation(); }, { passive: false });
  addEventListener('popstate', shut, { once: true });
  box.addEventListener('close', () => { removeEventListener('popstate', shut); v.pause(); v.removeAttribute('src'); v.load(); box.remove(); a.focus({ preventScroll: true }); });
}, true);
