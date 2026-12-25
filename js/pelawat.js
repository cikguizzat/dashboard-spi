// Kiraan pelawat dan perkataan carian (Google Sheet pengurus melalui pelayan/Code.gs).
// Tiada nama, e-mel atau pengecam pembaca dihantar. Laman berfungsi seperti biasa jika perkhidmatan ini gagal.
{
const PENGIRA = 'https://script.google.com/macros/s/AKfycbzaME2llAqFMiU6hSVYPNQnJp7clFZU40ejlMSSdTTJ38R_ZR6NPOFhJLUsBEUrGRl-/exec'; // Web app Apps Script pengurus
const el = id => document.getElementById(id);
const aktif = PENGIRA && location.origin + location.pathname === 'https://cikguizzat.github.io/dashboard-spi/'; // salinan lain dan ujian tidak dikira
const hubungi = async isi => {
  const r = await fetch(PENGIRA, {...(isi && {method:'POST', body:JSON.stringify(isi)}), credentials:'omit', signal:AbortSignal.timeout(20e3)});
  const j = await r.json(); if (!j.ok) throw Error('tidak direkod'); return j;
};
const KUNCI = 'spi-hari-lawatan';
let dikira = '';
async function lawat() {
  const ini = new Date().toLocaleDateString('en-CA', {timeZone:'Asia/Kuala_Lumpur'});
  if (dikira === ini) return; dikira = ini;
  try {
    // Satu pelayar dikira sekali sehari. Tanpa storan pelayar, kiraan dibaca sahaja.
    let sudah = true, j;
    try { sudah = localStorage.getItem(KUNCI) === ini; localStorage.setItem(KUNCI, ini); } catch { sudah = true; }
    try { j = await hubungi(sudah ? null : {a:'lawat'}); } catch (e) { if (!sudah) localStorage.removeItem(KUNCI); throw e; }
    if (![j.hari, j.jumlah].every(n => Number.isSafeInteger(n) && n >= 0)) return;
    const n = x => x.toLocaleString('en-MY');
    el('pelawat').textContent = `Pelawat hari ini: ${n(j.hari)}. Jumlah keseluruhan: ${n(j.jumlah)}.`; el('pelawat').hidden = false;
  } catch { /* kiraan kekal tersembunyi */ }
}
const direkod = new Set(); let tunda;
function rekod() {
  clearTimeout(tunda);
  tunda = setTimeout(() => { // selepas pembaca berhenti menaip
    const q = el('cari').value.trim().replace(/\s+/g, ' ').toLowerCase();
    // Jangan hantar yang kelihatan seperti e-mel, nombor telefon atau kad pengenalan
    if (q.length < 3 || q.length > 60 || q.includes('@') || q.replace(/\D/g, '').length >= 7 || direkod.has(q)) return;
    direkod.add(q);
    hubungi({a:'cari', q, n:+(el('bilangan').textContent.match(/daripada (\d+)/)?.[1] || 0)}).catch(() => {});
  }, 2500);
}
if (aktif) {
  el('nota-rekod').hidden = false;
  for (const e of ['input', 'carian']) el('cari').addEventListener(e, rekod);
  lawat(); document.addEventListener('visibilitychange', () => { if (!document.hidden) lawat(); });
}
}
