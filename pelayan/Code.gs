// Pengira pelawat dan perkataan carian untuk Dashboard SPI.
// Tampal dalam Google Sheet baharu: Extensions > Apps Script. Tab "Pelawat" dan "Carian" dibuat sendiri.
// Hanya jumlah dan perkataan carian disimpan. Tiada nama, e-mel atau alamat IP.
const ZON = 'Asia/Kuala_Lumpur';
const HAD_SEMINIT = 120;     // jumlah rekod seminit daripada semua pembaca
const HAD_PERKATAAN = 3000;  // baris maksimum dalam tab Carian

function doGet() {
  return jawab_(function () { return kiraan_(); });
}

function doPost(e) {
  return jawab_(function () {
    const teks = e && e.postData && e.postData.contents || '';
    if (!teks || teks.length > 500) throw new Error('tidak sah');
    const isi = JSON.parse(teks);
    if (isi.a !== 'lawat' && isi.a !== 'cari') throw new Error('tidak sah');
    const q = isi.a === 'cari' ? bersih_(isi.q) : '';
    const kunci = LockService.getScriptLock();
    kunci.waitLock(10000);
    try {
      hadkan_();
      if (isi.a === 'cari') { rekodCarian_(q, isi.n); return {}; }
      tambahLawatan_();
      SpreadsheetApp.flush();
      CacheService.getScriptCache().remove('kiraan');
      return kiraan_();
    } finally { kunci.releaseLock(); }
  });
}

function jawab_(kerja) {
  let hasil;
  try { hasil = Object.assign({ ok: true }, kerja()); } catch (ralat) { hasil = { ok: false }; }
  return ContentService.createTextOutput(JSON.stringify(hasil)).setMimeType(ContentService.MimeType.JSON);
}

function hariIni_() { return Utilities.formatDate(new Date(), ZON, 'yyyy-MM-dd'); }

function tab_(nama, kepala) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(nama);
  if (!sh) {
    sh = ss.insertSheet(nama);
    sh.getRange('A:A').setNumberFormat('@'); // teks, supaya 7/2026 tidak menjadi tarikh
    sh.getRange(1, 1, 1, kepala.length).setValues([kepala]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function tabPelawat_() { return tab_('Pelawat', ['Tarikh', 'Bilangan pelawat']); }
function tabCarian_() { return tab_('Carian', ['Perkataan', 'Kali dicari', 'Bilangan hasil', 'Kali terakhir']); }

function kiraan_() {
  const cache = CacheService.getScriptCache(), ini = hariIni_();
  const ada = JSON.parse(cache.get('kiraan') || 'null');
  if (ada && ada.tarikh === ini) return { hari: ada.hari, jumlah: ada.jumlah };
  let hari = 0, jumlah = 0;
  tabPelawat_().getDataRange().getValues().slice(1).forEach(function (r) {
    const n = Number(r[1]) || 0;
    jumlah += n;
    if (String(r[0]) === ini) hari += n;
  });
  cache.put('kiraan', JSON.stringify({ tarikh: ini, hari: hari, jumlah: jumlah }), 60);
  return { hari: hari, jumlah: jumlah };
}

function tambahLawatan_() {
  const sh = tabPelawat_(), akhir = sh.getLastRow(), ini = hariIni_();
  const baris = akhir > 1 ? sh.getRange(akhir, 1, 1, 2).getValues()[0] : null;
  if (baris && String(baris[0]) === ini) sh.getRange(akhir, 2).setValue((Number(baris[1]) || 0) + 1);
  else sh.getRange(akhir + 1, 1, 1, 2).setValues([[ini, 1]]);
}

function rekodCarian_(q, n) {
  const sh = tabCarian_(), akhir = sh.getLastRow();
  const hasil = Number.isInteger(n) && n >= 0 && n < 10000 ? n : 0;
  const semua = akhir > 1 ? sh.getRange(2, 1, akhir - 1, 2).getValues() : [];
  const i = semua.findIndex(function (r) { return String(r[0]) === q; });
  if (i < 0 && semua.length >= HAD_PERKATAAN) return;
  sh.getRange(i < 0 ? akhir + 1 : i + 2, 1, 1, 4).setValues([[q, i < 0 ? 1 : (Number(semua[i][1]) || 0) + 1, hasil, hariIni_()]]);
}

// Huruf, nombor dan tanda biasa sahaja, bermula dengan huruf atau nombor: formula tidak dapat dimasukkan
function bersih_(q) {
  const s = String(q || '').toLowerCase().replace(/[^\p{L}\p{N}\/ .,()&-]/gu, ' ').replace(/\s+/g, ' ').replace(/^[^\p{L}\p{N}]+/u, '').trim();
  if (s.length < 3 || s.length > 60 || s.replace(/\D/g, '').length >= 7) throw new Error('tidak sah');
  return s;
}

function hadkan_() {
  const cache = CacheService.getScriptCache(), k = 'had-' + Math.floor(Date.now() / 60000);
  const n = Number(cache.get(k)) || 0;
  if (n >= HAD_SEMINIT) throw new Error('terlalu kerap');
  cache.put(k, String(n + 1), 120);
}
