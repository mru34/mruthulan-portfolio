// Prints the markup of every page as JSON, for design/build_site.py to put in the HTML files.
import { homeMain, projectMain, aboutMain } from '../js/site/pages.js';
import { P } from '../js/site/data.js';
process.stdout.write(JSON.stringify({ home: homeMain(), about: aboutMain(), projects: P.map((p) => ({ id: p.id, slug: p.slug, title: p.title, c: p.c, html: projectMain(p.id) })) }));
