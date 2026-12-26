// The promise that matters most: what is blacked out is gone from the saved file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../web/mupdf/mupdf.js';
import * as E from '../web/engine.js';

const pages = n => Array.from({ length: n }, (_, idx) => ({ src: 0, idx, rot: 0 }));
const raw = b => Buffer.from(new M.PDFDocument(b).saveToBuffer('decompress=yes,ascii=no').asUint8Array()).toString('latin1');
const text = (b, p = 0, pw) => E.textLines(E.openDoc(M, b, pw).loadPage(p)).map(l => l.text).join('\n');
const note = (p, x, y, t, o = {}) => { const i = { p, kind: 'txt', text: t, size: 14, color: '#000000', a: 0, ...o }, l = E.layout(M, i); i.r = [x, y, x + l.w, y + l.h]; return i; };
const save = (data, o = {}) => E.build(M, { sources: [{ data }], pages: pages(E.openDoc(M, data).countPages()), items: [], ...o });

function nasty() {                                        // secrets in every place we could think of
  const d = new M.PDFDocument(), f = d.addSimpleFont(new M.Font('Helvetica'), 'Latin');
  const form = d.addStream('BT /F 14 Tf 60 500 Td (FORM-SECRET5) Tj ET', { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 600, 800], Resources: { Font: { F: f } } });
  d.insertPage(-1, d.addPage([0, 0, 600, 800], 0, { Font: { F: f }, XObject: { X: form } }, 'BT /F 14 Tf 60 700 Td (Name SECRET1 keepme) Tj ET\n/Span <</ActualText(ACTUAL-SECRET2)>> BDC BT /F 14 Tf 60 650 Td (shown) Tj ET EMC\nBT 3 Tr /F 14 Tf 60 600 Td (HIDDEN-SECRET3) Tj ET\nBT 0 Tr /F 14 Tf 60 550 Td [(SEC) -200 (RET4)] TJ ET\n/X Do'));
  d.getTrailer().put('Info', d.addObject({ Title: d.newString('INFO-SECRET6') })); d.getTrailer().get('Root').put('Metadata', d.addStream('<x>XMP-SECRET7</x>', { Type: 'Metadata', Subtype: 'XML' }));
  const p = d.loadPage(0), a = p.createAnnotation('FreeText'); a.setRect([300, 80, 500, 110]); a.setContents('ANNOT-SECRET8'); a.update(); return d.saveToBuffer('').asUint8Array().slice();
}
const boxes = [[92, 85, 170, 106], [50, 135, 200, 155], [50, 185, 250, 206], [50, 235, 250, 256], [50, 285, 250, 306], [290, 70, 520, 120]].map(r => ({ p: 0, kind: 'cut', r }));

test('blacked-out text is gone from every hiding place', async () => { const { out } = await save(nasty(), { items: boxes }); assert.doesNotMatch(raw(out), /SECRET|RET4/); assert.match(text(out), /keepme/); });
test('text added in the editor and then blacked out is gone too', async () => {
  const { out } = await save(E.sample(M), { items: [note(0, 330, 140, 'MYSECRET99'), { p: 0, kind: 'cut', r: [320, 130, 470, 170] }, note(0, 330, 200, 'STAYS')] }); assert.doesNotMatch(text(out), /MYSECRET/); assert.match(text(out), /STAYS/);
});
test('a line only partly inside a box turns the page into a picture', async () => { const { report } = await save(E.sample(M), { items: [{ p: 0, kind: 'cut', r: [40, 620, 120, 660] }] }); assert.deepEqual(report.pictured, [0]); });
test('the same details elsewhere are pointed out', async () => {
  const s = E.sample(M), hit = E.findAll(E.textLines(E.openDoc(M, s).loadPage(0)), E.PATTERNS.ic)[0], { report } = await save(s, { items: [{ p: 0, kind: 'cut', r: hit.r }] }); assert.equal(report.leftovers.length, 1); assert.equal(report.leftovers[0].p, 1);
});
test('a deleted page leaves nothing behind', async () => { const { out } = await save(E.sample(M), { pages: [{ src: 0, idx: 0, rot: 0 }] }); assert.doesNotMatch(raw(out), /Transfer details/); });
test('changed text replaces the old text', async () => {
  const s = E.sample(M), ls = E.textLines(E.openDoc(M, s).loadPage(0)), q = E.pieceAt(ls, 100, 130), { out } = await save(s, { items: [note(0, 56, 118, '陈小明 Tan', { cover: q.r })] }); assert.doesNotMatch(text(out), /Alex Sample/); assert.match(text(out), /陈小明 Tan/);
});
test('passwords can be added and removed', async () => {
  const a = await save(E.sample(M), { newPassword: 'Ab#12' }); assert.throws(() => E.openDoc(M, a.out)); assert.match(text(a.out, 0, 'Ab#12'), /Example Bank/);
  const b = await E.build(M, { sources: [{ data: a.out, password: 'Ab#12' }], pages: pages(2), items: [], dropPassword: true }); assert.match(text(b.out), /Example Bank/);
});
test('hidden words over a scan leave out what is blacked out', async () => {
  const s = E.blankPdf(M, 595, 842), w = 'SCANNED SECRET 123', { out } = await save(s, { items: [{ p: 0, kind: 'cut', r: [190, 145, 300, 170] }], ocr: { 0: [{ text: w, boxes: [...w].map((_, i) => [96 + i * 13.6, 146, 109 + i * 13.6, 168]) }] } }); assert.doesNotMatch(text(out), /SECRET/); assert.match(text(out), /123/);
});

/* ---- what is still readable is pointed out before saving ---- */
const statement = () => {                                 // made-up card statement
  const d = new M.PDFDocument(), F = d.addSimpleFont(new M.Font('Helvetica'), 'Latin'), page = a => d.insertPage(-1, d.addPage([0, 0, 595, 842], 0, { Font: { F } }, a.map(([x, y, s]) => `BT /F 10 Tf ${x} ${842 - y} Td (${s}) Tj ET`).join('\n')));
  page([[50, 40, 'EXAMPLE BANK BERHAD'], [50, 52, 'Menara Contoh, 100 Jalan Bank'], [50, 64, '50050 Kuala Lumpur'], [50, 120, 'MR LOW JIA HAO'], [50, 132, 'NO 12 JALAN SS 2/24'], [50, 144, '47300 PETALING JAYA'], [350, 120, 'Statement Date'], [450, 120, '01 DEC 2026'],
    [50, 200, 'EXAMPLE VISA PLATINUM'], [50, 215, 'TEO KAI WEN'], [200, 215, 'XXXX XXXX XXXX 1234'], [50, 260, '01/12 GRAB FOOD KUALA LUMPUR'], [50, 272, '02/12 LEE WEE ENTERPRISE'], [50, 284, 'Previous Balance'], [50, 350, 'Name: Siti Aminah'], [50, 362, 'Transfer to Ahmad bin Ali RM 20']]);
  page([[50, 60, 'Thank you, Low Jia  Hao'], [50, 80, 'Total Minimum Payment'], [50, 100, 'PRIVATE-PAGE-2']]); return d.saveToBuffer('').asUint8Array().slice();
};
const linesOf = b => { const d = E.openDoc(M, b); return pages(d.countPages()).map(p => E.textLines(d.loadPage(p.idx))); };
test('names, addresses, masked card numbers and card names are found, a bank and shops are not', () => {
  const h = E.personal(linesOf(statement())), of = k => h.filter(x => x.kind === k).map(x => x.text);
  assert.deepEqual(of('name'), ['LOW JIA HAO', 'TEO KAI WEN', 'Siti Aminah', 'Ahmad bin Ali', 'Low Jia  Hao']); assert.deepEqual(of('address'), ['NO 12 JALAN SS 2/24', '47300 PETALING JAYA']); assert.deepEqual(of('account'), ['XXXX XXXX XXXX 1234']); assert.deepEqual(of('card'), ['EXAMPLE VISA PLATINUM']);
});
test('blacking out everything that was found leaves none of it in the file', async () => {
  const s = statement(), { out } = await save(s, { items: E.personal(linesOf(s)).map(h => ({ p: h.p, kind: 'cut', r: h.r })) }); assert.deepEqual(E.personal(linesOf(out)), []); assert.match(text(out), /GRAB FOOD/);
});
test('a short name that is still elsewhere is pointed out after saving', async () => {
  const s = statement(), hit = E.findAll(linesOf(s)[0], 'LOW')[0], { report } = await save(s, { items: [{ p: 0, kind: 'cut', r: hit.r }] }); assert.ok(report.leftovers.some(l => l.p === 1 && l.text === 'Low'));
});
test('saving some pages leaves nothing of the others, form answers included', async () => {
  const d = new M.PDFDocument(statement()), pg = d.loadPage(1), w = d.addObject({ Type: 'Annot', Subtype: 'Widget', FT: 'Tx', T: d.newString('q'), V: d.newString('FORM-ANSWER-2'), Rect: [50, 50, 200, 70], F: 4 }); pg.getObject().put('Annots', [w]); d.getTrailer().get('Root').put('AcroForm', { Fields: [w] });
  const { out } = await save(d.saveToBuffer('').asUint8Array().slice(), { pages: [{ src: 0, idx: 0, rot: 0 }] }); assert.doesNotMatch(raw(out), /PRIVATE-PAGE-2|FORM-ANSWER-2/);
});

/* ---- fonts ---- */
const file = n => readFileSync(new URL(`../web/fonts/${n}.ttf`, import.meta.url));
test('every font in the list is written into the file and can be read back', async () => {
  const fonts = ['sans', 'serif', 'mono', 'carlito', 'gelasio', 'opensans', 'roboto', 'montserrat', 'kai', 'brush', 'caveat', 'dancing'], words = 'Tan 1,200 陈小明', items = fonts.flatMap((font, i) => [false, true].map(bold => ({ font, bold, y: 40 + i * 60 + (bold ? 28 : 0) })));
  for (const n of new Set(items.flatMap(o => E.fontsFor({ ...o, text: words })))) E.addFont(M, n, file(n)); assert.ok(items.every(o => !E.fontsFor({ ...o, text: words }).length));
  const { out } = await save(E.blankPdf(M, 595, 842), { items: items.map(o => note(0, 40, o.y, words, o)) }), got = E.textLines(E.openDoc(M, out).loadPage(0)).filter(l => l.text.trim() === words); assert.equal(got.length, items.length); assert.ok(out.length < 9e5, 'only the letters used are kept: ' + out.length);
  const names = raw(out); for (const n of ['NotoSerifSC', 'LXGWWenKaiTC', 'MaShanZheng', 'Carlito-Bold']) assert.match(names, new RegExp(n));
});
test('a font added from a computer works, a broken file does not', () => { E.addFont(M, 'own x', file('Caveat-Regular')); E.ownFont('own x', 'own x'); assert.equal(E.fontFile('own x', true), 'own x'); assert.deepEqual(E.fontsFor({ font: 'own x', text: 'a' }), []); E.ownFont('own x'); assert.equal(E.fontFile('own x'), 'Helvetica'); assert.throws(() => E.addFont(M, 'bad', new Uint8Array([1, 2, 3]))); });

test('underlined, struck and slanted text stays text, and shapes can be filled', async () => {
  const sq = { p: 0, kind: 'ink', r: [300, 300, 400, 400], s: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]], w: 2, color: '#ff0000', closed: true }, blank = E.blankPdf(M, 595, 842);
  const look = async items => { const { out } = await save(blank, { items }), pg = E.openDoc(M, out).loadPage(0), { w, data } = E.render(M, pg, 1); return { words: text(out), at: (x, y) => [...data.slice((y * w + x) * 4, (y * w + x) * 4 + 3)] }; };
  const plain = await look([note(0, 50, 50, 'HHHH', { size: 40 }), sq]), full = await look([note(0, 50, 50, 'HHHH', { size: 40, ul: true, st: true, ital: true }), { ...sq, fill: true }]);
  assert.match(full.words, /HHHH/); const y = Math.round(50 + 40 * (.95 + .14)); assert.deepEqual(plain.at(100, y), [255, 255, 255]); assert.ok(full.at(100, y)[0] < 80); assert.deepEqual(plain.at(350, 350), [255, 255, 255]); assert.deepEqual(full.at(350, 350), [255, 0, 0]);
});
