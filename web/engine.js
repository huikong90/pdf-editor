// PDF engine: everything that reads or changes the file. No DOM here, so it can also be tested in Node.
// All rectangles are [x0, y0, x1, y1] in page points, origin at the top left of the page as displayed.

const RGB = M => M.ColorSpace.DeviceRGB;
const n = v => (Math.round(v * 1000) / 1000).toString();
const latin = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return s; };
const bytes = s => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
const tick = () => new Promise(r => setTimeout(r));

export function openDoc(M, data, password) {
  const doc = M.Document.openDocument(data.slice(), 'application/pdf');
  if (!(doc instanceof M.PDFDocument)) throw new Error('not-pdf');
  if (doc.needsPassword() && !(password && doc.authenticatePassword(password))) {
    const e = new Error('password'); e.password = true; throw e;
  }
  return doc;
}

/* Pages can be turned in the app. rot = extra clockwise degrees; all boxes are in the turned page. */
export const turnRect = (r, rot, w, h) => {            // w, h: size before turning
  const [a, b, c, d] = r;
  return rot === 90 ? [h - d, a, h - b, c] : rot === 180 ? [w - c, h - d, w - a, h - b] : rot === 270 ? [b, w - c, d, w - a] : [a, b, c, d];
};
export function pageSize(page, rot = 0) { const [a, b, c, d] = page.getBounds(); return rot % 180 ? [d - b, c - a] : [c - a, d - b]; }

// RGBA pixels of a page.
export function render(M, page, scale, rot = 0) {
  const k = scale, m = { 0: [k, 0, 0, k, 0, 0], 90: [0, k, -k, 0, 0, 0], 180: [-k, 0, 0, -k, 0, 0], 270: [0, -k, k, 0, 0, 0] }[rot];
  const pix = page.toPixmap(m, RGB(M), false, true);
  const w = pix.getWidth(), h = pix.getHeight(), src = pix.getPixels(), st = pix.getStride();
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0, o = 0; y < h; y++) for (let x = 0, i = y * st; x < w; x++, i += 3, o += 4) {
    out[o] = src[i]; out[o + 1] = src[i + 1]; out[o + 2] = src[i + 2]; out[o + 3] = 255;
  }
  pix.destroy();
  return { w, h, data: out };
}

// Many files carry wrong font flags, so the name decides first.
const kinds = new Map(); function family(f) {
  const name = f.getName(); if (!kinds.has(name)) {
    const k = name.replace(/^[A-Z]{6}\+/, ''), mono = /mono|courier|consol|menlo|typewriter/i.test(k) || f.isMono(), sans = /sans|arial|helvet|calibri|verdana|tahoma|segoe|roboto|inter|open|lato|noto(?!.*serif)|gothic|hei|yahei|pingfang|aptos|trebuc|univers|frutiger|myriad|futura|poppins|montserrat|nimbus.?san/i.test(k), serif = /times|serif|roman|georgia|garamond|cambria|palatino|book|minion|song|sun|ming|kai|century|didot|baskerville/i.test(k);
    kinds.set(name, { font: guess(k), mono, serif: !mono && !sans && (serif || f.isSerif()), bold: f.isBold() || /bold|black|heavy|semibold|demi/i.test(k) });
  } return kinds.get(name);
}

// Lines of text with a box for every character, and the look of the first one.
export function textLines(page, rot = 0) {
  const st = page.toStructuredText('preserve-whitespace'), lines = [], [bx, by] = page.getBounds(), [w, h] = pageSize(page);
  let cur = null;
  st.walk({
    beginLine() { cur = { text: '', boxes: [], look: [] }; },
    onChar(c, o, f, size, q, color) {
      const xs = [q[0], q[2], q[4], q[6]], ys = [q[1], q[3], q[5], q[7]];
      const b = turnRect([Math.min(...xs) - bx, Math.min(...ys) - by, Math.max(...xs) - bx, Math.max(...ys) - by], rot, w, h);
      const look = { size, base: rot ? b[3] - size * .22 : o[1] - by, ...family(f), color };
      for (let i = 0; i < c.length; i++) { cur.text += c[i]; cur.boxes.push(b); cur.look.push(look); }
    },
    endLine() { if (cur?.text.trim()) lines.push(cur); cur = null; }
  });
  st.destroy();
  return lines;
}
export const turnLines = (lines, rot, w, h) => rot ? lines.map(l => ({ ...l, boxes: l.boxes.map(b => turnRect(b, rot, w, h)) })) : lines;

// The piece of a line under a point: runs up to a wide gap, so table cells stay apart.
export function pieceAt(lines, x, y) {
  for (const l of lines) for (let i = 0; i < l.boxes.length; i++) {
    const b = l.boxes[i]; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
    const gap = (p, q) => l.boxes[q][0] - l.boxes[p][2] > (b[3] - b[1]) * .9; let a = i, z = i + 1;
    while (a > 0 && !gap(a - 1, a)) a--; while (z < l.text.length && !gap(z - 1, z)) z++;
    while (a < z - 1 && /\s/.test(l.text[a])) a++; while (z > a + 1 && /\s/.test(l.text[z - 1])) z--;
    return { text: l.text.slice(a, z), r: spanRect(l, a, z), look: l.look?.[a], box: [l.boxes[a][0], b[1], l.boxes[z - 1][2], b[3]] };
  }
}

// How a piece of text is set: to the left, the right or the centre, judged by what it lines up with.
export function anchorOf(lines, q, W) {
  let l = 0, r = 0, c = 0; const near = (a, b) => Math.abs(a - b) < 1.2, seen = new Set();
  for (const o of lines) for (let i = 0; i < o.boxes.length;) { const b = o.boxes[i], p = pieceAt([o], (b[0] + b[2]) / 2, (b[1] + b[3]) / 2); let j = i + 1; if (p) { while (j < o.boxes.length && o.boxes[j][0] < p.box[2] - .1) j++; const key = p.box.join(); if (!seen.has(key) && Math.abs(p.box[1] - q.box[1]) > 1) { seen.add(key); if (near(p.box[0], q.box[0])) l++; if (near(p.box[2], q.box[2])) r++; if (near(p.box[0] + p.box[2], q.box[0] + q.box[2])) c++; } } i = j; }
  if (r > l && r >= c) return 'r'; if (c > l || !l && Math.abs((q.box[0] + q.box[2]) / 2 - W / 2) < 3) return 'c'; return !l && W - q.box[2] < W * .16 && q.box[0] > W * .5 ? 'r' : 'l';
}
export function fitTo(M, it, width) { const own = layout(M, it).w, k = width / own, len = [...it.text].length; return k > 1.08 && len > 1 ? { sx: 1, cs: Math.min(.6, (width - own) / len / it.size) } : { sx: Math.max(.7, Math.min(1.08, k)), cs: 0 }; }

/* ---- text as real, selectable text; Chinese falls back to the engine's own font ---- */
// Every font: [regular, bold, the font for Chinese characters it lacks]. Names in BUILTIN come with the engine, the others are files that must be handed over with addFont first.
const SONG = 'NotoSerifSC-Regular', two = (name, zh) => [name + '-Regular', name + '-Bold', zh], BUILTIN = new Set(['Helvetica', 'Helvetica-Bold', 'Times-Roman', 'Times-Bold', 'Courier', 'Courier-Bold', 'zh-Hans']);
const FONTS = { sans: ['Helvetica', 'Helvetica-Bold'], serif: ['Times-Roman', 'Times-Bold', SONG], mono: ['Courier', 'Courier-Bold'], carlito: two('Carlito'), gelasio: two('Gelasio', SONG), opensans: two('OpenSans'), roboto: two('Roboto'), montserrat: two('Montserrat'), kai: ['LXGWWenKaiTC-Regular'], brush: ['MaShanZheng-Regular'], caveat: two('Caveat'), dancing: two('DancingScript') }, cache = new Map();
const font = (M, name) => cache.get(name) ?? cache.set(name, new M.Font(name)).get(name), ready = name => BUILTIN.has(name) || cache.has(name), HAN = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/;
export function addFont(M, name, data) { const f = new M.Font(name, data); if (![65, 97, 48, 0x4e2d].some(c => f.encodeCharacter(c))) throw new Error('no letters'); cache.set(name, f); }
export const ownFont = (id, name) => { if (name) FONTS[id] = [name]; else delete FONTS[id]; };   // a font from the person's own computer
export const fontFile = (id, bold) => (FONTS[id] ?? FONTS.sans)[bold ? 1 : 0] ?? (FONTS[id] ?? FONTS.sans)[0];
export const fontsFor = it => [fontFile(it.font, it.bold), HAN.test(it.text) && FONTS[it.font]?.[2]].filter(n => n && !ready(n));   // files still to be loaded before this text can be set
const guess = n => /calibri|carlito/i.test(n) ? 'carlito' : /open ?sans/i.test(n) ? 'opensans' : /roboto(?!.?mono)/i.test(n) ? 'roboto' : /montserrat/i.test(n) ? 'montserrat' : /georgia|gelasio/i.test(n) ? 'gelasio' : /kai(?:ti|gb|_gb|sc|tc|$)|wenkai/i.test(n) ? 'kai' : null;
const LH = 1.3, BASE = .95;
export const textTop = (baseline, size) => baseline - BASE * size;
// sx: narrower or wider letters, cs: extra space between letters (in font sizes). Both make new words match the old ones.
export function layout(M, { text, size, font: fam = 'sans', bold, ital, sx = 1, cs = 0 }) {
  const own = fontFile(fam, bold), main = ready(own) ? own : FONTS.sans[bold ? 1 : 0], zh = FONTS[fam]?.[2] && ready(FONTS[fam][2]) ? FONTS[fam][2] : 'zh-Hans'; let W = 0;
  const lines = String(text).split('\n').map(t => {
    const runs = []; let x = 0;
    for (const ch of t) {
      const cp = ch.codePointAt(0); let name = main, g = font(M, main).encodeCharacter(cp);
      for (const other of [zh, 'zh-Hans']) if (!g) { name = other; g = font(M, name).encodeCharacter(cp); }
      const adv = (font(M, name).advanceGlyph(g) + cs) * size * sx; let run = runs[runs.length - 1];
      if (run?.name !== name) runs.push(run = { name, hex: '', x }); run.hex += g.toString(16).padStart(4, '0'); x += adv;
    }
    W = Math.max(W, x); return { runs, w: x };
  });
  return { lines, w: Math.max(W, size * .3) + (ital ? size * .2 : 0), h: lines.length * size * LH };
}
class Setter {                                            // collects text in a helper file, so only the used glyphs are embedded
  constructor(M) { this.M = M; this.doc = new M.PDFDocument(); this.refs = new Map(); this.used = false; }
  name(f) { if (!this.refs.has(f)) this.refs.set(f, { key: 'PdfEdF' + this.refs.size, ref: this.doc.addFont(font(this.M, f)) }); return this.refs.get(f).key; }
  dict() { const d = this.doc.newDictionary(); for (const { key, ref } of this.refs.values()) d.put(key, ref); return d; }
  body(it, x, y) {
    const l = layout(this.M, it), z = it.size, c = it.color ?? '#000000';
    const lean = it.ital ? '.21' : '0', dxOf = ln => it.align === 'c' ? (l.w - ln.w) / 2 : it.align === 'r' ? l.w - ln.w : 0;
    const rules = [it.ul && .11, it.st && -.3].filter(v => typeof v === 'number').flatMap(d => l.lines.map((ln, i) => ln.w ? `\n${n(x + dxOf(ln))} ${n(y + z * (BASE + LH * i + d))} ${n(ln.w)} ${n(Math.max(.4, z * (it.bold ? .085 : .06)))} re f` : '')).join('');
    return `q BT ${rgb(c)} rg ${rgb(c)} RG ${n((it.sx ?? 1) * 100)} Tz ${n((it.cs ?? 0) * z)} Tc\n` + l.lines.flatMap((ln, i) => ln.runs.map(r => {
      const fake = it.bold && !/-Bold$/.test(r.name), dx = dxOf(ln);
      return `${fake ? `2 Tr ${n(z * .035)} w` : '0 Tr'} /${this.name(r.name)} ${n(z)} Tf 1 0 ${lean} -1 ${n(x + dx + r.x)} ${n(y + z * (BASE + LH * i))} Tm <${r.hex}> Tj`;
    })).join('\n') + `\nET${rules} Q`;
  }
  hidden(word, r) {                                       // invisible word over a scan
    const l = layout(this.M, { text: word, size: 1 }), z = Math.max(1, (r[3] - r[1]) * .85); if (!l.lines[0].runs.length) return '';
    return `BT 3 Tr ${n(Math.max(1, (r[2] - r[0]) / (l.w * z) * 100))} Tz ` + l.lines[0].runs.map(q => `/${this.name(q.name)} ${n(z)} Tf 1 0 0 -1 ${n(r[0] + q.x * z * (r[2] - r[0]) / (l.w * z))} ${n(r[3] - z * .2)} Tm <${q.hex}> Tj`).join(' ') + ' ET';
  }
  page(w, h, body) { this.doc.insertPage(-1, this.doc.addPage([0, 0, w, h], 0, { Font: this.dict() }, body)); this.used = true; }
}
const rgb = c => [1, 3, 5].map(i => n(parseInt(c.slice(i, i + 2), 16) / 255)).join(' ');
export function textImage(M, it, scale = 3) {
  const l = layout(M, it), s = new Setter(M), body = s.body(it, 0, 0); s.page(l.w, l.h, `1 0 0 -1 0 ${n(l.h)} cm\n${body}`);
  const pg = s.doc.loadPage(0), k = Math.min(scale, 3000 / Math.max(l.w, l.h)), pix = pg.toPixmap([k, 0, 0, k, 0, 0], RGB(M), true, false), png = pix.asPNG().slice();
  pix.destroy(); pg.destroy(); s.doc.destroy(); return { png, w: l.w, h: l.h };
}

// Box around characters a..b of a line, a little shorter than the line so neighbours survive.
export function spanRect(line, a, b) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = a; i < b; i++) { const r = line.boxes[i]; x0 = Math.min(x0, r[0]); y0 = Math.min(y0, r[1]); x1 = Math.max(x1, r[2]); y1 = Math.max(y1, r[3]); }
  const w = x1 - x0, h = y1 - y0;
  if (!line.look) { const m = Math.max(1.5, Math.min(w, h) * .18); return [x0 - m, y0 - m, x1 + m, y1 + m]; }   // read from a scan: cover the whole picture of the word
  return w >= h ? [x0 + .3, y0 + h * .12, x1 - .3, y1 - h * .12] : [x0 + w * .12, y0 + .3, x1 - w * .12, y1 - .3];
}

export const PATTERNS = {
  ic: /(?<![\dA-Z])(?:\d{6}[- ]?\d{2}[- ]?\d{4}|[STFGM]\d{7}[A-Z]|\d{17}[\dXx])(?![\dA-Z])/g,
  phone: /(?<![\d-])(?:\+?6?01\d[- ]?\d{3,4}[- ]?\d{4}|\+?6?0[3-9]\d?[- ]\d{3,4}[- ]?\d{4})(?![\d-])/g,
  email: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,
  account: /(?<!\d)(?:\d[ -]?){9,18}\d(?!\d)|(?<![\w*•])(?=[\d* •Xx-]{0,16}?[Xx*•]{3})[\dXx*•](?:[\dXx*•]|[ -](?=[\dXx*•])){3,22}\d{3}(?!\w)/g,   // whole numbers, or partly masked ones such as XXXX XXXX XXXX 1234
  money: /(?:RM|MYR|SGD|USD|HKD|CNY|US\$|HK\$|S\$|\$|¥|€|£)\s?-?\d[\d,]*(?:\.\d+)?/gi
};

export function findAll(lines, what) {
  const out = [];
  for (const l of lines) {
    if (what instanceof RegExp) { for (const m of l.text.matchAll(what)) out.push({ text: m[0], r: spanRect(l, m.index, m.index + m[0].length) }); }
    else {
      const hay = l.text.toLowerCase(), k = what.toLowerCase();
      if (k.length && hay.length === l.text.length) for (let i = hay.indexOf(k); i >= 0; i = hay.indexOf(k, i + k.length)) out.push({ text: l.text.slice(i, i + k.length), r: spanRect(l, i, i + k.length) });
    }
  }
  return out;
}

/* ---- personal details that are still on the pages ----
 Numbers and addresses follow a pattern. A name does not, so it is judged by what stands around it: a label ("Name:"), a title (Mr),
 bin / binti / a/l, a common surname alone in its place, or being the top line of a postal address. It can miss some and be wrong. */
const words_ = t => new Set(t.split(' '));
const NOT_NAME = words_('RM MYR SGD USD BANK BANKING BERHAD BHD SDN LTD LIMITED INC PLC LLC CORP COMPANY GROUP HOLDINGS ENTERPRISE TRADING STORE SHOP MART RESTAURANT RESTORAN KEDAI KOPITIAM CAFE HOTEL CLINIC KLINIK HOSPITAL PHARMACY SERVICES CARD CARDS CREDIT DEBIT VISA MASTERCARD AMEX AMERICAN EXPRESS PLATINUM SIGNATURE INFINITE GOLD CLASSIC WORLD TITANIUM STATEMENT ACCOUNT ACCOUNTS SAVINGS CURRENT SUMMARY PAYMENT PAYMENTS DUE DATE TOTAL AMOUNT BALANCE OPENING CLOSING PREVIOUS MINIMUM LIMIT AVAILABLE CUSTOMER SERVICE CENTRE CENTER CONTACT PAGE TRANSACTION TRANSACTIONS DETAILS DESCRIPTION REFERENCE PURCHASE PURCHASES CASH CASHBACK REBATE REWARD REWARDS POINTS INTEREST FEE FEES CHARGE CHARGES TAX INVOICE RECEIPT NUMBER NAME NAMA NO TYPE THE AND OF FOR TO FROM IN ON AT BY WITH YOUR YOU OUR WE IS ARE THIS THAT PLEASE DEAR SIR MADAM TRANSFER ONLINE MOBILE INTERNET SALARY RENT MONTHLY ANNUAL NEW OLD MEMBER HOLDER CARDHOLDER PRINCIPAL SUPPLEMENTARY PRIVATE CONFIDENTIAL JALAN JLN LORONG LRG TAMAN TMN KAMPUNG KG PERSIARAN LEBUH LEBUHRAYA MENARA WISMA PLAZA BLOK BLOCK TINGKAT LEVEL FLOOR UNIT LOT NO. ROAD STREET AVENUE DRIVE LANE BANDAR SEKSYEN SECTION APARTMENT KONDOMINIUM CONDOMINIUM RESIDENCE KUALA LUMPUR SELANGOR JOHOR BAHRU PENANG PULAU PINANG PERAK KEDAH PERLIS KELANTAN TERENGGANU PAHANG MELAKA NEGERI SEMBILAN SABAH SARAWAK LABUAN PUTRAJAYA MALAYSIA SINGAPORE PETALING JAYA SHAH ALAM PENYATA AKAUN KAD KREDIT TARIKH JUMLAH BAKI BAYARAN URUSNIAGA MUKA SURAT PELANGGAN JANUARY FEBRUARY MARCH APRIL MAY JUNE JULY AUGUST SEPTEMBER OCTOBER NOVEMBER DECEMBER JAN FEB MAR APR JUN JUL AUG SEP OCT NOV DEC MONDAY TUESDAY WEDNESDAY THURSDAY FRIDAY SATURDAY SUNDAY');
const SURNAMES = words_('ANG AU BEH BOEY BONG CHAI CHAN CHANG CHEAH CHEE CHEN CHENG CHEONG CHEW CHIA CHIN CHONG CHOO CHOW CHOY CHU CHUA CHUAH CHUNG FONG FOO FOONG GAN GOH HENG HIEW HO HOO HUANG KANG KHAW KHOO KHOR KOAY KOH KOK KONG KUAN KUEK LAI LAM LAU LEE LEONG LEOW LEW LI LIAU LIEW LIM LIN LIU LOH LOKE LOO LOOI LU LUI LUM MAH MOK NEOH NG NGU ONG OOI OW PANG PHANG PHUA POH QUAH QUEK SEAH SEOW SIA SIEW SIOW SIN SOH SOO SOON TAI TAN TANG TAY TEE TEH TEO TEOH TEY THAM THONG TIEW TING TIONG TOH TSEN VOON WANG WEE WONG WOO WU XU YAP YANG YEAP YEE YEO YEOH YEW YIP YONG YONG YOONG YU YUEN ZHANG ZHAO');
const TITLES = words_('MR MRS MS MDM MISS DR ENCIK EN PUAN PN CIK TUAN DATO DATUK DATIN DEAR'), ALONE = words_('MR MRS MDM ENCIK PUAN CIK'), LINK = /^(?:bin|binti|bte|bt|a\/[lp]|[sd]\/o|@)$/i;
const LABEL = /^(?:(?:(?:full|customer|card ?holder|card ?member|account(?: holder)?|applicant|employee|member|patient|passenger|guest|student|payee|beneficiary|recipient)(?:'s|’s)? +)?name(?: of (?:card|account) ?holder| on card)?|card ?holder|card ?member|account holder|nama(?: (?:penuh|pelanggan|pemegang(?: (?:kad|akaun))?|pemohon|pekerja))?|(?:客户|持卡人|中文)?姓名|持卡人|[户戶]名|[账帳][户戶]名[称稱])(?:\s*[:：]\s*|\s*$|\s+(?=[A-Z]))/i;
const POSTCODE = /(?:^|[\s,])(?:\d{5},?\s+[A-Z][A-Za-z .]{2,}|SINGAPORE\s+\(?\d{6}\)?)/i, REGION = /^(?:(?:W\.? ?P\.?|WILAYAH PERSEKUTUAN|KUALA LUMPUR|SELANGOR|JOHOR|PENANG|PULAU PINANG|PERAK|KEDAH|PERLIS|KELANTAN|TERENGGANU|PAHANG|MELAKA|NEGERI SEMBILAN|SABAH|SARAWAK|LABUAN|PUTRAJAYA|MALAYSIA|SINGAPORE)[ ,.]*)+$/i;
const CARD = /(?:(?:[A-Z][\w&'’-]*|\d) ){0,4}(?:VISA|MASTER ?CARD|AMERICAN EXPRESS|AMEX|UNION ?PAY)(?: (?:PLATINUM|SIGNATURE|INFINITE|GOLD|CLASSIC|WORLD|ELITE|TITANIUM|BUSINESS|PREMIER|REWARDS|CASHBACK|DEBIT|CREDIT|CARD-?i?))*(?!\w)/gi;
export const cardIn = t => t.match(CARD)?.[0] ?? '';

// A line cut at its wide gaps, as in pieceAt: columns are separate things.
function piecesOf(l) {
  const out = [], N = l.text.length; let a = 0;
  for (let i = 1; i <= N; i++) if (i === N || l.boxes[i][0] - l.boxes[i - 1][2] > (l.boxes[i][3] - l.boxes[i][1]) * .9) { let s = a, z = i; while (s < z && /\s/.test(l.text[s])) s++; while (z > s && /\s/.test(l.text[z - 1])) z--; if (z > s) { const b = l.boxes[s], e = l.boxes[z - 1]; out.push({ l, a: s, z, text: l.text.slice(s, z), x0: b[0], x1: e[2], y0: b[1], y1: b[3] }); } a = i; }
  return out;
}
// Runs of words that could be a name: {a, z, n, title, link, first} with positions in the text.
function nameRuns(text) {
  const runs = []; let run = null, title = ''; const stop = () => { if (run) { while (run.w.length && LINK.test(run.w[run.w.length - 1][0])) run.w.pop(); if (run.w.length) { const e = run.w[run.w.length - 1]; runs.push({ a: run.w[0].index, z: e.index + e[0].length, n: run.w.filter(w => !LINK.test(w[0])).length, title: run.title, link: run.w.some(w => LINK.test(w[0]) && w[0] !== '@'), first: run.w[0][0].toUpperCase() }); } } run = null; };
  for (const w of text.matchAll(/[^\s,:;()]+/g)) {
    const u = w[0].toUpperCase().replace(/[.'’]+$/, ''), gap = run && text.slice(run.end, w.index);
    if (run && /[,:;()]/.test(gap)) stop();
    if (!run && TITLES.has(u) && /^[A-Z]/.test(w[0])) { title = u; continue; }
    const ok = LINK.test(w[0]) ? !!run : /^[A-Z][A-Za-z'’.-]*$/.test(w[0]) && !NOT_NAME.has(u) || /^[\u3400-\u9fff]{2,4}$/.test(w[0]);
    if (!ok) { stop(); title = ''; continue; }
    if (!run) run = { w: [], title }; run.w.push(w); run.end = w.index + w[0].length; title = '';
  }
  stop(); return runs;
}
const flexible = t => { const k = t.trim().split(/\s+/).map(w => w.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&')).join('\\s+'); return new RegExp((/^[A-Za-z]/.test(t) ? '(?<![A-Za-z])' : '') + k + (/[A-Za-z]$/.test(t.trim()) ? '(?![A-Za-z])' : ''), 'gi'); };
/* pages: lines of every page. Gives [{p, kind: name|address|ic|phone|email|account|card, text, r, at: middle of every character}] */
export function personal(pages) {
  const out = [], add = (p, kind, l, a, z) => {
    while (a < z && /\s/.test(l.text[a])) a++; while (z > a && /\s/.test(l.text[z - 1])) z--; if (z <= a) return;
    if (out.some(o => o.p === p && o.l === l && o.a < z && o.z > a)) return;
    out.push({ p, kind, l, a, z, text: l.text.slice(a, z), r: spanRect(l, a, z), at: l.boxes.slice(a, z).filter((_, i) => /\S/.test(l.text[a + i])).map(b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]) });
  };
  pages.forEach((lines, p) => { for (const kind of ['ic', 'phone', 'email', 'account']) for (const l of lines) for (const m of l.text.matchAll(PATTERNS[kind])) add(p, kind, l, m.index, m.index + m[0].length); });
  pages.forEach((lines, p) => {
    const all = lines.flatMap(piecesOf), named = (q, r) => add(p, 'name', q.l, q.a + r.a, q.a + r.z);
    const whole = q => { const rs = nameRuns(q.text); return rs.length === 1 && !/[A-Za-z\d]/.test(q.text.slice(rs[0].z)) && !/[a-z\d]/i.test(q.text.slice(0, rs[0].a).replace(/^\s*[A-Za-z]+\.?\s+/, m => TITLES.has(m.trim().replace('.', '').toUpperCase()) ? '' : m)) ? rs[0] : null; };
    for (const q of all) {
      const m = LABEL.exec(q.text);
      if (m) {
        const rest = q.text.slice(m[0].length); let v = q, off = m[0].length;
        if (!rest.trim()) { off = 0; const h = q.y1 - q.y0, mid = (q.y0 + q.y1) / 2; v = all.filter(o => o !== q && o.x0 >= q.x1 - 1 && mid > o.y0 && mid < o.y1).sort((a, b) => a.x0 - b.x0)[0] ?? all.filter(o => o !== q && Math.abs(o.x0 - q.x0) < 5 && o.y0 > mid && o.y0 - q.y1 < h * 1.5).sort((a, b) => a.y0 - b.y0)[0]; if (v && /^\s*[:：]\s*/.test(v.text)) off = /^\s*[:：]\s*/.exec(v.text)[0].length; }
        const r = v && nameRuns(v.text.slice(off))[0]; if (r && !/[A-Za-z\d]/.test(v.text.slice(off, off + r.a).replace(/^[A-Za-z]+\.?\s/, ''))) named(v, { a: r.a + off, z: r.z + off });
      }
      for (const r of nameRuns(q.text)) if (r.n <= 7 && (r.link && r.n >= 2 || r.title && (r.n >= 2 || ALONE.has(r.title)))) named(q, r);
      const numbers = q.text.replace(/[\dXx*•][\dXx*• -]{3,}/g, m => ' '.repeat(m.length)), s = nameRuns(numbers); if (s.length === 1 && s[0].n >= 2 && s[0].n <= 4 && SURNAMES.has(s[0].first) && !/[A-Za-z\d]/.test(numbers.slice(0, s[0].a) + numbers.slice(s[0].z))) named(q, s[0]);
      if (POSTCODE.test(q.text)) {                        // walk up the address to the person it is sent to
        const chain = [q]; for (let c = q; chain.length < 8;) { const up = all.filter(o => o.y0 < c.y0 - 1 && Math.abs(o.x0 - c.x0) < 3 && c.y0 - o.y0 < Math.max(c.y1 - c.y0, o.y1 - o.y0) * 2.2).sort((a, b) => b.y0 - a.y0)[0]; if (!up) break; chain.push(c = up); }
        for (let i = 1; i < chain.length; i++) { const r = whole(chain[i]); if (!r || r.n < 2) continue; named(chain[i], r); for (const o of chain.slice(0, i)) add(p, 'address', o.l, o.a, o.z);
          for (let c = q; ;) { const next = all.find(o => o.y0 > c.y0 + 1 && Math.abs(o.x0 - q.x0) < 3 && o.y0 - c.y0 < (c.y1 - c.y0) * 2.2 && REGION.test(o.text)); if (!next) break; add(p, 'address', next.l, next.a, next.z); c = next; } break; }
      }
    }
  });
  const names = [...new Set(out.filter(o => o.kind === 'name' && (/\s/.test(o.text) || /[\u3400-\u9fff]{2}/.test(o.text))).map(o => o.text))].slice(0, 40);
  for (const t of names) { const x = flexible(t); pages.forEach((lines, p) => { for (const l of lines) for (const m of l.text.matchAll(x)) add(p, 'name', l, m.index, m.index + m[0].length); }); }
  pages.forEach((lines, p) => { for (const l of lines) for (const q of piecesOf(l)) for (const m of q.text.matchAll(CARD)) add(p, 'card', l, q.a + m.index, q.a + m.index + m[0].length); });
  return out.sort((a, b) => a.p - b.p || a.r[1] - b.r[1] || a.r[0] - b.r[0]).map(({ l, a, z, ...o }) => o);
}

export function textIn(lines, r) {
  return lines.map(l => [...l.boxes.keys()].filter(i => { const b = l.boxes[i], x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2; return x > r[0] && x < r[2] && y > r[1] && y < r[3]; }).map(i => l.text[i]).join('').trim()).filter(Boolean);
}

/* ---- writing into a page ---- */
function invert([a, b, c, d, e, f]) {
  const k = a * d - b * c;
  return [d / k, -b / k, -c / k, a / k, (c * f - d * e) / k, (b * e - a * f) / k];
}
function append(doc, index, build) {
  const page = doc.loadPage(index), obj = page.getObject();
  const [bx, by] = page.getBounds();
  const m = invert(page.getTransform());
  const inh = obj.getInheritable('Resources');
  const res = doc.newDictionary();                       // own copy, so shared resources stay untouched
  if (inh.isDictionary()) inh.forEach((v, k) => res.put(k, v));
  const xo = doc.newDictionary(), old = res.get('XObject');
  if (old.isDictionary()) old.forEach((v, k) => xo.put(k, v));
  let used = 0;
  const more = (kind, key, ref) => { let d = own.get(kind); if (!d) { d = doc.newDictionary(); const o = res.get(kind); if (o.isDictionary()) o.forEach((v, k) => d.put(k, v)); own.set(kind, d); } d.put(key, ref); };
  const own = new Map();
  const addImg = ref => { const name = `PdfEd${used++}x${ref.asIndirect()}`; xo.put(name, ref); return name; };
  const body = build(addImg, more);
  for (const [k, d] of own) res.put(k, d);
  if (used) res.put('XObject', xo);
  obj.put('Resources', res);
  const arr = doc.newArray();
  arr.push(doc.addStream('q\n', {}));
  const c = obj.get('Contents');
  if (c.isArray()) for (let i = 0; i < c.length; i++) arr.push(c.get(i)); else if (!c.isNull()) arr.push(c);
  arr.push(doc.addStream(`\nQ\nq ${m.map(v => v.toFixed(6)).join(' ')} cm 1 0 0 1 ${n(bx)} ${n(by)} cm\n${body}\nQ\n`, {}));
  obj.put('Contents', arr);
  page.destroy();
}
const drawImage = (name, cx, cy, w, h, deg = 0) => {
  const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
  return `q ${n(c)} ${n(s)} ${n(-s)} ${n(c)} ${n(cx)} ${n(cy)} cm ${n(w)} 0 0 ${n(-h)} ${n(-w / 2)} ${n(h / 2)} cm /${name} Do Q`;
};

/* Replace a page by a picture of itself. */
function rasterise(M, doc, index, boxes, white, dpi = 200) {
  const page = doc.loadPage(index), [w, h] = pageSize(page), b = page.getBounds();
  const k = Math.min(dpi / 72, 5000 / Math.max(w, h));
  const pix = page.toPixmap([k, 0, 0, k, 0, 0], RGB(M), false, true);
  const px = pix.getPixels(), st = pix.getStride(), W = pix.getWidth(), H = pix.getHeight();
  for (const r of boxes) for (let y = Math.max(0, Math.floor(r[1] * k)); y < Math.min(H, Math.ceil(r[3] * k)); y++)
    px.fill(white ? 255 : 0, y * st + Math.max(0, Math.floor(r[0] * k)) * 3, y * st + Math.min(W, Math.ceil(r[2] * k)) * 3);
  const img = doc.addImage(new M.Image(pix.asJPEG(88)));
  const obj = page.getObject();
  for (const key of ['CropBox', 'BleedBox', 'TrimBox', 'ArtBox', 'Annots', 'UserUnit', 'Group', 'StructParents']) obj.delete(key);
  obj.put('Rotate', 0); obj.put('MediaBox', [0, 0, w, h]);
  obj.put('Resources', { XObject: { Pg: img } });
  obj.put('Contents', doc.addStream(`q ${n(w)} 0 0 ${n(h)} 0 0 cm /Pg Do Q`, {}));
  obj.put('CropBox', [0, 0, w, h]);
  pix.destroy(); page.destroy(); void b;
}

/* ---- hidden copies of text in marked content (ActualText, Alt) ---- */
export function stripMarked(s, keep) {
  const ws = /[\s\0]/, delim = /[\s\0()<>\[\]{}\/%]/, N = s.length;
  let i = 0, last = 0, out = '', ops = [];
  const str = () => { let d = 0; do { const c = s[i]; if (c === '\\') i++; else if (c === '(') d++; else if (c === ')') d--; i++; } while (d && i < N); };
  const dict = () => { let d = 0; do { if (s[i] === '(') { str(); continue; } if (s.startsWith('<<', i)) { d++; i += 2; } else if (s.startsWith('>>', i)) { d--; i += 2; } else i++; } while (d && i < N); };
  while (i < N) {
    if (ws.test(s[i])) { i++; continue; }
    if (s[i] === '%') { while (i < N && s[i] !== '\n' && s[i] !== '\r') i++; continue; }
    const a = i;
    if (s[i] === '(') { str(); ops.push(a); continue; }
    if (s.startsWith('<<', i)) { dict(); ops.push(a); continue; }
    if (s[i] === '<') { i = s.indexOf('>', i) + 1; if (!i) throw new Error('hex'); continue; }
    if (s[i] === '/') { i++; while (i < N && !delim.test(s[i])) i++; ops.push(a); continue; }
    if (delim.test(s[i])) { i++; continue; }
    while (i < N && !delim.test(s[i])) i++;
    const w = s.slice(a, i);
    if (/^[+\-.\d]/.test(w) || w === 'true' || w === 'false' || w === 'null') { ops.push(a); continue; }
    if ((w === 'BDC' || w === 'DP') && ops.length >= 2) {
      const t = ops[ops.length - 2], p = ops[ops.length - 1], prop = s.slice(p, a).trim();
      if (!(prop[0] === '/' && keep(prop.slice(1)))) { out += s.slice(last, t) + s.slice(t, p).trim() + (w === 'BDC' ? ' BMC' : ' MP'); last = i; }
    } else if (w === 'ID') {
      const re = /\sEI(?=[\s\0]|$)/g; re.lastIndex = i; const m = re.exec(s); if (!m) throw new Error('EI'); i = m.index + 3;
    }
    ops = [];
  }
  return out + s.slice(last);
}
function cleanStreams(doc, holder, resources, seen) {
  const props = resources.isDictionary() ? resources.get('Properties') : null;
  const keep = name => { const p = props?.isDictionary() ? props.get(name) : null; const t = p?.isDictionary() ? p.get('Type') : null; return !!t?.isName() && /^OC(G|MD)$/.test(t.asName()); };
  const one = st => { const s = latin(st.readStream().asUint8Array()); if (/BDC|DP/.test(s)) st.writeStream(bytes(stripMarked(s, keep))); };
  if (holder.isStream()) one(holder); else if (holder.isArray()) for (let i = 0; i < holder.length; i++) one(holder.get(i));
  const xo = resources.isDictionary() ? resources.get('XObject') : null;
  if (xo?.isDictionary()) xo.forEach(x => {
    if (x.get('Subtype').isName() && x.get('Subtype').asName() === 'Form' && !seen.has(x.asIndirect())) { seen.add(x.asIndirect()); cleanStreams(doc, x, x.get('Resources'), seen); }
  });
}

/* Is anything still visible inside the box after removal? */
function residue(M, page, r) {
  const k = 2, pix = page.toPixmap([k, 0, 0, k, 0, 0], RGB(M), false, true);
  const px = pix.getPixels(), st = pix.getStride(), W = pix.getWidth(), H = pix.getHeight();
  const res = r.map(q => {
    const ins = Math.min(1.2, (q[2] - q[0]) / 4, (q[3] - q[1]) / 4), lo = [255, 255, 255], hi = [0, 0, 0];
    for (let y = Math.max(0, Math.ceil((q[1] + ins) * k)); y < Math.min(H, (q[3] - ins) * k); y++)
      for (let x = Math.max(0, Math.ceil((q[0] + ins) * k)); x < Math.min(W, (q[2] - ins) * k); x++)
        for (let c = 0; c < 3; c++) { const v = px[y * st + x * 3 + c]; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; }
    return hi.some((v, c) => v - lo[c] > 16);
  });
  pix.destroy();
  return res.some(Boolean);
}

/* ---- several files, page order, turning, form values ---- */
export function fields(page, rot = 0) {
  const [bx, by] = page.getBounds(), [w, h] = pageSize(page), out = [];
  page.getWidgets().forEach((f, i) => {
    const b = f.getBounds(), kind = f.isCheckbox() ? 'check' : f.isRadioButton() ? 'radio' : f.isText() ? 'text' : f.isChoice() ? 'choice' : null; if (!kind) return;
    out.push({ i, kind, name: f.getName(), label: f.getLabel(), r: turnRect([b[0] - bx, b[1] - by, b[2] - bx, b[3] - by], rot, w, h), value: kind === 'check' || kind === 'radio' ? isOn(f) : f.getValue(), options: kind === 'choice' ? f.getOptions() : null, multi: kind === 'text' && f.isMultiline(), max: kind === 'text' ? f.getMaxLen() : 0, locked: f.isReadOnly() });
  });
  return out;
}
const isOn = f => { const v = f.getObject().get('AS'); return v.isName() && v.asName() !== 'Off'; };
function fill(doc, form) {                                // form: { 'page:index': value }
  const drawn = [];                                       // Chinese answers: the form's own fonts lack many characters, so write them on the page
  const by = new Map(); for (const [k, v] of Object.entries(form ?? {})) { const [p, i] = k.split(':').map(Number); (by.get(p) ?? by.set(p, []).get(p)).push([i, v]); }
  for (const [p, list] of by) {
    const pg = doc.loadPage(p), ws = pg.getWidgets(), kill = [];
    for (const [i, v] of list) { const f = ws[i]; if (!f) continue; if (typeof v === 'boolean') { if (isOn(f) !== v) f.toggle(); } else if (f.isChoice()) f.setChoiceValue(v);
      else if (/[^\x00-\xff]/.test(v)) {
        const b = f.getBounds(), [x, y] = pg.getBounds(), h = b[3] - b[1], size = f.isMultiline() ? 11 : Math.max(6, Math.min(12, h * .62));
        drawn.push({ p, x: b[0] - x + 2, y: b[1] - y + (f.isMultiline() ? 2 : (h - size * LH) / 2), text: v, size }); f.setTextValue(''); kill.push(f); continue;
      } else f.setTextValue(v); f.update(); }
    for (const f of kill) pg.deleteAnnotation(f);
    pg.update(); pg.destroy();
  }
  return drawn;
}
/* sources:[{data,password,form}], pages:[{src,idx,rot}] */
export function assemble(M, sources, pages) {
  const open = i => { const d = openDoc(M, sources[i].data, sources[i].password); drawn[i] = fill(d, sources[i].form); return d; };
  const drawn = [], base = open(0), had = base.countPages(), spare = new Map(), seen = new Set(), order = [];
  const other = i => { if (!spare.has(i)) { const d = open(i); d.bake(true, true); spare.set(i, d); } return spare.get(i); };
  for (const p of pages) {
    if (p.src === 0 && !seen.has(p.idx)) { seen.add(p.idx); order.push(p.idx); }
    else { const at = base.countPages(); base.graftPage(at, other(p.src), p.idx); order.push(at); }
  }
  if (order.length !== had || order.some((v, i) => v !== i)) {
    const root = base.getTrailer().get('Root');
    if (seen.size < had) for (const k of ['StructTreeRoot', 'MarkInfo', 'Outlines', 'PageLabels', 'Threads', 'OpenAction', 'PieceInfo']) root.delete(k);
    base.rearrangePages(order);
  }
  pages.forEach((p, i) => { if (!p.rot) return; const o = base.findPage(i), r = o.getInheritable('Rotate'); o.put('Rotate', (((r.isNumber() ? r.asNumber() : 0) + p.rot) % 360 + 360) % 360); });
  for (const d of spare.values()) d.destroy();
  const texts = [];
  pages.forEach((p, i) => { for (const t of drawn[p.src] ?? []) if (t.p === p.idx) { const l = layout(M, t), pg = base.loadPage(i), [W, H] = pageSize(pg); pg.destroy(); const [w, h] = p.rot % 180 ? [H, W] : [W, H]; texts.push({ p: i, kind: 'txt', text: t.text, size: t.size, color: '#000000', a: p.rot, r: turnRect([t.x, t.y, t.x + l.w, t.y + l.h], p.rot, w, h) }); } });
  return { doc: base, texts };
}
export function imagePdf(M, data) {                       // one picture on a page, at most A4
  const img = new M.Image(data), w = img.getWidth(), h = img.getHeight(), k = Math.min((w > h ? 842 : 595) / w, (w > h ? 595 : 842) / h), d = new M.PDFDocument();
  d.insertPage(-1, d.addPage([0, 0, w * k, h * k], 0, { XObject: { I: d.addImage(img) } }, `q ${n(w * k)} 0 0 ${n(h * k)} 0 0 cm /I Do Q`));
  const out = d.saveToBuffer('compress=yes').asUint8Array().slice(); d.destroy(); return out;
}
export function blankPdf(M, w, h) { const d = new M.PDFDocument(); d.insertPage(-1, d.addPage([0, 0, w, h], 0, {}, '')); const out = d.saveToBuffer('').asUint8Array().slice(); d.destroy(); return out; }

/* Make big pictures smaller. max = longest side in pixels. */
function shrinkImages(M, doc, max, quality) {
  let saved = 0;
  for (let i = 1, N = doc.countObjects(); i < N; i++) {
    let o; try { o = doc.newIndirect(i); if (!o.isStream()) continue; } catch { continue; }
    const sub = o.get('Subtype'); if (!sub.isName() || sub.asName() !== 'Image') continue;
    const mask = o.get('ImageMask'), bpc = o.get('BitsPerComponent'); if ((mask.isBoolean() && mask.asBoolean()) || (bpc.isNumber() && bpc.asNumber() < 8) || o.get('Mask').isArray()) continue;
    const w = o.get('Width').asNumber(), h = o.get('Height').asNumber(); if (w * h < 60000) continue;
    try {
      const was = o.readRawStream().getLength(); let pix = doc.loadImage(o).toPixmap(); const cs = pix.getColorSpace(); if (!cs) continue;
      const gray = pix.getNumberOfComponents() - pix.getAlpha() === 1; pix = pix.convertToColorSpace(gray ? M.ColorSpace.DeviceGray : RGB(M), false);
      const f = Math.max(1, Math.max(w, h) / max), W = Math.max(1, Math.round(w / f)), H = Math.max(1, Math.round(h / f)), c = gray ? 1 : 3; let small = pix;
      if (f > 1.05) {
        small = new M.Pixmap(gray ? M.ColorSpace.DeviceGray : RGB(M), [0, 0, W, H], false); const S = pix.getPixels(), ss = pix.getStride(), D = small.getPixels(), ds = small.getStride(), pw = pix.getWidth(), ph = pix.getHeight();
        for (let y = 0; y < H; y++) { const y0 = Math.floor(y * ph / H), y1 = Math.max(y0 + 1, Math.floor((y + 1) * ph / H)); for (let x = 0; x < W; x++) { const x0 = Math.floor(x * pw / W), x1 = Math.max(x0 + 1, Math.floor((x + 1) * pw / W)), a = (y1 - y0) * (x1 - x0); for (let k = 0; k < c; k++) { let t = 0; for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) t += S[yy * ss + xx * c + k]; D[y * ds + x * c + k] = t / a; } } }
      }
      const jpg = small.asJPEG(quality).slice();
      if (jpg.length < was * .92) {
        o.writeRawStream(jpg); o.put('Filter', doc.newName('DCTDecode')); for (const k of ['DecodeParms', 'Decode', 'DL']) o.delete(k);
        o.put('Width', small.getWidth()); o.put('Height', small.getHeight()); o.put('BitsPerComponent', 8); o.put('ColorSpace', doc.newName(gray ? 'DeviceGray' : 'DeviceRGB')); saved += was - jpg.length;
      }
      if (small !== pix) small.destroy(); pix.destroy();
    } catch (e) { console.warn('picture left as it was', e); }
  }
  return saved;
}

const hits = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const turned = (it, draw) => {                            // draw(w,h) around 0,0, then turn with the page
  const [a, b, c, d] = it.r, t = it.a ?? 0, w = t % 180 ? d - b : c - a, h = t % 180 ? c - a : d - b, q = t * Math.PI / 180, x = n(Math.cos(q)), y = Math.sin(q);
  return `q ${x} ${n(y)} ${n(-y)} ${x} ${n((a + c) / 2)} ${n((b + d) / 2)} cm ${draw(w, h)} Q`;
};
export function inkPath(it, P) {                          // shared by the preview (SVG) and the file
  const [a, b, c, d] = it.r, pt = p => [a + p[0] * (c - a), b + p[1] * (d - b)], out = [];
  for (const s of it.s) {
    const q = s.map(pt); if (q.length === 1) q.push([q[0][0] + .1, q[0][1]]);
    out.push(P.m(q[0]));
    if (it.smooth && q.length > 2) { let from = q[0]; for (let i = 1; i < q.length - 1; i++) { const to = i === q.length - 2 ? q[i + 1] : [(q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2]; out.push(P.q(from, q[i], to)); from = to; } }
    else for (const p of q.slice(1)) out.push(P.l(p));
    for (const [e, f] of it.arrow === 2 ? [[q[q.length - 1], q[0]], [q[0], q[q.length - 1]]] : it.arrow ? [[q[q.length - 1], q[0]]] : []) { const g = Math.atan2(e[1] - f[1], e[0] - f[0]), L = 6 + it.w * 3; out.push(P.m([e[0] - L * Math.cos(g - .45), e[1] - L * Math.sin(g - .45)]), P.l(e), P.l([e[0] - L * Math.cos(g + .45), e[1] - L * Math.sin(g + .45)])); }
  }
  return out.join(' ');
}
const PDFPATH = { m: p => `${n(p[0])} ${n(p[1])} m`, l: p => `${n(p[0])} ${n(p[1])} l`, q: (f, c, t) => `${n(f[0] + (c[0] - f[0]) * 2 / 3)} ${n(f[1] + (c[1] - f[1]) * 2 / 3)} ${n(t[0] + (c[0] - t[0]) * 2 / 3)} ${n(t[1] + (c[1] - t[1]) * 2 / 3)} ${n(t[0])} ${n(t[1])} c` };

/*
 job = { sources, pages, white, items:[{p,kind,r,...}], wm:{png,places,pages}, num:{text:(i,n)=>'',at:(w,h,tw,th)=>[x,y],size,color}, ocr:{p:lines}, flatten, shrink:0|1|2, newPassword, dropPassword }
 kinds: cut {r} · txt {text,size,font,bold,ital,ul,st,color,a,cover?} · hl {color} · ink {s,w,color,arrow (2: both ends),smooth,closed,fill} · sig {png,a}
*/
export async function build(M, job, progress = () => {}) {
  // Things that were added first and blacked out later must really go too: put them in the file, then remove from that file.
  const under = job.items.filter((i, n) => i.kind !== 'cut' && job.items.some((c, m) => m > n && c.kind === 'cut' && c.p === i.p && hits(c.r, i.r)));
  if (!under.length) return buildOnce(M, job, progress);
  const first = await buildOnce(M, { ...job, items: under, wm: null, num: null, ocr: {}, flatten: false, shrink: 0, newPassword: '', dropPassword: false }, (t, v, n) => progress(t, v == null ? v : v * .4, n));
  const last = await buildOnce(M, { ...job, sources: [{ data: first.out, password: job.sources[0].password }], pages: job.pages.map((_, idx) => ({ src: 0, idx, rot: 0 })), items: job.items.filter(i => !under.includes(i)) }, (t, v, n) => progress(t, v == null ? v : .4 + v * .6, n));
  last.report.pictured = [...new Set([...first.report.pictured, ...last.report.pictured])]; return last;
}
async function buildOnce(M, job, progress) {
  progress('正在整理页面', .02); await tick();
  const { doc, texts } = assemble(M, job.sources, job.pages); job = { ...job, items: [...texts.filter(t => !job.items.some(i => i.kind === 'cut' && i.p === t.p && hits(i.r, t.r))), ...job.items] };
  const count = doc.countPages(), set = new Setter(M);
  if (count !== job.pages.length) throw new Error('page count');
  const of = (p, k) => job.items.filter(i => i.p === p && i.kind === k), cuts = job.items.filter(i => i.kind === 'cut');
  const byPage = new Map(); for (const m of cuts) (byPage.get(m.p) ?? byPage.set(m.p, []).get(m.p)).push(m.r);
  const covers = new Map(); for (const m of job.items) if (m.cover) (covers.get(m.p) ?? covers.set(m.p, []).get(m.p)).push(m.cover);
  const report = { removed: cuts.length, pictured: [], leftovers: [], pages: count, saved: 0 }, removedText = [], root = doc.getTrailer().get('Root');
  const redact = (p, rs, img, art) => {
    const page = doc.loadPage(p), [ox, oy] = page.getBounds();
    for (const r of rs) page.createAnnotation('Redact').setRect([r[0] + ox, r[1] + oy, r[2] + ox, r[3] + oy]);
    page.applyRedactions(false, img, art, 0); page.destroy();
  };
  const clean = p => { const page = doc.loadPage(p), obj = page.getObject(); cleanStreams(doc, obj.get('Contents'), obj.getInheritable('Resources'), new Set()); page.destroy(); };

  if (byPage.size) {
    for (const [p, rs] of byPage) { const pg = doc.loadPage(p), ls = [...textLines(pg), ...(job.ocr?.[p] ?? [])]; for (const r of rs) for (const t of textIn(ls, r)) removedText.push({ p, t }); pg.destroy(); }
    doc.bake(true, true);
  }
  let k = 0; const touched = new Set([...covers.keys(), ...byPage.keys()]);
  for (const p of touched) {
    progress('正在处理第 {0} 页的内容', .05 + k++ / touched.size * .4, p + 1); await tick();
    const rs = byPage.get(p) ?? [], cs = covers.get(p) ?? []; let bad = false;
    try {
      if (cs.length) redact(p, cs, 0, 0);
      if (rs.length) {
        const page = doc.loadPage(p), [ox, oy] = page.getBounds();
        for (const l of page.getLinks()) { const b = l.getBounds(); if (rs.some(r => hits([b[0] - ox, b[1] - oy, b[2] - ox, b[3] - oy], r))) page.deleteLink(l); }
        page.destroy(); redact(p, rs, 2, 1);
      }
      clean(p);
      const page = doc.loadPage(p), ls = textLines(page);
      bad = [...rs, ...cs].some(r => textIn(ls, r).length) || (rs.length > 0 && residue(M, page, rs)); page.destroy();
    } catch (e) { console.warn('removal fell back to a picture', e); bad = true; }
    if (bad) { rasterise(M, doc, p, cs, true); if (rs.length) rasterise(M, doc, p, rs, job.white); report.pictured.push(p); }
    else if (rs.length) append(doc, p, () => `${job.white ? '1 1 1' : '0 0 0'} rg\n` + rs.map(r => `${n(r[0])} ${n(r[1])} ${n(r[2] - r[0])} ${n(r[3] - r[1])} re f`).join('\n'));
  }
  if (touched.size) for (const key of ['StructTreeRoot', 'MarkInfo']) root.delete(key);
  if (byPage.size) {
    for (const key of ['Outlines', 'AcroForm', 'AF', 'PieceInfo', 'OpenAction', 'AA', 'Collection']) root.delete(key);
    const names = root.get('Names'); if (names.isDictionary()) for (const key of ['EmbeddedFiles', 'JavaScript']) names.delete(key);
  }

  // Everything that is added. Text first goes to the helper file, so its fonts can be cut down before use.
  const sizes = [], bodies = [], late = [], imgs = new Map(), wmRef = job.wm && doc.addImage(new M.Image(job.wm.png));
  for (let p = 0; p < count; p++) { const pg = doc.loadPage(p); sizes.push(pageSize(pg)); pg.destroy(); }
  const picture = png => imgs.get(png) ?? imgs.set(png, doc.addImage(new M.Image(png))).get(png);
  for (let p = 0; p < count; p++) {
    const [w, h] = sizes[p], out = [];
    for (const i of of(p, 'hl')) if (i.m) { const y = i.m === 'u' ? i.r[3] - 1 : (i.r[1] + i.r[3]) / 2 - .2; out.push(() => `q ${rgb(i.color)} rg ${n(i.r[0])} ${n(y)} ${n(i.r[2] - i.r[0])} ${n(Math.max(.8, (i.r[3] - i.r[1]) * .07))} re f Q`); } else out.push(add => { add.more('ExtGState', 'PdfEdMul', { BM: 'Multiply' }); return `q /PdfEdMul gs ${rgb(i.color)} rg ${n(i.r[0])} ${n(i.r[1])} ${n(i.r[2] - i.r[0])} ${n(i.r[3] - i.r[1])} re f Q`; });
    if (wmRef && (!job.wm.pages || job.wm.pages.includes(p))) out.push(add => { const name = add(wmRef); return job.wm.places(w, h).map(q => drawImage(name, q.x, q.y, q.w, q.h, q.a)).join('\n'); });
    for (const i of job.items) {
      if (i.p !== p) continue;
      if (i.kind === 'sig') out.push(add => turned(i, (iw, ih) => drawImage(add(picture(i.png)), 0, 0, iw, ih)));
      else if (i.kind === 'ink') out.push(() => `q ${rgb(i.color)} RG ${rgb(i.color)} rg ${n(i.w)} w 1 J 1 j ${inkPath(i, PDFPATH)} ${i.fill ? 'b' : 'S'} Q`);
      else if (i.kind === 'txt' && i.text.trim()) { const body = turned(i, (iw, ih) => set.body(i, -iw / 2, -ih / 2)); set.used = true; out.push(() => body); }
    }
    if (job.num) { const it = { text: job.num.text(p, count), size: job.num.size, color: job.num.color }, l = layout(M, it); if (it.text) { const body = set.body(it, ...job.num.at(w, h, l.w, l.h)); set.used = true; out.push(() => body); } }
    bodies.push(out);
    const lines = job.ocr?.[p]; const no = [...(byPage.get(p) ?? []), ...(covers.get(p) ?? [])];
    if (lines && !report.pictured.includes(p)) { late.push([p, lines.flatMap(l => words(l)).filter(q => !no.some(r => hits(r, q.r))).map(q => set.hidden(q.text, q.r)).join('\n')]); set.used = true; }
  }
  let fontRefs = [];
  if (set.used && set.refs.size) {
    const all = [...bodies.flat().map(f => { try { return f(Object.assign(() => 'x', { more() {} })); } catch { return ''; } }), ...late.map(l => l[1])].join('\n').replace(/\/x Do|\/PdfEdMul gs/g, '');
    set.page(1000, 1000, all); set.doc.subsetFonts(); const map = doc.newGraftMap(); fontRefs = [...set.refs.values()].map(f => [f.key, map.graftObject(f.ref)]);
  }
  const put = (p, fs) => append(doc, p, (img, more) => { const add = Object.assign(r => img(r), { more }); const s = fs.map(f => f(add)).join('\n'); for (const [key, ref] of fontRefs) if (s.includes('/' + key + ' ')) more('Font', key, ref); return s; });
  for (let p = 0; p < count; p++) { if (p % 5 === 0) { progress('正在加上文字、签名和水印', .5 + p / count * .15); await tick(); } if (bodies[p].length) put(p, bodies[p]); }
  if (job.flatten) {
    doc.bake(true, true);
    for (let p = 0; p < count; p++) { progress('正在把第 {0} 页转成图片', .65 + p / count * .2, p + 1); await tick(); rasterise(M, doc, p, [], false); }
    for (const key of ['Outlines', 'StructTreeRoot', 'MarkInfo', 'AcroForm']) root.delete(key);
  }
  for (const [p, s] of late) if (s.trim()) put(p, [() => s]);
  if (job.shrink) { progress('正在压缩图片', .86); await tick(); report.saved = shrinkImages(M, doc, job.shrink === 2 ? 1100 : 1700, job.shrink === 2 ? 55 : 72); }

  doc.getTrailer().delete('Info'); root.delete('Metadata');
  for (let p = 0; p < count; p++) { const o = doc.findPage(p); for (const key of ['Thumb', 'PieceInfo', 'Metadata', 'LastModified']) o.delete(key); if (touched.size) o.delete('StructParents'); if (byPage.size) o.delete('AF'); }
  progress('正在保存', .92); await tick();
  const pw = job.newPassword, enc = pw ? `,encrypt=aes-256,user-password=${pw},owner-password=${pw}` : job.dropPassword ? ',encrypt=none' : '';
  const out = doc.saveToBuffer('garbage=4,compress=yes' + enc).asUint8Array().slice(); doc.destroy(); set.doc.destroy();

  progress('正在检查结果', .95); await tick();
  if (pw) { let open = true; try { openDoc(M, out).destroy(); } catch { open = false; } if (open) throw new Error('password was not set'); }
  const chk = openDoc(M, out, pw || (job.dropPassword ? '' : job.sources[0].password)); if (chk.countPages() !== count) throw new Error('page count changed');
  for (const [p, rs] of byPage) { const pg = chk.loadPage(p), ls = textLines(pg), sig = job.items.filter(i => i.p === p && i.kind === 'txt'); if (rs.some(r => !sig.some(i => hits(i.r, r)) && textIn(ls, r).length)) throw new Error('text left in a box'); pg.destroy(); }
  report.scan = cuts.length > 0 && !removedText.length;
  const want = [...new Set(removedText.map(t => t.t).filter(t => { const k = t.replace(/\s/g, ''); return k.length >= 5 || k.length >= 2 && /[\u3400-\u9fff]/.test(k) || /^[A-Z][A-Za-z]{1,3}$/.test(k) && !NOT_NAME.has(k.toUpperCase()); }))].slice(0, 60);
  if (want.length) for (let p = 0; p < count; p++) { const pg = chk.loadPage(p), ls = textLines(pg); pg.destroy(); const seen = job.ocr?.[p] ?? []; for (const w of want) { const digits = w.replace(/\D/g, ''), t = digits.length >= 6 && /^[\d\s()+-]+$/.test(w) ? new RegExp('(?<!\\d)' + [...digits].join('[\\s-]?') + '(?!\\d)', 'g') : flexible(w); const scan = findAll(seen, t); for (const hit of [...scan, ...findAll(ls, t).filter(q => !scan.some(o => hits(o.r, q.r)))]) if (!(byPage.get(p) ?? []).some(r => hits(r, hit.r))) report.leftovers.push({ p, r: hit.r, text: hit.text }); } }
  chk.destroy();
  return { out, report };
}
function words(l) { const out = []; for (const m of l.text.matchAll(/\S+/g)) { let r = [1e9, 1e9, -1e9, -1e9]; for (let i = m.index; i < m.index + m[0].length; i++) { const b = l.boxes[i]; r = [Math.min(r[0], b[0]), Math.min(r[1], b[1]), Math.max(r[2], b[2]), Math.max(r[3], b[3])]; } out.push({ text: m[0], r }); } return out; }

/* Every page as its own file. */
export function splitPages(M, data, password) {
  const doc = openDoc(M, data, password); doc.bake(true, true); const out = [];
  for (let p = 0; p < doc.countPages(); p++) { const d = new M.PDFDocument(); d.graftPage(0, doc, p); out.push(d.saveToBuffer('garbage=4,compress=yes').asUint8Array().slice()); d.destroy(); }
  doc.destroy(); return out;
}

/* JPG of every page, for saving as pictures. */
export function pageJpeg(M, doc, p, dpi) { const pg = doc.loadPage(p), k = Math.min(dpi / 72, 6000 / Math.max(...pageSize(pg))), pix = pg.toPixmap([k, 0, 0, k, 0, 0], RGB(M), false, true), out = pix.asJPEG(88).slice(); pix.destroy(); pg.destroy(); return out; }

/* A made-up two-page statement to try the tools on. */
export function sample(M) {
  const d = new M.PDFDocument();
  const F = d.addSimpleFont(new M.Font('Helvetica'), 'Latin'), B = d.addSimpleFont(new M.Font('Helvetica-Bold'), 'Latin');
  const t = (x, y, s, z = 11, f = 'F', c = '0.1 0.1 0.1') => `BT ${c} rg /${f} ${z} Tf ${x} ${842 - y} Td (${s.replace(/[()\\]/g, '\\$&')}) Tj ET`;
  const line = y => `0.8 0.8 0.8 RG 0.6 w 56 ${842 - y} m 539 ${842 - y} l S`;
  const top = pg => ['0.06 0.24 0.36 rg 0 752 595 90 re f', t(56, 52, 'Example Bank', 24, 'B', '1 1 1'), t(56, 72, 'Statement of account', 11, 'F', '1 1 1'), t(480, 52, `Page ${pg} of 2`, 10, 'F', '1 1 1')];
  const rows = (y, a) => a.flatMap(([x, s, m], i) => [t(56, y + i * 26, x), t(150, y + i * 26, s), t(455, y + i * 26, m), line(y + 9 + i * 26)]);
  const p1 = [...top(1), t(56, 134, 'Alex Sample', 16, 'B'), t(56, 156, '12 Jalan Contoh, 50000 Kuala Lumpur'),
    t(56, 190, 'IC number', 10, 'B'), t(170, 190, '900101-14-5678'), t(56, 210, 'Account number', 10, 'B'), t(170, 210, '5140 1234 5678'),
    t(56, 230, 'Phone', 10, 'B'), t(170, 230, '012-555 0134'), t(56, 250, 'Email', 10, 'B'), t(170, 250, 'alex@example.com'),
    t(56, 300, 'Date', 10, 'B'), t(150, 300, 'Description', 10, 'B'), t(455, 300, 'Amount', 10, 'B'), line(309),
    ...rows(328, [['01 Nov', 'Salary', 'RM 6,200.00'], ['03 Nov', 'Rent', 'RM 1,850.00'], ['08 Nov', 'Electricity', 'RM 143.60'], ['12 Nov', 'Groceries', 'RM 286.15'], ['19 Nov', 'Insurance', 'RM 320.00'], ['27 Nov', 'Transfer to savings', 'RM 1,000.00']]),
    t(56, 530, 'I confirm that the details above are correct.'), '0.1 0.1 0.1 RG 0.8 w 56 192 m 256 192 l S', t(56, 666, 'Signature', 10), t(56, 800, 'Sample document. Every detail is made up.', 9, 'F', '0.45 0.45 0.45')];
  const p2 = [...top(2), t(56, 134, 'Transfer details', 16, 'B'), t(56, 164, 'From account 5140 1234 5678 (Alex Sample, 900101-14-5678)'), t(56, 184, 'Reference: savings, November'),
    t(56, 224, 'Closing balance', 10, 'B'), t(170, 224, 'RM 8,914.25'), t(56, 800, 'Sample document. Every detail is made up.', 9, 'F', '0.45 0.45 0.45')];
  for (const c of [p1, p2]) d.insertPage(-1, d.addPage([0, 0, 595, 842], 0, { Font: { F, B } }, c.join('\n')));
  const out = d.saveToBuffer('compress=yes').asUint8Array().slice(); d.destroy(); return out;
}
