// Starts the real program (built for this computer) and works in its window, watching every address that is asked for.
// Needs Go and a Chrome where browser_other.go looks for it. Runs on Linux only.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as M from '../web/mupdf/mupdf.js';
import * as E from '../web/engine.js';

const dir = mkdtempSync(join(tmpdir(), 'pdfed-')), root = new URL('..', import.meta.url).pathname, wait = ms => new Promise(r => setTimeout(r, ms)), asked = [];
let app, ws, id = 0, page; const open = new Map();
const send = (method, params = {}, sessionId = page) => new Promise((ok, no) => { open.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const run = async code => { const r = await send('Runtime.evaluate', { expression: `(async()=>{const $=i=>document.getElementById(i),wait=ms=>new Promise(r=>setTimeout(r,ms));${code}})()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
const until = async (code, what, seconds = 90) => { let last = ''; for (const end = Date.now() + seconds * 1000; Date.now() < end; await wait(200)) try { if (await run(`return !!(${code})`)) return; last = ''; } catch (e) { last = ` (${e.message})`; } throw new Error('waited too long: ' + what + last); };   // a page that is still loading has no elements yet
const kept = () => run(`return new Promise((ok,no)=>{const r=indexedDB.open('pdfed-drafts',1);r.onupgradeneeded=()=>{r.result.createObjectStore('files');r.result.createObjectStore('state')};r.onerror=()=>no(r.error);r.onsuccess=()=>{const d=r.result,t=d.transaction(['files','state']),f=t.objectStore('files').count(),s=t.objectStore('state').count();t.oncomplete=()=>{d.close();ok(f.result+s.result)}}})`);
const outside = () => asked.filter(u => !/^(blob:|data:|http:\/\/127\.0\.0\.1:476\d\d\/|devtools:|chrome:|about:)/.test(u));

function scan() {                                         // two pages of the made-up statement, as pictures
  const src = E.openDoc(M, E.sample(M)), out = new M.PDFDocument();
  for (let p = 0; p < 2; p++) { const d = E.openDoc(M, E.imagePdf(M, E.pageJpeg(M, src, p, 200))); out.graftPage(-1, d, 0); } return out.saveToBuffer('').asUint8Array().slice();
}
before(async () => {
  execFileSync('go', ['build', '-o', join(dir, 'app'), '.'], { cwd: root, stdio: 'inherit' }); writeFileSync(join(dir, 'scan.pdf'), scan());
  app = spawn(join(dir, 'app'), [join(dir, 'scan.pdf')], { env: { ...process.env, XDG_CACHE_HOME: dir }, stdio: 'ignore' });
  let list; for (let i = 0; i < 100 && !list?.some(t => t.type === 'page'); i++) { await wait(200); try { list = await (await fetch('http://127.0.0.1:9333/json')).json(); } catch { /* not up yet */ } }
  const { webSocketDebuggerUrl } = await (await fetch('http://127.0.0.1:9333/json/version')).json(); ws = new WebSocket(webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  ws.onmessage = e => {
    const m = JSON.parse(e.data); if (m.id) { const p = open.get(m.id); open.delete(m.id); m.error ? p.no(new Error(m.error.message)) : p.ok(m.result); }
    else if (m.method === 'Network.requestWillBeSent') asked.push(m.params.request.url);
    else if (m.method === 'Target.attachedToTarget') { const s = m.params.sessionId; send('Network.enable', {}, s).catch(() => {}); send('Runtime.runIfWaitingForDebugger', {}, s).catch(() => {}); }   // the reader works in a worker of its own
  };
  page = (await send('Target.attachToTarget', { targetId: list.find(t => t.type === 'page').id, flatten: true }, undefined)).sessionId; await send('Network.enable'); await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });
  // The stand-in for the save window has to be there before the page is, so load the page once more with it.
  await until(`location.hostname==='127.0.0.1'&&document.readyState==='complete'`, 'the first page'); await send('Page.enable'); await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.showSaveFilePicker=async o=>{window.saved=o.suggestedName;return{createWritable:async()=>({write:async()=>{},close:async()=>{}})}}` });
  await run(`window.first=true`); await send('Page.reload'); await until(`!window.first&&document.readyState==='complete'&&!$('app').hidden`, 'the file to open');
});
after(async () => { try { await send('Browser.close', {}, undefined); } catch { /* gone already */ } ws?.close(); await wait(500); app?.kill(); rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); });

test('a part that is missing stops the reader, it does not look elsewhere', async () => {
  await send('Fetch.enable', { patterns: [{ urlPattern: '*/ocr/eng.txt' }] }); const seen = ws.onmessage; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.method === 'Fetch.requestPaused') send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 404 }); else seen(e); };
  await run(`$('bannerGo').click()`); await until(`/没有成功/.test($('toast').textContent)`, 'the message that reading failed'); await send('Fetch.disable'); ws.onmessage = seen; assert.deepEqual(outside(), []);
});
test('reading a scan works and asks no outside address', async () => {
  await run(`$('toast').textContent='';$('bannerGo').click()`); await until(`/识别了/.test($('toast').textContent)`, 'the words of the scan'); await run(`$('findBtn').click();$('findIn').value='Alex';$('findIn').oninput()`); await until(`/\\/ [1-9]/.test($('findCount').textContent)`, 'the name to be found', 10);
  assert.ok(asked.some(u => u.endsWith('/ocr/eng.txt'))); assert.ok(asked.some(u => u.startsWith('blob:'))); assert.deepEqual(outside(), []);
});
test('an outside address is refused even when asked for', async () => { assert.equal(await run(`return fetch('https://example.com/').then(()=>'reached',()=>'refused')`), 'refused'); });
test('saving only one page clears the kept original', async () => {
  await run(`$('findX').click();$('keep').checked=true;$('keep').onchange({target:$('keep')})`); for (let i = 0; i < 50 && await kept() < 2; i++) await wait(200); assert.equal(await kept(), 2, 'the unfinished work is kept first');
  await run(`$('export').click();await wait(300);$('which-s').click();$('whichIn').value='1';$('whichIn').oninput();await wait(300);$('run').click()`); await until(`window.saved`, 'the file to be saved'); for (let i = 0; i < 50 && await kept(); i++) await wait(100); assert.equal(await kept(), 0); await wait(4500); assert.equal(await kept(), 0, 'and it does not come back');
});
/* ---- unfinished work ---- */
const records = () => run(`return new Promise((ok,no)=>{const r=indexedDB.open('pdfed-drafts',1);r.onerror=()=>no(r.error);r.onsuccess=()=>{const q=r.result.transaction('state').objectStore('state').getAll();q.onsuccess=()=>{r.result.close();ok(q.result.map(s=>({name:s.name,signatures:s.assets.filter(Boolean).length,watermarks:s.wmImgs.filter(Boolean).length,pictures:JSON.stringify(s).split('data:image').length-1,items:JSON.parse(s.text).items.map(i=>i.kind==='txt'?i.text:i.kind)})))}}})`);
const settles = async (what, check) => { let r; for (let i = 0; i < 60; i++) { r = await records(); if (check(r)) return r; await wait(200); } assert.fail(`${what}: ${JSON.stringify(r)}`); };
const picture = `const c=document.createElement('canvas');c.width=60;c.height=30;c.getContext('2d').fillRect(5,5,50,20);`;
// n picks one of three fixed texts, so nothing is built into the code but a number.
const type = n => run(`$('tool-text').click();const p=document.querySelector('.page'),b=p.getBoundingClientRect(),o={bubbles:true,button:0,pointerId:1,clientX:b.left+b.width/3,clientY:b.top+b.height/3};p.setPointerCapture=()=>{};$('pages').setPointerCapture=()=>{};p.dispatchEvent(new PointerEvent('pointerdown',o));p.dispatchEvent(new PointerEvent('pointerup',o));await wait(200);const t=document.querySelector('.editing textarea');t.value=['KEEP ME','SECOND','THIRD'][${Number(n)}];t.oninput();t.blur();await wait(200)`);

test('unfinished work is written once, and not again while nothing changes', async () => {
  await run(`$('outDlg').close();window.writes=0;const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...a){if(this.transaction.db.name==='pdfed-drafts')window.writes++;return put.apply(this,a)}`);
  await type(0); await settles('the text is kept', r => r.length === 1 && r[0].items.includes('KEEP ME')); await wait(500); const first = await run(`return window.writes`); assert.equal(first, 2, 'the file and what was done to it');
  await wait(9000); assert.equal(await run(`return window.writes`), first, 'two more rounds of the timer write nothing');
  await type(1); await settles('a change is written', r => r[0].items.includes('SECOND')); await wait(300); assert.equal(await run(`return window.writes`), first + 1, 'only what was done, not the file again');
});
test('going back to the start says it is kept, and the work can be continued', async () => {
  await type(2); await run(`$('goHome').click()`); await until(`!$('home').hidden`, 'the start screen, without a question about losing changes', 10); assert.equal(await run(`return $('askDlg').open`), false);
  await settles('the last change is there too', r => r.length === 1 && r[0].items.includes('THIRD')); await until(`document.querySelector('#draftList .open')`, 'the unfinished work in the list', 10);
  await run(`document.querySelector('#draftList .open').click()`); await until(`!$('app').hidden&&document.querySelectorAll('.it.txt img').length===3`, 'the three texts to be back', 20);
  assert.deepEqual((await run(`return [...document.querySelectorAll('.it.txt img')].map(i=>i.alt)`)).sort(), ['KEEP ME', 'SECOND', 'THIRD']); assert.equal(await run(`return $('undo').disabled&&document.querySelectorAll('.page').length`), 2);
});
test('signatures and watermark pictures that were removed do not stay in the unfinished work', async () => {
  await run(picture + `localStorage.setItem('pdfed.sig',JSON.stringify(c.toDataURL('image/png')));$('sigUse').click()`); await settles('a signature on the page is kept', r => r[0].signatures === 1 && r[0].items.includes('sig'));
  await run(picture + `const d=new DataTransfer();d.items.add(new File([await new Promise(r=>c.toBlob(r))],'mark.png',{type:'image/png'}));$('wmFile').files=d.files;$('wmFile').dispatchEvent(new Event('change'))`); await settles('a watermark picture in use is kept', r => r[0].signatures === 1 && r[0].watermarks === 1);
  await run(`const s=document.querySelector('.it.sig'),b=s.getBoundingClientRect(),o={bubbles:true,button:0,pointerId:1,clientX:b.left+9,clientY:b.top+9};$('tool-sel').click();$('pages').setPointerCapture=()=>{};document.querySelector('.it.sig').dispatchEvent(new PointerEvent('pointerdown',o));$('pages').dispatchEvent(new PointerEvent('pointerup',o));document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Delete',bubbles:true}))`);
  await settles('the deleted signature is gone', r => r[0].signatures === 0 && !r[0].items.includes('sig') && r[0].watermarks === 1); await run(`$('wmClear').click()`);
  const [last] = await settles('the removed watermark is gone', r => r[0].watermarks === 0); assert.equal(last.pictures, 0); assert.ok(last.items.includes('KEEP ME'));
});
test('a remembered signature goes when the box is unticked', async () => {
  assert.equal(await run(`localStorage.setItem('pdfed.sig',JSON.stringify('data:image/png;base64,iVBORw0KGgo='));$('sigKeep').checked=true;$('sigKeep').click();return localStorage.getItem('pdfed.sig')`), null);
});
