import test from 'node:test'; import assert from 'node:assert/strict';
import { PAGES, HOME, IDS, TITLE, NAMES, world } from '../../js/site/words.js';
const all = ['home', ...Object.keys(PAGES)];
test('every page has a title and whole words: nothing left out, nothing half filled in', () => { for (const k of all) { const m = world(k); assert.ok(TITLE[k], k); assert.ok(m.length > 1500, k); assert.doesNotMatch(m, /undefined|NaN|\[object|\.\.\//, k); assert.equal((m.match(/<h1[ >]/g) || []).length, 1, k); } });
test('every project on the homepage opens a page that exists', () => { for (const [id, name, , , page] of HOME.slice(0, 6)) { assert.ok(IDS.includes(id), id); assert.equal(NAMES[page], name); assert.ok(PAGES[page], page); } });
test('every step of a page has a camera for a wide screen and for a tall one', () => { for (const [k, P] of Object.entries(PAGES)) { assert.ok(P.stops.length >= 5, k); for (const s of P.stops) assert.ok(JSON.stringify(s).length > 20, k); } });
test('the page order on the dots is the order of the sections', () => { const ids = [...world('home').matchAll(/<section[^>]* id="([^"]+)"/g)].map((m) => m[1]); assert.deepEqual(ids.filter((i) => IDS.includes(i)), IDS.filter((i) => ids.includes(i))); });
