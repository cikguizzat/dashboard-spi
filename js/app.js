{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const BULAN = ['Januari','Februari','Mac','April','Mei','Jun','Julai','Ogos','September','Oktober','November','Disember'];
const tarikh = s => { const [t,b,h] = s.split('-').map(Number); return `${h} ${BULAN[b-1]} ${t}`; };
const pautan = u => /^https:\/\/www\.moe\.gov\.my\//.test(u) ? esc(u) : '#';
const LUAR = 'target="_blank" rel="noopener"';
const TANDA = {separa:'Surat belum dibaca', belum:'Belum dapat dibaca'};
let data = [], topikAktif = '', skrol = 0;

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
  const jumpa = data.filter(s => (!th || s.tahun === +th) && (!$('sorok').checked || !mati(s).length) && (!topikAktif || s.topik.includes(topikAktif)) &&
    q.every(p => /^\d+\/\d{4}$/.test(p) ? nombor(s) === p : s.cari.includes(p)));
  $('bilangan').textContent = jumpa.length === data.length ? `${data.length} SPI, terbaharu dahulu` : `${jumpa.length} daripada ${data.length} SPI`;
  $('kosong').hidden = !(q.length || th || topikAktif || $('sorok').checked);
  $('senarai-spi').innerHTML = jumpa.map(s => {
    const asas = s.ringkasan || 'Ringkasan belum ada. Buka PDF asal untuk membaca kandungannya.';
    const huruf = q.filter(p => p.length > 1);
    // Jika kata kunci tiada dalam tajuk atau ringkasan, tunjuk ayat yang sepadan
    const tersembunyi = huruf.some(p => !(s.tajuk + ' ' + asas).toLowerCase().includes(p));
    const petik = tersembunyi && s.ayat.find(a => huruf.every(p => a.toLowerCase().includes(p))) ||
                  tersembunyi && s.ayat.find(a => huruf.some(p => a.toLowerCase().includes(p) && !(s.tajuk + asas).toLowerCase().includes(p)));
    return `<li><a href="#${esc(s.id)}"><div class="no">${s.bil}<small>${s.tahun}</small></div><div>
      <h2>${serlah(s.tajuk, q)}</h2><p>${serlah(petik || asas, q)}</p>
      <p class="meta">${mati(s).length ? '<span class="tanda mati">Dibatalkan</span> ' : ''}${TANDA[s.status] ? `<span class="tanda">${TANDA[s.status]}</span> ` : ''}${tarikhTeks(s)} · ${s.topik.map(esc).join(', ')}</p></div></a></li>`;
  }).join('') || '<li class="tiada">Tiada SPI yang sepadan. Cuba kata kunci yang lebih pendek atau kosongkan tapisan.</li>';
}

const poin = a => `<ul>${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
const jadual = j => `<div class="jadual"><table><caption>${esc(j.tajuk)}</caption><thead><tr>${j.lajur.map(x => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${
  j.baris.map(b => `<tr${b[0] === 'Jumlah' ? ' class="jumlah"' : ''}>${b.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

function butiran(s) {
  const belum = s.status === 'belum', semak = s.status !== 'penuh' ? 'Belum disemak' : 'Tidak dinyatakan';
  const kait = s.kaitan.map(id => data.find(x => x.id === id)).filter(Boolean);
  const fakta = [['Tarikh surat', s.tarikh ? tarikh(s.tarikh) : `${semak}${s.tarikhPortal ? ` (tarikh di portal: ${tarikh(s.tarikhPortal)})` : ''}`],
    ['No. rujukan', s.ruj || semak], ['Kuat kuasa', s.kuatkuasa || semak], ['SPI dibatalkan atau dipinda', s.batal || semak]];
  $('paparan-butiran').innerHTML = `<a class="balik" href="#senarai">Kembali ke senarai</a>
  <div class="kepala"><div class="no">${s.bil}<small>${s.tahun}</small></div><h1 tabindex="-1">${esc(s.tajuk)}</h1></div>
  ${mati(s).length ? `<p class="nota">SPI ini telah dibatalkan oleh ${mati(s).map(k => `<a href="#${esc(k.id)}">SPI ${nombor(k)}</a>`).join(' dan ')}. Gunakan untuk rujukan sejarah sahaja.</p>` : ''}
  ${s.nota ? `<p class="nota">${esc(s.nota)}</p>` : ''}
  ${s.ringkasan ? `<p class="ringkas">${esc(s.ringkasan)}</p>` : ''}
  <dl>${fakta.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}
  ${kait.length ? `<div><dt>SPI berkaitan</dt><dd>${kait.map(k => `<a href="#${esc(k.id)}">SPI ${nombor(k)}</a>`).join(', ')}</dd></div>` : ''}</dl>
  <div class="pdf">${s.pdf.map((p, i) => `<a ${i ? '' : 'class="utama" '}href="${pautan(p.url)}" ${LUAR}>Buka ${esc(p.nama)}</a>`).join('')}
  <a ${s.pdf.length ? '' : 'class="utama" '}href="${pautan(s.portal)}" ${LUAR}>Halaman di portal KPM</a></div>
  <p class="kecil">Ringkasan ini rujukan sahaja. PDF asal KPM kekal muktamad.${s.halaman ? ` Dokumen asal: ${s.halaman} halaman.` : ''}</p>
  ${belum ? '' : `<div class="buat"><section><h2>Tindakan guru</h2>${poin(s.guru)}</section><section><h2>Tindakan sekolah</h2>${poin(s.sekolah)}</section></div>
  <section class="isi"><h2>Isi penting</h2>${s.isi.map(i => `<h3>${esc(i.t)}</h3>${poin(i.b)}`).join('')}${(s.jadual || []).map(jadual).join('')}</section>`}`;
}

function laluan() {
  const s = data.find(x => x.id === location.hash.slice(1));
  if (s && !$('paparan-senarai').hidden) skrol = scrollY;
  $('paparan-senarai').hidden = !!s; $('paparan-butiran').hidden = !s;
  document.title = s ? `SPI ${nombor(s)} – Rujukan SPI guru` : 'Rujukan SPI guru';
  if (s) { butiran(s); scrollTo(0, 0); $('paparan-butiran').querySelector('h1').focus({preventScroll:true}); }
  else scrollTo(0, skrol);
}
function lukisTopik() {
  const kira = {};
  data.forEach(s => s.topik.forEach(t => kira[t] = (kira[t] || 0) + 1));
  $('topik').innerHTML = Object.keys(kira).sort((a, b) => kira[b] - kira[a] || a.localeCompare(b, 'ms'))
    .map(t => `<button type="button" data-t="${esc(t)}" aria-pressed="${t === topikAktif}">${esc(t)} ${kira[t]}</button>`).join('');
}

$('cari').addEventListener('input', senarai);
$('tahun').addEventListener('change', senarai);
$('sorok').addEventListener('change', senarai);
$('topik').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  topikAktif = topikAktif === b.dataset.t ? '' : b.dataset.t;
  for (const x of $('topik').children) x.setAttribute('aria-pressed', x.dataset.t === topikAktif);
  senarai();
});
$('kosong').addEventListener('click', () => { $('cari').value = ''; $('tahun').value = ''; $('sorok').checked = false; topikAktif = ''; lukisTopik(); senarai(); $('cari').focus(); });
addEventListener('hashchange', laluan);

fetch('data/spi.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(d => {
  data = d.sort((a, b) => b.tahun - a.tahun || b.bil - a.bil);
  data.forEach(s => { s.ayat = ayat(s); s.cari = [nombor(s), 'spi', ...s.ayat].join(' ').toLowerCase(); });
  $('tahun').insertAdjacentHTML('beforeend', [...new Set(data.map(s => s.tahun))].map(t => `<option>${t}</option>`).join(''));
  $('liputan').textContent = `Tidak rasmi · ${data.length} SPI, ${data[data.length - 1].tahun} hingga ${data[0].tahun}`;
  lukisTopik(); senarai(); laluan();
}).catch(() => { $('bilangan').textContent = 'Senarai tidak dapat dimuatkan. Muat semula halaman ini.'; });
}
