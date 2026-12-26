import * as E from './engine.js';
import * as D from './draft.js';
import { T, Tin, LANGS, language, setLanguage, localise } from './i18n.js';
const $ = id => document.getElementById(id);
const store = { get(k) { try { return JSON.parse(localStorage.getItem('pdfed.' + k)); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem('pdfed.' + k) : localStorage.setItem('pdfed.' + k, JSON.stringify(v)); } catch { /* storage may be off */ } } };
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const wait = (ms = 0) => new Promise(r => setTimeout(r, ms));
let M, dl;
const wide = () => innerWidth > 700, DESK = location.hostname === '127.0.0.1' && new URLSearchParams(location.search).get('app') === '1';   // DESK: inside the Windows program

/* ---- state ----
 src:   opened files {data, password, doc}
 pages: the page order {id, src, idx, rot}
 items: everything put on a page {id, kind, pid, r, ...}; kinds are listed in engine.js at build()
 form:  answers, keyed "src:page:field" */
const S = { src: [], pages: [], cur: 0, items: [], form: {}, sel: 0, edit: 0, name: '', zoom: 1, demo: false, white: false, tool: 'sel', dirty: false };
const wm = { text: '', img: null, dx: 0, dy: 0, line: '', pos: 'tile', size: 30, alpha: 18, angle: -30, color: '#111111', scope: 'all', at: 0, tile: null };
const num = { pos: '', fmt: 'n', from: 1 };
const assets = [];                 // signatures {png, url, ratio}
let nextId = 1, past = [], future = [], result = null, pick = new Set(), plainName = false;
let which = { mode: 'all', ids: new Set() };   // the pages to save: all, or some (ids)
const nativeLines = new Map(), ocr = new Map();
const cur = () => S.pages[S.cur], sel = () => S.items.find(i => i.id === S.sel), cuts = () => S.items.filter(i => i.kind === 'cut');
const no = pid => S.pages.findIndex(p => p.id === pid);
const wmPart = () => ({ text: wm.text, img: wm.img ? wmImgs.indexOf(wm.img) : -1, pos: wm.pos, dx: wm.dx, dy: wm.dy, line: wm.line, size: wm.size, alpha: wm.alpha, angle: wm.angle, color: wm.color, scope: wm.scope, at: wm.at, num: { ...num } });
const wmImgs = []; let wmLast = null, wmKey = '';
const state = (w = wmPart()) => JSON.stringify({ items: S.items, pages: S.pages, form: S.form, wm: w });
const buttons = () => { $('undo').disabled = !past.length; $('redo').disabled = !future.length; };
function snap(before = state(), key = '') { wmKey = key; past.push(before); if (past.length > 100) past.shift(); future = []; S.dirty = true; buttons(); }
function travel(from, to) { endEdit(); if (!from.length) return; to.push(state()); const { wm: w, ...rest } = JSON.parse(from.pop()); Object.assign(S, rest, { sel: 0 }); wmBack(w); pick = new Set([...pick].filter(i => no(i) >= 0)); buttons(); rebuild(); }
const undo = () => travel(past, future), redo = () => travel(future, past);
let toastT; const toast = t => { $('toast').textContent = t; $('toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('show'), 3600); };

/* ---- icons ---- */
const SVG = 'http://www.w3.org/2000/svg', svg = (tag, a) => { const e = document.createElementNS(SVG, tag); for (const k in a) e.setAttribute(k, a[k]); return e; };
const ICONS = { find: 'M15.500 15.500L20 20M10.500 17a6.500 6.500 0 100-13 6.500 6.500 0 000 13z', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9.500h.01', under: 'M7 4v7a5 5 0 0010 0V4M5 20h14', strike: 'M4 12h16M17 7c-1-2-3-3-5-3-3 0-5 1.500-5 4M7 17c1 2 3 3 5 3 3 0 5-1.500 5-4', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM9 19.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5z', globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18z', sel: 'M6 3l12 9-6 1 3 7-3 1-3-7-4 4z', retext: 'M3 6h11M8.500 6v12M14 19h7M15 15.500l5-7 1.500 1-5 7-2 .5z', text: 'M5 7V4h14v3M12 4v16M9 20h6', cut: 'M4 5h16M4 19h10M4 10h16v4H4zM5 11h14M5 12h14M5 13h14', sign: 'M3 17c3-9 6-12 6-8s-4 9-1 8 4-6 6-5-1 5 1 4 3-3 6-2M3 21h18', hl: 'M4 20h16M8 15l8-11 4 3-8 11H8z', pen: 'M4 20l3-1L19 7l-2-2L5 17z', shape: 'M4 4h9v9H4zM20 15.500a4.500 4.500 0 11-9 0 4.500 4.500 0 019 0z', mark: 'M12 3s6 6.500 6 11a6 6 0 01-12 0c0-4.500 6-11 6-11zM9 14a3 3 0 003 3', pages: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', form: 'M4 4h16v16H4zM8 9h8M8 13h4M14 16l1.500 1.500L18 14', rect: 'M4 6h16v12H4z', round: 'M8 6h8a4 4 0 014 4v4a4 4 0 01-4 4H8a4 4 0 01-4-4v-4a4 4 0 014-4z', oval: 'M12 6c4.500 0 8 2.700 8 6s-3.500 6-8 6-8-2.700-8-6 3.500-6 8-6z', tri: 'M12 5l8 14H4z', diamond: 'M12 4l8 8-8 8-8-8z', hexa: 'M8 5h8l4 7-4 7H8l-4-7z', star: 'M12 3.500l2.600 5.500 6 .8-4.400 4.200 1.100 6-5.300-2.900L6.700 20l1.100-6-4.400-4.200 6-.8z', bubble: 'M4 5h16v10h-8l-4 4v-4H4z', block: 'M4 9.500h9V5l7 7-7 7v-4.500H4z', arrow2: 'M5 19L19 5M12 5h7v7M5 12v7h7', fill: 'M4 6h16v12H4zM5 10l4-4M5 15l9-9M8 18L19 7M13 18l6-6', arrow: 'M5 19L19 5M10 5h9v9', line: 'M5 19L19 5', tick: 'M4 13l5 5L20 6', cross: 'M6 6l12 12M18 6L6 18', date: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', x: 'M6 6l12 12M18 6L6 18', minus: 'M6 12h12', plus: 'M12 6v12M6 12h12', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', del: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', turn: 'M20 5v5h-5M19.500 10A8 8 0 105 16', left: 'M14 6l-6 6 6 6', right: 'M10 6l6 6-6 6', blank: 'M6 3h9l4 4v14H6zM12 10v7M8.500 13.500h7', out: 'M12 4v11M8 11l4 4 4-4M5 20h14', all: 'M4 12l4 4L18 6M12 16l1 1 8-9' };
function icon(id) { const s = svg('svg', { viewBox: '0 0 24 24', class: 'i', 'aria-hidden': 'true' }); s.append(svg('path', { d: ICONS[id] })); return s; }
for (const [id, i] of [['goHome', 'home'], ['undo', 'undo'], ['redo', 'redo'], ['bannerX', 'x'], ['cardX', 'x'], ['zoomOut', 'minus'], ['zoomIn', 'plus']]) $(id).append(icon(i));

async function getFile(url, total, onpart) {
  const res = await fetch(url); if (!res.ok) throw new Error(url + ' ' + res.status); const parts = []; let got = 0;
  for (const rd = res.body.getReader(); ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onpart(Math.min(1, got / total), value.length); }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
/* ---- start screen ---- */
const TASKS = [['retext', '改 PDF 的字', '直接点字来改'], ['sign', '签名', '手写或用照片'], ['cut', '涂黑资料', '真正删除，不只盖住'], ['pages', '合并和整理', '排序、旋转、拆分'], ['mark', '加水印', '文字、图片和页码'], ['sel', '填表格', '直接在页面上填']];
let task = 'sel', ready, isReady = false;
$('tasks').append(...TASKS.map(([id, t, s]) => { const b = el('button', { id: 'task-' + id }, icon(id === 'sel' ? 'form' : id), el('span', {}, el('b', { textContent: t }), el('small', { textContent: s }))); b.onclick = () => { task = id; $('file').click(); }; return b; }));
$('drop').addEventListener('click', () => { task = 'sel'; });
$('drop').tabIndex = 0; $('drop').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); task = 'sel'; $('file').click(); } };
$('trySample').onclick = async () => { task = 'sel'; if (await engine()) { load(E.sample(M), T('示例账单.pdf'), { demo: true }); demoItems(); } };
const view = home => { $('home').hidden = !home; $('app').hidden = home; };
async function boot() {
  const wasmBinary = await getFile('mupdf/mupdf-wasm.wasm', 10416688, v => { $('loadBar').value = v; $('loadText').textContent = T('正在准备 {0}%', Math.round(v * 100)); });
  globalThis.$libmupdf_wasm_Module = { wasmBinary }; M = await import('./mupdf/mupdf.js'); try { myFonts = await D.fonts.all(); for (const f of myFonts) E.ownFont(f.id, f.id); showFonts(); } catch { /* no storage here */ } $('loadBar').hidden = true; $('loadText').textContent = ''; isReady = true;
}
async function engine() { if (!isReady) toast(T('正在准备，好了会自动打开。')); try { await ready; return true; } catch { toast(T('没有载入成功，请检查网络后重新打开。')); return false; } }
async function load(data, name, { demo = false, password = '', then } = {}) {
  const s = openSrc(data, name, password, p => load(data, name, { password: p, then })); if (!s) return;
  for (const o of S.src) o.doc.destroy();
  Object.assign(S, { src: [s], name, demo, items: [], form: {}, sel: 0, edit: 0, zoom: 1, cur: 0, dirty: false, pages: pagesOf(0, s.doc) });
  dropDraft(); past = []; future = []; buttons(); nativeLines.clear(); ocr.clear(); pics.clear(); sizes.clear(); views.clear(); pick = new Set(); which = { mode: 'all', ids: new Set() }; plainName = false; typedName = ''; hush.clear();
  wm.text = ''; wm.img = null; wm.dx = wm.dy = 0; $('wmText').value = ''; makeTile(); $('wmMore').hidden = true; num.pos = ''; $('num-0').checked = true; $('numMore').hidden = true; wm.scope = 'all'; $('scope-a').checked = true; num.from = 1; $('numFrom').value = 1; wmLast = wmPart(); wmKey = ''; thumbCache.clear(); closeFind();
  $('name').textContent = name; $('findMsg').textContent = ''; $('find').value = ''; $('newPass').value = ''; $('organiser').hidden = true;
  view(false); $('toast').classList.remove('show'); rebuild(); $('scroller').scrollTop = $('scroller').scrollLeft = 0; setTool(task === 'pages' ? 'sel' : task); if (task === 'pages') organise(true); task = 'sel'; then?.();
}
function openSrc(data, name, password, again) {
  try { const doc = E.openDoc(M, data, password); if ($('pwDlg').open) $('pwDlg').close(); return { data, password, doc, name }; }
  catch (e) { if (e.password) askPassword(again, name, !!password); else toast(T('打不开“{0}”，请确认它是完整的 PDF。', name)); return null; }
}
const pagesOf = (src, doc) => Array.from({ length: doc.countPages() }, (_, idx) => ({ id: nextId++, src, idx, rot: 0 }));
let pending; function askPassword(again, name, bad) { pending = again; $('pwMsg').textContent = bad ? T('密码不对，请再试一次。') : ''; $('pwName').textContent = name; $('pdfPass').value = ''; if (!$('pwDlg').open) $('pwDlg').showModal(); $('pdfPass').focus(); }
$('pwForm').onsubmit = e => { e.preventDefault(); pending($('pdfPass').value); };
async function readFile(f) {                              // PDF bytes from a PDF or a picture
  const data = new Uint8Array(await f.arrayBuffer());
  if (/%PDF-/.test(String.fromCharCode(...data.subarray(0, 1024)))) return data;
  if (/^image\//.test(f.type)) { try { const c = await fileImage(f, 3500, true); return E.imagePdf(M, new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .9))).arrayBuffer())); } catch { /* said below */ } }
  toast(T('“{0}”不是 PDF 或图片。', f.name)); return null;
}
/* ---- keeping unfinished work ---- */
let draft = { id: 0, files: 0, last: '' }, keeping = false, keepBusy = false, keepJob = Promise.resolve(); const keepOn = () => !!store.get('keep');
const canvasOf = async url => { const i = await loadImg(url), c = canvas(i.naturalWidth, i.naturalHeight); c.getContext('2d').drawImage(i, 0, 0); return c; };
const keepNow = () => { const was = keepBusy, job = keepOnce(); if (keepBusy && !was) keepJob = job; return job; };
async function keepOnce() {                               // only after a change, never for the sample or for files with a password
  if (!keepOn() || keepBusy || !S.dirty || S.demo || !S.pages.length || $('app').hidden || S.src.some(o => o.password)) return false;
  const text = state(), key = text + ocr.size + S.white; if (key === draft.last) return true; keepBusy = true; const d = draft;
  try {
    if (d.files !== S.src.length) { await D.saveFiles(d.id, S.src.map(o => ({ name: o.name ?? '', data: o.data }))); d.files = S.src.length; }
    // Only pictures that are on a page now: a signature that was taken off is not kept.
    await D.saveState(d.id, { v: 1, at: Date.now(), name: S.name, text, white: S.white, cur: S.cur, ocr: [...ocr], assets: assets.map((a, n) => S.items.some(i => i.kind === 'sig' && i.img === n) ? { png: a.png, url: a.url, ratio: a.ratio } : null), wmImgs: wmImgs.map(c => c && c === wm.img ? c.toDataURL('image/png') : null) }); d.last = key; return true;
  } catch (e) { console.warn('not kept', e); if (!keeping) { keeping = true; toast(T('这台设备放不下暂存的文件，请记得保存。')); } return false; } finally { keepBusy = false; }
}
setInterval(keepNow, 4000); setInterval(() => { if (keepOn()) D.list().catch(() => {}); }, 36e5);   // the second one throws away what is too old
 document.addEventListener('visibilitychange', () => { if (document.hidden) keepNow(); });
const newDraft = () => { draft = { id: Math.max(Date.now(), draft.id + 1), files: 0, last: '' }; };
const dropDraft = async () => { const d = draft, busy = keepBusy; newDraft(); await keepJob.catch(() => {}); if (d.files || busy) try { await D.remove(d.id); } catch { /* nothing kept */ } };   // waits, so a copy that is still being written goes too
async function showDrafts() {
  let l = []; if (keepOn()) try { l = await D.list(); } catch { /* no storage here */ } $('drafts').hidden = !l.length;
  $('draftList').replaceChildren(...l.map(d => { const w = new Date(d.at), go = el('button', { className: 'open' }, el('b', { textContent: d.name }), el('small', { textContent: w.toLocaleString(document.documentElement.lang, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) })), x = el('button', { className: 'ic', ariaLabel: T('删除') }, icon('x')); go.onclick = () => resume(d.id); x.onclick = async () => { await D.remove(d.id); showDrafts(); }; return el('li', {}, go, x); }));
}
async function resume(id) {
  if (!await engine()) return; try {
    const { files, state: k } = await D.read(id), old = JSON.parse(k.text); await load(files[0].data, k.name); if (!S.src.length) return;
    for (const f of files.slice(1)) S.src.push({ ...f, password: '', doc: E.openDoc(M, f.data) });
    const a0 = assets.length, w0 = wmImgs.length; assets.push(...k.assets); for (const u of k.wmImgs) wmImgs.push(u ? await canvasOf(u) : null); for (const i of old.items) if (i.kind === 'sig') i.img += a0; if (old.wm.img >= 0) old.wm.img += w0;
    Object.assign(S, { items: old.items, pages: old.pages, form: old.form, white: k.white, dirty: true }); $(k.white ? 'fill-w' : 'fill-b').checked = true; nextId = Math.max(nextId, ...old.items.map(i => i.id + 1), ...old.pages.map(p => p.id + 1)); for (const [q, v] of k.ocr) ocr.set(q, v);
    wmBack(old.wm); draft = { id, files: files.length, last: '' }; views.clear(); rebuild(); show(k.cur); toast(T('已恢复上次的修改。'));
  } catch (e) { console.error(e); toast(T('这份暂存打不开了。')); }
}
async function setKeep(on) {
  if (on && !await D.usable()) { $('keep').checked = false; $('keepMsg').textContent = T('这里不能暂存。请用浏览器直接打开这个页面。'); return; } store.set('keep', on || null); $('keep').checked = on; $('keepMsg').textContent = '';
  if (on) keepNow(); else { try { await D.clear(); } catch { /* nothing kept */ } draft.files = 0; draft.last = ''; } showDrafts();
}

let leaving; const leave = f => { if (S.dirty && !S.demo) { leaving = f; $('askDlg').showModal(); } else f(); };
$('askYes').onclick = () => { $('askDlg').close(); S.dirty = false; leaving?.(); };
async function openFiles(list) {                          // the first opens, the others are joined on
  if (!list.length || !await engine()) return; const [f, ...rest] = list, data = await readFile(f); if (!data) return;
  if (rest.length) task = 'pages'; load(data, f.name.replace(/\.(png|jpe?g|webp)$/i, '.pdf'), { then: () => rest.length && addFiles(rest) });
}
$('file').onchange = e => { const l = [...e.target.files]; e.target.value = ''; openFiles(l); };
$('goHome').onclick = async () => { endEdit(); const back = () => { S.dirty = false; view(true); showDrafts(); }; await keepJob.catch(() => {}); if (S.dirty && await keepNow()) { newDraft(); back(); } else leave(() => { dropDraft(); back(); }); };
addEventListener('beforeunload', e => { if (S.dirty && !S.demo) e.preventDefault(); });
addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); document.body.classList.add('over'); } });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('over'); });
addEventListener('drop', e => { document.body.classList.remove('over'); const l = [...e.dataTransfer.files]; if (!l.length) return; e.preventDefault(); if (l.every(f => /\.(ttf|otf|ttc)$/i.test(f.name))) { engine().then(ok => ok && addFonts(l)); return; } if (!$('organiser').hidden) addFiles(l); else if ($('app').hidden) { task = 'sel'; openFiles(l); } else leave(() => openFiles(l)); });

/* ---- pages on the desk: one long scroll, only the near ones are drawn ---- */
const withPage = (p, f) => { const pg = S.src[p.src].doc.loadPage(p.idx); try { return f(pg); } finally { pg.destroy(); } };
const sizes = new Map(), sizeOf = p => { const k = p.src + ':' + p.idx; if (!sizes.has(k)) sizes.set(k, withPage(p, pg => E.pageSize(pg))); const [w, h] = sizes.get(k); return p.rot % 180 ? [h, w] : [w, h]; };
function lines(p) {
  const k = `${p.src}:${p.idx}`, nk = k + ':' + p.rot; if (!nativeLines.has(nk)) nativeLines.set(nk, withPage(p, pg => E.textLines(pg, p.rot)));
  const o = ocr.get(k); return o ? [...nativeLines.get(nk), ...E.turnLines(o.lines, (p.rot - o.rot + 360) % 360, o.w, o.h)] : nativeLines.get(nk);
}
const isScan = p => !ocr.has(`${p.src}:${p.idx}`) && lines(p).reduce((t, l) => t + l.text.trim().length, 0) < 12;
const views = new Map();            // pid -> {el, canvas, patches, marks, forms, layer, size, k, live}
const viewOf = pid => views.get(pid), here = () => viewOf(cur().id), itemsOn = pid => S.items.filter(i => i.pid === pid);
const pageIo = new IntersectionObserver(es => { for (const e of es) { const v = viewOf(+e.target.dataset.pid); if (!v || v.el !== e.target) continue; if (e.isIntersecting) { v.live = true; drawView(v); paint(v); } else { v.live = false; v.drawn = 0; v.canvas.width = v.canvas.height = 0; if (S.edit && S.items.find(i => i.id === S.edit)?.pid === v.p.id) continue; v.textKey = ''; for (const c of [v.patches, v.marks, v.texts, v.hits, v.layer]) c.replaceChildren(); if (!v.forms.contains(document.activeElement)) v.forms.replaceChildren(); } } }, { root: $('scroller'), rootMargin: '700px 0px' });
function rebuild(to) {                                    // after the page order, a turn, or a new file
  const at = to ?? anchor(), keep = new Map(); S.cur = Math.min(S.cur, S.pages.length - 1);
  for (const p of S.pages) {
    let v = views.get(p.id); if (!v || v.rot !== p.rot) { const d = c => el('div', { className: c }); v = { rot: p.rot, canvas: el('canvas', { width: 0, height: 0 }), patches: d('patches'), marks: d('marks'), texts: d('texts'), hits: d('hits'), forms: d('forms'), layer: d('layer') }; v.el = el('div', { className: 'page' }, v.canvas, v.patches, v.marks, v.texts, v.hits, v.forms, v.layer); v.el.dataset.pid = p.id; }
    v.p = p; v.size = sizeOf(p); keep.set(p.id, v);
  }
  views.clear(); for (const [k, v] of keep) views.set(k, v); pageIo.disconnect(); $('pages').replaceChildren(...S.pages.map(p => viewOf(p.id).el)); $('pageCount').textContent = S.pages.length;
  banner(); arrange(at); for (const v of views.values()) pageIo.observe(v.el); draw(); rail(); if (!$('organiser').hidden) grid(); onScroll();
}
const deskWidth = () => { const s = $('scroller'), c = getComputedStyle($('pages')); return Math.max(120, s.clientWidth - 2 * parseFloat(c.paddingLeft)); };
function arrange(at) {
  const max = Math.max(...S.pages.map(p => viewOf(p.id).size[0])), base = Math.min(deskWidth(), 860) * S.zoom;
  for (const v of views.values()) { v.k = base / Math.max(v.size[0], max * .6); v.el.style.width = v.size[0] * v.k + 'px'; v.el.style.height = v.size[1] * v.k + 'px'; }
  $('zoomFit').textContent = Math.round(S.zoom * 100) + '%'; if (at) restore(at);
}
function anchor(cx, cy) { const s = $('scroller'), b = s.getBoundingClientRect(); cx ??= b.left + b.width / 2; cy ??= b.top + Math.min(b.height * .3, 200); let best = null; for (const v of views.values()) { if (!v.el.isConnected) continue; const r = v.el.getBoundingClientRect(); if (!r.height) return null; if (r.bottom >= cy || v.p === S.pages[S.pages.length - 1]) { best = { pid: v.p.id, fx: (cx - r.left) / r.width, fy: (cy - r.top) / r.height, cx, cy }; break; } } return best; }
function restore(a) { const v = viewOf(a.pid); if (!v) return; const r = v.el.getBoundingClientRect(), s = $('scroller'); s.scrollTop += r.top + r.height * a.fy - a.cy; s.scrollLeft += r.left + r.width * a.fx - a.cx; }
let refreshT; function zoomTo(z, cx, cy) { const a = anchor(cx, cy); S.zoom = Math.max(.4, Math.min(6, z)); arrange(a); draw(); clearTimeout(refreshT); refreshT = setTimeout(() => { for (const v of views.values()) if (v.live) paint(v); }, 140); }
const queue = new Set(); let painting = false;
function paint(v) { queue.add(v); if (painting) return; painting = true; const step = () => { const next = [...queue].sort((a, b) => Math.abs(no(a.p.id) - S.cur) - Math.abs(no(b.p.id) - S.cur))[0]; if (!next) { painting = false; return; } queue.delete(next);
  if (next.live && next.el.isConnected) { const k = Math.min(next.k * (devicePixelRatio || 1), 4000 / Math.max(...next.size)); if (Math.abs((next.drawn ?? 0) - k) > .001) { const r = withPage(next.p, pg => E.render(M, pg, k, next.p.rot)); next.canvas.width = r.w; next.canvas.height = r.h; next.canvas.getContext('2d', { willReadFrequently: true }).putImageData(new ImageData(r.data, r.w, r.h), 0, 0); next.drawn = k; } drawTexts(next); } setTimeout(step); }; setTimeout(step); }
let scrollT; function onScroll() { if (scrollT) return; scrollT = requestAnimationFrame(() => { scrollT = 0; if (!S.pages.length || $('app').hidden) return; const b = $('scroller').getBoundingClientRect(), mid = b.top + b.height * .4; let i = 0; for (const [n, p] of S.pages.entries()) { if (viewOf(p.id).el.getBoundingClientRect().top <= mid) i = n; else break; } if (i !== S.cur || $('pageNo').textContent !== String(i + 1)) { S.cur = i; $('pageNo').textContent = i + 1; markRail(); banner(); } placeCtx(); }); }
$('scroller').addEventListener('scroll', onScroll, { passive: true });
function show(i, smooth) { S.cur = Math.max(0, Math.min(S.pages.length - 1, i)); const e = here().el, s = $('scroller'); s.scrollTo({ top: s.scrollTop + e.getBoundingClientRect().top - s.getBoundingClientRect().top - 16, behavior: smooth && !matchMedia('(prefers-reduced-motion:reduce)').matches ? 'smooth' : 'auto' }); onScroll(); }
$('zoomIn').onclick = () => zoomTo(S.zoom * 1.25); $('zoomOut').onclick = () => zoomTo(S.zoom / 1.25); $('zoomFit').onclick = () => zoomTo(1);
$('pageBtn').onclick = () => organise(true);
$('scroller').addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomTo(S.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1), e.clientX, e.clientY); } }, { passive: false });
let deskW = 0; const deskRo = new ResizeObserver(() => { const w = $('scroller').clientWidth; if (S.pages.length && w && Math.abs(w - deskW) > 1) { deskW = w; arrange(anchor()); draw(); for (const v of views.values()) if (v.live) paint(v); } placeCtx(); }); deskRo.observe($('scroller'));
{ let p = null; const two = e => { const [a, b] = e.touches; return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; };
  $('scroller').addEventListener('touchstart', e => { if (e.touches.length === 2) { dropAct(); const t = two(e); p = { ...t, z: S.zoom }; } }, { passive: true });
  $('scroller').addEventListener('touchmove', e => { if (!p || e.touches.length !== 2) return; e.preventDefault(); const t = two(e), s = $('scroller'); s.scrollBy(p.x - t.x, p.y - t.y); p.x = t.x; p.y = t.y; const z = p.z * t.d / p.d; if (Math.abs(z - S.zoom) > .02) zoomTo(z, t.x, t.y); }, { passive: false });
  for (const t of ['touchend', 'touchcancel']) $('scroller').addEventListener(t, () => { p = null; }); }

/* ---- what lies over a page ---- */
const LINES = ['line', 'arrow', 'arrow2'], CLOSED = ['rect', 'round', 'oval', 'tri', 'diamond', 'hexa', 'star', 'bubble', 'block'], DRAWS = ['pen', 'hl', ...LINES, ...CLOSED], TAPS = ['retext', 'text', 'date', 'tick', 'cross'];
const PATH = { m: p => `M${p[0]} ${p[1]}`, l: p => `L${p[0]} ${p[1]}`, q: (f, c, t) => `Q${c[0]} ${c[1]} ${t[0]} ${t[1]}` };
const pics = new Map(); function textPic(i, z = 3) { z = Math.max(1, Math.min(8, z)); const k = JSON.stringify([z, i.text, i.size, i.font, i.bold, i.ital, i.ul, i.st, i.color, i.sx, i.cs, i.align]); if (!pics.has(k)) { if (pics.size > 300) pics.clear(); pics.set(k, i.text.trim() ? URL.createObjectURL(new Blob([E.textImage(M, i, z).png], { type: 'image/png' })) : ''); } return pics.get(k); }
function place(node, r, k) { Object.assign(node.style, { left: r[0] * k + 'px', top: r[1] * k + 'px', width: (r[2] - r[0]) * k + 'px', height: (r[3] - r[1]) * k + 'px' }); }
function draw() { const t = S.tool, m = t === 'cut' ? 'm-cut' : DRAWS.includes(t) ? 'm-draw' : TAPS.includes(t) ? 'm-tap' : t === 'mark' ? 'm-sel m-mark' : 'm-sel'; $('pages').className = m + (S.white ? ' white' : ''); for (const v of views.values()) if (v.live) drawView(v); lists(); ctx(); if (S.items.some(i => i.kind === 'txt' && E.fontsFor(i).length)) wantFonts(); }
function drawView(v) {
  const k = v.k, list = itemsOn(v.p.id); drawForm(v); drawMarks(v); if (found.length) v.hits.replaceChildren(...found.flatMap((h, i) => { if (h.pid !== v.p.id) return []; const d = el('div', { className: i === foundAt ? 'now' : '' }); place(d, h.r, k); return [d]; }));
  v.patches.replaceChildren(...list.filter(i => i.cover).map(i => { const d = el('div'); d.style.background = i.bg; place(d, i.under, k); return d; }));
  const busy = S.edit && v.layer.querySelector('.editing');
  const nodes = list.map(i => {
    if (busy && i.id === S.edit) { place(busy, i.r, k); styleEdit(busy.querySelector('textarea'), i, k); return busy; }
    const d = el('div', { className: 'it ' + i.kind + (i.id === S.sel ? ' on' : '') }); d.dataset.id = i.id; place(d, i.r, k);
    if (i.kind === 'sig' || i.kind === 'txt') { const src = i.kind === 'sig' ? assets[i.img].url : textPic(i, k * (devicePixelRatio || 1)), side = i.a % 180, w = i.r[2] - i.r[0], h = i.r[3] - i.r[1], b = el('div', { className: 'in' }); Object.assign(b.style, { width: (side ? h / w : 1) * 100 + '%', height: (side ? w / h : 1) * 100 + '%', transform: `translate(-50%,-50%) rotate(${i.a}deg)` }); if (src) b.append(el('img', { src, alt: i.kind === 'sig' ? T('签名') : i.text, draggable: false })); d.append(b); }
    else if (i.kind === 'hl') { if (i.m) { const b = el('span', { className: 'rule-' + i.m }); b.style.background = i.color; d.append(b); d.classList.add('ruled'); } else d.style.background = i.color; }
    else if (i.kind === 'ink') { const s = svg('svg', { viewBox: `${i.r[0]} ${i.r[1]} ${i.r[2] - i.r[0]} ${i.r[3] - i.r[1]}`, preserveAspectRatio: 'none' }); s.append(svg('path', { d: E.inkPath(i, PATH), fill: i.fill ? i.color : 'none', stroke: i.color, 'stroke-width': i.w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })); d.append(s); }
    d.append(el('span', { className: 'grip' })); return d;
  });
  if (busy) { for (const c of [...v.layer.children]) if (c !== busy) c.remove(); let after = false; for (const n of nodes) { if (n === busy) after = true; else after ? v.layer.append(n) : v.layer.insertBefore(n, busy); } } else v.layer.replaceChildren(...nodes);
}
const numText = (i, n) => { const a = i + num.from, z = n + num.from - 1; return { n: `${a}`, 'n/N': `${a} / ${z}`, zh: `第 ${a} 页，共 ${z} 页`, en: `Page ${a} of ${z}` }[num.fmt]; };
const numAt = (w, h, tw, th) => [num.pos === 'l' ? 36 : num.pos === 'r' ? w - 36 - tw : (w - tw) / 2, h - 18 - th];
const drawWm = () => { for (const v of views.values()) if (v.live) drawMarks(v); };
function drawMarks(v) {
  const on = wm.tile && (wm.scope === 'all' || wm.at === v.p.id), k = v.k, out = (on ? places(...v.size) : []).map(q => { const i = el('img', { src: wm.tile.url, alt: '', draggable: false, className: wm.pos === 'tile' ? 'wm' : 'wm one' }); Object.assign(i.style, { left: (q.x - q.w / 2) * k + 'px', top: (q.y - q.h / 2) * k + 'px', width: q.w * k + 'px', height: q.h * k + 'px', transform: `rotate(${q.a}deg)` }); return i; });
  if (num.pos) { const it = { text: numText(no(v.p.id), S.pages.length), size: 10, font: 'sans', bold: false, color: '#333333' }, l = E.layout(M, it), [x, y] = numAt(...v.size, l.w, l.h), i = el('img', { src: textPic(it, k * (devicePixelRatio || 1)), alt: '' }); place(i, [x, y, x + l.w, y + l.h], k); out.push(i); }
  v.marks.replaceChildren(...out);
}
const ruler = document.createElement('canvas').getContext('2d'); ruler.font = '100px sans-serif';
function drawTexts(v) {                                   // see-through words over the page, so the browser can select and copy them
  const ls = lines(v.p), key = v.rot + ':' + ls.length; if (v.textKey === key) return; v.textKey = key; const [W, H] = v.size;
  v.texts.replaceChildren(...ls.slice(0, 1500).filter(l => { const a = l.boxes[0], z = l.boxes[l.boxes.length - 1]; return z[2] - a[0] > (a[3] - a[1]) * .4; }).map(l => {
    const a = l.boxes[0], z = l.boxes[l.boxes.length - 1], h = a[3] - a[1], fs = h * .82, w = ruler.measureText(l.text).width * fs / 100, n = el('span', { textContent: l.text }); Object.assign(n.style, { left: a[0] / W * 100 + '%', top: a[1] / H * 100 + '%', fontSize: fs / W * 100 + 'cqw', lineHeight: h / fs, transform: `scaleX(${w ? (z[2] - a[0]) / w : 1})` }); return n;
  }).flatMap(n => [n, el('br')]));
}
/* ---- find in the file ---- */
let found = [], foundAt = -1, findRun = 0;
function openFind() { if ($('app').hidden || !$('organiser').hidden) return; $('findbar').hidden = false; $('findIn').focus(); $('findIn').select(); if ($('findIn').value) seek(); }
function closeFind() { $('findbar').hidden = true; found = []; foundAt = -1; findRun++; for (const v of views.values()) v.hits.replaceChildren(); }
async function seek() {
  const q = $('findIn').value.trim(), run = ++findRun; found = []; foundAt = -1; $('findCount').textContent = ''; if (q) for (const [i, p] of S.pages.entries()) { if (i % 10 === 9) { await wait(); if (run !== findRun) return; } for (const h of E.findAll(lines(p), q)) found.push({ pid: p.id, r: h.r }); }
  if (found.length) { const f = found.findIndex(h => no(h.pid) >= S.cur); hop(f < 0 ? 0 : f); } else { $('findCount').textContent = q ? '0' : ''; showHits(); }
}
function showHits() { for (const v of views.values()) if (v.live) v.hits.replaceChildren(...found.map((h, i) => [h, i]).filter(([h]) => h.pid === v.p.id).map(([h, i]) => { const d = el('div', { className: i === foundAt ? 'now' : '' }); place(d, h.r, v.k); return d; })); }
function hop(i) { if (!found.length) return; foundAt = (i + found.length) % found.length; $('findCount').textContent = `${foundAt + 1} / ${found.length}`; const h = found[foundAt], v = viewOf(h.pid); if (!v) return; const s = $('scroller'), b = s.getBoundingClientRect(), y = v.el.getBoundingClientRect().top + h.r[1] * v.k; if (y < b.top + 70 || y > b.bottom - 120) s.scrollTop += y - b.top - b.height * .35; showHits(); }
$('findBtn').append(icon('find')); $('findPrev').append(icon('left')); $('findNext').append(icon('right')); $('findX').append(icon('x'));
$('findBtn').onclick = () => $('findbar').hidden ? openFind() : closeFind(); $('findX').onclick = closeFind; $('findPrev').onclick = () => hop(foundAt - 1); $('findNext').onclick = () => hop(foundAt + 1);
let seekT; $('findIn').oninput = () => { clearTimeout(seekT); seekT = setTimeout(seek, 200); }; $('findIn').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); hop(foundAt + (e.shiftKey ? -1 : 1)); } else if (e.key === 'Escape') closeFind(); };

function lists() {
  const c = cuts(); $('cutCount').textContent = c.length; $('cutClear').hidden = !c.length;
  $('cutList').replaceChildren(...c.map(i => [no(i.pid), i]).sort((a, b) => a[0] - b[0] || a[1].r[1] - b[1].r[1]).slice(0, 200).map(([p, i]) => {
    const go = el('button', {}, el('b', { textContent: T('第 {0} 页', p + 1) }), el('span', { textContent: i.t || '框选区域' })); go.onclick = () => { S.sel = i.id; draw(); reveal(); };
    const x = el('button', { className: 'ic', ariaLabel: T('取消框选') }, icon('x')); x.onclick = () => remove(i.id); return el('li', {}, go, x);
  }));
}
function reveal() { const i = sel(); if (!i) return; const v = viewOf(i.pid), s = $('scroller'), b = s.getBoundingClientRect(), r = v.el.getBoundingClientRect(), y = r.top + (i.r[1] + i.r[3]) / 2 * v.k; if (y < b.top + 70 || y > b.bottom - 90) s.scrollTop += y - b.top - b.height * .4; draw(); onScroll(); }
const remove = id => { snap(); S.items = S.items.filter(i => i.id !== id); if (S.sel === id) S.sel = 0; if (S.edit === id) S.edit = 0; draw(); };
const put = (i, v, before) => { snap(before); i.id = nextId++; i.pid ??= v.p.id; S.items.push(i); return i; };

/* ---- fonts: files are fetched when a text first needs them ---- */
const FONTLIST = [['常用字体', [['sans', 'Arial（中文是黑体）'], ['serif', 'Times New Roman（中文是宋体）'], ['mono', 'Courier New（等宽）'], ['carlito', 'Carlito（像 Calibri）'], ['gelasio', 'Gelasio（像 Georgia）'], ['opensans', 'Open Sans'], ['roboto', 'Roboto'], ['montserrat', 'Montserrat']]], ['中文字体', [['kai', '楷体'], ['brush', '毛笔字']]], ['手写英文', [['caveat', 'Caveat'], ['dancing', 'Dancing Script']]]];
const FONTSIZE = { 'NotoSerifSC-Regular': 14807636, 'LXGWWenKaiTC-Regular': 13109228, 'MaShanZheng-Regular': 5857936 }, fontJobs = new Map(), fontBad = new Set(); let myFonts = [];
function loadFont(name) {
  if (!fontJobs.has(name)) fontJobs.set(name, (async () => {
    const own = myFonts.find(f => f.id === name), big = FONTSIZE[name]; let last = -1;
    const data = own ? own.data : await getFile(`fonts/${name}.ttf`, big ?? 7e5, v => { const p = Math.floor(v * 20) * 5; if (big && p !== last && p < 100) { last = p; toast(T('正在载入字体 {0}%', p)); } });
    E.addFont(M, name, data); if (big) $('toast').classList.remove('show'); try { document.fonts.add(await new FontFace('pdfed ' + name, data.slice().buffer).load()); } catch { /* only the typing box looks different */ }
  })().catch(e => { console.warn('font', name, e); fontJobs.delete(name); fontBad.add(name); toast(T('这个字体没有载入成功，先用黑体代替。')); }));
  return fontJobs.get(name);
}
async function wantFonts(list = S.items) {                // gets what is missing, then sets those texts again
  const need = list.filter(i => i.kind === 'txt' && E.fontsFor(i).some(n => !fontBad.has(n))); if (!need.length) return; await Promise.all([...new Set(need.flatMap(E.fontsFor))].filter(n => !fontBad.has(n)).map(loadFont));
  pics.clear(); for (const i of need) if (S.items.includes(i)) relayout(i); if (list === S.items && S.pages.length) draw();
}
function fontName(data) {                                 // the name inside the file: Chinese if there is one
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength), at = v.getUint32(0) === 0x74746366 ? v.getUint32(12) : 0; let best = '', rank = 0;
  for (let i = 0; i < v.getUint16(at + 4); i++) { const t = at + 12 + i * 16; if (v.getUint32(t) !== 0x6e616d65) continue; const o = v.getUint32(t + 8), s = o + v.getUint16(o + 4);
    for (let j = 0; j < v.getUint16(o + 2); j++) { const r = o + 6 + j * 12, lang = v.getUint16(r + 4); if (v.getUint16(r) !== 3 || v.getUint16(r + 6) !== 4) continue; const k = lang === 0x804 ? 3 : lang === 0x409 ? 2 : 1; if (k > rank) { rank = k; best = ''; for (let q = 0; q < v.getUint16(r + 8); q += 2) best += String.fromCharCode(v.getUint16(s + v.getUint16(r + 10) + q)); } } }
  return best.trim();
}
function showFonts() { $('myFonts').hidden = !myFonts.length; $('fontList').replaceChildren(...myFonts.map(f => { const x = el('button', { className: 'ic', ariaLabel: T('删除') }, icon('x')); x.onclick = async () => { if (S.items.some(i => i.font === f.id)) { toast(T('这个文件正在用这个字体，不能删除。')); return; } myFonts = myFonts.filter(o => o !== f); if (pen.font === f.id) pen.font = 'sans'; E.ownFont(f.id); ctxKey = ''; showFonts(); try { await D.fonts.remove(f.id); } catch { /* was not kept */ } }; return el('li', {}, el('span', { textContent: f.name }), x); })); }
$('fontFile').onchange = e => { const l = [...e.target.files]; e.target.value = ''; addFonts(l); };
async function addFonts(list) {
  let first = null, kept = true;
  for (const f of list) try {
    const data = new Uint8Array(await f.arrayBuffer()); let name = ''; try { name = fontName(data); } catch { /* use the file name */ } name ||= f.name.replace(/\.\w+$/, ''); const id = 'own ' + name.replace(/[^\w\u3400-\u9fff -]/g, ''), o = { id, name, data };
    E.addFont(M, id, data); E.ownFont(id, id); fontBad.delete(id); myFonts = [...myFonts.filter(q => q.id !== id), o]; fontJobs.delete(id); loadFont(id); try { await D.fonts.put(o); } catch { kept = false; } first ??= id;
  } catch (err) { console.warn(err); toast(T('“{0}”不是可以用的字体文件，请选 TTF、OTF 或 TTC。', f.name)); }
  if (first) { showFonts(); ctxKey = ''; change({ font: first }); toast(kept ? T('加入了字体“{0}”，以后也可以选。', myFonts.find(f => f.id === first).name) : T('加入了字体“{0}”。这里不能保存字体，下次要重新加入。', myFonts.find(f => f.id === first).name)); }
}
const SIZES = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 22, 24, 28, 36, 48, 72], WIDTHS = [.5, 1, 1.5, 2, 2.5, 3, 4, 6, 8, 12, 20];
const typeAgain = () => { if (S.edit) viewOf(sel()?.pid)?.layer.querySelector('.editing textarea')?.focus({ preventScroll: true }); };
function numPick(name, value, list, min, max, set) {      // a number to type, with a list to choose from
  const now = Math.round(value * 10) / 10, n = el('input', { value: now, inputMode: 'decimal', ariaLabel: name, title: name, autocomplete: 'off' }), f = el('select', { ariaLabel: name, title: name, tabIndex: -1 }, ...[...new Set([...list, now])].sort((a, b) => a - b).map(v => el('option', { value: v, textContent: v })));
  const go = v => { v = Math.round(v * 10) / 10; if (!(v > 0)) { n.value = now; return; } v = Math.max(min, Math.min(max, v)); if (v === now) n.value = now; else set(v); };
  f.value = now; f.onchange = () => { go(+f.value); typeAgain(); }; n.onfocus = () => n.select(); n.onchange = () => go(parseFloat(n.value.replace(',', '.')));
  n.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); n.blur(); typeAgain(); } else if (e.key === 'Escape') { e.preventDefault(); n.value = now; n.blur(); typeAgain(); } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const up = e.key === 'ArrowUp', all = [...f.options].map(o => +o.value), next = up ? all.find(v => v > now) : all.findLast(v => v < now); if (next) { go(next); $('ctx').querySelector('.num input')?.focus(); } } };
  return el('span', { className: 'num' }, n, f);
}
function fontPick(value) {
  const opt = ([v, t]) => el('option', { value: v, textContent: T(t) }), f = el('select', { className: 'font', ariaLabel: T('字体') }, ...[...FONTLIST, ...myFonts.length ? [['从电脑加入的字体', myFonts.map(o => [o.id, o.name])]] : []].map(([label, l]) => el('optgroup', { label: T(label) }, ...l.map(opt))), opt(['+', '从电脑加入字体…']));
  f.value = value; f.onchange = () => { if (f.value === '+') { f.value = value; $('fontFile').click(); return; } change({ font: f.value }); typeAgain(); }; return f;
}

/* ---- typing right on the page ---- */
const CSSFONT = { sans: 'Helvetica,Arial,"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif', serif: '"Times New Roman",Times,"PingFang SC","Microsoft YaHei",serif', mono: '"Courier New",Courier,"PingFang SC","Microsoft YaHei",monospace' };
const cssFont = i => { const n = E.fontFile(i.font, i.bold), css = CSSFONT[i.font]; return css ? (i.font === 'serif' ? css.replace('"PingFang SC"', '"pdfed NotoSerifSC-Regular","PingFang SC"') : css) : `"pdfed ${n}",${i.font === 'gelasio' ? '"pdfed NotoSerifSC-Regular",' : ''}${CSSFONT.sans}`; };
function styleEdit(t, i, k) { const s = i.size * k, f = Math.max(16, s), z = s / f; Object.assign(t.style, { fontFamily: cssFont(i), fontSize: f + 'px', fontStyle: i.ital ? 'italic' : '', textDecoration: [i.ul && 'underline', i.st && 'line-through'].filter(Boolean).join(' '), fontWeight: i.bold && !(/-Bold$/.test(E.fontFile(i.font, true)) && !CSSFONT[i.font]) ? 700 : 400, color: i.color, letterSpacing: (i.cs ?? 0) + 'em', transform: `translateY(${-.046 * s}px) scale(${z * (i.sx ?? 1)},${z})`, width: Math.max((i.r[2] - i.r[0]) * k + s * 1.5, s * 3) / z / (i.sx ?? 1) + 'px', height: (i.r[3] - i.r[1]) * k / z + 'px' }); }
let editBefore = '';
function startEdit(id, all, fresh) {
  endEdit(); const i = S.items.find(x => x.id === id); if (!i || i.kind !== 'txt') return; S.sel = id; S.tool = 'sel'; draw(); markTools(); const v = viewOf(i.pid), n = v.layer.querySelector(`[data-id="${id}"]`); if (!n) return;
  editBefore = fresh ? '' : state(); S.edit = id; n.className = 'it txt on editing'; const t = el('textarea', { value: i.text, spellcheck: false, ariaLabel: T('文字内容') }); n.replaceChildren(t); styleEdit(t, i, v.k);
  t.oninput = () => { if (editBefore) { snap(editBefore); editBefore = ''; } i.text = t.value; relayout(i); if (E.fontsFor(i).length) wantFonts(); place(n, i.r, v.k); styleEdit(t, i, v.k); placeCtx(); };
  t.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); endEdit(); } }; t.onblur = () => setTimeout(() => { if (S.edit === id && document.activeElement !== t && !document.activeElement?.closest('#ctx')) endEdit(); }); t.focus({ preventScroll: true }); if (all) t.select(); else t.setSelectionRange(t.value.length, t.value.length); ctx();
}
function endEdit() { const id = S.edit; if (!id) return; S.edit = 0; const i = S.items.find(x => x.id === id); viewOf(i?.pid)?.layer.querySelector('.editing')?.remove(); if (i && !i.text.trim() && !i.cover) { S.items = S.items.filter(x => x !== i); S.sel = 0; } draw(); }

/* ---- adding things ---- */
const hex = c => { if (!c?.length) return '#111111'; const [r, g, b] = c.length === 1 ? [c[0], c[0], c[0]] : c.length === 4 ? [0, 1, 2].map(i => (1 - c[i]) * (1 - c[3])) : c; return '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join(''); };
const pen = { color: '#e4002b', w: 2.5, hl: '#ffe14d', m: '', mark: '#d3301b', text: '#111111', size: 14, font: 'sans', bold: false, ital: false, ul: false, st: false, fill: false };
function inkItem(strokes, o = {}) {
  const w = o.w ?? pen.w, all = strokes.flat(), m = w / 2 + 3, x0 = Math.min(...all.map(p => p[0])) - m, y0 = Math.min(...all.map(p => p[1])) - m, x1 = Math.max(...all.map(p => p[0])) + m, y1 = Math.max(...all.map(p => p[1])) + m;
  return { kind: 'ink', r: [x0, y0, x1, y1], s: strokes.map(s => s.map(p => [(p[0] - x0) / (x1 - x0), (p[1] - y0) / (y1 - y0)])), w, color: o.color ?? pen.color, arrow: o.arrow || false, smooth: !!o.smooth, closed: !!o.closed, fill: !!(o.closed && o.fill) };
}
// Shapes are drawn in a box of 1 x 1 and stretched to the box someone drags. The big arrow points the way it is dragged.
const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * 2 * Math.PI)), STAR = ring(10, t => { const r = Math.round(t / Math.PI * 5) % 2 ? .4 : 1; return [Math.sin(t) * r, -Math.cos(t) * r]; }).map(([x, y]) => [(x + .951) / 1.902, (y + 1) / 1.809]);
const UNIT = { rect: [[0, 0], [1, 0], [1, 1], [0, 1]], oval: ring(72, t => [.5 + Math.cos(t) / 2, .5 + Math.sin(t) / 2]), tri: [[.5, 0], [1, 1], [0, 1]], diamond: [[.5, 0], [1, .5], [.5, 1], [0, .5]], hexa: [[.25, 0], [.75, 0], [1, .5], [.75, 1], [.25, 1], [0, .5]], star: STAR, bubble: [[0, 0], [1, 0], [1, .74], [.42, .74], [.2, 1], [.22, .74], [0, .74]], block: [[0, .28], [.58, .28], [.58, 0], [1, .5], [.58, 1], [.58, .72], [0, .72]] };
function shape(t, a, b) {
  if (LINES.includes(t)) return [[a, b]]; const [x, y] = t === 'block' ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1])], w = t === 'block' ? b[0] - a[0] : Math.abs(b[0] - a[0]), h = t === 'block' ? b[1] - a[1] : Math.abs(b[1] - a[1]);
  const p = t === 'round' ? [[1, 0, -90], [1, 1, 0], [0, 1, 90], [0, 0, 180]].flatMap(([u, v, g]) => { const r = Math.min(w, h) * .22; return Array.from({ length: 9 }, (_, i) => { const q = (g + i * 11.25) * Math.PI / 180; return [x + (u ? w - r : r) + Math.cos(q) * r, y + (v ? h - r : r) + Math.sin(q) * r]; }); }) : UNIT[t].map(([u, v]) => [x + u * w, y + v * h]); return [[...p, p[0]]];
}
function relayout(i) { const l = E.layout(M, i), side = i.a % 180, w = side ? l.h : l.w, h = side ? l.w : l.h; if (!i.a) { const x = i.align === 'r' ? i.r[2] - w : i.align === 'c' ? (i.r[0] + i.r[2] - w) / 2 : i.r[0]; i.r = [x, i.r[1], x + w, i.r[1] + h]; } else { const x = (i.r[0] + i.r[2]) / 2, y = (i.r[1] + i.r[3]) / 2; i.r = [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; } }
function newText(v, x, y, text) { const i = { kind: 'txt', text, size: pen.size, font: pen.font, bold: pen.bold, ital: pen.ital, ul: pen.ul, st: pen.st, color: pen.text, a: 0, r: [x, y - pen.size * .65, x, y] }; relayout(i); const d = text ? Math.max(0, i.r[2] - v.size[0]) : 0; i.r[0] -= d; i.r[2] -= d; put(i, v); if (text) { setTool('sel'); S.sel = i.id; draw(); } else startEdit(i.id, false, true); }
function groundColor(v, r) {                                 // most common colour just outside the words
  const c = v.canvas, k = c.width / v.size[0], x = Math.max(0, Math.floor((r[0] - 2) * k)), y = Math.max(0, Math.floor((r[1] - 1) * k)), w = Math.min(c.width - x, Math.ceil((r[2] - r[0] + 4) * k)), h = Math.min(c.height - y, Math.ceil((r[3] - r[1] + 2) * k)); if (w < 1 || h < 1) return '#ffffff';
  const d = c.getContext('2d').getImageData(x, y, w, h).data, n = new Map(); for (let i = 0; i < d.length; i += 4) { const v = d[i] << 16 | d[i + 1] << 8 | d[i + 2]; n.set(v, (n.get(v) ?? 0) + 1); } return '#' + [...n].sort((a, b) => b[1] - a[1])[0][0].toString(16).padStart(6, '0');
}
function retext(v, x, y) {
  const old = itemsOn(v.p.id).find(i => i.cover && x >= i.under[0] && x <= i.under[2] && y >= i.under[1] && y <= i.under[3]); if (old) { startEdit(old.id); return; }
  const q = E.pieceAt(lines(v.p), x, y);
  if (!q?.look) { toast(q || isScan(v.p) ? T('扫描件的字不能直接改。可以用“涂黑”选白色，再加文字。') : T('这里没有可以改的字，请点在字上面。')); return; }
  if (q.text.length > 2 && q.box[3] - q.box[1] > (q.box[2] - q.box[0]) * 1.5) { toast(T('直排的字不能直接改，请先旋转页面。')); return; }
  const i = { kind: 'txt', text: q.text, size: Math.round(q.look.size * 10) / 10, font: q.look.font ?? (q.look.mono ? 'mono' : q.look.serif ? 'serif' : 'sans'), bold: q.look.bold, color: hex(q.look.color), a: 0, cover: q.r, under: q.box, bg: groundColor(v, q.box) }; if (E.fontsFor(i).some(n => !fontBad.has(n))) { wantFonts([i]).then(() => { if (S.tool === 'retext' || S.tool === 'sel') retext(v, x, y); }); return; } const top = E.textTop(q.look.base, i.size); Object.assign(i, E.fitTo(M, i, q.box[2] - q.box[0])); i.align = E.anchorOf(lines(v.p), q, v.size[0]); i.r = [q.box[0], top, q.box[2], top]; relayout(i);
  put(i, v); startEdit(i.id, true, true);
}
function highlight(v, r, tap) {
  const out = []; for (const l of lines(v.p)) { const at = [...l.boxes.keys()].filter(i => { const b = l.boxes[i], x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2; return x > r[0] && x < r[2] && y > r[1] && y < r[3]; }); if (at.length) { const a = l.boxes[at[0]], z = l.boxes[at[at.length - 1]]; out.push([Math.min(a[0], z[0]), Math.min(a[1], z[1]), Math.max(a[2], z[2]), Math.max(a[3], z[3])]); } }
  if (!out.length) { if (tap) return; out.push(r); } snap(); for (const q of out) S.items.push({ id: nextId++, kind: 'hl', pid: v.p.id, r: q, m: pen.m, color: pen.m ? pen.mark : pen.hl }); draw();
}
function tapTool(v, x, y) {
  const t = S.tool; if (t === 'retext') retext(v, x, y); else if (t === 'text') newText(v, x, y, ''); else if (t === 'date') { const d = new Date(); newText(v, x, y, [String(d.getDate()).padStart(2, '0'), String(d.getMonth() + 1).padStart(2, '0'), d.getFullYear()].join('/')); }
  else if (t === 'tick') { put(inkItem([[[x - 6, y], [x - 1.5, y + 5], [x + 7, y - 6]]], { w: 2.2, color: pen.text }), v); draw(); } else if (t === 'cross') { put(inkItem([[[x - 5, y - 5], [x + 5, y + 5]], [[x + 5, y - 5], [x - 5, y + 5]]], { w: 2.2, color: pen.text }), v); draw(); }
}
const label = i => E.textIn(lines(S.pages[no(i.pid)]), i.r).join(' ').slice(0, 60);
function wordAt(v, x, y) {
  for (const l of lines(v.p)) for (let i = 0; i < l.boxes.length; i++) {
    const b = l.boxes[i]; if (x < b[0] || x > b[2] || y < b[1] || y > b[3] || /\s/.test(l.text[i])) continue;
    let a = i, z = i + 1; while (a > 0 && !/\s/.test(l.text[a - 1])) a--; while (z < l.text.length && !/\s/.test(l.text[z])) z++; return E.spanRect(l, a, z);
  }
}
function addCuts(list, select) {
  const have = cuts(), fresh = list.filter(n => !have.some(h => h.pid === n.pid && h.r[0] <= n.r[0] + 1 && h.r[1] <= n.r[1] + 1 && h.r[2] >= n.r[2] - 1 && h.r[3] >= n.r[3] - 1));
  if (!fresh.length) return 0; snap();
  for (const f of fresh) { const i = { id: nextId++, kind: 'cut', pid: f.pid, r: [...f.r] }; i.t = f.text || label(i); S.items.push(i); if (select) S.sel = i.id; }
  draw(); return fresh.length;
}

/* ---- pointer: draw, move, resize ---- */
let act = null; function dropAct() { if (!act) return; act.ghost?.remove(); if (act.wm) { [wm.dx, wm.dy] = act.wm; act = null; drawWm(); return; } if (act.item) act.item.r = act.r0; act = null; draw(); }
{
  const L = $('pages'), cl = (v, hi) => Math.max(0, Math.min(hi, v)), pt = (e, v) => { const b = v.el.getBoundingClientRect(); return [(e.clientX - b.left) / v.k, (e.clientY - b.top) / v.k]; };
  L.addEventListener('pointerdown', e => {
    if (document.activeElement?.closest('#ctx')) document.activeElement.blur();   // takes a number that was still being typed
    if (e.button || act || e.target.closest('.forms>*,textarea')) return; if (S.edit) { endEdit(); if (S.tool === 'sel' && !e.target.closest('[data-id]')) { S.sel = 0; draw(); return; } }
    const page = e.target.closest('.page'); if (!page) { if (S.sel) { S.sel = 0; draw(); } return; } const v = viewOf(+page.dataset.pid), box = e.target.closest('[data-id]'), [x, y] = pt(e, v);
    if (!box && S.tool === 'mark' && e.target.classList.contains('wm')) act = { v, x, y, wm: [wm.dx, wm.dy] };
    else if (box) { const item = S.items.find(i => i.id === +box.dataset.id); if (!item) return; const again = S.sel === item.id; if (!again && e.pointerType === 'touch' && S.tool === 'sel') { act = { v, tap: true, pickId: item.id, x, y }; return; }   // a finger on something not chosen yet scrolls the page
      if (!again) { S.sel = item.id; draw(); } act = { v, item, again, r0: [...item.r], x, y, size: e.target.classList.contains('grip'), before: state() }; }
    else {
      if (S.sel) { S.sel = 0; draw(); } const t = S.tool;
      if (t !== 'cut' && !DRAWS.includes(t)) { act = { v, tap: true, x, y }; return; }
      const free = t !== 'cut' && t !== 'hl'; act = { v, x, y, free, pts: [[x, y]], ghost: free ? svg('svg', { class: 'tmp' }) : el('div', { className: 'ghost' }) };
      if (free) act.ghost.append(svg('path', { fill: pen.fill && CLOSED.includes(t) ? pen.color : 'none', stroke: pen.color, 'stroke-width': pen.w * v.k, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    }
    e.preventDefault(); if (document.activeElement !== document.body) document.activeElement?.blur?.(); L.setPointerCapture(e.pointerId);
  });
  L.addEventListener('pointermove', e => {
    if (!act || act.tap) return; const v = act.v, k = v.k, [x, y] = pt(e, v), [W, H] = v.size;
    if (!act.moved && Math.hypot(x - act.x, y - act.y) * k < 4) return; act.moved = true;
    if (act.wm) { const q = places(W, H, true); wm.dx = act.wm[0] + (x - act.x) / W; wm.dy = act.wm[1] + (y - act.y) / H; if (wm.pos !== 'tile') { wm.dx = Math.max(-q[0].x / W, Math.min(1 - q[0].x / W, wm.dx)); wm.dy = Math.max(-q[0].y / H, Math.min(1 - q[0].y / H, wm.dy)); } drawWm(); return; }
    if (act.ghost) {
      if (!act.ghost.parentNode) v.layer.append(act.ghost);
      if (act.free) { if (S.tool === 'pen') for (const q of e.getCoalescedEvents?.() ?? [e]) act.pts.push(pt(q, v)); else { let to = [x, y]; if (e.shiftKey && !LINES.includes(S.tool)) { const m = Math.max(Math.abs(x - act.x), Math.abs(y - act.y)); to = [act.x + m * (x < act.x ? -1 : 1), act.y + m * (y < act.y ? -1 : 1)]; } else if (e.shiftKey) to = Math.abs(x - act.x) > Math.abs(y - act.y) ? [x, act.y] : [act.x, y]; act.pts = [[act.x, act.y], to]; } const s = S.tool === 'pen' ? [act.pts] : shape(S.tool, ...act.pts); act.ghost.firstChild.setAttribute('d', s.map(q => q.map((p, i) => (i ? 'L' : 'M') + p[0] * k + ' ' + p[1] * k).join('')).join('')); return; }
      act.r = [cl(Math.min(x, act.x), W), cl(Math.min(y, act.y), H), cl(Math.max(x, act.x), W), cl(Math.max(y, act.y), H)]; place(act.ghost, act.r, k); return;
    }
    const [a, b, c, d] = act.r0, i = act.item;
    if (act.size) {
      if (i.kind === 'sig' || i.kind === 'txt') { const q = (c - a) / (d - b), w = Math.max(8, c - a + Math.max(x - act.x, (y - act.y) * q)), ww = Math.min(w, Math.max(c - a, W - a), Math.max(d - b, H - b) * q); i.r = [a, b, a + ww, b + ww / q]; }
      else i.r = [a, b, cl(Math.max(a + 3, c + x - act.x), W), cl(Math.max(b + 3, d + y - act.y), H)];
    } else { const dx = Math.max(Math.min(0, -a), Math.min(Math.max(0, W - c), x - act.x)), dy = Math.max(Math.min(0, -b), Math.min(Math.max(0, H - d), y - act.y)); i.r = [a + dx, b + dy, c + dx, d + dy]; }
    const node = v.layer.querySelector(`[data-id="${i.id}"]`); if (node) place(node, i.r, k); placeCtx();
  });
  const end = e => {
    const a = act; if (!a) return; if (e.type === 'pointercancel') { dropAct(); return; } act = null; a.ghost?.remove(); const v = a.v; if (a.wm) { if (a.moved) wmChanged(false); return; }
    if (a.item) { const i = a.item; if (a.moved) { if (i.kind === 'txt' && a.size) { i.size = Math.max(4, Math.min(200, Math.round(i.size * (i.r[2] - i.r[0]) / (a.r0[2] - a.r0[0]) * 2) / 2)); relayout(i); } snap(a.before); if (i.kind === 'cut') i.t = label(i); draw(); } else if (a.again && i.kind === 'txt' && S.tool === 'sel') startEdit(i.id); return; }
    if (a.tap) { const [x, y] = pt(e, v); if (a.pickId) { if (Math.hypot(x - a.x, y - a.y) * v.k < 10) { S.sel = a.pickId; draw(); } return; } if (Math.hypot(x - a.x, y - a.y) * v.k < 10 && TAPS.includes(S.tool)) tapTool(v, x, y); return; }
    if (a.free) { if (!a.moved && S.tool !== 'pen') return; const s = S.tool === 'pen' ? [a.pts] : shape(S.tool, ...a.pts), i = put(inkItem(s, { arrow: { arrow: 1, arrow2: 2 }[S.tool], smooth: S.tool === 'pen', closed: CLOSED.includes(S.tool), fill: pen.fill }), v); if (S.tool !== 'pen') { setTool('sel'); S.sel = i.id; } draw(); return; }
    let r = a.r; if (!a.moved) { r = wordAt(v, a.x, a.y); if (!r) { toast(T('这里没有可选的字，请拖出一个框。')); return; } } else if (r[2] - r[0] < 2 || r[3] - r[1] < 2) return;
    if (S.tool === 'cut') addCuts([{ pid: v.p.id, r }], true); else highlight(v, r, !a.moved);
  };
  L.addEventListener('pointerup', end); L.addEventListener('pointercancel', end);
  L.addEventListener('dblclick', e => { const page = e.target.closest('.page'); if (S.tool !== 'sel' || !page || S.edit || e.target.closest('[data-id],.forms>*')) return; const v = viewOf(+page.dataset.pid), [x, y] = pt(e, v); if (E.pieceAt(lines(v.p), x, y)?.look) retext(v, x, y); });
}
const KEYS = { v: 'sel', e: 'retext', t: 'text', b: 'cut', s: 'sign', h: 'hl', p: 'pen', w: 'mark' };
addEventListener('keydown', e => {
  if ($('app').hidden || document.querySelector('dialog[open]') || (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !['range', 'radio', 'checkbox'].includes(e.target.type))) return;
  const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey, s = sel(), org = !$('organiser').hidden;
  if (c && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if (c && k === 'y') { e.preventDefault(); redo(); } else if (c && k === 's') { e.preventDefault(); $('export').click(); } else if (c && k === 'f') { e.preventDefault(); openFind(); }
  else if (org) { if (e.key === 'Escape') organise(false); else if (e.key === 'Delete' && pick.size) $('pgDel').click(); }
  else if (c && k === 'd' && s) { e.preventDefault(); copySel(); } else if (c && (k === '=' || k === '+')) { e.preventDefault(); zoomTo(S.zoom * 1.25); } else if (c && k === '-') { e.preventDefault(); zoomTo(S.zoom / 1.25); } else if (c && k === '0') { e.preventDefault(); zoomTo(1); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && s) { e.preventDefault(); remove(s.id); } else if (e.key === 'Enter' && s?.kind === 'txt' && e.target === document.body) { e.preventDefault(); startEdit(s.id); }
  else if (e.key === 'Escape') { if (S.sel) { S.sel = 0; draw(); } else setTool('sel'); }
  else if (e.key.startsWith('Arrow') && s && !/radio|range/.test(e.target.type ?? '')) { e.preventDefault(); if (!e.repeat) snap(); const d = e.shiftKey ? 10 : 1, [x, y] = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key]; s.r = [s.r[0] + x, s.r[1] + y, s.r[2] + x, s.r[3] + y]; draw(); }
  else if (e.key === 'PageDown') { e.preventDefault(); show(S.cur + 1, true); } else if (e.key === 'PageUp') { e.preventDefault(); show(S.cur - 1, true); } else if (!c && !e.altKey && KEYS[k]) setTool(KEYS[k]);
});
$('undo').onclick = undo; $('redo').onclick = redo;

/* ---- one row of tools ---- */
const TOOLS = [['sel', '选取', 'V'], ['retext', '改字', 'E'], ['text', '加文字', 'T'], ['image', '图片', ''], ['sign', '签名', 'S'], ['cut', '涂黑', 'B'], ['hl', '荧光笔', 'H'], ['pen', '画笔', 'P'], ['shape', '图形', ''], ['mark', '水印', 'W'], ['pages', '页面', '']], SHAPES = [['rect', '方框'], ['round', '圆角方框'], ['oval', '圆形'], ['tri', '三角形'], ['diamond', '菱形'], ['hexa', '六边形'], ['star', '五角星'], ['bubble', '对话框'], ['line', '直线'], ['arrow', '箭头'], ['arrow2', '双向箭头'], ['block', '大箭头'], ['tick', '打勾'], ['cross', '打叉'], ['date', '日期']];
$('tools').append(...TOOLS.map(([id, t, k]) => { const b = el('button', { id: 'tool-' + id, title: k ? `${t} (${k})` : t }, icon(id), t); b.onclick = () => { if (id === 'pages') organise(true); else if (id === 'image') $('imgFile').click(); else setTool(id === 'shape' ? (SHAPES.some(s => s[0] === S.tool) ? S.tool : 'rect') : id); }; return b; }));
const isShape = t => SHAPES.some(s => s[0] === t);
function markTools() { for (const [id] of TOOLS) $('tool-' + id).setAttribute('aria-pressed', $('organiser').hidden ? id === S.tool || id === 'shape' && isShape(S.tool) : id === 'pages'); }
function setTool(t) { endEdit(); S.tool = t; S.sel = 0; const c = { cut: 'cut', sign: 'sign', mark: 'mark' }[t]; card(c && (wide() || t !== 'cut') ? c : null); markTools(); if (S.pages.length) draw(); }
const CARDS = { cut: '涂黑资料', sign: '签名', mark: '水印和页码' };
function card(c) { $('card').hidden = !c; for (const k in CARDS) $('p-' + k).hidden = k !== c; if (c) { $('card').scrollTop = 0; $('cardTitle').textContent = T(CARDS[c]); if (c === 'sign') { showSaved(); sizePad(); } } if (S.pages.length) ctx(); }
$('cardX').onclick = () => { if (S.tool === 'cut' && !wide()) card(null); else setTool('sel'); };

/* ---- the small bar with choices, next to what is selected ---- */
const COLORS = [['#111111', '黑色'], ['#12309b', '蓝色'], ['#d3301b', '红色'], ['#0a7a3b', '绿色'], ['#ffffff', '白色']], LIGHTS = [['#ffe14d', '黄色'], ['#a4f285', '绿色'], ['#93dcff', '蓝色'], ['#ffb8d4', '粉红'], ['#ffc873', '橙色']];
const HINTS = { retext: '点一下要改的字', text: '点一下要加文字的地方', date: '点一下要放日期的地方', tick: '点一下要打勾的地方', cross: '点一下要打叉的地方' }; let ctxKey = '';
$('ctx').addEventListener('mousedown', e => { if (!e.target.closest('select,input')) e.preventDefault(); });
function ctx() {
  const i = sel(), t = S.tool, C = $('ctx'), kind = i ? i.kind : t === 'hl' ? 'hl' : DRAWS.includes(t) ? 'ink' : TAPS.includes(t) ? 'tap' : t === 'cut' && $('card').hidden ? 'cutting' : ''; C.hidden = !kind; $('stage').classList.toggle('busy', !!kind); if (!kind) { ctxKey = ''; return; }
  const v = i ?? { size: pen.size, font: pen.font, bold: pen.bold, ital: pen.ital, ul: pen.ul, st: pen.st, fill: pen.fill, w: pen.w, m: pen.m, color: kind === 'hl' ? (pen.m ? pen.mark : pen.hl) : kind === 'tap' ? pen.text : pen.color }, key = JSON.stringify([kind, i?.id, t, v.size, v.font, v.bold, v.ital, v.ul, v.st, v.fill, v.w, v.m, v.color, S.white, S.edit]);
  if (key !== ctxKey) {
    ctxKey = key; const out = [], b = (ic, name, f, on) => { const n = el('button', { className: 'ic', ariaLabel: name, title: name, onclick: f }, typeof ic === 'string' && ICONS[ic] ? icon(ic) : ic); if (on != null) n.setAttribute('aria-pressed', on); return n; }, bar = () => el('i');
    const inks = (list, set) => { const h = el('div', { className: 'inks' }), all = list.some(c => c[0] === v.color) || !v.color ? list : [[v.color, T('原来的颜色')], ...list.slice(0, 4)]; h.setAttribute('role', 'radiogroup'); inkRow(h, all, () => v.color, c => change({ color: c })); return h; };
    C.classList.toggle('many', !i && isShape(t)); if (!i && isShape(t)) out.push(el('div', { className: 'shapes' }, ...SHAPES.map(([id, n]) => b(id, n, () => setTool(id), id === t))));
    if (kind === 'tap' && HINTS[t] && !isShape(t)) out.push(el('span', { className: 'say', textContent: HINTS[t] }));
    if (kind === 'cutting') { const f = el('button', { textContent: T('查找和清单'), onclick: () => card($('card').hidden ? 'cut' : null) }); out.push(el('span', { className: 'say', textContent: T('拖出一个框，或点一个字') }), f); }
    if (kind === 'txt' || t === 'text' && !i) { out.push(fontPick(v.font), numPick(T('字号'), v.size, SIZES, 4, 200, size => change({ size })), b(el('b', { textContent: 'B' }), T('粗体'), () => change({ bold: !v.bold }), !!v.bold), ...[['em', 'I', '斜体', 'ital'], ['u', 'U', '下划线', 'ul'], ['s', 'S', '删除线', 'st']].map(([tag, textContent, name, k]) => b(el(tag, { textContent }), T(name), () => change({ [k]: !v[k] }), !!v[k])), bar()); }
    if (kind === 'ink') out.push(numPick(T('粗细'), v.w, WIDTHS, .5, 20, w => change({ w }))); if (kind === 'ink' && (i ? i.closed : CLOSED.includes(t))) out.push(b('fill', T('填满颜色'), () => { change({ fill: !v.fill }); if (!v.fill) toast(T('填满只是盖住，下面的字还在文件里。要删除资料，请用“涂黑”。')); }, !!v.fill)); if (kind === 'ink') out.push(bar());
    if (kind === 'hl') out.push(...[['', 'hl', '荧光笔'], ['u', 'under', '下划线'], ['s', 'strike', '删除线']].map(([m, ic, n]) => b(ic, n, () => { if (!i) pen.m = m; change({ m, color: m ? pen.mark : pen.hl }); }, (v.m ?? '') === m)), bar(), inks(v.m ? COLORS : LIGHTS)); else if (['txt', 'ink'].includes(kind) || kind === 'tap' && t !== 'retext') out.push(inks(COLORS));
    if (kind === 'sig') out.push(el('button', { textContent: T('放到每一页'), onclick: sigAll }));
    if (i) { if (kind !== 'hl' && kind !== 'sig') out.push(bar()); if (kind === 'txt' && !S.edit) out.push(b('retext', T('修改文字'), () => startEdit(i.id))); if (kind !== 'cut' && kind !== 'hl') out.push(b('copy', T('复制一份'), copySel)); out.push(b('del', T('删除'), () => remove(i.id))); }
    C.replaceChildren(...out); localise(C);
  }
  placeCtx();
}
function placeCtx() {
  const C = $('ctx'); if (C.hidden || innerWidth <= 700) { C.style.left = C.style.top = ''; return; } const st = $('stage').getBoundingClientRect(), s = $('scroller').getBoundingClientRect(), i = sel(); let x = st.width / 2 - C.offsetWidth / 2, y = s.top - st.top + 10;
  if (i) { const v = viewOf(i.pid), r = v.el.getBoundingClientRect(), top = r.top - st.top + i.r[1] * v.k, bot = r.top - st.top + i.r[3] * v.k; x = r.left - st.left + (i.r[0] + i.r[2]) / 2 * v.k - C.offsetWidth / 2; y = top - C.offsetHeight - 14; if (y < s.top - st.top + 6) y = bot + 20; C.style.visibility = bot < s.top - st.top || top > st.height ? 'hidden' : ''; } else C.style.visibility = '';
  C.style.left = Math.max(8, Math.min(st.width - C.offsetWidth - 8, x)) + 'px'; C.style.top = Math.max(6, Math.min(st.height - C.offsetHeight - 8, y)) + 'px';
}
function change(o) {
  const i = sel(); if (i) { if (editBefore) { snap(editBefore); editBefore = ''; } else if (!S.edit) snap(); Object.assign(i, o); if ('font' in o) { i.sx = 1; i.cs = 0; } if (i.kind === 'txt') relayout(i); }
  const t = i?.kind ?? (S.tool === 'hl' ? 'hl' : DRAWS.includes(S.tool) ? 'ink' : 'txt'); if ('color' in o) { if (t === 'hl') { if (i ? i.m : pen.m) pen.mark = o.color; else pen.hl = o.color; } else if (t === 'ink') pen.color = o.color; else if (!i?.cover) pen.text = o.color; } if (!i?.cover) for (const k of ['size', 'font', 'bold', 'ital', 'ul', 'st', 'w', 'fill']) if (k in o) pen[k] = o[k]; draw();
}
function copySel() { endEdit(); const s = sel(); if (!s) return; const c = JSON.parse(JSON.stringify(s)); for (const k of ['cover', 'under', 'bg', 'id']) delete c[k]; c.r = [s.r[0] + 12, s.r[1] + 12, s.r[2] + 12, s.r[3] + 12]; put(c); S.sel = c.id; draw(); }

/* ---- message line: sample, scans, forms ---- */
const hush = new Set(); let bannerKind = '';
function banner() {
  if (reading || !S.pages.length) return; const scan = !hush.has('scan') && isScan(cur()), form = !hush.has('form') && hasForm(); bannerKind = S.demo && !hush.has('demo') ? 'demo' : scan ? 'scan' : form ? 'form' : ''; $('banner').hidden = !bannerKind; $('bannerBar').hidden = true; $('bannerX').hidden = false; $('bannerX').ariaLabel = T('关闭'); if (!bannerKind) return;
  $('bannerText').textContent = { demo: T('这是示例文件，资料都是虚构的，可以随便试。'), scan: T('这一页是扫描件。识别文字后，就能搜索和自动涂黑。'), form: T('这个文件可以直接填写，点浅蓝色的栏位就行。') }[bannerKind];
  $('bannerGo').hidden = bannerKind === 'form'; $('bannerGo').textContent = bannerKind === 'demo' ? T('打开我的文件') : T('识别这一页'); $('bannerAll').hidden = bannerKind !== 'scan' || S.pages.length < 2; $('bannerAll').textContent = T('识别全部扫描页');
}
$('bannerX').onclick = () => { hush.add(bannerKind); banner(); };
$('bannerGo').onclick = () => { if (bannerKind === 'demo') { task = 'sel'; $('file').click(); } else read([cur()]); };
$('bannerAll').onclick = () => { const seen = new Set(); read(S.pages.filter(p => isScan(p) && !seen.has(p.src + ':' + p.idx) && seen.add(p.src + ':' + p.idx))); };

/* ---- find ---- */
async function findIn(what, none) {                       // what: words, a pattern, or a kind from E.personal
  const hits = []; let scans = 0; $('findMsg').textContent = T('正在查找');
  for (const [i, p] of S.pages.entries()) { if (i % 10 === 9) await wait(); if (isScan(p)) scans++; if (!what.kind) for (const h of E.findAll(lines(p), what)) hits.push({ pid: p.id, ...h }); }
  if (what.kind) for (const h of E.personal(S.pages.map(lines))) if (h.kind === what.kind) hits.push({ pid: S.pages[h.p].id, text: h.text, r: h.r });
  const more = scans ? T(' 有 {0} 页是扫描件，要先识别文字才找得到。', scans) : ''; if (!hits.length) { $('findMsg').textContent = scans === S.pages.length ? '这个文件是扫描件，请先按上面的“识别”，或直接拖框。' : none + more; return; }
  const n = addCuts(hits); $('findMsg').textContent = (n ? T('框选了 {0} 处，请逐页看一遍。', n) : T('找到的 {0} 处都已经框选了。', hits.length)) + more;
}
$('findForm').onsubmit = e => { e.preventDefault(); const q = $('find').value.trim(); if (q && S.pages.length) findIn(q, T('没有找到“{0}”。', q)); };
$('autos').append(...[['name', '姓名'], ['address', '住址'], ['ic', '身份证号码'], ['phone', '电话'], ['email', '电邮'], ['account', '账号和卡号'], ['money', '金额']].map(([k, t]) => { const b = el('button', { textContent: t, id: 'auto-' + k }); b.onclick = () => S.pages.length && findIn(E.PATTERNS[k] ?? { kind: k }, T('没有找到{0}。', T(t))); return b; }));
$('cutClear').onclick = () => { snap(); S.items = S.items.filter(i => i.kind !== 'cut'); S.sel = 0; draw(); };
document.querySelectorAll('[name=fill]').forEach(r => r.onchange = () => { S.white = $('fill-w').checked; draw(); });

/* ---- reading scans ---- */
let reader, reading = false;
async function getReader(say) {
  if (reader) return reader; const parts = [['ocr/worker.min.js', 111162], ['ocr/tesseract-core-simd-lstm.wasm.js', 3954569], ['ocr/eng.txt', 6932132], ['ocr/chi_sim.txt', 3294712]], total = parts.reduce((t, p) => t + p[1], 0); let got = 0;
  say(T(DESK ? '正在载入识别引擎' : '第一次使用要下载识别引擎，大约 14 MB'), 0); const [wk, core, eng, chi] = await Promise.all(parts.map(([u, t]) => getFile(u, t, (_, n) => { got += n; say(null, got / total); })));
  if (!window.Tesseract) await new Promise((ok, no) => { const s = el('script', { src: 'ocr/tesseract.min.js', onload: ok, onerror: no }); document.head.append(s); });
  const unbase = u => Uint8Array.from(atob(new TextDecoder().decode(u)), c => c.charCodeAt(0));   // language data is stored as base64 text
  const url = (b, t = 'text/javascript') => URL.createObjectURL(new Blob([b], { type: t }));   // blob addresses work inside the viewer's sandbox
  say(T('正在启动识别'), 1); reader = await Tesseract.createWorker([{ code: 'eng', data: unbase(eng) }, { code: 'chi_sim', data: unbase(chi) }], 1, { workerPath: url(wk), corePath: url(core) + '#.js', workerBlobURL: false, cacheMethod: 'none', logger: m => { if (m.status === 'recognizing text') onRead(m.progress); }, errorHandler: e => console.warn('ocr', e) }); return reader;
}
let onRead = () => {};
async function read(list) {
  if (reading) return; reading = true; const say = (t, v) => { if (t) $('bannerText').textContent = t; if (v != null) $('bannerBar').value = v; }; $('banner').hidden = $('bannerBar').hidden = false; for (const b of ['bannerGo', 'bannerAll', 'bannerX']) $(b).hidden = true; let found = 0; const doc0 = S.src[0];
  try {
    const w = await getReader(say);
    for (const [n, p] of list.entries()) {
      onRead = v => say(null, (n + v) / list.length); say(T('正在识别第 {0} 页', no(p.id) + 1), n / list.length); await wait(20);
      const [W, H] = sizeOf(p), k = Math.min(3, 3200 / Math.max(W, H)), r = withPage(p, pg => E.render(M, pg, k, p.rot)), c = canvas(r.w, r.h); c.getContext('2d').putImageData(new ImageData(r.data, r.w, r.h), 0, 0);
      const { data } = await w.recognize(c, {}, { blocks: true, text: false }); if (S.src[0] !== doc0) return; const out = [];
      for (const b of data.blocks ?? []) for (const q of b.paragraphs) for (const l of q.lines) { const o = { text: '', boxes: [] }; let last = null; for (const wd of l.words) { if (wd.confidence < 25) continue; const gap = last && (/[\x21-\x7e]$/.test(last.text) && /^[\x21-\x7e]/.test(wd.text) || wd.bbox.x0 - last.bbox.x1 > (l.bbox.y1 - l.bbox.y0) * .8); const y0 = l.bbox.y0 / k, y1 = l.bbox.y1 / k; if (gap) { o.text += ' '; o.boxes.push([last.bbox.x1 / k, y0, wd.bbox.x0 / k, y1]); } const ss = wd.symbols?.length ? wd.symbols : [wd]; for (const s of ss) for (const [j, ch] of [...s.text].entries()) { const n2 = [...s.text].length, sw = (s.bbox.x1 - s.bbox.x0) / n2; o.text += ch; o.boxes.push([(s.bbox.x0 + sw * j) / k, y0, (s.bbox.x0 + sw * (j + 1)) / k, y1]); } last = wd; } if (o.text.trim() && o.text.length === o.boxes.length) { out.push(o); found += o.text.replace(/\s/g, '').length; } }
      ocr.set(`${p.src}:${p.idx}`, { rot: p.rot, w: W, h: H, lines: out });
    }
    S.dirty = true; toast(found ? T('识别了 {0} 个字。现在可以搜索和自动查找，请核对结果。', found) : '没有识别到文字。');
  } catch (e) { console.error(e); toast(T('文字识别没有成功，请检查网络后再试。')); }
  finally { reading = false; if (S.pages.length) banner(); }
}
/* ---- thumbnails and the page organiser ---- */
const thumbCache = new Map(), thumbQ = new Set(); let thumbing = false;
const thumbIo = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { thumbIo.unobserve(e.target); drawThumb(e.target); } }, { rootMargin: '300px' });
const thumbKey = d => { const p = S.pages[no(+d.dataset.pid)]; return p && `${p.src}:${p.idx}:${p.rot}`; };
function copyThumb(d, t) { const c = d.querySelector('canvas'); c.width = t.width; c.height = t.height; c.getContext('2d').drawImage(t, 0, 0); }
function drawThumb(d) { const t = thumbCache.get(thumbKey(d)); if (t) { copyThumb(d, t); return; } thumbQ.add(d); if (!thumbing) { thumbing = true; setTimeout(nextThumb); } }
function nextThumb() {                                    // heavy pictures: draw one, then let the page breathe
  if (painting) { setTimeout(nextThumb, 60); return; } const [d] = thumbQ; if (!d) { thumbing = false; return; } thumbQ.delete(d); const p = d.isConnected && S.pages[no(+d.dataset.pid)];
  if (p) { const key = thumbKey(d); let t = thumbCache.get(key); if (!t) { const [w, h] = sizeOf(p), k = Math.min(300 / w, 400 / h), r = withPage(p, pg => E.render(M, pg, k, p.rot)); t = canvas(r.w, r.h); t.getContext('2d').putImageData(new ImageData(r.data, r.w, r.h), 0, 0); if (thumbCache.size > 600) thumbCache.clear(); thumbCache.set(key, t); } copyThumb(d, t); } setTimeout(nextThumb, 8);
}
const thumb = (p, i) => { const d = el('button', { className: 'th', ariaLabel: T('第 {0} 页', i + 1) }, el('canvas', { width: 90, height: 127 }), String(i + 1)); d.dataset.pid = p.id; thumbIo.observe(d); return d; };
let railKey = ''; function rail() { const key = S.pages.map(p => p.id + ':' + p.rot).join(); if (key !== railKey) { railKey = key; $('railList').replaceChildren(...S.pages.map((p, i) => { const d = thumb(p, i); d.onclick = () => show(no(p.id), true); return d; })); } markRail(); }
function markRail() { for (const d of $('railList').children) { const on = +d.dataset.pid === cur().id; if (on !== d.classList.contains('cur')) { d.classList.toggle('cur', on); if (on && d.offsetParent) { const l = $('railList'), a = d.offsetTop - l.offsetTop; if (a < l.scrollTop || a + d.offsetHeight > l.scrollTop + l.clientHeight) l.scrollTop = a - 60; } } } }
$('organise').onclick = () => organise(true); $('orgDone').onclick = () => organise(false);
function organise(on) { endEdit(); if (on) { S.sel = 0; if (!$('card').hidden || S.tool !== 'sel') setTool('sel'); $('organiser').hidden = false; pick = new Set(); grid(); } else { $('organiser').hidden = true; rebuild(); } markTools(); }
const ACTS = [['pgTurn', 'turn', '旋转'], ['pgUp', 'left', '前移'], ['pgDown', 'right', '后移'], ['pgCopy', 'copy', '复制'], ['pgDel', 'del', '删除'], ['pgOut', 'out', '只保存选中的页'], ['pgBlank', 'blank', '空白页'], ['pickAll', 'all', '全选']];
$('addBtn').prepend(icon('plus')); $('acts').append(...ACTS.map(([id, i, t]) => el('button', { id }, icon(i), el('span', { textContent: t }))));
let dragId = 0, lastPick = 0;
function grid() {
  $('grid').replaceChildren(...S.pages.map((p, i) => {
    const d = thumb(p, i); d.draggable = true; d.append(el('span', { className: 'tick' }, icon('tick')));
    d.onclick = e => { const on = !pick.has(p.id), at = no(p.id), from = no(lastPick); if (e.shiftKey && from >= 0) for (const q of S.pages.slice(Math.min(at, from), Math.max(at, from) + 1)) pick.add(q.id); else on ? pick.add(p.id) : pick.delete(p.id); lastPick = p.id; markGrid(); }; d.ondblclick = () => { organise(false); show(no(p.id)); };
    d.ondragstart = e => { dragId = p.id; if (!pick.has(p.id)) { pick = new Set([p.id]); markGrid(); } e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); }; d.ondragover = e => { if (dragId) { e.preventDefault(); d.classList.add('into'); } }; d.ondragleave = () => d.classList.remove('into'); d.ondragend = () => { dragId = 0; };
    d.ondrop = e => { if (!dragId) return; e.preventDefault(); const from = no(dragId); dragId = 0; d.classList.remove('into'); if (pick.has(p.id)) return; const mv = S.pages.filter(q => pick.has(q.id)), rest = S.pages.filter(q => !pick.has(q.id)), at = rest.findIndex(q => q.id === p.id) + (from < no(p.id) ? 1 : 0); snap(); rest.splice(at, 0, ...mv); reorder(rest); }; return d;
  })); markGrid();
}
function markGrid() { for (const d of $('grid').children) { const on = pick.has(+d.dataset.pid); d.classList.toggle('pick', on); d.setAttribute('aria-pressed', on); } $('pickText').textContent = pick.size ? T('选了 {0} 页，共 {1} 页', pick.size, S.pages.length) : T(matchMedia('(pointer:coarse)').matches ? '共 {0} 页。点一下选页，再移动、旋转或删除。' : '共 {0} 页。点一下选页，拖动可以排序。', S.pages.length); $('pickAll').lastChild.textContent = T(S.pages.length && pick.size === S.pages.length ? '取消全选' : '全选'); for (const b of ['pgTurn', 'pgUp', 'pgDown', 'pgCopy', 'pgDel', 'pgOut']) $(b).disabled = !pick.size; }
const reorder = list => { S.pages = list; rebuild(); };
$('pickAll').onclick = () => { pick = pick.size === S.pages.length ? new Set() : new Set(S.pages.map(p => p.id)); markGrid(); };
$('pgTurn').onclick = () => { snap(); for (const p of S.pages) if (pick.has(p.id)) { const [w, h] = sizeOf(p); for (const i of S.items) if (i.pid === p.id) turnItem(i, w, h); p.rot = (p.rot + 90) % 360; } rebuild(); };
function turnItem(i, w, h) { i.r = E.turnRect(i.r, 90, w, h); if (i.cover) { i.cover = E.turnRect(i.cover, 90, w, h); i.under = E.turnRect(i.under, 90, w, h); } if (i.kind === 'txt' || i.kind === 'sig') i.a = (i.a + 90) % 360; if (i.kind === 'ink') i.s = i.s.map(s => s.map(([u, v]) => [1 - v, u])); }
const shift = d => { const l = [...S.pages], ids = d < 0 ? l.map((_, i) => i) : l.map((_, i) => l.length - 1 - i); let moved = false; for (const i of ids) { const j = i + d; if (pick.has(l[i].id) && l[j] && !pick.has(l[j].id)) { if (!moved) { snap(); moved = true; } [l[i], l[j]] = [l[j], l[i]]; } } if (moved) reorder(l); };
$('pgUp').onclick = () => shift(-1); $('pgDown').onclick = () => shift(1);
$('pgCopy').onclick = () => { snap(); const out = [], fresh = new Set(); for (const p of S.pages) { out.push(p); if (pick.has(p.id)) { const c = { ...p, id: nextId++ }; out.push(c); fresh.add(c.id); for (const i of S.items.filter(i => i.pid === p.id)) S.items.push({ ...JSON.parse(JSON.stringify(i)), id: nextId++, pid: c.id }); } } pick = fresh; reorder(out); };
$('pgDel').onclick = () => { if (pick.size >= S.pages.length) { toast(T('至少要留下一页。')); return; } snap(); const n = pick.size; S.items = S.items.filter(i => !pick.has(i.pid)); S.pages = S.pages.filter(p => !pick.has(p.id)); pick = new Set(); rebuild(); toast(T('删除了 {0} 页，按“撤销”可以恢复。', n)); };
function insert(list) { snap(); const last = Math.max(...S.pages.map((p, i) => pick.has(p.id) ? i : -1)), at = last < 0 ? S.pages.length : last + 1; S.pages = [...S.pages.slice(0, at), ...list, ...S.pages.slice(at)]; pick = new Set(list.map(p => p.id)); rebuild(); }
$('pgBlank').onclick = () => { const data = E.blankPdf(M, ...sizeOf(cur())), doc = E.openDoc(M, data); S.src.push({ data, password: '', doc }); insert(pagesOf(S.src.length - 1, doc)); };
async function addFiles(list) { if (!S.pages.length) return; let n = 0; for (const f of list) { const data = await readFile(f); if (!data) continue; const go = pw => { const s = openSrc(data, f.name, pw, go); if (!s) return false; S.src.push(s); const l = pagesOf(S.src.length - 1, s.doc); insert(l); n += l.length; return true; }; if (!go('')) if ($('pwDlg').open) await new Promise(r => $('pwDlg').addEventListener('close', r, { once: true })); } if (n) toast(T('加入了 {0} 页。', n)); }
$('addFile').onchange = e => { const l = [...e.target.files]; e.target.value = ''; addFiles(l); };
$('pgOut').onclick = () => { which = { mode: 'some', ids: new Set(pick) }; finish(); };

/* ---- forms ---- */
const fieldCache = new Map(); function pageFields(p) { const k = `${p.src}:${p.idx}:${p.rot}`; const s = S.src[p.src]; let m = fieldCache.get(s); if (!m) fieldCache.set(s, m = new Map()); if (!m.has(k)) m.set(k, withPage(p, pg => E.fields(pg, p.rot))); return m.get(k).map(f => ({ ...f, pid: p.id, key: `${p.src}:${p.idx}:${f.i}` })); }
const formFields = () => S.pages.flatMap(pageFields), hasForm = () => pageFields(cur()).length > 0, answer = f => S.form[f.key] ?? f.value;
let formSnap = ''; function setAnswer(f, v) { if (formSnap !== f.key) { snap(); formSnap = f.key; } S.form[f.key] = v; const same = formFields().filter(g => g.name === f.name && g.key !== f.key); for (const g of same) S.form[g.key] = f.kind === 'radio' ? false : f.kind === 'check' ? S.form[g.key] ?? g.value : v; for (const n of document.querySelectorAll('[data-key]')) if (n !== document.activeElement) { const g = [f, ...same].find(q => q.key === n.dataset.key); if (g) n.type === 'checkbox' || n.type === 'radio' ? n.checked = answer(g) : n.value = answer(g); } }
function fieldInput(f) {
  const n = f.kind === 'choice' ? el('select', {}, ...[...new Set(['', ...f.options, answer(f)])].map(o => el('option', { value: o, textContent: o }))) : f.multi ? el('textarea') : el('input', { type: f.kind === 'check' ? 'checkbox' : f.kind === 'radio' ? 'radio' : 'text' });
  if (n.type === 'checkbox' || n.type === 'radio') n.checked = answer(f); else { n.value = answer(f); if (f.max > 0) n.maxLength = f.max; } n.disabled = f.locked; n.dataset.key = f.key; n.ariaLabel = f.label || f.name; n.autocomplete = 'off'; n.addEventListener('focus', () => { formSnap = ''; });
  n.addEventListener(n.tagName === 'SELECT' || n.type === 'checkbox' || n.type === 'radio' ? 'change' : 'input', () => setAnswer(f, n.type === 'checkbox' || n.type === 'radio' ? n.checked : n.value)); return n;
}
function drawForm(v) {                                    // keep the fields while someone types in them
  const list = pageFields(v.p); if (v.forms.children.length !== list.length) v.forms.replaceChildren(...list.map(f => { const n = fieldInput(f); n.f = f; return n; }));
  for (const n of v.forms.children) { place(n, n.f.r, v.k); if (n !== document.activeElement) { if (n.type === 'checkbox' || n.type === 'radio') n.checked = answer(n.f); else n.value = answer(n.f); } if (n.f.kind === 'text' || n.f.kind === 'choice') n.style.fontSize = Math.max(5, n.f.multi ? 11 : Math.min(12, (n.f.r[3] - n.f.r[1]) * .62)) * v.k + 'px'; }
}

/* ---- signatures ---- */
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
const toPng = c => new Promise(r => c.toBlob(async b => r(new Uint8Array(await b.arrayBuffer())), 'image/png'));
async function addAsset(c) { const png = await toPng(c); assets.push({ png, url: c.toDataURL('image/png'), ratio: c.width / c.height }); return assets.length - 1; }
function trim(c) {
  const g = c.getContext('2d', { willReadFrequently: true }), { data } = g.getImageData(0, 0, c.width, c.height); let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (data[(y * c.width + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null; const p = 4, o = canvas(x1 - x0 + 1 + 2 * p, y1 - y0 + 1 + 2 * p); o.getContext('2d').drawImage(c, p - x0, p - y0); return o;
}
$('imgFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const a = await addAsset(await fileImage(f, 1800)); placeSig(a, null, true); } catch { toast(T('这张图片打不开，请用 JPG 或 PNG。')); } };
function placeSig(a, at, plain) {
  const v = here(), [W, H] = v.size, k = assets[a].ratio; let w = plain ? W * .45 : Math.min(W * .32, 180), h = w / k; const top = plain ? H * .45 : 90; if (h > top) { h = top; w = h * k; }
  snap(); const c = $('scroller').getBoundingClientRect(), b = v.el.getBoundingClientRect(), mid = (c.top + c.height * .55 - b.top) / v.k, x = at?.[0] ?? (W - w) / 2, y = at?.[1] ?? Math.max(10, Math.min(H - h - 10, mid - h / 2)), i = { id: nextId++, kind: 'sig', pid: cur().id, r: [x, y, x + w, y + h], img: a, a: 0, plain }; S.items.push(i); S.sel = i.id; draw();
  if (!at) { setTool('sel'); S.sel = i.id; draw(); toast(T('拖动可以移动，拉右下角可以缩放。')); }
}
const strokes = []; let ink = '#111111';
function strokePath(g, list, color, k) {
  g.strokeStyle = g.fillStyle = color; g.lineCap = g.lineJoin = 'round'; g.lineWidth = 2.6 * k;
  for (const s of list) {
    g.beginPath(); if (s.length === 1) { g.arc(s[0][0] * k, s[0][1] * k, 1.6 * k, 0, 7); g.fill(); continue; }
    g.moveTo(s[0][0] * k, s[0][1] * k); for (let i = 1; i < s.length - 1; i++) g.quadraticCurveTo(s[i][0] * k, s[i][1] * k, (s[i][0] + s[i + 1][0]) / 2 * k, (s[i][1] + s[i + 1][1]) / 2 * k); const z = s[s.length - 1]; g.lineTo(z[0] * k, z[1] * k); g.stroke();
  }
}
const pad = $('pad'); let live = null;
function drawPad() { const k = devicePixelRatio || 1, g = pad.getContext('2d'); g.clearRect(0, 0, pad.width, pad.height); g.fillStyle = '#c4c4c4'; g.fillRect(16 * k, pad.height * .76, pad.width - 32 * k, k); strokePath(g, strokes, ink, k); $('padPlace').disabled = !strokes.length || !S.pages.length; }
function sizePad() { const k = devicePixelRatio || 1; if (pad.clientWidth) { pad.width = pad.clientWidth * k; pad.height = pad.clientHeight * k; drawPad(); } }
pad.onpointerdown = e => { if (e.button) return; e.preventDefault(); pad.setPointerCapture(e.pointerId); live = [[e.offsetX, e.offsetY]]; strokes.push(live); drawPad(); };
pad.onpointermove = e => { if (!live) return; for (const q of e.getCoalescedEvents?.() ?? [e]) { const b = pad.getBoundingClientRect(); live.push([q.clientX - b.left - 1.5, q.clientY - b.top - 1.5]); } drawPad(); };
pad.onpointerup = pad.onpointercancel = () => { live = null; };
$('padClear').onclick = () => { strokes.length = 0; drawPad(); };
const padSizeRo = new ResizeObserver(() => { if (pad.clientWidth && Math.abs(pad.clientWidth * (devicePixelRatio || 1) - pad.width) > 4) sizePad(); }); padSizeRo.observe(pad);
function inkRow(host, colors, get, set) { host.append(...colors.map(([c, t]) => { const b = el('button', { ariaLabel: t, title: t }); b.setAttribute('role', 'radio'); b.dataset.c = c; b.style.setProperty('--c', c); b.onclick = () => { set(c); mark(); }; return b; })); const mark = () => { for (const b of host.children) b.setAttribute('aria-checked', b.dataset.c === get()); }; mark(); return mark; }
inkRow($('inks'), [['#111111', '黑色'], ['#12309b', '蓝色'], ['#c00024', '红色']], () => ink, c => { ink = c; drawPad(); });
const remember = a => { if ($('sigKeep').checked) { store.set('sig', assets[a].url); showSaved(); } };
$('padPlace').onclick = async () => { const c = canvas(pad.clientWidth * 4, pad.clientHeight * 4); strokePath(c.getContext('2d'), strokes, ink, 4); const t = trim(c); if (!t) return; const a = await addAsset(t); placeSig(a); remember(a); };
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
async function fileImage(f, max, white) { const u = URL.createObjectURL(f); try { const i = await loadImg(u), w = i.naturalWidth || 600, h = i.naturalHeight || 600, k = Math.min(1, max / Math.max(w, h)), c = canvas(w * k, h * k); const g = c.getContext('2d', { willReadFrequently: true }); if (white) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); } g.drawImage(i, 0, 0, c.width, c.height); return c; } finally { URL.revokeObjectURL(u); } }
// Paper to transparent: compare every pixel with the local paper brightness, so shadows in a photo do not matter.
function dropPaper(c) {
  const g = c.getContext('2d', { willReadFrequently: true }), im = g.getImageData(0, 0, c.width, c.height), d = im.data; let clear = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 200) clear++;
  if (clear > d.length / 4 * .05) return c;
  const bw = 48, bh = Math.max(1, Math.round(48 * c.height / c.width)), paper = new Float32Array(bw * bh), cell = Array.from(paper, () => []);
  for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) { const i = (y * c.width + x) * 4; cell[Math.min(bh - 1, y * bh / c.height | 0) * bw + Math.min(bw - 1, x * bw / c.width | 0)].push(.3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]); }
  cell.forEach((v, i) => { v.sort((a, b) => a - b); paper[i] = v[v.length * .85 | 0] ?? 255; });
  const at = (x, y) => { let m = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) m = Math.max(m, paper[Math.max(0, Math.min(bh - 1, y + j)) * bw + Math.max(0, Math.min(bw - 1, x + i))]); return m; };
  const wide = paper.map((_, i) => at(i % bw, i / bw | 0));
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4, l = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2], q = l / wide[Math.min(bh - 1, y * bh / c.height | 0) * bw + Math.min(bw - 1, x * bw / c.width | 0)]; d[i + 3] = Math.max(0, Math.min(255, (.82 - q) / .22 * 255)); }
  g.putImageData(im, 0, 0); return c;
}
$('sigFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f || !S.pages.length) return; try { const t = trim(dropPaper(await fileImage(f, 1400))); if (!t) { toast(T('照片里找不到签名，请用深色笔写在白纸上再拍。')); return; } const a = await addAsset(t); placeSig(a); remember(a); } catch { toast(T('这张图片打不开，请用 JPG 或 PNG。')); } };
function showSaved() { const u = store.get('sig'); $('sigSaved').hidden = !u; if (u) $('sigSavedImg').src = u; }
$('sigUse').onclick = async () => { const u = store.get('sig'); if (!u || !S.pages.length) return; const i = await loadImg(u), c = canvas(i.naturalWidth, i.naturalHeight); c.getContext('2d').drawImage(i, 0, 0); placeSig(await addAsset(c)); };
$('sigKeep').addEventListener('change', e => { if (!e.target.checked && store.get('sig')) { store.set('sig', null); showSaved(); toast(T('已删除这台设备记住的签名。')); } });
$('sigForget').onclick = () => { store.set('sig', null); $('sigKeep').checked = false; showSaved(); };

function sigAll() {
  const s = sel(); if (!s) return; snap(); let n = 0; const w = s.r[2] - s.r[0], h = s.r[3] - s.r[1];
  for (const p of S.pages) { if (p.id === s.pid) continue; const [W, H] = sizeOf(p), x = Math.max(0, Math.min(s.r[0], W - w)), y = Math.max(0, Math.min(s.r[1], H - h)); S.items.push({ id: nextId++, kind: 'sig', pid: p.id, r: [x, y, x + w, y + h], img: s.img, a: s.a }); n++; }
  draw(); toast(n ? T('其他 {0} 页也放上签名了。', n) : '这个文件只有一页。');
}

/* ---- watermark ---- */
function makeTile() {
  let c;
  if (wm.img) { c = canvas(wm.img.width, wm.img.height); const g = c.getContext('2d'); g.globalAlpha = wm.alpha / 100; g.drawImage(wm.img, 0, 0); }
  else if (wm.text.trim()) {
    const f = '600 120px Archivo,"PingFang SC","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC",sans-serif', t = wm.text.trim(); let g = canvas(1, 1).getContext('2d'); g.font = f;
    const ln = wm.line, side = ln ? 44 : 6, w = g.measureText(t).width + 2 * side, H = ln ? 212 : 160, k = Math.min(1, 3800 / w); c = canvas(w * k, H * k); g = c.getContext('2d'); g.scale(k, k); g.font = f; g.textBaseline = 'middle'; g.globalAlpha = wm.alpha / 100; g.fillStyle = wm.color; g.fillText(t, side, H / 2 + 2); if (ln) { g.fillRect(0, 0, w, 9); g.fillRect(0, H - 9, w, 9); } if (ln === 'box') { g.fillRect(0, 9, 9, H - 18); g.fillRect(w - 9, 9, 9, H - 18); }
  }
  wm.tile = c ? { c, url: c.toDataURL('image/png'), ratio: c.width / c.height, tall: wm.img ? 2.2 : wm.line ? 1.33 * 212 / 160 : 1.33 } : null; $('wmLines').hidden = !!wm.img;
}
// Where the watermark goes on a page of W x H points. Used for the preview and for the saved file.
// home = true: where it goes before anyone dragged it. A drag is kept as a part of the page, so it fits pages of any size.
function places(W, H, home) {
  const k = wm.tile.ratio, ox = home ? 0 : wm.dx * W, oy = home ? 0 : wm.dy * H; let h = wm.size * wm.tile.tall, w = h * k;
  const shrink = max => { if (w > max) { h *= max / w; w = max; } };
  if (wm.pos === 'bottom') { shrink(W * .9); return [{ x: W / 2 + ox, y: H - h / 2 - 14 + oy, w, h, a: 0 }]; }
  const t = wm.angle * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
  if (wm.pos === 'center') { h *= 2; w *= 2; const m = Math.min(1, W * .96 / (w * Math.abs(c) + h * Math.abs(s)), H * .96 / (w * Math.abs(s) + h * Math.abs(c))); return [{ x: W / 2 + ox, y: H / 2 + oy, w: w * m, h: h * m, a: wm.angle }]; }
  shrink(Math.hypot(W, H) * .8); const gx = w + Math.max(36, h * 1.2), gy = h * 3.2, R = Math.hypot(W, H) / 2 + Math.hypot(ox, oy), out = [];
  const ny = Math.ceil(R / gy), nx = Math.ceil(R / gx) + 1;
  for (let j = -ny; j <= ny; j++) for (let i = -nx; i <= nx; i++) { const u = (i + (j & 1 ? .5 : 0)) * gx, v = j * gy, x = W / 2 + ox + u * c - v * s, y = H / 2 + oy + u * s + v * c, ex = (w * Math.abs(c) + h * Math.abs(s)) / 2, ey = (w * Math.abs(s) + h * Math.abs(c)) / 2; if (x > -ex && x < W + ex && y > -ey && y < H + ey) out.push({ x, y, w, h, a: wm.angle }); }
  return out;
}
function wmBack(w) {
  const { img, num: q, ...rest } = w; Object.assign(wm, rest, { img: wmImgs[img] ?? null }); Object.assign(num, q); $('wmText').value = wm.text; $('wmSize').value = wm.size; $('wmAlpha').value = wm.alpha; $('wmAngle').value = wm.angle; $('pos-' + wm.pos[0]).checked = true; $('line-' + (wm.line || '0')).checked = true; $(wm.scope === 'all' ? 'scope-a' : 'scope-1').checked = true; $('num-' + (num.pos || '0')).checked = true; $('numFmt').value = num.fmt; $('numFrom').value = num.from; $('numMore').hidden = !num.pos;
  makeTile(); $('wmMore').hidden = !(wm.img || wm.text.trim()); $('wmAngle').disabled = wm.pos === 'bottom'; wmLast = wmPart(); wmInk(); $('wmHome').hidden = !(wm.dx || wm.dy);
}
// One undo step per control, however long someone types or drags.
function wmStep(key) { if (S.pages.length && wmLast && wmKey !== key) snap(state(wmLast), key); wmLast = wmPart(); }
const wmChanged = (remake = true, key = 'wm' + Math.random()) => { if (wm.img && !wmImgs.includes(wm.img)) wmImgs.push(wm.img); wmStep(key); S.dirty = true; $('wmMore').hidden = !(wm.img || wm.text.trim()); if (remake) makeTile(); if (S.pages.length) drawWm(); const { pos, line, size, alpha, angle, color } = wm; store.set('wm', { pos, line, size, alpha, angle, color }); $('wmAngle').disabled = wm.pos === 'bottom'; $('wmHome').hidden = !(wm.dx || wm.dy); };
$('wmText').oninput = e => { wm.text = e.target.value; wm.img = null; wmChanged(true, 'wmText'); };
$('wmPresets').append(...['仅供申请贷款使用', '副本 COPY', '机密', '草稿'].map(t => { const b = el('button', { textContent: t }); b.onclick = () => { $('wmText').value = wm.text = b.textContent; wm.img = null; wmChanged(); }; return b; }));
$('wmClear').onclick = () => { wm.text = $('wmText').value = ''; wm.img = null; wmChanged(); };
$('wmFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { wm.img = await fileImage(f, 1200); wm.text = $('wmText').value = ''; wmChanged(); } catch { toast(T('这张图片打不开，请用 JPG 或 PNG。')); } };
for (const [id, k] of [['wmSize', 'size'], ['wmAlpha', 'alpha'], ['wmAngle', 'angle']]) $(id).oninput = e => { wm[k] = +e.target.value; wmChanged(k === 'alpha', id); };
document.querySelectorAll('[name=pos]').forEach(r => r.onchange = () => { wm.pos = r.value; wm.dx = wm.dy = 0; wmChanged(false); });
document.querySelectorAll('[name=wmline]').forEach(r => r.onchange = () => { wm.line = r.value; wmChanged(); });
$('wmHome').onclick = () => { wm.dx = wm.dy = 0; wmChanged(false); };
document.querySelectorAll('[name=scope]').forEach(r => r.onchange = () => { wm.scope = r.value; wm.at = cur().id; wmChanged(false); });
{ const o = store.get('wm'); if (o) { for (const k of ['size', 'alpha', 'angle']) if (Number.isFinite(o[k])) wm[k] = o[k]; if (['tile', 'center', 'bottom'].includes(o.pos)) wm.pos = o.pos; if (['two', 'box'].includes(o.line)) wm.line = o.line; $('line-' + (wm.line || '0')).checked = true; if (/^#[0-9a-f]{6}$/.test(o.color)) wm.color = o.color; } $('wmSize').value = wm.size; $('wmAlpha').value = wm.alpha; $('wmAngle').value = wm.angle; $('pos-' + wm.pos[0]).checked = true; $('wmAngle').disabled = wm.pos === 'bottom'; }
const wmInk = inkRow($('wmInks'), [['#111111', '黑色'], ['#c00024', '红色'], ['#12309b', '蓝色'], ['#777777', '灰色']], () => wm.color, c => { wm.color = c; wmChanged(); });

document.querySelectorAll('[name=num]').forEach(r => r.onchange = () => { num.pos = r.value; $('numMore').hidden = !r.value; wmStep('num' + r.value); S.dirty = true; if (S.pages.length) drawWm(); });
$('numFmt').onchange = e => { num.fmt = e.target.value; wmStep('numFmt' + num.fmt); drawWm(); }; $('numFrom').oninput = e => { num.from = Math.max(0, parseInt(e.target.value) || 0); wmStep('numFrom'); drawWm(); };

/* ---- finish and save ---- */
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
const pane = k => { for (const x of ['outSet', 'outRun', 'outDone']) $(x).hidden = x !== k; }, val = n => document.querySelector(`[name=${n}]:checked`).value;
$('export').onclick = () => { endEdit(); finish(); };
const chosen = () => which.mode === 'some' ? S.pages.filter(p => which.ids.has(p.id)) : S.pages;
function pagesFrom(text) {                                // "1-3, 5" to page numbers from 0, or null when it makes no sense
  const t = text.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/\s*(?:[-–—−~～－]|到|至)\s*/g, '-').split(/[,，、;；.\s]+/).filter(Boolean), out = new Set();
  for (const s of t) { const m = /^(\d+)(?:-(\d+))?$/.exec(s); if (!m) return null; let a = +m[1], b = +(m[2] ?? a); if (a > b) [a, b] = [b, a]; if (a < 1 || b > S.pages.length) return null; for (let i = a; i <= b; i++) out.add(i - 1); }
  return out.size ? out : null;
}
const pagesAs = list => { const out = []; for (const i of list) { const l = out[out.length - 1]; if (l && l[1] === i - 1) l[1] = i; else out.push([i, i]); } return out.map(([a, b]) => a === b ? a + 1 : `${a + 1}-${b + 1}`).join(', '); };
document.querySelectorAll('[name=which]').forEach(r => r.onchange = () => { which.mode = r.value; showWhich(); if (r.value === 'some') $('whichIn').focus(); });
$('whichIn').oninput = () => { const l = pagesFrom($('whichIn').value); which.ids = new Set([...l ?? []].map(i => S.pages[i].id)); outline(); };
function showWhich() { $('whichIn').value = pagesAs(S.pages.flatMap((p, i) => which.ids.has(p.id) ? [i] : [])); outline(); }
/* what is still readable on the pages that will be saved */
let autoName = '', typedName = '', seenRun = 0, seen = [], known = [];
const KINDS = { name: '姓名', address: '住址', ic: '身份证号码', phone: '电话', email: '电邮', account: '账号和卡号', card: '信用卡名称' };
async function look() {
  const run = ++seenRun, list = chosen(); seen = []; known = []; for (const b of ['seenBox', 'scanBox', 'nameBox']) $(b).hidden = true; $('run').textContent = T('保存'); $('run').className = 'go'; $('seenNote').textContent = list.length ? T('正在检查还有没有个人资料') : ''; if (!list.length) return;
  const all = []; for (const p of S.pages) { all.push(lines(p)); if (all.length % 5 === 0) { await wait(); if (run !== seenRun) return; } }   // names are learnt from the whole file
  const inside = new Set(list.map(p => p.id)), gone = new Map(); for (const i of S.items) { const r = i.kind === 'cut' ? i.r : i.cover; if (r) (gone.get(i.pid) ?? gone.set(i.pid, []).get(i.pid)).push(r); }
  known = E.personal(all).map(h => ({ ...h, pid: S.pages[h.p].id })); seen = known.filter(h => inside.has(h.pid) && !h.at.every(([x, y]) => (gone.get(h.pid) ?? []).some(r => x > r[0] && x < r[2] && y > r[1] && y < r[3])));
  const rows = []; for (const k in KINDS) { const hs = seen.filter(h => h.kind === k), groups = k === 'name' ? [...hs.reduce((m, h) => { const t = h.text.toUpperCase().replace(/\s+/g, ' '); return m.set(t, [...m.get(t) ?? [], h]); }, new Map()).values()] : hs.length ? [hs] : []; for (const g of groups) rows.push([k, g]); }
  $('seenList').replaceChildren(...rows.map(([k, g]) => { const vals = [...new Set(k === 'name' ? [g[0].text] : g.map(h => h.text))], c = el('input', { type: 'checkbox', checked: true }); c.hits = g; const n = [...new Set(g.map(h => h.p))]; return el('li', {}, el('label', { className: 'check' }, c, el('span', {}, el('b', { textContent: T(KINDS[k]) }), vals.length > 3 ? T('{0} 等 {1} 个', vals.slice(0, 3).join(language() === 'zh' ? '、' : ', '), vals.length) : vals.join(language() === 'zh' ? '、' : ', '), el('small', { textContent: T('第 {0} 页', pagesAs(n)) })))); }));
  $('seenList').onchange = () => { $('seenMark').disabled = !$('seenList').querySelector(':checked'); }; $('seenMark').disabled = false;
  $('seenText').textContent = T('要保存的页里还看得到这些资料：'); $('seenBox').hidden = !rows.length; if (rows.length) { $('run').textContent = T('不涂黑，直接保存'); $('run').className = ''; }
  const scans = list.filter(isScan).length; $('scanText').textContent = T('有 {0} 页是图片或扫描件，程序看不到上面的字，不能检查有没有个人资料。', scans); $('scanBox').hidden = !scans;
  $('seenNote').textContent = rows.length ? T('自动检查可能会漏，发给别人前请自己再看一遍。') : scans === list.length ? '' : T('没有自动找到个人资料。自动检查可能会漏，发给别人前请自己再看一遍。'); lookName();
}
function lookName() {                                     // the file name goes along with the file
  const v = $('outName').value, flat = t => t.toLowerCase().replace(/[^a-z\d\u3400-\u9fff]/g, ''), hay = flat(v), t = [...known.filter(h => h.kind !== 'address').map(h => h.text), ...cuts().map(i => i.t ?? '')].find(t => flat(t).length >= (/[\u3400-\u9fff]/.test(t) ? 2 : 5) && hay.includes(flat(t))) ?? E.cardIn(v.replace(/[_-]+/g, ' '));
  $('nameText').textContent = T('文件名里也有“{0}”，别人收到文件就会看到。', t); $('nameBox').hidden = !t;
}
$('outName').oninput = () => { typedName = $('outName').value; lookName(); }; $('nameFix').onclick = () => { plainName = true; typedName = ''; $('outName').value = autoName = baseName(); lookName(); };
const baseName = () => (plainName ? T('文件') : S.name.replace(/\.pdf$/i, '')) + (which.mode === 'all' ? T('-已处理') : T('-选页'));
$('seenMark').onclick = () => { const l = [...$('seenList').querySelectorAll(':checked')].flatMap(c => c.hits), n = addCuts(l.map(h => ({ pid: h.pid, r: h.r, text: h.text }))); $('outDlg').close(); if (!$('organiser').hidden) organise(false); setTool('cut'); show(Math.min(...l.map(h => no(h.pid)))); toast(T('涂黑了 {0} 处。请看一遍，再按“保存”。', n)); };
$('scanRead').onclick = () => { const s = new Set(), l = chosen().filter(p => isScan(p) && !s.has(p.src + ':' + p.idx) && s.add(p.src + ':' + p.idx)); $('outDlg').close(); if (!$('organiser').hidden) organise(false); read(l); };
function finish() {
  which.ids = new Set([...which.ids].filter(i => no(i) >= 0)); if (which.mode === 'some' && !which.ids.size) which.mode = 'all';
  autoName = ''; $('outName').value = typedName; $('which').hidden = S.pages.length < 2; $('which-' + which.mode[0]).checked = true; $('outMsg').textContent = ''; $('dropRow').hidden = !S.src[0].password; showWhich(); pane('outSet'); $('outDlg').showModal(); $('run').focus({ focusVisible: false });
}
function outline() {                                      // the summary, again after every change of pages
  const list = chosen(), ids = new Set(list.map(p => p.id)), its = S.items.filter(i => ids.has(i.pid)), c = k => its.filter(k).length, bits = [];
  for (const [n, t] of [[c(i => i.kind === 'cut'), '涂黑 {0} 处'], [c(i => i.cover), '改 {0} 处文字'], [c(i => ['txt', 'ink', 'hl'].includes(i.kind) && !i.cover), '加上 {0} 个文字或标记'], [c(i => i.kind === 'sig' && !i.plain), '放上 {0} 个签名'], [c(i => i.plain), '放上 {0} 张图片'], [Object.keys(S.form).length, '填好表单']]) if (n) bits.push(T(t, n)); if (wm.tile) bits.push(Tin('加水印')); if (num.pos) bits.push(T('加页码'));
  $('outSum').textContent = bits.length ? T('会保存 {0} 页，并{1}。原来的文件不会改变。', list.length, bits.join((language() === 'zh' ? '、' : ', '))) : T('会保存 {0} 页。原来的文件不会改变。', list.length); if ($('outName').value === autoName) $('outName').value = autoName = baseName(); $('outSum').hidden = $('run').disabled = !list.length; $('whichMore').hidden = which.mode !== 'some'; $('whichMsg').textContent = list.length ? '' : T('请写要保存的页码，例如 1-3, 5。这个文件有 {0} 页。', S.pages.length); look();
}
document.querySelectorAll('[name=fmt]').forEach(r => r.onchange = () => { $('pdfOpts').hidden = val('fmt') !== 'pdf'; });
$('outDlg').addEventListener('cancel', e => { if (!$('outRun').hidden) e.preventDefault(); });
$('run').onclick = async () => {
  const fmt = val('fmt'), pw = fmt === 'pdf' ? $('newPass').value : ''; if (pw && !/^[\x21-\x2b\x2d-\x7e]{4,60}$/.test(pw)) { $('pdfOpts').open = true; $('outMsg').textContent = T('密码至少 4 个字符，只能用英文、数字和符号，不能有逗号或空格。'); return; }
  pane('outRun'); const say = (t, v, n) => { $('runText').textContent = T(t, n); if (v != null) $('runBar').value = v; }; say(T('正在开始'), 0); result = null; await wait(30);
  try {
    await wantFonts();
    const list = chosen(), at = new Map(list.map((p, i) => [p.id, i])), items = S.items.filter(i => at.has(i.pid)).map(i => ({ ...i, p: at.get(i.pid), png: i.kind === 'sig' ? assets[i.img].png : undefined })), form = S.src.map(() => ({})), read = {};
    for (const [k, v] of Object.entries(S.form)) { const [s, p, i] = k.split(':'); form[s][p + ':' + i] = v; } list.forEach((p, i) => { const o = ocr.get(`${p.src}:${p.idx}`); if (o) read[i] = E.turnLines(o.lines, (p.rot - o.rot + 360) % 360, o.w, o.h); });
    const job = { sources: S.src.map((s, i) => ({ data: s.data, password: s.password, form: form[i] })), pages: list, items, white: S.white, ocr: read, flatten: fmt === 'pdf' && $('flat').checked, shrink: fmt === 'pdf' ? +val('shr') : 0, newPassword: pw, dropPassword: !pw && !!S.src[0].password && (fmt !== 'pdf' || $('dropPass').checked),
      wm: wm.tile && { png: await toPng(wm.tile.c), places, pages: wm.scope === 'all' ? null : [at.get(wm.at) ?? -1] }, num: num.pos && { text: numText, at: numAt, size: 10, color: '#333333' } };
    const r = await E.build(M, job, say); result = { ...r, ext: 'pdf', type: 'application/pdf', list }; if (fmt !== 'pdf') await convert(fmt, say); done(job, r.report, fmt); if (!r.report.leftovers.length) await saveNow();
  } catch (e) { console.error(e); pane('outDone'); $('doneHead').textContent = T('没有处理成功'); $('saveMsg').textContent = ''; $('doneList').replaceChildren(el('li', { textContent: T('这个文件处理时出错，所以没有产生新文件。请在“其他选项”勾选“每一页都转成图片”，再试一次。') })); $('leftBox').hidden = true; $('save').hidden = true; }
};
async function convert(fmt, say) {
  const doc = E.openDoc(M, result.out), n = doc.countPages();
  if (fmt === 'split') { const a = E.splitPages(M, result.out); result.out = a.length === 1 ? a[0] : zip(a.map((d, i) => [`page-${String(i + 1).padStart(3, '0')}.pdf`, d])); result.ext = a.length === 1 ? 'pdf' : 'zip'; result.type = a.length === 1 ? 'application/pdf' : 'application/zip'; }
  else if (fmt === 'txt') { const t = []; for (let p = 0; p < n; p++) { const pg = doc.loadPage(p); t.push(E.textLines(pg).map(l => l.text.trimEnd()).join('\r\n')); pg.destroy(); } result.out = new TextEncoder().encode('\ufeff' + t.join('\r\n\r\n')); result.empty = !t.join('').trim(); result.ext = 'txt'; result.type = 'text/plain'; }
  else { const fs = []; for (let p = 0; p < n; p++) { say('正在产生第 {0} 张图片', p / n, p + 1); await wait(); fs.push([`page-${String(p + 1).padStart(3, '0')}.jpg`, E.pageJpeg(M, doc, p, 150)]); } result.out = n === 1 ? fs[0][1] : zip(fs); result.ext = n === 1 ? 'jpg' : 'zip'; result.type = n === 1 ? 'image/jpeg' : 'application/zip'; } doc.destroy();
}
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
function zip(files) {                                     // plain zip without compression: JPGs are already small
  const parts = [], dir = []; let at = 0; const rec = (sig, f) => { const b = new DataView(new ArrayBuffer(f.reduce((t, x) => t + x[0], 4))); b.setUint32(0, sig, true); let o = 4; for (const [s, v] of f) { s === 2 ? b.setUint16(o, v, true) : b.setUint32(o, v, true); o += s; } return new Uint8Array(b.buffer); };
  for (const [name, d] of files) { let c = ~0; for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 255] ^ c >>> 8; c = ~c >>> 0; const nm = new TextEncoder().encode(name), base = [[2, 0], [2, 0], [2, 0], [2, 33], [4, c], [4, d.length], [4, d.length], [2, nm.length], [2, 0]]; parts.push(rec(0x04034b50, [[2, 20], ...base]), nm, d); dir.push(rec(0x02014b50, [[2, 20], [2, 20], ...base, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]), nm); at += 30 + nm.length + d.length; }
  const size = dir.reduce((t, x) => t + x.length, 0), all = [...parts, ...dir, rec(0x06054b50, [[2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, at], [2, 0]])], out = new Uint8Array(all.reduce((t, x) => t + x.length, 0)); let o = 0; for (const x of all) { out.set(x, o); o += x.length; } return out;
}
const pagesText = a => Tin('第 {0} 页', a.map(p => p + 1).join((language() === 'zh' ? '、' : ', '))), mb = n => n < 104858 ? Math.ceil(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
function done(job, r, fmt) {
  $('doneHead').textContent = r.leftovers.length ? T('先看一下这里') : T('处理好了'); $('save').hidden = false; $('save').textContent = r.leftovers.length ? T('不用，直接保存') : T('再保存一次'); $('save').className = r.leftovers.length ? '' : 'go'; $('saveMsg').textContent = '';
  const li = []; if (r.removed) li.push(r.scan ? T('已抹掉 {0} 处内容。这些框里是图片，不能自动查找其他地方的同样资料，请自己翻一遍。', r.removed) : T('已删除 {0} 处内容。重新打开检查过，框内没有文字了。', r.removed));
  if (r.pictured.length && !job.flatten) li.push(T('{0}整页转成了图片，因为有些内容不能单独删除。', pagesText(r.pictured)));
  if (r.removed && fmt === 'pdf') li.push(T('书签、附件和表单功能也一起移除了，避免留下同样的资料。')); if (job.flatten) li.push(T('每一页都已转成图片。'));
  if (Object.keys(job.ocr).length && fmt === 'pdf' && !r.scan) li.push(T('扫描页加上了识别出来的文字，现在可以搜索和复制。')); if (r.saved > 1000) li.push(T('图片压缩后省下 {0}。', mb(r.saved))); else if (job.shrink) li.push('没有可以再压缩的图片。');
  if (job.newPassword) li.push(T('已加上打开密码。忘记密码就打不开，请记好。')); else if (job.dropPassword && fmt === 'pdf') li.push(T('已去掉原来的密码。')); if (result.empty) li.push(T('这个文件没有文字。如果是扫描件，请先识别文字。'));
  li.push(T('作者、标题等隐藏资料已清除。'), result.ext === 'zip' ? T(fmt === 'split' ? '{0} 个 PDF，装在一个 zip 文件里，文件大小 {1}。' : '{0} 张图片，装在一个 zip 文件里，文件大小 {1}。', r.pages, mb(result.out.length)) : T('文件大小 {0}。', mb(result.out.length))); $('doneList').replaceChildren(...li.map(t => el('li', { textContent: t })));
  const left = r.leftovers; $('leftBox').hidden = !left.length;
  if (left.length) { const by = new Map(); for (const l of left) (by.get(l.text) ?? by.set(l.text, new Set()).get(l.text)).add(l.p); $('leftText').textContent = T('你删除的文字在其他地方还有：'); $('leftList').replaceChildren(...[...by].slice(0, 6).map(([t, ps]) => el('li', { textContent: T('{0}（{1}）', t, pagesText([...ps].slice(0, 8))) }))); }
  pane('outDone');
}
$('leftMark').onclick = () => { const l = result.report.leftovers.map(l => ({ pid: result.list[l.p].id, r: l.r, text: l.text })), n = addCuts(l); $('outDlg').close(); organise(false); setTool('cut'); if (n) { show(no(l[0].pid)); toast(T('又涂黑了 {0} 处，请再按“保存”。', n)); } else toast('这些字是你后来加上去的，请选中后删除。'); };
$('save').onclick = () => saveNow();
async function saveNow() {
  const filename = ($('outName').value.trim().replace(/[\\/:*?"<>|]/g, ' ').replace(/\.(pdf|zip|jpg|txt)$/i, '') || 'PDF') + '.' + result.ext, blob = new Blob([result.out], { type: result.type });
  if (!DESK && window.claude?.use) {
    dl ??= await Promise.race([window.claude.use('downloads').catch(() => null), wait(4000)]); if (!dl) { $('saveMsg').textContent = T('这里不能保存文件。请在浏览器打开这个页面再试。'); return; }
    try { await dl.save({ filename, data: blob }); $('saveMsg').textContent = T('已保存。'); $('doneHead').textContent = T('保存好了'); S.dirty = false; dropDraft(); }
    catch (e) { $('saveMsg').textContent = e.code === 'declined' ? T('你取消了保存，文件还在这里，可以再保存一次。') : e.code === 'host_unavailable' ? T('这个 app 不能保存文件。请用浏览器打开这个页面。') : T('没有保存成功，请稍后再按一次。'); }
  } else if (DESK && window.showSaveFilePicker) {
    try { const h = await showSaveFilePicker({ suggestedName: filename }), w = await h.createWritable(); await w.write(blob); await w.close(); $('saveMsg').textContent = T('已保存。'); $('doneHead').textContent = T('保存好了'); S.dirty = false; dropDraft(); }
    catch (e) { $('saveMsg').textContent = e.name === 'AbortError' ? T('你取消了保存，文件还在这里，可以再保存一次。') : T('没有保存成功，请稍后再按一次。'); }
  } else { const a = el('a', { href: URL.createObjectURL(blob), download: filename }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); $('saveMsg').textContent = T('已保存到“下载”文件夹。'); $('doneHead').textContent = T('保存好了'); S.dirty = false; dropDraft(); }
}
if (!DESK) window.claude?.use?.('downloads').then(d => { dl = d; }, () => {});

/* ---- example content for the sample file ---- */
async function demoItems() {
  const id = S.pages[0].id, hit = k => E.findAll(lines(S.pages[0]), E.PATTERNS[k])[0]; addCuts([{ pid: id, ...hit('ic') }, { pid: id, ...hit('phone') }]);
  const s = [[[4, 40], [10, 14], [22, 4], [26, 22], [18, 44], [30, 34], [38, 26], [40, 40], [50, 30], [56, 26], [54, 42], [66, 28], [74, 24], [78, 38], [92, 30], [110, 26], [150, 30]], [[2, 50], [60, 46], [130, 44]]], c = canvas(640, 240); strokePath(c.getContext('2d'), s, '#12309b', 4);
  const a = await addAsset(trim(c)); if (!S.demo) return; placeSig(a, [70, 590]);
  S.items.push({ id: nextId++, kind: 'hl', pid: id, r: [54, 342, 526, 358], color: '#ffe600' }); const t = { id: nextId++, kind: 'txt', pid: id, text: T('租金收据另外附上'), size: 13, font: 'sans', bold: false, color: '#e4002b', a: 0, r: [300, 395, 0, 0] }; relayout(t); S.items.push(t, { id: nextId++, pid: id, ...inkItem([[[345, 392], [300, 362]]], { arrow: true, w: 2, color: '#e4002b' }) });
  S.sel = 0; past = []; S.dirty = false; buttons(); draw();
}
/* ---- language ---- */
function speak(l) {
  setLanguage(l); store.set('lang', language()); for (const b of $('langs').children) b.setAttribute('aria-pressed', b.dataset.l === language()); $('langSel').value = language();
  const c = Object.keys(CARDS).find(k => !$('p-' + k).hidden); localise(document.body); $('findMsg').textContent = ''; if (c) $('cardTitle').textContent = T(CARDS[c]); showDrafts(); if (S.pages.length) { ctxKey = ''; draw(); banner(); if (!$('organiser').hidden) markGrid(); }
}
$('langs').append(...LANGS.map(([l, n]) => { const b = el('button', { textContent: n, onclick: () => speak(l) }); b.dataset.l = l; return b; }));
$('langSel').append(...LANGS.map(([value, textContent]) => el('option', { value, textContent }))); $('langSel').onchange = e => speak(e.target.value);
$('setBtn').append(icon('gear')); $('setBtn2').append(icon('gear')); for (const b of ['setBtn', 'setBtn2']) $(b).onclick = () => { endEdit(); $('keepMsg').textContent = ''; $('setDlg').showModal(); $('setX').focus({ focusVisible: false }); }; $('setX').append(icon('x'));
$('keep').checked = keepOn(); $('keep').onchange = e => setKeep(e.target.checked); speak(store.get('lang') ?? 'zh'); showDrafts();

showSaved(); $('sigKeep').checked = !!store.get('sig');
document.fonts?.ready.then(() => { if (wm.tile) { makeTile(); drawWm(); } });
ready = boot(); ready.catch(e => { console.error(e); $('loadBar').hidden = true; $('loadText').textContent = T('没有载入成功，请检查网络后重新打开。'); });

/* ---- inside the Windows program: tell it this window is open, and open the file it was started with ---- */
if (DESK) { new EventSource('alive'); const k = new URLSearchParams(location.search).get('open'); if (/^[0-9a-f]{32}$/.test(k ?? '')) fetch('open/' + k).then(async r => { if (r.ok) openFiles([new File([await r.blob()], decodeURIComponent(r.headers.get('X-Name') ?? 'file.pdf'), { type: 'application/pdf' })]); }); }
