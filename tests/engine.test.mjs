// The promise that matters most: what is blacked out is gone from the saved file.
import test from 'node:test';
import assert from 'node:assert/strict';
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
