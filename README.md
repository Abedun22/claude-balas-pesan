# Balas pesan Claude (ala WhatsApp)

Fitur "Balas" untuk pesan Claude **dan pesan Anda sendiri** (untuk meralat atau menindaklanjutinya): tekan **↩ Balas** pada bubble Claude, muncul kartu **Membalas Claude** di atas kotak input, ketik balasan, kirim. Tidak perlu menyalin ulang pesan yang dibalas.

Isi repositori ini:

| Bagian | Untuk | Folder |
| --- | --- | --- |
| Mod Claude Code | Semua sesi Claude Code: terminal, tab Code di aplikasi desktop, sesi cloud | `plugins/balas-pesan` |
| Userscript | Chat biasa di claude.ai, lewat browser desktop | `userscript/claude-balas.user.js` |

## 1. Mod Claude Code

Pasang sekali dari terminal Claude Code:

```
/plugin install balas-pesan --marketplace Abedun22/claude-balas-pesan
```

Jawab `y` untuk menambahkan marketplace, lalu pilih scope **user** supaya aktif di semua sesi. Dari shell: `claude plugin install balas-pesan --marketplace Abedun22/claude-balas-pesan`. Di aplikasi desktop: klik **+** di samping kotak input → Plugins → Add marketplace `Abedun22/claude-balas-pesan` → Add plugin.

Cara pakai:

- Arahkan kursor ke bubble Claude atau bubble Anda sendiri lalu tekan **↩ Balas** (di ponsel tombolnya selalu tampil), atau klik kanan bubble.
- Kartu **Membalas Claude** (atau **Membalas Anda**) muncul di atas kotak input; **✕** membatalkan.
- Kirim balasan seperti biasa. Pesan yang dibalas ikut terkirim ke Claude secara tersembunyi, dan bubble Anda diberi kartu kutipan.
- Tanpa mouse: `/balas` (pesan terakhir), `/balas 3` (ke-3 dari akhir), `/balas kata` (pesan terakhir yang memuat kata itu), `/balas saya` / `/balas saya 2` (pesan Anda sendiri), `/balas batal` (membatalkan).

## 2. Userscript untuk claude.ai

1. Pasang ekstensi [Tampermonkey](https://www.tampermonkey.net/) (atau Violentmonkey) di browser desktop.
2. Buka `userscript/claude-balas.user.js` di repositori ini, klik **Raw**, lalu setujui pemasangan. Atau buat skrip baru di Tampermonkey dan tempel isi file itu.
3. Muat ulang claude.ai.

Begitu skrip berjalan, di pojok kanan bawah muncul tanda biru kecil **↩ Balas aktif · N pesan** (klik untuk menyembunyikan). Kalau tanda itu tidak muncul, skripnya tidak berjalan: di Chrome/Edge, buka detail ekstensi Tampermonkey dan nyalakan **Allow User Scripts** (atau mode pengembang di halaman ekstensi), lalu muat ulang claude.ai.

Cara pakai: arahkan kursor ke jawaban Claude → **↩ Balas** → kartu muncul di atas kotak input → ketik → Enter. Saat dikirim, kutipan (`> …`) otomatis ditaruh di awal pesan Anda. Esc atau **✕** membatalkan.

Batasnya: hanya di browser desktop (bukan aplikasi ponsel/desktop); kutipan terlihat sebagai teks `>` di pesan Anda; dan karena bergantung pada struktur halaman claude.ai, skrip bisa berhenti bekerja kalau halamannya berubah. Selektor yang dipakai ada di bagian `SEL` di awal skrip.
