# Deploy KDKMP Manager Dashboard ke Vercel

Panduan ini memakai Next.js App Router, Vercel Hobby, dan Supabase Free. Aplikasi Next.js berada di folder ini dan tidak menjalankan migration atau mengubah tabel Supabase.

## 1. Periksa database dan siapkan autentikasi

1. Pastikan project Supabase yang dipilih adalah project yang sama dengan aplikasi Laravel.
2. Migration Laravel yang dibaca memakai ID tabel aplikasi bertipe integer/bigint, bukan UUID. Tipe aplikasi ini mengikuti kolom yang ada; jangan membuat schema baru untuk Next.js.
3. Aplikasi Next.js memakai Supabase Auth untuk sesi. Untuk setiap akun yang sudah ada di `public.users`, buat atau undang user Supabase Auth dengan **email yang sama**, verifikasi emailnya, dan matikan registrasi publik.
4. Role dan tenant hanya dibaca dari `public.users` dan `public.kdkmp_memberships` di server. Metadata user dari browser tidak pernah menentukan role, `organization_id`, atau `kdkmp_id`.
5. Password hash Laravel di `public.users` bukan kredensial Supabase Auth dan tidak disalin ke browser. Tetapkan kata sandi melalui proses Supabase Auth yang tepercaya.

### Pemeriksaan keamanan database yang wajib sebelum go-live

Migration Laravel yang diperiksa tidak mengaktifkan Row Level Security (RLS) atau membuat policy Supabase untuk tabel aplikasi. Aplikasi Next.js menjalankan query data hanya di server dengan service-role key dan menerapkan pemeriksaan tenant per halaman serta per Server Action. Namun service-role key melewati RLS, dan anon key memang bersifat publik. Jika role `anon`/`authenticated` mendapat akses PostgREST tanpa policy yang sesuai, pengguna dapat mencoba akses langsung di luar aplikasi.

**Jangan deploy ke data nyata sebelum pemeriksaan RLS dan GRANT pada seluruh tabel `public` selesai.** Pengaktifan RLS/policy membutuhkan perubahan database dan tidak dilakukan oleh aplikasi ini; minta persetujuan terpisah sebelum menerapkannya. Jangan menaruh service-role key pada variabel `NEXT_PUBLIC_*`.

Untuk mengaktifkan menu E-Arsip Digital, tinjau lalu jalankan `docs/E_ARSIP_SUPABASE.sql` secara manual pada project Supabase yang benar. Script menambahkan `document_type` dan `document_number` ke tabel `public.documents`, memperluas `file_path` agar dapat menyimpan URL, dan membuat/menjaga bucket `kdkmp-documents` tetap privat. Tidak ada data/tabel yang dihapus. Dokumen lama tidak diberi jenis secara otomatis dan karena itu belum masuk daftar Surat Masuk atau Surat Keluar. Upload dibatasi 10 MB; unduhan file memakai signed URL 10 menit yang dibuat server setelah pemeriksaan tenant.

## 2. Push dan buat project Vercel

1. Push folder `kdkmp_manager_dashboard_nextjs` ke GitHub, atau import repository lalu atur **Root Directory** Vercel ke folder tersebut.
2. Framework preset: **Next.js**. Build command: `npm run build`; install command: `npm install`.
3. Tambahkan environment variables berikut di Vercel untuk environment yang digunakan:

   | Variable | Nilai |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL dari Supabase Settings → API |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable/anon key Supabase |
   | `SUPABASE_SERVICE_ROLE_KEY` | Secret server-side dari Supabase; jangan beri prefix `NEXT_PUBLIC_` |
   | `WHATSAPP_VERIFY_TOKEN` | Token acak buatan Anda untuk verifikasi callback |
   | `WHATSAPP_APP_SECRET` | App Secret dari Meta Developer |
   | `WHATSAPP_PHONE_NUMBER_ID` | Phone Number ID dari WhatsApp Cloud API |
   | `WHATSAPP_ACCESS_TOKEN` | Token akses Meta; simpan sebagai secret |
   | `WHATSAPP_SIMULATION_ENABLED` | `false` |

4. Deploy dan catat URL HTTPS Vercel, misalnya `https://nama-app.vercel.app`.
5. Endpoint health check adalah `https://nama-app.vercel.app/api/health` dan hanya mengembalikan `{ "status": "ok" }`.

## 3. Siapkan webhook WhatsApp Cloud API

1. Di Meta for Developers, buat Business App dan tambahkan produk WhatsApp.
2. Ambil App Secret dan Phone Number ID. Buat Verify Token acak yang tidak dipakai di tempat lain.
3. Isi `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_PHONE_NUMBER_ID`, dan `WHATSAPP_ACCESS_TOKEN` di Environment Variables Vercel.
4. Di WhatsApp → Configuration → Webhook, atur callback:

   `https://nama-app.vercel.app/api/webhooks/whatsapp`

5. Masukkan Verify Token yang sama dan klik **Verify and Save**. Subscribe field `messages`.
6. Route memeriksa `X-Hub-Signature-256` pada raw body menggunakan HMAC-SHA256. Tanpa App Secret, POST ditolak dengan status 503. Event status delivery/read dan event tanpa pesan teks dijawab 200 tanpa membuat pesan karantina.
7. Pesan teks disimpan sebagai pesan karantina dan dideduplikasi berdasarkan ID pesan Meta. Tidak ada tugas resmi yang dibuat oleh webhook.
8. Ada rate limit per alamat proxy pada setiap instance. Ini hanya best-effort pada serverless; atur pembatasan tambahan pada edge/WAF jika deployment memerlukan kuota global lintas instance.

Untuk tes lokal, isi `WHATSAPP_SIMULATION_ENABLED=true` hanya pada `.env.local` development, lalu kirim `POST http://localhost:3000/api/webhooks/whatsapp/simulate` dengan JSON `{"message":"Mohon isi formulir sebelum 22 Desember 2026 https://forms.gle/contoh"}`. Endpoint simulasi menolak request di production dan tidak mengirim pesan ke Meta.

## 4. Verifikasi pemilik nomor sebelum pemetaan

1. Buka **Inbox WhatsApp** menggunakan akun Super Admin atau Admin Wilayah yang sudah aktif.
2. Periksa nomor pengirim, isi pesan, URL, kandidat tugas, dan tenggat.
3. Aplikasi ini tidak mengirim OTP dan tidak dapat membuktikan kepemilikan nomor secara otomatis. Hubungi/validasi pengirim melalui kanal eksternal yang dipercaya terlebih dahulu.
4. Setelah verifikasi eksternal selesai, pilih KDKMP yang benar dan (opsional) manajer yang memang aktif pada unit tersebut, lalu centang pernyataan verifikasi.
5. Pemetaan yang sudah terverifikasi tidak dapat digandakan. Pesan tetap perlu dikonfirmasi secara manual sebelum dibuat menjadi tugas.

## 5. Pemeriksaan sebelum go-live

- [ ] RLS dan GRANT untuk tabel `public` telah diaudit; policy tenant telah disetujui dan diterapkan melalui prosedur database terpisah.
- [ ] `docs/E_ARSIP_SUPABASE.sql` telah ditinjau dan dijalankan jika menu E-Arsip Digital digunakan.
- [ ] Bucket `kdkmp-documents` berstatus privat; akses file melalui server dan signed URL saja.
- [ ] Email Supabase Auth sudah terverifikasi dan cocok dengan user aktif di `public.users`.
- [ ] `SUPABASE_SERVICE_ROLE_KEY` hanya tersedia di server Vercel dan tidak pernah dikirim ke browser.
- [ ] Tidak ada registrasi publik atau mekanisme yang menerima role dari input pengguna.
- [ ] `WHATSAPP_SIMULATION_ENABLED=false`.
- [ ] Secret Meta dan token akses sudah disimpan sebagai environment variable server-side.
- [ ] Verifikasi nomor pengirim dilakukan di luar aplikasi sebelum pemetaan.
- [ ] Uji akses Super Admin, Admin Wilayah, dan Manajer KDKMP dengan data tenant yang sesuai.
- [ ] Endpoint `/api/health` tidak memuat URL database, nama project, atau secret.

## 6. Catatan paket gratis

Vercel Hobby dan Supabase Free memiliki batas pemakaian dan ketentuan yang dapat berubah. Periksa kuota terbaru pada dashboard masing-masing. Untuk mengurangi risiko project Supabase dijeda karena tidak aktif, buka dashboard dan gunakan project secara berkala (misalnya minimal satu kali seminggu), sesuai kebijakan plan yang sedang berlaku.
