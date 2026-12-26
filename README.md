# KDKMP Manager Dashboard (Next.js)

Dashboard App Router yang menggunakan Supabase Auth dan schema aplikasi Laravel yang sudah ada. Folder Laravel tetap terpisah dan tidak diubah oleh project ini.

## Jalankan lokal

1. Salin `.env.example` menjadi `.env.local`.
2. Isi URL dan anon key Supabase serta service-role key server. Jangan commit `.env.local`.
3. Buat user di Supabase Auth dengan email yang cocok dan sudah diverifikasi pada `public.users`; akun yang tidak aktif atau tidak diprovisikan ditolak.
4. Jalankan:

   ```sh
   npm install
   npm run dev
   ```

5. Buka `http://localhost:3000`. Endpoint health check: `/api/health`.

Tidak ada registrasi publik atau seed database pada project ini. Sebelum memakai E-Arsip Digital, tinjau dan jalankan `docs/E_ARSIP_SUPABASE.sql` secara manual di project Supabase yang benar. Script itu menambah metadata jenis/nomor surat serta menyiapkan bucket privat tanpa menghapus data. Unggahan maksimum 10 MB; file disimpan privat dan dibuka memakai signed URL sementara. Service-role key hanya digunakan dari server.

Sebelum memakai menu Input Revenue & HPP, tinjau dan jalankan `docs/ACTUAL_REVENUE_HPP_SUPABASE.sql` secara manual di project Supabase yang benar. Menu tersebut menyimpan satu catatan Actual Revenue dan Actual HPP per unit per tanggal; penginputan ulang untuk tanggal/unit yang sama memperbarui catatan sebelumnya.

Menu Stock Opname menyediakan input, riwayat, dan master barang menggunakan data contoh pada sisi browser. Skema opsional tersedia di `docs/STOCK_OPNAME_SUPABASE.sql`; akses tabel dibatasi ke `service_role` sampai kebijakan tenant-scoped disiapkan.

Menu Pengeluaran menyimpan transaksi beserta bukti gambar pada bucket privat Supabase. Tinjau dan jalankan `docs/PENGELUARAN_SUPABASE.sql` secara manual; bukti menggunakan URL bertanda tangan setelah pemeriksaan akses KDKMP.

Menu Pemasukan Lainnya mencatat penerimaan non-operasional dan bukti transaksinya. Tinjau dan jalankan `docs/PEMASUKAN_LAINNYA_SUPABASE.sql` secara manual untuk menyiapkan tabel dan bucket privat.

Tinjau [panduan deploy dan keamanan](./docs/DEPLOY_VERCEL_FREE.md), terutama prasyarat RLS/GRANT sebelum menggunakan database produksi.

Menu E-Arsip Digital berisi Surat Masuk, Surat Keluar, dan Tambah Dokumen. Daftar surat dapat dicari dan difilter menurut rentang tanggal. File Excel, Word, PowerPoint, dan gambar raster dapat dibuka melalui signed URL privat atau diunduh; dokumen berupa tautan dibuka di sumbernya.

## Pemeriksaan

```sh
npm test
npx next typegen
npx tsc --noEmit
npm run lint
npm run build
```

Parser dan endpoint webhook selalu meminta tinjauan manusia; webhook tidak membuat tugas resmi secara otomatis.
# kdkmp-next
