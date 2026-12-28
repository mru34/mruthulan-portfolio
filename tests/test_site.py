"""Checks on what design/build_site.py writes. Run: python -m pytest tests -q   (needs Node, as the build does)"""
import gzip
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'design'))
import build_site as bs  # noqa: E402

LIVE = {'index.html': bs.build_home(), 'about.html': bs.build_about(), **{f"{p['slug']}.html": bs.build_project(p) for p in bs.PROJECTS}}
PAGES = {**LIVE, 'privacy.html': bs.build_privacy(), '404.html': bs.build_404()}


class _Text(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts, self._skip = [], 0

    def handle_starttag(self, tag, attrs):
        if tag in ('script', 'style'):
            self._skip += 1

    def handle_endtag(self, tag):
        if tag in ('script', 'style'):
            self._skip -= 1

    def handle_data(self, data):
        if not self._skip:
            self.parts.append(data)


def text_of(markup):
    p = _Text()
    p.feed(markup)
    return re.sub(r'\s+', ' ', ' '.join(p.parts))


def words_of(markup):
    """The same, but a place where a long word may break (<wbr>) does not cut it in two."""
    return text_of(markup.replace('<wbr>', ''))


BANNED = ['innovative', 'seamless', 'cutting-edge', 'passionate', 'empower', 'leverage', 'elevate', 'journey',
          'crafted', 'unlock', 'robust', 'delve']


def ld_of(markup):
    return json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', markup, re.S).group(1))


def test_every_page_has_its_own_title_description_and_one_heading():
    titles, descs = set(), set()
    for name, m in PAGES.items():
        titles.add(re.search(r'<title>(.*?)</title>', m).group(1))
        desc = re.search(r'<meta name="description" content="(.*?)">', m).group(1)
        descs.add(desc)
        assert len(desc) <= 200, (name, len(desc))
        assert len(re.findall(r'<h1[ >]', m)) == 1, name
        assert f'<link rel="canonical" href="{bs.SITE}/{"" if name == "index.html" else name}">' in m, name
    assert len(titles) == len(descs) == len(PAGES)


def test_the_generator_and_the_pages_list_the_same_projects():
    got = [(p['id'], p['slug'], p['title']) for p in bs.markup()['projects']]
    assert got == [(p['id'], p['slug'], p['name']) for p in bs.PROJECTS]


def test_the_words_are_in_the_html_without_any_script():
    home = words_of(LIVE['index.html'])
    for words in ('Mruthulan Senthil Nathan', 'Co-founder, Cue Slides. 3 hackathon wins.', 'Co-founder, 2026 to now', 'Won Dell InnovateDash 2026',
                  '2nd runner-up, Dell InnovateFest 2026', 'Won the Autodesk Singapore Hackathon 2026', 'being tried out by a real barbershop',
                  '44-week software internship from mid-March 2027', bs.EMAIL):
        assert words in home, words
    for p in bs.PROJECTS:
        assert f'href="{p["slug"]}.html"' in LIVE['index.html'], p['slug']
        assert len(text_of(LIVE[f"{p['slug']}.html"]).split()) > 90, p['slug']


def test_the_page_says_in_words_what_its_structured_data_says_about_cue():
    """Google wants structured data to match what people can read."""
    for name in ('index.html', 'about.html', 'cue-slides.html'):
        graph = {n['@id']: n for n in ld_of(LIVE[name])['@graph']}
        assert graph[f'{bs.SITE}/#me']['worksFor'] == {'@id': f'{bs.CUE}#org'}, name
        assert {'@id': f'{bs.SITE}/#me'} in graph[f'{bs.CUE}#org']['founder'], name
        assert re.search(r'co-founde[dr]', text_of(LIVE[name]), re.I), name
    assert ld_of(LIVE['about.html'])['@graph'][0]['@type'] == 'ProfilePage'


def test_old_links_still_have_somewhere_to_land():
    for name, ids in {'index.html': ['cue', 'meant', 'awards', 'contact'], 'meant.html': ['press', 'credits']}.items():
        for i in ids:
            assert LIVE[name].count(f'id="{i}"') == 1, (name, i)
    app = (ROOT / 'js/site/app.js').read_text(encoding='utf-8')
    for old in ('work', 'experience', "'work-sb'", "'work-bx'", "'work-bb'", "'work-mt'", "'work-kc'", 'results', 'wins'):
        assert re.search(rf'{old}: ', app), old


def test_no_id_is_used_twice():
    for name, m in PAGES.items():
        ids = re.findall(r' id="([^"]+)"', m)
        assert len(ids) == len(set(ids)), (name, sorted(i for i in ids if ids.count(i) > 1))


def test_contact_links_and_their_events():
    for name in ('index.html', 'about.html'):
        for href, event in ((bs.GMAIL, 'contact_open_mail_app'), (bs.LINKEDIN, 'contact_open_linkedin'), (bs.GITHUB, 'contact_open_github'), (bs.RESUME, 'resume_click')):
            assert re.search(rf'<a [^>]*href="{re.escape(bs.e(href))}"[^>]*data-event="{event}"', LIVE[name]), (name, event)
        assert 'mailto:' not in LIVE[name], name
    assert LIVE['index.html'].count('data-event="case_open"') == 6


def test_words_that_do_not_belong():
    for name, m in PAGES.items():
        t = text_of(m).lower()
        assert [w for w in BANNED if w in t] == [], name
        assert 'loomy' not in m.lower(), name
        assert not re.search(r'\+65|\b[89]\d{3} ?\d{4}\b', text_of(m)), f'{name}: a phone number'
    assert 'loomy' not in bs.build_sitemap()
    assert 'private' not in text_of(re.search(r'<section id="knowcad".*?</section>', LIVE['index.html'], re.S).group(0)).lower()


def test_the_owner_is_quoted_exactly():
    full = json.loads((ROOT / 'data/content.json').read_text(encoding='utf-8'))['betterCallBhaiTestimonial']['quote']
    said = re.search(r'<blockquote>“(.*?)”</blockquote>', LIVE['better-call-bhai.html']).group(1)
    assert said in full
    assert re.search(r'“(Really respect[^”]*?)\.”', LIVE['about.html']).group(1) in full


def test_mulberry_symbols_are_credited_where_they_appear():
    m = LIVE['meant.html']
    assert 'https://mulberrysymbols.org' in m and 'https://creativecommons.org/licenses/by-sa/4.0/' in m and '© Steve Lee' in m
    assert 'href="meant.html#credits"' in LIVE['index.html']   # its 3D shows the word board too


def test_every_picture_says_what_it_is():
    for name, m in LIVE.items():
        # the picture a page opens with only stands in for the 3D, which is hidden from screen readers too
        m = re.sub(r'<div class="still[^"]*" aria-hidden="true".*?</div>', '', m)
        for img in re.findall(r'<img [^>]*>', m):
            assert re.search(r'alt="[^"]{8,}"', img), (name, img)


def test_a_recording_only_loads_when_it_is_asked_for():
    """The live apps' recordings are links; js/site/film.js plays one over the page when it is clicked."""
    links = [u for m in LIVE.values() for u in re.findall(r'<a [^>]*href="([^"]+\.mp4)"[^>]*data-film', m)]
    assert links and all((ROOT / u).exists() for u in links)
    assert not any('<video' in m or '<iframe' in m for m in PAGES.values())


def test_import_map_points_every_module_at_a_stamped_file_that_exists():
    for name, m in LIVE.items():
        imports = json.loads(re.search(r'<script type="importmap">(.*?)</script>', m, re.S).group(1))['imports']
        for spec, url in imports.items():
            path, _, stamp = url.partition('?v=')
            assert (ROOT / path.removeprefix('./')).exists() and re.fullmatch(r'[0-9a-f]{8}', stamp), (name, spec, url)
        assert re.search(r'<script type="module" src="\./js/site/start\.js\?v=[0-9a-f]{8}"', m), name


def test_every_module_import_resolves_and_every_module_is_used():
    imports = bs.module_map()
    own = [f for f in (ROOT / 'js').rglob('*.js') if 'vendor' not in f.parts and f.relative_to(ROOT).as_posix() not in ('js/script.js', 'js/analytics.js', bs.WORKER)]
    for f in own:
        for spec in re.findall(r'(?:\bfrom|\bimport)\s*\(?\s*[\'"]([^\'"]+)[\'"]', f.read_text(encoding='utf-8')):
            assert (f.parent / spec).resolve().exists() if spec.startswith('.') else spec in imports, (f.name, spec)
    used = {u.split('?')[0].removeprefix('./') for u in bs.startup_modules(imports)}
    assert [f.name for f in own if f.relative_to(ROOT).as_posix() not in used] == []


def test_the_code_fits_the_budget():
    used = [u.split('?')[0].removeprefix('./') for u in bs.startup_modules(bs.module_map())]
    total = sum(len(gzip.compress((ROOT / f).read_bytes(), 9)) for f in used)
    assert total <= 260_000, total


def test_pictures_and_data_the_scenes_load_are_there():
    js = ''.join(f.read_text(encoding='utf-8') for f in (ROOT / 'js/site').glob('*.js'))
    asked = {u.removeprefix('assets/') for u in re.findall(r"['\"`]([\w./-]+\.(?:webp|png|jpg|json|mp4|pdf))['\"`]", js)}
    assert len(asked) > 15
    assert sorted(f for f in asked if not (ROOT / 'assets' / f).exists()) == []


def test_every_finished_picture_is_there_and_none_is_left_over():
    """design/bake.mjs and design/bake.py make them. Whether they are still up to date can only be seen in a browser: `npm run smoke`."""
    baked = json.loads(re.search(r'BAKED = (\{.*\});', (ROOT / 'js/site/baked.js').read_text(encoding='utf-8')).group(1))
    assert {v[0] for v in baked.values()} == {f.stem for f in (ROOT / 'assets/studio/baked').glob('*.webp')}
    for name, m in LIVE.items():
        key = 'home' if name == 'index.html' else name.removesuffix('.html')
        asked = json.loads(re.search(r'for\(const f of (\[.*?\])\)', m).group(1))
        assert asked and set(asked) == {v[0] for k, v in baked.items() if k.startswith(f'{key}/')}, name
        assert sum((ROOT / f'assets/studio/baked/{f}.webp').stat().st_size for f in asked) < 2_200_000, name


def test_every_page_opens_with_its_own_finished_picture():
    """design/stills.mjs and design/stills.py make them. Whether they still match the 3D: `node tests/browser/first.mjs <page>`."""
    made = json.loads((ROOT / 'design/stills.json').read_text(encoding='utf-8'))
    assert {f'{k}-{n}' for k in made for n in made[k]} == {f.stem for f in (ROOT / 'assets/studio/still').glob('*.webp')}
    for name, m in LIVE.items():
        key = 'home' if name == 'index.html' else name.removesuffix('.html')
        still = re.search(r'<div class="still.*?</div>', m).group(0)
        assert re.findall(r'assets/studio/still/([\w-]+)\.webp', still) == [f'{key}-tall', f'{key}-wide'], name
        assert m.index('class="still') < m.index('<canvas id="stage"'), name
        assert all((ROOT / f'assets/studio/still/{key}-{n}.webp').stat().st_size < 160_000 for n in ('wide', 'tall')), name


def test_the_letters_of_every_name_are_traced():
    letters = json.loads((ROOT / 'assets/studio/letters.json').read_text(encoding='utf-8'))
    for p in bs.PROJECTS:
        assert p['name'] in letters['lines'], p['name']
        assert set(p['name']) - {' '} <= set(letters['glyph']), p['name']


def test_the_page_asks_no_other_company_for_anything():
    for name, m in PAGES.items():
        css = ' '.join(re.findall(r'<style>(.*?)</style>', m, re.S))
        assert not re.search(r'url\(["\']?(?:https?:)?//', css), name
        assert not re.search(r'<(?:script|link|img)[^>]+(?:src|href)="https?://(?!mruthulan\.com)', m), name


def test_the_resume_in_the_3d_scene_is_the_one_the_links_open():
    """The links, the 3D page's picture and its finished copy all have to come from the same PDF. See the README, "Résumé"."""
    import io
    import pytest
    from PIL import Image, ImageChops, ImageStat
    root = bs.ROOT if hasattr(bs, 'ROOT') else Path(__file__).resolve().parent.parent
    pdfs = [root / 'design/resume/latest.pdf', root / 'assets/Mruthulan-Senthil-Nathan-Resume.pdf', root / 'assets/Senthil-Nathan-Mruthulan-Resume.pdf']
    assert len({p.read_bytes() for p in pdfs}) == 1
    small = lambda im: im.convert('L').resize((310, 438), Image.LANCZOS)
    far = lambda a, b: ImageStat.Stat(ImageChops.difference(a, b)).rms[0]
    page = small(Image.open(root / 'assets/studio/cv.webp'))
    baked = [im for im in map(Image.open, (root / 'assets/studio/baked').glob('*.webp')) if im.size == (1240, 1754)]
    assert min(far(page, small(im)) for im in baked) < 6, 'run design/bake.mjs and design/bake.py'
    pymupdf = pytest.importorskip('pymupdf')
    with pymupdf.open(pdfs[0]) as doc:
        assert len(doc) == 1
        drawn = Image.open(io.BytesIO(doc[0].get_pixmap(dpi=150).tobytes('png')))
    assert far(page, small(drawn)) < 6, 'run design/build_resume.py'
