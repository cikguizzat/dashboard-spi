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
  // Salinan di luar portal KPM mesti dilabel "salinan" dan dijelaskan dalam nota
  for (const p of s.pdf) assert(p.url.startsWith('https://www.moe.gov.my/') || (/^https:\/\/(drive\.google\.com|www\.cikgushare\.my)\//.test(p.url) && /^salinan/.test(p.nama) && /salinan|gambar/.test(s.nota)), p.url);
  if (s.status === 'penuh') assert((s.tarikh || s.nota) && s.ringkasan && s.kuatkuasa && s.isi.length && s.guru.length && s.sekolah.length && (s.pdf.length || /PDF/.test(s.nota)), s.id);
  else assert(s.nota, s.id + ' perlu nota');
  assert(!s.tarikh || /^\d{4}-\d\d-\d\d$/.test(s.tarikh) && Math.abs(+s.tarikh.slice(0, 4) - s.tahun) <= 1, s.id + ' tarikh');
  for (const k of [...s.kaitan, ...(s.dibatalkan || [])]) assert(data.some(x => x.id === k), k);
  for (const j of s.jadual || []) for (const b of j.baris) assert.equal(b.length, j.lajur.length, `${s.id} ${j.tajuk}`);
}
// SPI yang ada dalam senarai dan disebut dibatalkan mesti bertanda
for (const [lama, baharu] of [['spi-5-2002','spi-9-2023'], ['spi-1-2000','spi-3-2022'], ['spi-6-1992','spi-3-2018'], ['spi-11-2007','spi-5-2017']]) assert(data.find(s => s.id === lama).dibatalkan?.includes(baharu), lama + ' perlu tanda dibatalkan');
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
    assert.equal(await p.evaluate(() => { document.documentElement.dataset.theme = matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light'; return getComputedStyle(document.body).backgroundColor; }), 'rgb(253, 252, 255)', 'tema mesti kekal cerah');
    const n = () => p.locator('#senarai-spi li a').count();
    const muat = async m => assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${nama} ${m}: terlebih lebar`);
    assert.equal(await n(), data.length); await muat('senarai');
    if (gambar) await p.screenshot({path:`${gambar}/${nama}-senarai.png`});
    await p.fill('#cari', '7/2026'); assert.equal(await n(), 1);
    await p.fill('#cari', 'kalkulator'); assert(await n() > 0); assert(await p.locator('mark').count() > 0);
    await p.fill('#cari', '<b>x'); assert.equal(await n(), 0);
    await p.click('#kosong'); assert.equal(await n(), data.length);
    await p.selectOption('#tahun', '2025'); assert.equal(await n(), data.filter(s => s.tahun === 2025).length);
    await p.click('#kosong'); await p.click('#topik button[data-t="Kurikulum"]'); assert.equal(await n(), data.filter(s => s.topik.includes('Kurikulum')).length);
    await p.click('#kosong');
    await p.check('#sorok'); assert.equal(await n(), data.filter(s => !(s.dibatalkan || []).length).length); await p.click('#kosong');
    // Buka setiap SPI melalui alamat; klik sebenar untuk lima yang pertama
    for (const [i, s] of data.entries()) {
      if (i < 5) await p.click(`#senarai-spi a[href="#${s.id}"]`); else await p.evaluate(h => { location.hash = h; }, s.id);
      await p.waitForFunction(b => document.title.startsWith(`SPI ${b} `), `${s.bil}/${s.tahun}`); await p.waitForSelector('#paparan-butiran:not([hidden])');
      assert.equal(await p.textContent('#paparan-butiran h1'), s.tajuk); await muat(s.id);
      assert.equal(await p.locator('.pdf a').count(), s.pdf.length + 1);
      if (gambar && ['spi-7-2026','spi-2-2026'].includes(s.id)) await p.screenshot({path:`${gambar}/${nama}-${s.id}.png`, fullPage:s.id === 'spi-7-2026'});
      if (i < 5) { await p.click('.balik'); await p.waitForSelector('#paparan-senarai:not([hidden])'); }
    }
    await p.evaluate(() => { location.hash = 'senarai'; }); await p.waitForSelector('#paparan-senarai:not([hidden])');
    assert(await p.evaluate(() => [...document.querySelectorAll('button:not([hidden]),input:not([type=checkbox]),.kotak,select')].every(e => e.offsetHeight >= 44)), 'sasaran sentuh kecil');
    assert.deepEqual(ralat, []); await p.close(); console.log('LULUS', nama);
  }
  await br.close(); pel.close();
})().catch(e => { console.error('GAGAL', e.message); process.exit(1); });
