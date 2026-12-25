// Jalankan: node ujian/semak.js [folder-gambar]
const {chromium} = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const akar = path.join(__dirname, '..'), gambar = process.argv[2];
const jenis = {'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json'};
const data = JSON.parse(fs.readFileSync(path.join(akar, 'data/spi.json')));

// Data
assert.equal(new Set(data.map(s => s.id)).size, data.length, 'id berulang');
for (const s of data) {
  assert.equal(s.id, `spi-${s.bil}-${s.tahun}`);
  assert(['penuh','separa','belum'].includes(s.status), s.id);
  assert(s.portal.startsWith('https://www.moe.gov.my/'), s.portal);
  // Semua pautan mesti ke portal KPM; ringkasan daripada salinan lain mesti berlabel
  for (const p of s.pdf) assert(p.url.startsWith('https://www.moe.gov.my/'), p.url);
  if (s.belumSah) assert(/^Belum disahkan dengan PDF KPM\./.test(s.nota), s.id + ' perlu label');
  if (s.status === 'penuh') assert((s.tarikh || s.nota) && s.ringkasan && s.kuatkuasa && s.isi.length && s.guru.length && s.sekolah.length && (s.pdf.length || /PDF/.test(s.nota)), s.id);
  else assert(s.nota, s.id + ' perlu nota');
  assert(!s.tarikh || /^\d{4}-\d\d-\d\d$/.test(s.tarikh) && Math.abs(+s.tarikh.slice(0, 4) - s.tahun) <= 1, s.id + ' tarikh');
  for (const k of [...s.kaitan, ...(s.dibatalkan || [])]) assert(data.some(x => x.id === k), k);
  for (const j of s.jadual || []) for (const b of j.baris) assert.equal(b.length, j.lajur.length, `${s.id} ${j.tajuk}`);
}
// SPI yang ada dalam senarai dan disebut dibatalkan mesti bertanda
for (const [lama, baharu] of [['spi-5-2002','spi-9-2023'], ['spi-1-2000','spi-3-2022'], ['spi-6-1992','spi-3-2018'], ['spi-11-2007','spi-5-2017'], ['spi-3-2002','spi-6-2002'], ['spi-10-1991','spi-1-2000'], ['spi-10-1993','spi-1-2000']]) assert(data.find(s => s.id === lama).dibatalkan?.includes(baharu), lama + ' perlu tanda dibatalkan');
assert(!data.find(s => s.id === 'spi-2-2018').dibatalkan, 'yang dibatalkan ialah Pekeliling Kewangan 2/2018, bukan SPI');
const jumlah = (id, n, l, tapis = () => true) => data.find(s => s.id === id).jadual[n].baris.filter(b => b[0] !== 'Jumlah' && tapis(b[0])).reduce((a, b) => a + (parseFloat(b[l]) || 0), 0);
assert.equal(jumlah('spi-1-2026', 0, 1), 1200); assert.equal(jumlah('spi-1-2026', 0, 2), 1200);
assert.equal(jumlah('spi-7-2026', 0, 1), 46.5); assert.equal(jumlah('spi-7-2026', 0, 2, m => !/Tasmik/.test(m)), 48.5);
assert.equal(jumlah('spi-7-2026', 1, 1, m => !/Moral|Arab|tambahan/.test(m)), 48);

(async () => {
  const pel = http.createServer((q, r) => { const f = path.join(akar, q.url === '/' ? 'index.html' : q.url.split('?')[0]);
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, {'content-type': jenis[path.extname(f)] || 'text/plain'}); r.end(b); }); }).listen(0);
  const url = `http://localhost:${pel.address().port}/`, br = await chromium.launch();
  for (const [nama, w, h, tema] of [['telefon', 360, 740, 'light'], ['telefon-gelap', 390, 844, 'dark'], ['desktop', 1280, 850, 'light']]) {
    const p = await br.newPage({viewport:{width:w, height:h}, colorScheme:tema, deviceScaleFactor:2}), ralat = [];
    await p.route(/fonts\.g/, r => r.abort());
    p.on('pageerror', e => ralat.push(e.message));
    await p.goto(url); await p.waitForSelector('#senarai-spi li a');
    assert.equal(await p.evaluate(() => { document.documentElement.dataset.theme = matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light'; return getComputedStyle(document.body).backgroundColor; }), 'rgb(250, 249, 252)', 'tema mesti kekal cerah');
    const n = () => p.locator('#senarai-spi li a').count(), had = x => Math.min(10, x), jumpa = async () => +(await p.textContent('#bilangan')).match(/daripada (\d+)/)[1];
    const muat = async m => assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${nama} ${m}: terlebih lebar`);
    assert.equal(await n(), 10); assert.equal(await jumpa(), data.length); await muat('senarai');
    assert.equal(await p.textContent('header h1'), 'Dashboard Surat Pekeliling Ikhtisas (SPI)'); assert(/Himpunan SPI/.test(await p.textContent('header .sinopsis'))); assert(!/Penafian/.test(await p.textContent('header'))); assert.equal(await p.getAttribute('header h1 a', 'href'), 'https://cikguizzat.github.io/dashboard-spi'); assert(/bukan laman rasmi/.test(await p.textContent('footer')));
    assert(await p.isVisible('.cadang a'), 'butang borang'); assert(/^https:\/\/(docs\.google\.com\/forms\/d\/e\/|forms\.gle\/)/.test(await p.getAttribute('.cadang a', 'href')), 'pautan borang');
    // Dua kotak sebaris pada skrin lebar, satu pada telefon
    assert.equal(await p.evaluate(() => { const y = [...document.querySelectorAll('#senarai-spi li')].map(e => e.offsetTop); return y.filter(x => x === y[0]).length; }), w > 640 ? 2 : 1);
    // Setiap SPI muncul tepat sekali apabila semua halaman dibuka, dalam kedua-dua susunan
    await p.click('#tapis'); assert(await p.isVisible('#menu-tapis')); assert.equal(await p.getAttribute('#tapis', 'aria-expanded'), 'true');
    for (const susun of ['lama', '']) {
      await p.selectOption('#susun', susun); const lihat = [];
      for (;;) { assert(await n() <= 10); lihat.push(...await p.$$eval('#senarai-spi a', a => a.map(x => x.hash.slice(1)))); if (await p.isDisabled('#seterus')) break; await p.click('#seterus'); }
      const urut = [...data].sort((a, b) => b.tahun - a.tahun || b.bil - a.bil).map(s => s.id); assert.deepEqual(lihat, susun === 'lama' ? urut.reverse() : urut);
      await p.click('#sebelum'); assert.equal(await n(), 10);
    }
    await p.selectOption('#susun', 'lama'); assert.equal(await p.textContent('#tapis'), 'Tapis (1)'); await p.selectOption('#susun', ''); assert(await p.isDisabled('#sebelum'), 'susunan baharu kembali ke halaman 1');
    // Sejarah carian
    await p.fill('#cari', 'rotan'); await p.press('#cari', 'Enter'); await p.fill('#cari', '<img src=x>'); await p.press('#cari', 'Enter'); await p.fill('#cari', '');
    assert.deepEqual(await p.$$eval('#sejarah [data-q]', b => b.map(x => x.textContent)), ['<img src=x>', 'rotan']);
    await p.click('#sejarah [data-q=rotan]'); assert.equal(await p.inputValue('#cari'), 'rotan'); assert(await p.isHidden('#sejarah'));
    await p.click('#kosong'); assert(await p.isHidden('#kosong')); await p.click('#cari'); await p.click('.padam'); await p.click('#cari'); assert(await p.isHidden('#sejarah'));
    await p.evaluate(() => scrollTo(0, 0));
    if (gambar) await p.screenshot({path:`${gambar}/${nama}-senarai.png`});
    await p.fill('#cari', '7/2026'); assert.equal(await n(), 1);
    await p.fill('#cari', 'kalkulator'); assert(await n() > 0); assert(await p.locator('mark').count() > 0);
    await p.fill('#cari', '<b>x'); assert.equal(await n(), 0);
    await p.click('#kosong'); assert.equal(await jumpa(), data.length);
    await p.selectOption('#tahun', '2025'); assert.equal(await jumpa(), data.filter(s => s.tahun === 2025).length); assert.equal(await n(), had(await jumpa()));
    assert.equal(+await p.textContent('#topik .semua span'), await jumpa()); await p.click('#kosong'); assert.equal(await p.inputValue('#tahun'), ''); await p.click('#topik button[data-t="Kurikulum"]'); assert.equal(+await p.textContent('#topik [data-t="Kurikulum"] span'), await jumpa()); assert.equal(+await p.textContent('#topik .semua span'), data.length); await p.click('#topik .semua'); assert.equal(await jumpa(), data.length); await p.click('#topik button[data-t="Kurikulum"]'); assert.equal(await jumpa(), data.filter(s => s.topik.includes('Kurikulum')).length); assert.equal(await n(), had(await jumpa()));
    await p.click('#kosong');
    await p.check('#sorok'); assert.equal(await jumpa(), data.filter(s => !(s.dibatalkan || []).length).length); assert.equal(await n(), had(await jumpa())); await p.click('#kosong');
    // Timbunan tahun: satu jalur bagi setiap SPI, tekan untuk menapis, tekan lagi untuk batal
    assert.equal(await p.locator('#rak i').count(), data.length); assert.equal(await p.locator('#rak i.malap').count(), 0);
    if (w > 1100) for (const lebar of [1366, 1920, w]) { // semua tahun mesti muat tanpa perlu ditatal
      await p.setViewportSize({width:lebar, height:h});
      assert(await p.evaluate(() => { const r = document.querySelector('#rak'), k = r.getBoundingClientRect(); r.scrollLeft = 0; return r.lastElementChild.getBoundingClientRect().right <= k.right + 1; }), `tahun terpotong pada ${lebar}`);
    }
    await p.click('#rak [data-t="2023"]'); assert.equal(await p.inputValue('#tahun'), '2023'); assert.equal(await jumpa(), data.filter(s => s.tahun === 2023).length);
    await p.click('#rak [data-t="2023"]'); assert.equal(await jumpa(), data.length);
    await p.fill('#cari', 'kalkulator'); assert.equal(await p.locator('#rak i:not(.malap)').count(), await jumpa()); await p.click('#kosong');
    // Tapisan dari tengah senarai kembali ke hasil pertama (bar melekat pada skrin lebar)
    if (w > 640) {
      await p.locator('#senarai-spi li').last().scrollIntoViewIfNeeded(); await p.click('#topik button[data-t="Kurikulum"]');
      const [atas, bar] = await p.evaluate(() => [document.querySelector('#bilangan').getBoundingClientRect().top, document.querySelector('.cari-jalur').getBoundingClientRect().bottom]);
      assert(atas >= bar - 1 && atas < bar + 80, `hasil pertama tidak kelihatan: ${atas} ${bar}`); await p.click('#kosong');
      // Anak panah topik kekal selepas saiz tetingkap berubah di halaman butiran
      const saiz = p.viewportSize(); assert(await p.isVisible('#topik-kanan'));
      await p.evaluate(h => { location.hash = h; }, data[0].id); await p.waitForSelector('#paparan-butiran h2');
      await p.setViewportSize({...saiz, width:saiz.width - 60}); await p.waitForTimeout(100);
      await p.evaluate(() => { location.hash = 'senarai'; }); await p.waitForSelector('#senarai-spi li a'); assert(await p.isVisible('#topik-kanan'), 'anak panah topik');
      await p.setViewportSize(saiz);
    } else {
      const saiz = p.viewportSize(); await p.selectOption('#tahun', '2023');
      for (const lebar of [320, 360]) {
        await p.setViewportSize({...saiz, width:lebar}); await muat(`senarai ${lebar}`);
        assert(await p.evaluate(() => document.querySelector('#cari').clientWidth) >= 100, `medan carian sempit pada ${lebar}`);
      }
      await p.setViewportSize(saiz); await p.click('#kosong');
    }
    // Buka setiap SPI melalui alamat; klik sebenar untuk lima yang pertama
    for (const [i, s] of data.entries()) {
      if (i < 5) await p.click(`#senarai-spi a[href="#${s.id}"]`); else await p.evaluate(h => { location.hash = h; }, s.id);
      await p.waitForFunction(b => document.title.startsWith(`SPI ${b} `), `${s.bil}/${s.tahun}`); await p.waitForSelector('#paparan-butiran:not([hidden])');
      assert.equal(await p.textContent('#paparan-butiran h2 >> nth=0'), s.tajuk); await muat(s.id);
      assert.equal(await p.locator('.pdf a').count(), s.pdf.length + 1);
      if (gambar && ['spi-7-2026','spi-2-2026'].includes(s.id)) await p.screenshot({path:`${gambar}/${nama}-${s.id}.png`, fullPage:s.id === 'spi-7-2026'});
      if (i < 5) { await p.click('.balik'); await p.waitForSelector('#paparan-senarai:not([hidden])'); }
    }
    await p.evaluate(() => { location.hash = 'senarai'; }); await p.waitForSelector('#paparan-senarai:not([hidden])');
    assert(await p.evaluate(() => [...document.querySelectorAll('button:not([hidden]),input:not([type=checkbox]),.kotak,select')].every(e => !e.offsetParent || e.offsetHeight >= 44)), 'sasaran sentuh kecil');
    assert.deepEqual(ralat, []); await p.close(); console.log('LULUS', nama);
  }
  await br.close(); pel.close();
})().catch(e => { console.error('GAGAL', e.message); process.exit(1); });
