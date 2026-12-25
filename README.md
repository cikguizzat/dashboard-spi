# Rujukan SPI guru

Dashboard rujukan tidak rasmi bagi Surat Pekeliling Ikhtisas (SPI). Ringkasan ialah rujukan sahaja; PDF asal Kementerian Pendidikan kekal muktamad.

- `data/spi.json`: satu rekod bagi setiap SPI. `status`: `penuh`, `separa` atau `belum` (belum dapat dibaca).
- `node ujian/semak.js`: semak data dan paparan telefon serta desktop (perlu Playwright).
- Buka secara setempat: `python3 -m http.server`, kemudian http://localhost:8000
