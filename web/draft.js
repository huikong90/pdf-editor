// Unfinished work, kept in this browser only (IndexedDB). Nothing here talks to a network.
const DAYS = 7, KEEP = 3;
let db; const open = () => db ??= new Promise((ok, no) => {
  const r = indexedDB.open('pdfed-drafts', 1); r.onupgradeneeded = () => { r.result.createObjectStore('files'); r.result.createObjectStore('state'); }; r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => { db = null; no(r.error ?? new Error('blocked')); };
});
const run = async (mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction(['files', 'state'], mode), out = f(t.objectStore('files'), t.objectStore('state')); t.oncomplete = () => ok(out?.result); t.onerror = t.onabort = () => no(t.error ?? new Error('aborted')); }); };
/* Fonts someone added from their own computer: {id, name, data}. Kept until they are removed in the settings. */
let fdb; const fontsOpen = () => fdb ??= new Promise((ok, no) => { const r = indexedDB.open('pdfed-fonts', 1); r.onupgradeneeded = () => r.result.createObjectStore('fonts', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => { fdb = null; no(r.error ?? new Error('blocked')); }; });
const fontsRun = async (mode, f) => { const d = await fontsOpen(); return new Promise((ok, no) => { const t = d.transaction('fonts', mode), out = f(t.objectStore('fonts')); t.oncomplete = () => ok(out?.result); t.onerror = t.onabort = () => no(t.error ?? new Error('aborted')); }); };
export const fonts = { all: () => fontsRun('readonly', s => s.getAll()), put: f => fontsRun('readwrite', s => s.put(f)), remove: id => fontsRun('readwrite', s => s.delete(id)) };
export const usable = async () => { try { await open(); return true; } catch { return false; } };
export const saveFiles = (id, sources) => run('readwrite', files => files.put(sources, id));
export const saveState = (id, state) => run('readwrite', (_, st) => st.put(state, id));
export const remove = id => run('readwrite', (files, st) => { files.delete(id); st.delete(id); });
export const clear = () => run('readwrite', (files, st) => { files.clear(); st.clear(); });
export const read = async id => ({ files: await run('readonly', f => f.get(id)), state: await run('readonly', (_, s) => s.get(id)) });
// Newest first. Old ones, and any beyond the newest few, are thrown away here.
export async function list() {
  const ids = await run('readonly', (_, s) => s.getAllKeys()), all = []; for (const id of ids) { const s = await run('readonly', (_, st) => st.get(id)); if (s) all.push({ id, name: s.name, at: s.at }); }
  all.sort((a, b) => b.at - a.at); const good = all.filter((d, i) => i < KEEP && Date.now() - d.at < DAYS * 864e5); for (const d of all) if (!good.includes(d)) await remove(d.id); return good;
}
