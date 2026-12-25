// Jalankan: node ujian/semak_pengira.js  (pelayan/Code.gs dengan Google Sheet tiruan, dan js/pelawat.js dalam pelayar)
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), {chromium} = require('playwright');
const akar = path.join(__dirname, '..'), baca = f => fs.readFileSync(path.join(akar, f), 'utf8');
const tab = {}, cache = {};
const helaian = v => ({ getLastRow: () => v.length, setFrozenRows() {}, getDataRange: () => ({getValues: () => v.map(r => [...r])}),
  getRange: (b, l, nb = 1, nl = 1) => { const x = {setNumberFormat: () => x, setFontWeight: () => x, getValues: () => v.slice(b - 1, b - 1 + nb).map(r => r.slice(l - 1, l - 1 + nl)),
    setValue: n => { v[b - 1][l - 1] = n; return x; }, setValues: a => { a.forEach((r, i) => { const t = v[b - 1 + i] = v[b - 1 + i] || []; r.forEach((c, j) => t[l - 1 + j] = c); }); return x; }}; return x; } });
let hari = '2026-12-25';
const k = vm.createContext({ JSON, Object, Date, Math, console,
  SpreadsheetApp: {flush() {}, getActiveSpreadsheet: () => ({getSheetByName: n => tab[n] && helaian(tab[n]), insertSheet: n => helaian(tab[n] = [])})},
  CacheService: {getScriptCache: () => ({get: x => cache[x] ?? null, put: (x, y) => cache[x] = y, remove: x => delete cache[x]})},
  LockService: {getScriptLock: () => ({waitLock() {}, releaseLock() {}})}, Utilities: {formatDate: () => hari},
  ContentService: {MimeType: {JSON: 1}, createTextOutput: t => ({setMimeType: () => t})} });
vm.runInContext(baca('pelayan/Code.gs'), k);
const pos = x => JSON.parse(k.doPost({postData: {contents: typeof x === 'string' ? x : JSON.stringify(x)}}));
assert.deepEqual(JSON.parse(k.doGet()), {ok: true, hari: 0, jumlah: 0});
pos({a: 'lawat'}); assert.deepEqual(pos({a: 'lawat'}), {ok: true, hari: 2, jumlah: 2});
hari = '2026-12-26'; assert.deepEqual(pos({a: 'lawat'}), {ok: true, hari: 1, jumlah: 3}); assert.equal(tab.Pelawat.length, 3);
for (const x of ['', '{', 'x'.repeat(600), {a: 'padam'}, {a: 'cari', q: 'ab'}, {a: 'cari', q: '900101-01-1234'}, {a: 'cari', q: '=+-@'}]) assert.equal(pos(x).ok, false);
assert(!tab.Carian);
pos({a: 'cari', q: 'Rotan', n: 3}); pos({a: 'cari', q: 'rotan', n: 4}); pos({a: 'cari', q: '=HYPERLINK("http://x")', n: 'x'}); pos({a: 'cari', q: '7/2026', n: 1});
assert.deepEqual(tab.Carian.slice(1).map(r => r.slice(0, 3)), [['rotan', 2, 4], ['hyperlink( http //x )', 1, 0], ['7/2026', 1, 1]]);
let ok = 0; for (let i = 0; i < 300; i++) ok += pos({a: 'lawat'}).ok; assert(ok < 240, 'had seminit');

(async () => {
  const URL_LAMAN = 'https://cikguizzat.github.io/dashboard-spi/', URL_PENGIRA = 'https://script.google.com/macros/s/ujian/exec', b = await chromium.launch(), c = await b.newContext(), dapat = [];
  const jenis = {html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json'};
  await c.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith(URL_PENGIRA)) { dapat.push(r.request().postData()); return r.fulfill({json: {ok: true, hari: 5, jumlah: 1234}, headers: {'access-control-allow-origin': '*'}}); }
    if (!u.startsWith(URL_LAMAN)) return r.abort();
    const f = u.slice(URL_LAMAN.length).split(/[?#]/)[0] || 'index.html';
    let t = baca(f); if (f === 'js/pelawat.js') t = t.replace(/PENGIRA = '[^']*'/, `PENGIRA = '${URL_PENGIRA}'`);
    r.fulfill({body: t, contentType: jenis[f.split('.').pop()]});
  });
  const p = await c.newPage(); await p.goto(URL_LAMAN); await p.waitForSelector('#pelawat:not([hidden])');
  assert.equal(await p.textContent('#pelawat'), 'Pelawat hari ini: 5. Jumlah keseluruhan: 1,234.'); assert(await p.isVisible('#nota-rekod'));
  await p.fill('#cari', 'rotan'); await p.waitForTimeout(2800); await p.fill('#cari', '012-3456789'); await p.waitForTimeout(2800);
  await p.reload(); await p.waitForSelector('#pelawat:not([hidden])');
  assert.equal(dapat[0], '{"a":"lawat"}'); const j = JSON.parse(dapat[1]); assert(j.a === 'cari' && j.q === 'rotan' && j.n > 0 && j.n < 163); assert.equal(dapat[2], null); assert.equal(dapat.length, 3);
  await b.close(); console.log('LULUS pengira');
})().catch(e => { console.error('GAGAL', e.message); process.exit(1); });
