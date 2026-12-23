"""Serves the site for checking it locally:  python design/serve.py [port]   (default 8000, on 127.0.0.1)

The same as `python -m http.server`, with three differences:
- a longer queue of waiting connections: the homepage asks for about thirty modules at once, and the standard server's
  queue of five refused some of them now and then;
- it can send part of a file, as the live server does. Without that a browser cannot skip about in Cue's film;
- a lag recorder: the pages it serves (never the published ones) report every slow frame, printed here as a line that starts
  with LAG, with where the visitor was and what the browser was doing.
"""
import functools
import http.server
import io
import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

RECORDER = r"""<script>/* only on the local server: design/serve.py */(() => {
  let until = 0, on = false, did = '', at = 0, all = [], slow = [], busy = [];
  try { new PerformanceObserver((q) => { for (const e of q.getEntries()) if (e.duration > 50) busy.push([Math.round(e.startTime), Math.round(e.duration), Math.round(e.renderStart ? e.renderStart - e.startTime : 0), ...e.scripts.filter((s) => s.duration > 8).map((s) => `${s.invoker || ''} ${s.sourceFunctionName || ''} ${(s.sourceURL || '').split('/').pop().split('?')[0]}:${s.sourceCharPosition} ${Math.round(s.duration)} (styles ${Math.round(s.forcedStyleAndLayoutDuration)})`)].join(' ')); }).observe({ type: 'long-animation-frame' }); } catch {}
  const send = () => { if (!slow.length) { all = []; busy = []; return; }
    const s = all.sort((a, b) => a - b), v = document.querySelector('#film'), q = v?.getVideoPlaybackQuality?.(), m = performance.memory, c = document.querySelector('#three');
    navigator.sendBeacon('/__lag', JSON.stringify({ min: +(performance.now() / 60000).toFixed(1), page: location.pathname, did, frames: s.length, usual: +(s[s.length >> 1] || 0).toFixed(1), slow: slow.slice(0, 30).join(' '), more: Math.max(0, slow.length - 30), busy: busy.slice(0, 8), heap: m && Math.round(m.usedJSHeapSize / 1e6), points: c && `${c.width}x${c.height}`, win: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, film: v && `${v.currentTime.toFixed(1)}s x${v.playbackRate} ready${v.readyState} dropped ${q?.droppedVideoFrames}/${q?.totalVideoFrames}`, elements: document.getElementsByTagName('*').length, loaded: !!window.__whole }));
    all = []; slow = []; busy = []; };
  let l = 0; const tick = (n) => { const g = n - l; if (l) { all.push(g); if (g > 24) slow.push(`${Math.round(g)}@${window.__m?.p.toFixed(1)}+${Math.round(n - at)}`); } l = n; if (n < until && !document.hidden) requestAnimationFrame(tick); else { on = false; l = 0; send(); } };
  const go = (what) => { const n = performance.now(); if (n > until) at = n; until = n + 2200; did = what; if (!on) { on = true; l = 0; requestAnimationFrame(tick); } };
  addEventListener('wheel', (e) => go(e.deltaY > 0 ? 'scroll down' : 'scroll up'), { passive: true, capture: true }); addEventListener('touchmove', () => go('swipe'), { passive: true, capture: true });
  addEventListener('keydown', (e) => go('key ' + (e.key.length > 1 ? e.key : 'letter')), true); addEventListener('click', (e) => go('click ' + (e.target.closest?.('a,button')?.textContent || 'page').trim().slice(0, 24)), true); addEventListener('popstate', () => go('back/forward'));
  // ?quiet: without the notes the page leaves in the browser's history at every stop. ?still: without the new addresses either
  if (/[?&](quiet|still)\b/.test(location.search)) { history.replaceState = () => {}; if (/still/.test(location.search)) history.pushState = () => {}; }
  // ?drive: the page goes round the site by itself for a minute, so that it can be measured in anybody's own browser
  if (/[?&]drive\b/.test(location.search)) (async () => {
    const w = (t) => new Promise((r) => setTimeout(r, t)), tab = (t) => { go('tab ' + t); [...document.querySelectorAll('.idx button')].find((x) => x.textContent.trim() === t)?.click(); }, to = (u) => { go('open ' + u); window.__go(new URL(u, location.href).href); }, roll = async (n, d) => { for (let i = 0; i < n; i++) { go(d > 0 ? 'scroll down' : 'scroll up'); scrollBy({ top: d, behavior: 'instant' }); await w(40); } };
    while (!(window.__m?.open > 9)) await w(100); await w(3000);
    // ?drive&pages: only opens pages, fifteen of them
    if (/pages/.test(location.search)) for (let i = 0; i < 5; i++) for (const u of ['boss-breaker.html', 'cue-slides.html', 'index.html']) { to(u); await w(2400); }
    else for (let lap = 0; lap < 3; lap++) { tab('Boss Breaker'); await w(2600); tab('Cue Slides'); await w(2600); tab('KnowCad'); await w(2600); to('boss-breaker.html'); await w(3000); to('cue-slides.html'); await w(3000); await roll(20, 100); await w(2600); to('index.html'); await w(3000); await roll(26, 120); await w(2600); await roll(26, -120); await w(2600); }
    slow.push('done'); send(); document.title = 'Test finished, you can close this tab';
  })();
})();</script>"""


class Handler(http.server.SimpleHTTPRequestHandler):
    def do_POST(self):
        size = min(int(self.headers.get('Content-Length') or 0), 20000)
        body = self.rfile.read(size)
        if self.path == '/__lag':
            try:
                print('LAG', self.log_date_time_string(), json.dumps(json.loads(body), ensure_ascii=True), flush=True)
            except ValueError:
                pass
        self.send_response(204)
        self.end_headers()

    def send_head(self):
        path = Path(self.translate_path(self.path))
        if path.is_dir():
            path = path / 'index.html'
        if path.suffix == '.html' and path.is_file():
            body = path.read_bytes().replace(b'</body>', RECORDER.encode() + b'</body>', 1)
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Cache-Control', 'no-cache')
            self.end_headers()
            return io.BytesIO(body)
        part = re.fullmatch(r'bytes=(\d+)-(\d*)', self.headers.get('Range') or '')
        if part and path.is_file():
            size = os.path.getsize(path)
            first, last = int(part[1]), min(int(part[2] or size - 1), size - 1)
            if first > last:
                self.send_error(416)
                return None
            with open(path, 'rb') as f:
                f.seek(first)
                body = f.read(last - first + 1)
            self.send_response(206)
            self.send_header('Content-Type', self.guess_type(str(path)))
            self.send_header('Content-Range', f'bytes {first}-{last}/{size}')
            self.send_header('Accept-Ranges', 'bytes')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            return io.BytesIO(body)
        return super().send_head()


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128
    daemon_threads = True


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    handler = functools.partial(Handler, directory=str(ROOT))
    with Server(('127.0.0.1', port), handler) as httpd:
        print(f'serving {ROOT} on http://127.0.0.1:{port}/', flush=True)
        httpd.serve_forever()
