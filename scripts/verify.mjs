// Checks that nothing from another project was changed on the way in, and that our own code names no outside address.
//   npm ci --ignore-scripts && npm run verify
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gunzipSync } from 'node:zlib';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'), at = (...p) => join(root, ...p), sha = b => createHash('sha256').update(b).digest('hex');
const pkg = p => readFileSync(at('node_modules', p)), same = x => x, base64OfUnzipped = b => Buffer.from(gunzipSync(b).toString('base64'));

// The one change to someone else's code: tesseract.js 6.0.1 passes the language DATA where the language CODE belongs.
const BUG = '"string"==typeof t?t:t.data})).join("+")', FIX = '"string"==typeof t?t:t.code})).join("+")';
const fixWorker = b => { const s = b.toString('utf8'); if (s.split(BUG).length !== 2) throw new Error('worker.min.js: the place to fix was not found once'); return Buffer.from(s.replace(BUG, FIX)); };

const FILES = [
  ['mupdf/mupdf.js', 'mupdf/dist/mupdf.js', same], ['mupdf/mupdf-wasm.js', 'mupdf/dist/mupdf-wasm.js', same], ['mupdf/mupdf-wasm.wasm', 'mupdf/dist/mupdf-wasm.wasm', same], ['mupdf/LICENSE.txt', 'mupdf/LICENSE', same],
  ['ocr/tesseract.min.js', 'tesseract.js/dist/tesseract.min.js', same], ['ocr/worker.min.js', 'tesseract.js/dist/worker.min.js', fixWorker], ['ocr/LICENSE.txt', 'tesseract.js/LICENSE.md', same],
  ['ocr/tesseract-core-simd-lstm.wasm.js', 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js', same],
  ['ocr/eng.txt', '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', base64OfUnzipped], ['ocr/chi_sim.txt', '@tesseract.js-data/chi_sim/4.0.0_best_int/chi_sim.traineddata.gz', base64OfUnzipped],
  ['fonts/figtree.woff2', '@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2', same], ['fonts/LICENSE.txt', '@fontsource-variable/figtree/LICENSE', same]
];
for (const [pkgName, name, bold] of [['noto-serif-sc', 'NotoSerifSC'], ['lxgw-wenkai-tc', 'LXGWWenKaiTC'], ['ma-shan-zheng', 'MaShanZheng'], ['carlito', 'Carlito', 1], ['roboto', 'Roboto', 1], ['open-sans', 'OpenSans', 1], ['montserrat', 'Montserrat', 1], ['gelasio', 'Gelasio', 1], ['caveat', 'Caveat', 1], ['dancing-script', 'DancingScript', 1]]) {
  const from = '@expo-google-fonts/' + pkgName; FILES.push([`fonts/${name}-Regular.ttf`, `${from}/400Regular/${name}_400Regular.ttf`, same], [`fonts/LICENSE-${name}.txt`, `${from}/LICENSE_FONT`, same]); if (bold) FILES.push([`fonts/${name}-Bold.ttf`, `${from}/700Bold/${name}_700Bold.ttf`, same]);
}
const OURS = ['app.js', 'draft.js', 'engine.js', 'i18n.js', 'index.html', 'style.css'];
let bad = 0; const say = (ok, t) => { console.log((ok ? 'ok    ' : 'WRONG ') + t); if (!ok) bad++; };

for (const [ours, theirs, change] of FILES) { const a = sha(readFileSync(at('web', ours))), b = sha(change(pkg(theirs))); say(a === b, `${ours}  ${a.slice(0, 16)}…${change === same ? '' : change === fixWorker ? '  (official file + the one fix above)' : '  (official file, stored as base64)'}`); }

const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [relative(at('web'), p).replaceAll('\\', '/')]; });
const known = new Set([...FILES.map(f => f[0]), ...OURS]); for (const f of walk(at('web'))) if (!known.has(f)) say(false, `${f}: not on the list of known files`);

for (const f of [...OURS.map(f => 'web/' + f), 'main.go', 'browser_windows.go', 'browser_other.go']) {
  const urls = [...readFileSync(at(f), 'utf8').matchAll(/(?:https?|wss?):\/\/[^\s'"`)]*/g)].map(m => m[0]).filter(u => !/^http:\/\/www\.w3\.org\/2000\/svg/.test(u) && u !== 'http://' && !/^http:\/\/127\.0\.0\.1(?::\d+)?(?:\/|$)/.test(u));   // 127.0.0.1 is always this computer itself
  say(!urls.length, `${f}: ${urls.length ? 'names ' + urls.join(', ') : 'names no outside address'}`);
}
if (bad) { console.error(`\n${bad} problem(s)`); process.exit(1); } console.log('\nEverything matches.');
