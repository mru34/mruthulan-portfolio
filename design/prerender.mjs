// Prints the inside and the title of every page as JSON, for design/build_site.py to put in the HTML files.
import { world, TITLE, PAGES, HOME } from '../js/site/words.js';
const page = (key) => [key, { title: TITLE[key], html: world(key).replace('<main>', '<main id="main" tabindex="-1">') }];
process.stdout.write(JSON.stringify({ ...Object.fromEntries(['home', ...Object.keys(PAGES)].map(page)), projects: HOME.map(([id, title, , , slug]) => ({ id, slug, title })) }));
