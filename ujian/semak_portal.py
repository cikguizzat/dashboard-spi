#!/usr/bin/env python3
"""Banding senarai SPI di portal KPM dengan data/spi.json (baca sahaja, satu permintaan).
Jalankan: python3 -I ujian/semak_portal.py
Kod keluar: 0 tiada perubahan, 1 ada SPI baharu atau hilang, 2 portal tidak dapat dibaca."""
import datetime, html, json, pathlib, re, subprocess, sys

SENARAI = 'https://www.moe.gov.my/pekeliling'
data = json.loads((pathlib.Path(__file__).resolve().parent.parent / 'data/spi.json').read_text(encoding='utf8'))
ada = {(s['bil'], s['tahun']): s for s in data}

# Tiga rekod sehari untuk dibandingkan semula dengan PDF, supaya semua rekod disemak secara bergilir
baca = sorted((s for s in data if s['status'] == 'penuh' and s['pdf']), key=lambda s: (-s['tahun'], -s['bil']))
mula = datetime.date.today().toordinal() * 3
print('Semak hari ini:')
for i in range(3):
    s = baca[(mula + i) % len(baca)]
    print(f"  {s['id']} | {s['pdf'][0]['url']}")

r = subprocess.run(['curl', '-sSL', '-m', '60', SENARAI], capture_output=True)
teks = r.stdout.decode('utf8', 'replace')
portal = {}
for baris in re.findall(r'<tr.*?</tr>', teks, re.S):
    t = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', baris))).strip()
    m = re.search(r'Bil(?:angan)?\.?\s*(\d+)\s*(?:/|Tahun)?\s*(\d{4})', t, re.I)
    if m and re.search(r'ikhtisas|\bSPI\b', t, re.I):
        portal.setdefault((int(m[1]), int(m[2])), (t, re.findall(r'href="([^"]+)"', baris)))
if len(portal) < 100:
    sys.exit(print(f'PORTAL GAGAL: hanya {len(portal)} SPI dibaca ({len(teks)} aksara). {r.stderr.decode().strip()}') or 2)
baharu = [k for k in portal if k not in ada]
hilang = [k for k in ada if k not in portal]
print(f'Portal: {len(portal)} SPI. Dashboard: {len(data)} SPI.')
for k in baharu: print('BAHARU', *portal[k])
for k in hilang: print('TIADA DI PORTAL', ada[k]['id'])
sys.exit(1 if baharu or hilang else 0)
