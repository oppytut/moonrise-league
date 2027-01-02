# Moonrise League

**Susun lima pemain. Kejar enam belas purnama.**

Moonrise League adalah game web tentang satu musim esports. Putar roda, pilih lima pemain inti, satu cadangan, dan satu pelatih, lalu antar timmu melewati liga, playoff, dan Kejuaraan Purnama. Setiap menang seri di liga menyalakan satu bulan.

- **Tiga mode:** Normal (rating tersembunyi sampai draft selesai), Sulit (rating terlihat, budget 40), dan Latihan (pilih siapa saja, hasil tidak dicatat).
- **Siaran pertandingan** dengan peta, komentar, kecepatan 1x, 2x, dan 4x, serta tombol lewati.
- **Tanpa akun dan tanpa server.** Musimmu tersimpan di browser dan bisa dilanjutkan dalam 7 hari.
- **Semua pemain, pelatih, dan klub di data contoh adalah rekaan.**

Moonrise League adalah proyek komunitas, tidak berafiliasi dengan Moonton, MPL, atau EVOS.

## Main di browser

Buka [https://oppytut.github.io/moonrise-league/](https://oppytut.github.io/moonrise-league/) di HP atau komputer. Tanpa akun, tanpa pasang apa pun.

## Menjalankan di komputermu

Kamu butuh [Node.js](https://nodejs.org) 24 dan [pnpm](https://pnpm.io/installation) 11.

```sh
git clone https://github.com/oppytut/moonrise-league.git
cd moonrise-league
```

Lalu tiga perintah:

```sh
pnpm install
pnpm test
pnpm dev
```

`pnpm dev` menampilkan alamat lokal, biasanya http://localhost:5173. Buka alamat itu di browser.

## Mengubah tim dan pemain

Semua tim, pemain, dan pelatih ada di satu file: [`packages/data/catalogs/sample.json`](packages/data/catalogs/sample.json). Kamu tidak perlu mengubah kode.

1. Ubah nama, rating, role, atau tim di file itu.
2. Periksa hasilnya:

   ```sh
   pnpm --filter @moonrise/data validate catalogs/sample.json
   ```

   Kalau ada yang salah, kamu mendapat nama file, nomor baris, dan aturan yang dilanggar.
3. Muat ulang halaman game.

Musim yang sedang berjalan tidak bisa dilanjutkan setelah datanya berubah, karena hasilnya akan berbeda. Game akan memberi tahu, dan tim lamamu bisa dipakai di Latihan selama semua pemainnya masih ada.

Arti tiap kolom dan aturan untuk data asli ada di [`packages/data/catalogs/README.md`](packages/data/catalogs/README.md).

## Isi repositori

| Folder            | Isi                                                                                 |
| ----------------- | ----------------------------------------------------------------------------------- |
| `packages/engine` | Aturan main dan simulasi. Seed dan pilihan yang sama selalu memberi musim yang sama |
| `packages/data`   | Data tim dan pemain beserta pemeriksanya                                            |
| `apps/web`        | Tampilan game, dibuat dengan React                                                  |
| `e2e`             | Uji di browser                                                                      |

## Ikut mengembangkan

Semua orang boleh ikut. Baca [`CONTRIBUTING.md`](CONTRIBUTING.md) dulu, terutama aturan folder `packages/engine`.

## Lisensi

| Bagian                               | Lisensi                                                                                         |
| ------------------------------------ | ----------------------------------------------------------------------------------------------- |
| Kode                                 | [AGPL-3.0-or-later](LICENSE), dengan [izin tambahan untuk toko aplikasi](LICENSE-EXCEPTIONS.md) |
| `packages/data/catalogs/sample.json` | [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/)                                   |
| Komponen pihak ketiga                | Lihat [`NOTICE.md`](NOTICE.md)                                                                  |

Singkatnya: kamu bebas memakai, mengubah, dan membagikan game ini. Kalau versi ubahanmu bisa dipakai orang lain, termasuk lewat internet, kode sumbernya harus tersedia untuk mereka dengan lisensi yang sama.

---

## English

Moonrise League is an open-source browser game about one esports season: spin the wheel, draft five players, a reserve and a coach, and take them through the league, the playoffs and an international event. The interface is in Indonesian. Every player, coach and club in the sample data is invented. This is a community project, not affiliated with Moonton, MPL or EVOS.

Play at [https://oppytut.github.io/moonrise-league/](https://oppytut.github.io/moonrise-league/) in your browser.

With Node.js 24 and pnpm 11, run `pnpm install`, `pnpm test` and `pnpm dev`. To change teams or players, edit `packages/data/catalogs/sample.json` and check it with `pnpm --filter @moonrise/data validate catalogs/sample.json`.

The code is AGPL-3.0-or-later with an additional permission for app stores (`LICENSE-EXCEPTIONS.md`); the sample data is CC0-1.0. Issues and pull requests in English are welcome.
