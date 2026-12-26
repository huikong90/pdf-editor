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
test('a signature that was taken off the page is not kept with the unfinished work', async () => {
  const signed = () => run(`return new Promise((ok,no)=>{const r=indexedDB.open('pdfed-drafts',1);r.onerror=()=>no(r.error);r.onsuccess=()=>{const q=r.result.transaction('state').objectStore('state').getAll();q.onsuccess=()=>{r.result.close();ok(q.result.map(s=>s.assets.filter(Boolean).length+'/'+JSON.parse(s.text).items.filter(i=>i.kind==='sig').length).join())}}})`), is = async v => { for (let i = 0; i < 60 && await signed() !== v; i++) await wait(200); assert.equal(await signed(), v); };
  await run(`$('outDlg').close();const c=document.createElement('canvas');c.width=60;c.height=30;c.getContext('2d').fillRect(5,5,50,20);localStorage.setItem('pdfed.sig',JSON.stringify(c.toDataURL('image/png')));$('sigUse').click()`); await is('1/1'); await run(`$('undo').click()`); await is('0/0');
});
test('a remembered signature goes when the box is unticked', async () => {
  assert.equal(await run(`localStorage.setItem('pdfed.sig',JSON.stringify('data:image/png;base64,iVBORw0KGgo='));$('sigKeep').checked=true;$('sigKeep').click();return localStorage.getItem('pdfed.sig')`), null);
});
