# Rujukan SPI guru

Dashboard rujukan tidak rasmi bagi Surat Pekeliling Ikhtisas (SPI). Ringkasan ialah rujukan sahaja; PDF asal Kementerian Pendidikan kekal muktamad.

Laman: https://cikguizzat.github.io/dashboard-spi/

- `data/spi.json`: satu rekod bagi setiap SPI. `status`: `penuh`, `separa` atau `belum` (belum dapat dibaca).
- `node ujian/semak.js`: semak data dan paparan telefon serta desktop (perlu Playwright).
- `python3 -I ujian/semak_portal.py`: banding senarai dengan portal KPM dan pilih tiga SPI untuk disemak semula hari itu.
- `js/pelawat.js`: kiraan pelawat dan perkataan carian. Tidak aktif selagi `PENGIRA` kosong. Skrip pelayannya ialah `pelayan/Code.gs` (Google Apps Script).
- Buka secara setempat: `python3 -m http.server`, kemudian http://localhost:8000
