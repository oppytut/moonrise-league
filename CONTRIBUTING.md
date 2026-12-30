# Ikut mengembangkan Moonrise League

Terima kasih sudah mau membantu. Perbaikan kecil, seperti salah ketik atau nama pemain rekaan yang lebih lucu, sama berharganya dengan fitur baru. Untuk perubahan besar, buka issue dulu supaya kita sepakat arahnya sebelum kamu menulis kode.

## Sebelum mengirim perubahan

```sh
pnpm install
pnpm check
pnpm test
pnpm build
```

| Perintah            | Yang diperiksa                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------- |
| `pnpm check`        | Format, lint, dan tipe. `pnpm exec biome check --write .` merapikan sebagian besar otomatis |
| `pnpm test`         | Uji unit                                                                                    |
| `pnpm build`        | Versi produksi bisa dibuat                                                                  |
| `pnpm e2e`          | Uji di browser, sekitar 5 sampai 10 menit                                                   |
| `pnpm test:balance` | Keseimbangan game, dengan 12.000 musim. Jalankan kalau kamu mengubah aturan main            |

GitHub menjalankan semuanya kecuali `pnpm test:balance` pada setiap pull request, jadi `pnpm e2e` di komputermu tidak wajib.

### Menjalankan uji browser

`pnpm e2e` memakai Google Chrome yang terpasang, ditambah Firefox dan WebKit untuk satu uji. Pasang keduanya sekali:

```sh
pnpm exec playwright install firefox webkit
```

Di Linux, tambahkan `--with-deps` kalau browsernya tidak mau terbuka karena ada pustaka sistem yang kurang.

Untuk menjalankan satu berkas di ukuran layar HP saja:

```sh
pnpm e2e e2e/home.spec.ts --project=phone
```

Tanpa Google Chrome, pasang Chromium milik Playwright, lalu beri tahu lewat `E2E_CHANNEL`:

```sh
pnpm exec playwright install --only-shell chromium
E2E_CHANNEL=chromium-headless-shell pnpm e2e --project=phone
```

Di PowerShell, tulis `$env:E2E_CHANNEL = "chromium-headless-shell"` di baris sendiri sebelum `pnpm e2e`.

## Aturan folder `packages/engine`

Musim yang tersimpan hanya berisi seed dan daftar pilihan pemain. Hasilnya dihitung ulang setiap kali dibuka, jadi perhitungannya harus sama persis di setiap browser.

- Pakai bilangan bulat. Dari `Math`, hanya `imul`, `floor`, `trunc`, `min`, `max`, dan `abs` yang boleh dipakai.
- Jangan pakai `Date`, `Intl`, `localeCompare`, `**`, atau `Math.random`. Semua undian lewat `stream(seed, ...)` di `random.ts`, dan tiap topik punya jalurnya sendiri.
- Jangan menaruh teks tampilan di sini. Engine hanya mengembalikan id dan angka.
- Jangan mengubah state yang diterima. Aksi yang tidak sah melempar `EngineError`.

`packages/engine/test/purity.test.ts` menjaga dua aturan pertama.

### Kalau hasil musim berubah

Enam musim contoh di `packages/engine/test/golden` mencatat hasil yang diharapkan. Kalau uji itu gagal, berarti perubahanmu mengubah hasil musim, dan musim pemain yang sedang berjalan tidak bisa dilanjutkan lagi. Kalau memang disengaja:

1. Naikkan `ENGINE_VERSION` di `packages/engine/src/types.ts`.
2. Tulis ulang musim contoh, jangan diedit dengan tangan:

   ```sh
   UPDATE_GOLDEN=1 pnpm test packages/engine/test/golden.test.ts
   ```

   Di PowerShell: `$env:UPDATE_GOLDEN = "1"`, jalankan `pnpm test packages/engine/test/golden.test.ts`, lalu `Remove-Item Env:UPDATE_GOLDEN`.
3. Jalankan `pnpm test:balance`. Jangan melonggarkan batasnya supaya lulus.
4. Jelaskan alasannya di pesan commit yang sama.

## Aturan tampilan

- Aturan main tidak dihitung di `apps/web`. Tanyakan ke `legal()` dan fungsi engine lainnya.
- Semua teks ada di `apps/web/src/copy/id`, berbahasa Indonesia, dengan sapaan "kamu".
- Tampilan harus bisa dipakai di layar 360x640, dengan keyboard saja, dan dengan teks diperbesar 200%. Tombol minimal 44px.
- Warna hanya membedakan tim pemain, lawan, dan naik atau turun. Role dibedakan lewat ikon dan tulisan.
- Tulis kode bertipe penuh, tanpa `any`, `@ts-ignore`, atau `@ts-expect-error`.

## Data dan aset

- Nama di `sample.json` harus rekaan.
- Data pemain asli punya aturan khusus. Baca bagian "Real data: the gate" di [`packages/data/catalogs/README.md`](packages/data/catalogs/README.md) sebelum menambahkannya.
- Jangan memasukkan kode, logo, gambar, atau kalimat dari game atau liga lain.

## Lisensi kontribusi

Kontribusimu masuk dengan lisensi yang sama dengan bagian yang kamu ubah:

- **Kode dan dokumen:** AGPL-3.0-or-later, termasuk izin tambahan untuk toko aplikasi di [`LICENSE-EXCEPTIONS.md`](LICENSE-EXCEPTIONS.md).
- **`sample.json`:** CC0-1.0.

Hak cipta tetap milikmu. Kirim hanya karya yang memang berhak kamu bagikan. Kalau menambah dependensi, pastikan lisensinya cocok dengan AGPL dan tambahkan teksnya ke [`NOTICE.md`](NOTICE.md).

## Membuat versimu sendiri

Ubah `SOURCE_URL` di `apps/web/src/brand.ts` ke alamat kode sumbermu. Tautan itu tampil di halaman "Tentang", dan lewat situlah pemainmu mendapat kode dari versi yang mereka mainkan, seperti yang diminta AGPL.

---

## English summary

- Run `pnpm check`, `pnpm test` and `pnpm build` before you open a pull request. GitHub also runs the browser tests.
- `packages/engine` must give the same result in every browser: integers only, no clock, no `Math.random`, no display text. Every random draw goes through `stream(seed, ...)`.
- If a golden test fails, your change alters the result of seasons. If that is intended, raise `ENGINE_VERSION`, rewrite the runs with `UPDATE_GOLDEN=1 pnpm test packages/engine/test/golden.test.ts`, run `pnpm test:balance`, and say why in the commit.
- Interface text is Indonesian and lives in `apps/web/src/copy/id`. The web app asks the engine and never computes a rule.
- Names in the sample data are invented. Read `packages/data/catalogs/README.md` before you add real data, and never add code, logos, art or text from other games or leagues.
- Inbound = outbound: code and documents come in under AGPL-3.0-or-later including `LICENSE-EXCEPTIONS.md`, and `sample.json` under CC0-1.0. You keep your copyright.
- A fork that is offered to others must point `SOURCE_URL` in `apps/web/src/brand.ts` to its own source.
