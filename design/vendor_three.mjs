// Makes js/vendor/three/three.module.min.js: three.js with only the parts this site uses, which is much less to download.
//   npm install       then  npm run vendor:three       then  python design/build_site.py
// Run it again after using a part of three.js that was not used before (`npm test` says so when that is needed).
import { build } from 'esbuild'; import { readFileSync, readdirSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), read = (f) => readFileSync(root + f, 'utf8');
export const names = () => { const all = new Set(); for (const f of readdirSync(root + 'js/site')) for (const m of read(`js/site/${f}`).matchAll(/\bTHREE\.([A-Za-z]\w*)/g)) all.add(m[1]);
  for (const n of read('js/vendor/three/addons/geometries/RoundedBoxGeometry.js').match(/^import \{([^}]*)\} from 'three'/m)[1].split(',')) if (n.trim()) all.add(n.trim()); return [...all].sort(); };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await build({ stdin: { contents: `export { ${names().join(', ')} } from 'three';`, resolveDir: root }, bundle: true, format: 'esm', minify: true, legalComments: 'eof', outfile: root + 'js/vendor/three/three.module.min.js' });
  console.log(names().length, 'parts');
}
