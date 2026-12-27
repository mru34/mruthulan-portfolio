import test from 'node:test'; import assert from 'node:assert/strict';
import { names } from '../../design/vendor_three.mjs';
// The copy of three.js on the site has only the parts the site uses (design/vendor_three.mjs). Using one that was left out would break the page.
test('the site\'s copy of three.js has every part the site uses', async () => { const lib = await import('../../js/vendor/three/three.module.min.js'); assert.deepEqual(names().filter((n) => !(n in lib)), []); assert.ok(names().length > 50); });
