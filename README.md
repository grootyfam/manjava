# Keuangan Barbershop – deploy ke Vercel

Struktur:
- `index.html` : aplikasi (tampilan)
- `api/db.js`  : server kecil (serverless function) untuk menyimpan data bersama
- Data disimpan di Upstash Redis; akses dilindungi PIN.

## Langkah
1. Upload folder ini ke repo GitHub baru (atau pakai `vercel` CLI).
2. Di vercel.com: Add New → Project → pilih repo → Deploy (tanpa pengaturan tambahan).
3. Di project tsb: tab **Storage** → buat / hubungkan **Upstash Redis** (Marketplace, ada paket gratis).
   Variabel `KV_REST_API_URL` dan `KV_REST_API_TOKEN` terisi otomatis.
4. Tab **Settings → Environment Variables**: tambah `APP_PIN` = PIN pilihan Anda (disarankan 6+ karakter).
5. Tab **Deployments** → Redeploy (agar variabel terbaca).
6. Buka URL Vercel, masukkan PIN. Data lama di browser yang sama otomatis diunggah saat pertama kali terhubung.
