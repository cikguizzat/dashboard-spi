{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const BULAN = ['Januari','Februari','Mac','April','Mei','Jun','Julai','Ogos','September','Oktober','November','Disember'];
const tarikh = s => { const [t,b,h] = s.split('-').map(Number); return `${h} ${BULAN[b-1]} ${t}`; };
const pautan = u => /^https:\/\/www\.moe\.gov\.my\//.test(u) ? esc(u) : '#';
const LUAR = 'target="_blank" rel="noopener"';
const TANDA = {separa:'Surat belum dibaca', belum:'Belum dapat dibaca'};
// Warna blok mengikut kumpulan topik
const WARNA = {'Kurikulum':'ungu','Bahasa':'ungu','Pentaksiran & peperiksaan':'ungu',
  'Disiplin':'pic','Keselamatan & perlindungan murid':'pic','Murid berisiko & cicir':'pic',
  'Kokurikulum & sukan':'hijau','Kesihatan & kaunseling':'hijau',
  'Pengurusan guru':'kuning','Pembangunan guru':'kuning','Bantuan & kewangan':'kuning',
  'Pendidikan khas':'ros','Pendidikan Islam':'ros','Prasekolah':'ros'};
const warna = t => 'w-' + (WARNA[t] || 'biru');
const TAJUK = document.title, SEHALAMAN = 10;
let data = [], topikAktif = '', skrol = 0, halaman = 1, rakDitatal = false;

// Teks penuh setiap SPI, dipecahkan ikut ayat supaya petikan carian boleh ditunjuk
const ayat = s => [s.tajuk, s.ringkasan, s.nota, s.ruj, s.batal, ...s.topik,
  ...s.isi.flatMap(i => [i.t, ...i.b]), ...s.guru, ...s.sekolah,
  ...(s.jadual || []).flatMap(j => [j.tajuk, ...j.baris.map(b => b.join(': '))])].filter(Boolean);

const perkataan = () => $('cari').value.toLowerCase().trim().split(/\s+/).filter(Boolean);
const serlah = (teks, q) => {
  const p = q.filter(x => x.length > 1).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!p.length) return esc(teks);
  return teks.split(new RegExp(`(${p.join('|')})`, 'gi')).map((x, i) => i % 2 ? `<mark>${esc(x)}</mark>` : esc(x)).join('');
};
const nombor = s => `${s.bil}/${s.tahun}`;
const tarikhTeks = s => s.tarikh ? tarikh(s.tarikh) : s.status === 'penuh' ? 'Tarikh tidak dinyatakan' : 'Tarikh surat belum disemak';
const mati = s => (s.dibatalkan || []).map(id => data.find(x => x.id === id)).filter(Boolean);

function senarai() {
  const q = perkataan(), th = $('tahun').value;
  const semuaTahun = data.filter(s => (!$('sorok').checked || !mati(s).length) &&
    q.every(p => /^\d+\/\d{4}$/.test(p) ? nombor(s) === p : s.cari.includes(p)));
  const ikutTopik = a => topikAktif ? a.filter(s => s.topik.includes(topikAktif)) : a;
  const padan = th ? semuaTahun.filter(s => s.tahun === +th) : semuaTahun, jumpa = ikutTopik([...padan]);
  if ($('susun').value === 'lama') jumpa.reverse();
  const had = Math.max(1, Math.ceil(jumpa.length / SEHALAMAN)); halaman = Math.min(halaman, had);
  const mula = (halaman - 1) * SEHALAMAN, muka = jumpa.slice(mula, mula + SEHALAMAN);
  $('bilangan').textContent = jumpa.length ? `SPI ${mula + 1} hingga ${mula + muka.length} daripada ${jumpa.length}${jumpa.length < data.length ? ' yang sepadan' : ''}` : 'Tiada SPI yang sepadan';
  lukisTopik(padan); lukisTapis(); lukisRak(ikutTopik(semuaTahun), th);
  $('halaman').hidden = had < 2; $('no-halaman').textContent = `Halaman ${halaman} daripada ${had}`;
  $('sebelum').disabled = halaman === 1; $('seterus').disabled = halaman === had;
  $('senarai-spi').innerHTML = muka.map(s => {
    const asas = s.ringkasan || 'Ringkasan belum ada. Buka PDF asal untuk membaca kandungannya.';
    const huruf = q.filter(p => p.length > 1);
    // Jika kata kunci tiada dalam tajuk atau ringkasan, tunjuk ayat yang sepadan
    const tersembunyi = huruf.some(p => !(s.tajuk + ' ' + asas).toLowerCase().includes(p));
    const petik = tersembunyi && s.ayat.find(a => huruf.every(p => a.toLowerCase().includes(p))) ||
                  tersembunyi && s.ayat.find(a => huruf.some(p => a.toLowerCase().includes(p) && !(s.tajuk + asas).toLowerCase().includes(p)));
    return `<li class="${warna(s.topik[0])}"><a href="#${esc(s.id)}"><div class="blok"><span class="no">${s.bil}/${s.tahun}</span><span>${esc(s.topik[0])}</span></div><div class="badan">
      <h2>${serlah(s.tajuk, q)}</h2><p>${serlah(petik || asas, q)}</p>
      <p class="meta">${mati(s).length ? '<span class="tanda mati">Dibatalkan</span> ' : ''}${TANDA[s.status] ? `<span class="tanda">${TANDA[s.status]}</span> ` : ''}${s.belumSah ? '<span class="tanda">Belum disahkan dengan PDF KPM</span> ' : ''}${tarikhTeks(s)}</p></div></a></li>`;
  }).join('') || '<li class="tiada">Cuba kata kunci yang lebih pendek atau kosongkan tapisan.</li>';
}

const poin = a => `<ul>${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
const jadual = j => `<div class="jadual"><table><caption>${esc(j.tajuk)}</caption><thead><tr>${j.lajur.map(x => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${
  j.baris.map(b => `<tr${b[0] === 'Jumlah' ? ' class="jumlah"' : ''}>${b.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

const ikon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IKON = {pdf: ikon('<path d="M14 3H6v18h12V7zM14 3v4h4M9 12h6M9 16h6"/>'), portal: ikon('<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>')};

function butiran(s) {
  const belum = s.status === 'belum', semak = s.status !== 'penuh' ? 'Belum disemak' : 'Tidak dinyatakan';
  const kait = s.kaitan.map(id => data.find(x => x.id === id)).filter(Boolean);
  const fakta = [['Tarikh surat', s.tarikh ? tarikh(s.tarikh) : `${semak}${s.tarikhPortal ? ` (tarikh di portal: ${tarikh(s.tarikhPortal)})` : ''}`],
    ['No. rujukan', s.ruj || semak], ['Kuat kuasa', s.kuatkuasa || semak], ['SPI dibatalkan atau dipinda', s.batal || semak]];
  $('paparan-butiran').innerHTML = `<a class="balik" href="#senarai">Kembali ke senarai</a>
  <div class="kepala ${warna(s.topik[0])}"><p><span class="no">SPI ${nombor(s)}</span> <span>${s.topik.map(esc).join(', ')}</span></p><h2 tabindex="-1">${esc(s.tajuk)}</h2></div>
  ${mati(s).length ? `<p class="nota">SPI ini telah dibatalkan oleh ${mati(s).map(k => `<a href="#${esc(k.id)}">SPI ${nombor(k)}</a>`).join(' dan ')}. Gunakan untuk rujukan sejarah sahaja.</p>` : ''}
  ${s.nota ? `<p class="nota">${esc(s.nota)}</p>` : ''}
  ${s.ringkasan ? `<p class="ringkas">${esc(s.ringkasan)}</p>` : ''}
  <dl>${fakta.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}
  ${kait.length ? `<div><dt>SPI berkaitan</dt><dd>${kait.map(k => `<a href="#${esc(k.id)}">SPI ${nombor(k)}</a>`).join(', ')}</dd></div>` : ''}</dl>
  <div class="pdf">${s.pdf.map((p, i) => `<a ${i ? '' : 'class="utama" '}href="${pautan(p.url)}" ${LUAR}>${IKON.pdf}Buka ${esc(p.nama)}</a>`).join('')}
  <a ${s.pdf.length ? '' : 'class="utama" '}href="${pautan(s.portal)}" ${LUAR}>${IKON.portal}Halaman di portal KPM</a></div>
  <p class="kecil">Ringkasan ini rujukan sahaja. PDF asal KPM kekal muktamad.${s.halaman ? ` Dokumen asal: ${s.halaman} halaman.` : ''}</p>
  ${belum ? '' : `<div class="buat"><section><h3>Tindakan guru</h3>${poin(s.guru)}</section><section><h3>Tindakan sekolah</h3>${poin(s.sekolah)}</section></div>
  <section class="isi"><h3>Isi penting</h3>${s.isi.map(i => `<h4>${esc(i.t)}</h4>${poin(i.b)}`).join('')}${(s.jadual || []).map(jadual).join('')}</section>`}`;
}

function laluan() {
  const s = data.find(x => x.id === location.hash.slice(1));
  if (s && !$('paparan-senarai').hidden) skrol = scrollY;
  $('paparan-senarai').hidden = !!s; $('paparan-butiran').hidden = !s;
  document.title = s ? `SPI ${nombor(s)} – Dashboard SPI` : TAJUK;
  $('rak').hidden = $('liputan').hidden = !!s;
  if (s) { butiran(s); scrollTo(0, 0); $('paparan-butiran').querySelector('h2').focus({preventScroll:true}); }
  else {
    anakPanah(); scrollTo(0, skrol);
    if (!rakDitatal) { rakDitatal = true; $('rak').scrollLeft = 1e4; } // telefon: mula dari tahun terbaharu
  }
}
function binaTopik() {
  const kira = {};
  data.forEach(s => s.topik.forEach(t => kira[t] = (kira[t] || 0) + 1));
  $('topik').innerHTML = ['', ...Object.keys(kira).sort((a, b) => kira[b] - kira[a] || a.localeCompare(b, 'ms'))]
    .map(t => `<button type="button" class="${t ? warna(t) : 'semua'}" data-t="${esc(t)}">${esc(t || 'Semua')}<span></span></button>`).join('');
}
// Bilangan setiap topik ikut carian dan tapisan lain; topik tanpa SPI disorok
function lukisTopik(padan) {
  for (const b of $('topik').children) {
    const t = b.dataset.t, n = t ? padan.filter(s => s.topik.includes(t)).length : padan.length;
    b.lastElementChild.textContent = n; b.hidden = Boolean(t) && !n && t !== topikAktif;
    b.setAttribute('aria-pressed', t === topikAktif);
  }
  anakPanah();
}
function anakPanah() { // butang kiri dan kanan apabila topik tidak muat sebaris
  const k = $('topik');
  $('topik-kiri').hidden = k.scrollLeft < 4;
  $('topik-kanan').hidden = k.scrollLeft > k.scrollWidth - k.clientWidth - 4;
}
// Timbunan surat mengikut tahun: setiap jalur ialah satu SPI, berwarna mengikut topik
function binaRak() {
  const tahun = [...new Set(data.map(s => s.tahun))].reverse();
  $('rak').innerHTML = tahun.map((t, i) => `<button type="button" data-t="${t}" style="--i:${i}"><span class="timbun">${
    data.filter(s => s.tahun === t).sort((a, b) => warna(a.topik[0]).localeCompare(warna(b.topik[0]))).map(s => `<i class="${warna(s.topik[0])}" data-id="${esc(s.id)}"></i>`).join('')}</span><span class="thn">${t}</span></button>`).join('');
}
function lukisRak(padan, th) { // jalur yang tidak sepadan dimalapkan
  const ada = new Set(padan.map(s => s.id));
  for (const b of $('rak').children) {
    let n = 0;
    for (const j of b.firstElementChild.children) { const ya = ada.has(j.dataset.id); n += ya; j.classList.toggle('malap', !ya); }
    b.setAttribute('aria-pressed', b.dataset.t === th); b.setAttribute('aria-label', `${b.dataset.t}: ${n} SPI`); b.title = `${n} SPI`;
  }
}
function lukisTapis() {
  const n = [$('susun').value, $('tahun').value, $('sorok').checked].filter(Boolean).length;
  $('tapis').textContent = n ? `Tapis (${n})` : 'Tapis';
  $('tapis').classList.toggle('aktif', n > 0);
  $('kosong').hidden = !(n || $('cari').value || topikAktif);
}

const semula = () => {
  halaman = 1; senarai();
  // Bar tapisan melekat: jika bilangan hasil sudah terlindung di belakangnya, kembali ke hasil pertama
  const b = $('bilangan'), bar = document.querySelector('.cari-jalur');
  if (getComputedStyle(bar).position === 'sticky' && b.getBoundingClientRect().top < bar.getBoundingClientRect().bottom - 1) b.scrollIntoView();
};
for (const id of ['tahun', 'susun', 'sorok']) $(id).addEventListener('change', semula);
const tukar = n => { halaman += n; senarai(); $('bilangan').scrollIntoView(); $('bilangan').focus({preventScroll:true}); };
$('sebelum').addEventListener('click', () => tukar(-1));
$('seterus').addEventListener('click', () => tukar(1));

// Sejarah carian: disimpan dalam pelayar pembaca sahaja
const KUNCI = 'spi-sejarah-carian';
let sejarah = [], tunda;
try { const j = JSON.parse(localStorage.getItem(KUNCI)); if (Array.isArray(j)) sejarah = j.filter(x => typeof x === 'string').slice(0, 8); } catch {}
const simpan = () => { try { localStorage.setItem(KUNCI, JSON.stringify(sejarah)); } catch {} };
function catat() {
  clearTimeout(tunda);
  const q = $('cari').value.trim().replace(/\s+/g, ' ').toLowerCase();
  if (q.length < 2 || q.length > 60) return;
  // Perkataan yang sama, atau separuh taip tadi, tidak diulang
  sejarah = [q, ...sejarah.filter((x, i) => x !== q && !(i === 0 && q.startsWith(x)))].slice(0, 8); simpan();
}
function tunjukSejarah() {
  const q = $('cari').value.trim().toLowerCase(), ada = sejarah.filter(x => x !== q && x.includes(q));
  $('sejarah').hidden = !ada.length;
  $('sejarah').innerHTML = `<p>Carian terdahulu</p>${ada.map(x => `<button type="button" data-q="${esc(x)}">${esc(x)}</button>`).join('')}<button type="button" class="padam">Padam sejarah carian</button>`;
}
$('cari').addEventListener('input', () => { semula(); tunjukSejarah(); clearTimeout(tunda); tunda = setTimeout(catat, 2500); });
$('cari').addEventListener('change', catat);
for (const e of ['focus', 'click']) $('cari').addEventListener(e, tunjukSejarah);
$('cari').addEventListener('keydown', e => { if (e.key === 'Enter') { catat(); $('sejarah').hidden = true; } });
document.querySelector('.medan-cari').addEventListener('keydown', e => { if (e.key === 'Escape') { $('sejarah').hidden = true; $('cari').focus(); $('sejarah').hidden = true; } });
document.querySelector('.medan-cari').addEventListener('focusout', e => { if (!e.currentTarget.contains(e.relatedTarget)) $('sejarah').hidden = true; });
$('sejarah').addEventListener('pointerdown', e => e.preventDefault()); // kekalkan fokus supaya senarai tidak tertutup sebelum ditekan
$('sejarah').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.q) { $('cari').value = b.dataset.q; catat(); semula(); $('cari').dispatchEvent(new Event('carian', {bubbles:true})); }
  else { sejarah = []; simpan(); }
  $('cari').focus(); $('sejarah').hidden = true;
});
$('topik').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  topikAktif = topikAktif === b.dataset.t ? '' : b.dataset.t;
  semula();
});
$('kosong').addEventListener('click', () => { // kembali kepada paparan asal
  for (const id of ['cari', 'susun', 'tahun']) $(id).value = '';
  $('sorok').checked = false; topikAktif = ''; clearTimeout(tunda); $('topik').scrollLeft = 0; semula();
  $('cari').dispatchEvent(new Event('carian', {bubbles:true}));
  // Di telefon, jangan buka papan kekunci: fokus pada butang Tapis
  $(matchMedia('(hover:hover)').matches ? 'cari' : 'tapis').focus({preventScroll:true}); $('sejarah').hidden = true;
});
$('rak').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  $('tahun').value = $('tahun').value === b.dataset.t ? '' : b.dataset.t; semula();
});
$('tapis').addEventListener('click', () => {
  const buka = $('menu-tapis').hidden;
  $('menu-tapis').hidden = !buka; $('tapis').setAttribute('aria-expanded', buka);
});
const gerak = n => $('topik').scrollBy({left: n * $('topik').clientWidth * .7, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'});
$('topik-kiri').addEventListener('click', () => gerak(-1));
$('topik-kanan').addEventListener('click', () => gerak(1));
$('topik').addEventListener('scroll', anakPanah, {passive:true});
addEventListener('resize', anakPanah);
addEventListener('hashchange', laluan);

fetch('data/spi.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(d => {
  data = d.sort((a, b) => b.tahun - a.tahun || b.bil - a.bil);
  data.forEach(s => { s.ayat = ayat(s); s.cari = [nombor(s), 'spi', ...s.ayat].join(' ').toLowerCase(); });
  $('tahun').insertAdjacentHTML('beforeend', [...new Set(data.map(s => s.tahun))].map(t => `<option>${t}</option>`).join(''));
  $('liputan').textContent = `${data.length} SPI dari ${data[data.length - 1].tahun} hingga ${data[0].tahun}. Setiap jalur ialah satu SPI. Tekan tahun untuk melihat SPI tahun itu.`;
  binaTopik(); binaRak(); senarai(); laluan();
}).catch(() => { $('bilangan').textContent = 'Senarai tidak dapat dimuatkan. Muat semula halaman ini.'; });
}
