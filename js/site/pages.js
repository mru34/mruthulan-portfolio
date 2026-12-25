// Every page's markup, as plain strings with no browser in them: design/prerender.mjs writes them into the HTML files,
// and the live site uses the same ones when it changes page without leaving. So the two can never differ.
import { iconLink, link, GMAIL, RESUME } from './icons.js';
import { P, A } from './data.js';
const CANVAS = '<canvas id="three" aria-hidden="true"></canvas>', TAP = '<button class="tap" tabindex="-1" aria-hidden="true"></button>';
const glow = (c, at2 = '72% 46%') => `radial-gradient(75% 85% at ${at2},${c[0]},${c[1]} 45%,${c[2]})`;
// a picture for when there is no 3D (no scripts, an old phone, data saver): css/site.css shows it only then
const plain = (src, alt) => `<img class="flat" src="${src}" alt="${alt}" loading="lazy" decoding="async">`;
const DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v13M6 12.5l6 6 6-6"/></svg>';
const PIC = { cue: ['assets/site/cue60-0.webp', 'A slide made in Cue about how octopuses think'], signalbridge: ['assets/media/signalbridge-card.webp', 'SignalBridge on a phone and a laptop'], meant: ['assets/media/meant-card.webp', 'MEANT on a tablet, with suggested replies'], bhai: ['assets/media/better-call-bhai-card.webp', 'The Better Call Bhai booking site'], knowcad: ['assets/site/kc-cubes.webp', 'Champion trophies at the Autodesk Singapore Hackathon 2026'], boss: ['assets/media/boss-breaker-card.webp', 'The boss fight in Boss Breaker'] };
const PHOTO = { ...Object.fromEntries(A.map((a) => [a.k, [`assets/site/${a.img}.webp`, a.alt]])), win: ['assets/site/kc-win.webp', 'The KnowCad team on stage as they were announced Champion'] };
export const ways = [['gmail', 'Email me', 'EMAIL ME', GMAIL], ['linkedin', 'LinkedIn', 'LINKEDIN', 'https://www.linkedin.com/in/mruthulan/'], ['github', 'GitHub', ' GITHUB ', 'https://github.com/mru34'], ['resume', 'Résumé (PDF)', ' RESUME ', RESUME]];

export function homeMain() {
  const L = P.length, N = L + A.length + 1, letters = (w, au) => `<div${au ? ' class="au"' : ''}>${[...w].map((c) => (c === ' ' ? '<i></i>' : `<b>${c}</b>`)).join('')}</div>`;
  return `<div class="track"><div class="stage"><div class="amb"><div style="background:radial-gradient(60% 55% at 50% 38%,#4a3614,#1b150b 60%,#0c0c0d)"></div><canvas width="5" height="3"></canvas>${P.slice(1).map((p) => `<div class="k-${p.id}" style="background:${glow(p.c)}"><i></i></div>`).join('')}${A.map((a) => `<div style="background:${glow(a.c)}"></div>`).join('')}<div style="background:radial-gradient(70% 60% at 50% 30%,#59401a,#20180c 58%,#0c0c0d)"></div></div><div class="shade"></div>${CANVAS}${TAP}
<div class="flaps" aria-hidden="true">${letters('MRUTHULAN', 1)}${letters('SENTHIL NATHAN')}</div>
<script>{const at=()=>{try{return performance.getEntriesByType("navigation")[0].type!=="navigate"&&new Map(JSON.parse(sessionStorage.at)).get(history.state?.id??0)}catch{}},e=document.documentElement,f=document.querySelector(".flaps"),w=innerWidth<=820?["MRUTHULAN","SENTHIL","NATHAN"]:["MRUTHULAN","SENTHIL NATHAN"],go=!e.classList.contains("plain")&&!matchMedia("(prefers-reduced-motion:reduce)").matches&&!at()&&!location.hash,A="ABCDEFGHIKLMNOPRSTUVY",r=()=>A[Math.random()*21|0];if(go){e.classList.add("opening");setTimeout(()=>e.classList.add("falling"),1400)}f.innerHTML=w.map((t,i)=>"<div"+(i?"":" class=au")+">"+[...t].map((c,j)=>{if(c===" ")return"<i></i>";if(!go)return"<b>"+c+"</b>";const g=["",r(),c];return"<b style=--d:"+(120+i*170+j*62)+"ms>"+c+"<u></u>"+[0,1].map(k=>"<s style=--k:"+k+"><q>"+g[k]+"</q><q>"+g[k+1]+"</q></s>").join("")+"</b>"}).join("")+"</div>").join("")}<\/script>
<input id="type" aria-hidden="true" tabindex="-1" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done">
<div class="say hero now"><div><h1 class="sr">Mruthulan Senthil Nathan</h1><p>I co-founded Cue Slides, and I build web apps that real people use.</p><p class="goal">I’m looking for a year-long software internship in 2027/28.</p><div class="row"><a class="go" href="index.html#cue">See my work${DOWN}</a><a class="go alt" href="${RESUME}" target="_blank" rel="noopener" data-event="resume_click">Résumé</a></div><p class="hint"><span class="keys">Psst, type HIRE ME.</span><button class="typeit">Psst, tap here and type HIRE ME</button></p></div></div>
${P.map((p) => `<section class="say f-${p.id}" id="${p.id}"><div>${plain(...PIC[p.id])}<h2 class="nm" aria-label="${p.title}">${p.name}</h2><p>${p.line}</p><p class="r">${p.fact}</p><div class="row"><a class="go" href="${p.slug}.html" data-event="case_open" data-project="${p.id}">See project</a><button class="go alt" data-act>${p.act}</button></div></div></section>`).join('\n')}
${A.map((a, i) => `<section class="say f-award"${i ? '' : ' id="awards"'}><div>${plain(...PHOTO[a.k])}<h2>${a.t}</h2><p class="r">${a.e}</p><p>${a.l}</p><div class="row"><a class="go" href="${P.find((p) => p.id === a.to).slug}.html">See the project</a></div></div></section>`).join('\n')}
<section class="say hero bye" id="contact"><div><h2 class="sr">Say hello</h2><div class="row">${ways.map(([i, t, , a]) => iconLink(i, t, a)).join('')}</div><p>mruthulansenthilnathan@gmail.com</p><p class="hint">I’m looking for a year-long software internship in 2027/28.</p><p class="hint foot"><a href="privacy.html">Privacy</a> <a href="meant.html#credits">Credits</a></p></div></section>
<div class="idx" style="opacity:0">${P.map((p, i) => `<button data-to="${i + 1}">${p.title}</button>`).join('')}<button data-to="${L + 1}">Awards</button><button data-to="${N}">Contact</button></div></div></div>`;
}

const row = (b, alt0) => `<div class="row">${b.map(([t, a], i) => (/^https?:/.test(a) ? link(t, a, i || alt0) : /\.mp4$/.test(a) ? `<a class="go alt" href="${a}" data-film="${t}">${t}</a>` : `<button class="go${i ? ' alt' : ''}" data-do="${a}">${t}</button>`)).join('')}</div>`;
const KEYS = ['#e6c765', '#86b896', '#e3ab7f', '#93c4bf'];
export const neighbours = (id) => { const at = Math.max(0, P.findIndex((p) => p.id === id)); return [P[at], P[(at + 1) % P.length]]; };
export function projectStops(id) {
  const [me, next] = neighbours(id);
/* the stops, in order: { tab: its name in the bar below, obj: the 3D object is on stage, html, light, ride, item } */
  const stops = [{ tab: 'Start', obj: true, cls: 'first', html: `${plain(...PIC[me.id])}<h1 class="nm" aria-label="${me.title}">${me.name}</h1><p>${me.intro}</p><p class="r">${me.fact}</p>${row(me.links)}${me.note ? `<p class="sm">${me.note}</p>` : ''}` }];
  me.steps.forEach(([state, h, t, b]) => stops.push({ tab: 'How it works', obj: true, scene: 1 + stops.filter((s) => s.scene).length, state, html: `<h2>${h}</h2><p>${t}</p>${b ? `${row(b)}<p class="told" role="status"></p>` : ''}` }));
  if (me.shots) stops.push({ tab: me.shotsT || 'The app', html: `<h2>${me.shotsH}</h2><ul class="pick">${me.shots.map(([, t], i) => `<li><button data-pic="${i}"${i ? '' : ' aria-current="true"'}>${t}</button></li>`).join('')}</ul>`, ride: `<div class="pics ${me.shotsAs || ''}">${me.shots.map(([s, t], i) => `<img src="${s}" alt="${me.title}: ${t}" decoding="async"${i ? '' : ' class="on"'}>`).join('')}</div>` });
  stops.push({ tab: me.didT, obj: true, scene: 4, cls: 'did', html: `<h2>${me.didT}</h2><ul>${me.did.map((t, i) => `<li style="--k:${KEYS[i]}"><span>${t}</span></li>`).join('')}</ul>${me.small ? `<p class="sm">${me.small}</p>` : ''}` });
  if (me.hard) stops.push({ tab: 'The hard part', obj: true, scene: 4, cls: 'hard', html: `<h2>${me.hard[0]}</h2><p>${me.hard[1]}</p><p class="sm"><b>Built with</b> ${me.stack}.</p>` });
  if (me.quote) stops.push({ tab: 'The owner', obj: true, scene: 5, cls: 'quote', html: `<blockquote>“${me.quote[0]}”</blockquote><p>${me.quote[1]}</p>` });
  (me.photos || []).forEach((f) => stops.push({ tab: 'The award', id: f.id, item: f.k, light: glow(f.c), html: `${plain(PHOTO[f.k][0], PHOTO[f.k][1])}<h2>${f.h}</h2><p>${f.t}</p>${f.links ? row(f.links, true) : ''}` }));
  stops.push({ tab: 'Next', cls: `next f-${next.id}`, light: glow(next.c, '50% 60%'), html: `<a href="${next.slug}.html"><span>Next project</span><span class="nm">${next.name}</span><span class="on">Keep scrolling to open it</span></a>` });
  const N = stops.length - 1, tabs = [];
  stops.forEach((s, i) => { const t = tabs.at(-1); if (t?.name === s.tab) t.to = i; else tabs.push({ name: s.tab, from: i, to: i }); });
  return { me, next, stops, tabs, N };
}
export function projectMain(id) {
  const { me, next, stops, tabs, N } = projectStops(id), isCue = me.id === 'cue';
  return `<div class="track"><div class="stage"><div class="amb"><div class="k-${me.id}" style="background:${glow(me.c)}"><i></i></div>${isCue ? '<canvas width="5" height="3"></canvas>' : ''}${stops.map((s, i) => (s.light ? `<div data-i="${i}" ${i === N ? `class="k-${next.id}" ` : ''}style="background:${s.light}">${i === N ? '<i></i>' : ''}</div>` : '')).join('')}</div>
<div class="shade"></div>${CANVAS}<button class="tap" tabindex="-1" aria-hidden="true"></button>
<div class="f-${me.id}">${stops.map((s, i) => (s.ride ? `<div class="ride" data-i="${i}">${s.ride}</div>` : '')).join('')}
${stops.slice(0, N).map((s, i) => `<div class="say ${s.cls || ''}${i ? '' : ' now'}"${s.id ? ` id="${s.id}"` : ''}><div>${s.html}</div></div>`).join('')}</div>
${stops.slice(N).map((s) => `<div class="say ${s.cls}"><div>${s.html}</div></div>`).join('')}
<div class="f-${me.id}"><div class="idx">${tabs.map((t) => `<button data-to="${t.from}">${t.name}</button>`).join('')}</div></div></div></div>`;
}

const STOPS = [
  { tab: 'Hi', c: ['#7a5a24', '#2a1f0f', '#0c0b0a'], html: plain('assets/site/me.webp', 'Portrait of Mruthulan in a dark blazer, white shirt and red tie') + '<h1>Hi, I’m Mruthulan.</h1><p>The first thing I ever built was a pretty bad website, just to see if <em class="hl">I’d even like this</em>.</p>' },
  { tab: 'Since then', c: ['#8f6a22', '#35260d', '#0d0b08'], html: `<h2>Since then</h2><p><em class="hl">Three hackathon awards</em>, a newspaper feature, and a barbershop trying out a booking site I built.</p><div class="row"><a class="go" href="index.html#awards">See the awards</a><a class="go alt" target="_blank" rel="noopener noreferrer" data-event="evidence_open" href="https://www.tamilmurasu.com.sg/community/applications-students-using-artificial-intelligence-social-welfare">Read the feature</a></div>` },
  { tab: 'InnovateFest', c: ['#2f5f93', '#132c4e', '#070f1c'], html: `${plain('assets/site/booth.webp', 'The MEANT team at their Dell InnovateFest 2026 booth with a man in a wheelchair trying MEANT')}<h2>The one I still think about</h2><p>Dell InnovateFest. Right before presenting we were all so nervous, but <em class="hl">we somehow did it</em>, and we were proud of ourselves for doing it.</p><div class="row"><a class="go" href="meant.html">See MEANT</a></div>` },
  { tab: 'The barbershop', c: ['#a98530', '#574010', '#171003'], html: `<h2>The barbershop was random</h2><p>I noticed they still take bookings over WhatsApp, so I was like, might as well help them out. The owner wrote back: <em class="hl">“Really respect the initiative you took to build this.”</em></p><p>That’s why I like building for real people. It’s something that helps them.</p><div class="row"><a class="go" href="better-call-bhai.html">See Better Call Bhai</a></div>` },
  { tab: 'Now', html: `<h2>So yeah, turns out I do like it</h2><p>Now I’m a <em class="hl">co-founder of Cue Slides</em>, and I study IT at Singapore Polytechnic, 2025 to 2028. Outside of that, I play sports with my friends once in a while.</p><div class="row">${iconLink('gmail', 'Email me', GMAIL)}${iconLink('linkedin', 'LinkedIn', 'https://www.linkedin.com/in/mruthulan/')}${iconLink('github', 'GitHub', 'https://github.com/mru34')}${iconLink('resume', 'Résumé (PDF)', RESUME)}</div>` },
];
export const aboutStops = STOPS.length, aboutWords = STOPS.map((s) => s.html);
export const aboutMain = () => `<div class="track"><div class="stage"><div class="amb">${STOPS.map((s, i) => (s.c ? `<div${i === 3 ? ' class="k-bhai"' : ''} style="background:radial-gradient(75% 85% at 72% 46%,${s.c[0]},${s.c[1]} 45%,${s.c[2]})"><i></i></div>` : '<canvas width="5" height="3"></canvas>')).join('')}</div>
<div class="shade"></div>${CANVAS}<button class="tap" tabindex="-1" aria-hidden="true"></button>
${STOPS.map((s, i) => `<div class="say f-about${i ? '' : ' now'}"><div>${s.html}</div></div>`).join('')}
<div class="idx">${STOPS.map((s, i) => `<button data-to="${i}">${s.tab}</button>`).join('')}</div></div></div>`;
