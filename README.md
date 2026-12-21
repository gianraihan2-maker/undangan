# Family Gathering 2026 | CV Kunikita Persada

[Undangan](https://kunikita-family-picnic-2027.workspace-ra-7235.chatgpt.site/) · [Susunan acara](https://kunikita-family-picnic-2027.workspace-ra-7235.chatgpt.site/#acara) · [Google Maps](https://maps.app.goo.gl/H9tyLdZkAPDDnRb3A)

Jumat, 25 Desember 2026 pukul 08.00 WIB di Graha Patriot (Gedung Bela Negara), Garut. Dress code Earth Tone. Creative Stage Team Akhwat pukul 10.25, lalu Team Ikhwan pukul 13.05.

## Buka di HP atau laptop

Buka `public/index.html` setelah ZIP diekstrak. Untuk hosting statis, salin seluruh isi `public/` beserta folder `assets/`. Peta dan formulir memerlukan internet. Tombol **Buka Undangan** menampilkan amplop. Kedua tombol **Konfirmasi Kehadiran** membuka [Google Form panitia](https://docs.google.com/forms/d/e/1FAIpQLSdGLnxeF471_dUJXOjxfdmPb85O4nb5g-AdArZaEPjely_IJQ/viewform) di tab baru. Jawaban tersimpan di Google Forms. Untuk mengecek akses tamu, buka tautan formulir di jendela privat tanpa mengirim jawaban.

Sampul memadukan ilustrasi Mekah dengan model 3D jemaah yang berjalan mengelilingi Ka’bah. Animasi berjalan otomatis. Saat amplop terbuka, halaman tersembunyi, atau sampul di luar layar, animasi berhenti sementara. Mode kurangi gerakan memulai sampul dalam keadaan diam.

Lagu diputar otomatis dan berulang tanpa tombol musik atau jeda. Jika browser membatasi autoplay, ketukan pertama di halaman, termasuk pada **Buka Undangan**, akan mencoba memutar lagu. Kontrol volume perangkat tetap berfungsi. Lagu yang diberikan panitia sudah disertakan di ZIP. Perhatikan izin penggunaan aset sebelum membagikan repositori secara publik.

## Berkas yang bisa diubah

- `public/index.html` memuat sambutan, amplop, tanggal, 11 sesi acara, lokasi dan tautan Google Form. Saat mengganti Google Form, ubah kedua tautan di HTML dan perbarui pengujian.
- `public/style.css` mengatur tampilan HP dan desktop.
- `public/assets/musik-undangan.m4a` berisi rekaman AAC asli dari panitia. Berkas `public/assets/musik-undangan.mp3` adalah salinan MP3 untuk perangkat yang tidak mendukung M4A. Jika mengganti lagu, perbarui kedua file.
- `public/script.js` mengatur navigasi, amplop, musik, peta, salin tautan dan hitung mundur WIB.
- `public/assets/jemaah.js` mengatur bentuk, gerak dan proyeksi jemaah di latar berukuran 1672 × 941 piksel.
- `public/assets/tawaf.js` merender WebGL 2 dan memilih mode ringan saat diperlukan. Jika model diubah, jalankan `node tools/render-jemaah.mjs` untuk memperbarui `langkah.webp`. Langkah ini memakai FFmpeg dengan libwebp. Hasilnya sudah ada di ZIP.
- `kubernetes/` memuat manifest dan skrip pemasangan. Nginx hanya menyajikan isi `public/`. Website statis ini tidak memerlukan file .env, database, atau PVC.

## Uji dengan Node.js 24

Jalankan dari dalam folder `website`. Tidak ada dependensi npm tambahan.

```sh
npm test
npm run build
npm run validate
npm start
```

Buka [server lokal](http://127.0.0.1:3000/). Untuk memeriksa skrip Kubernetes secara luring, jalankan `python3 tests/deploy.test.py` dengan PyYAML terpasang. Tes menggunakan simulasi perintah dan tidak menghubungi cluster.

## Simpan di GitHub

Untuk repositori **baru dan kosong**, buat repositori di GitHub dan gunakan URL yang diberikan GitHub ketika diminta. Untuk repositori yang sudah berisi kode, salin isi folder ini ke checkout yang sesuai lalu periksa perubahan sebelum commit.

```bash
git init -b main
git add .
git status --short
git commit -m "Undangan Family Gathering Kunikita 2026 dan animasi tawaf"
read -r -p 'URL repositori GitHub: ' REPO_URL
git remote add origin "$REPO_URL"
git push -u origin main
```

## Deploy di Kubernetes dengan Traefik

Aplikasi memakai Deployment, Service dan Ingress bernama `kunikita-invitation` di namespace `ciomy`. Service meneruskan permintaan port 80 ke Nginx di port 8080. Traefik menangani domain. Aplikasi ini terpisah dari `ciomy-live`.

Periksa konteks kubectl, kelas Ingress dan nama host yang sudah dipakai.

```bash
kubectl config current-context
kubectl get ingressclass traefik
kubectl get ingress -A
```

Gunakan Traefik yang sudah terpasang di K3s. Untuk cluster baru yang belum memiliki controller, tersedia `bash kubernetes/traefik/install.sh` dengan Helm dan `kubernetes/traefik/values.yaml`. Skrip opsional tersebut melewati instalasi jika kelas traefik sudah ada. Instalasi baru memantau namespace ciomy, memakai Service LoadBalancer, dan memerlukan dukungan load balancer di cluster. Untuk menetapkan versi chart, isi variabel TRAEFIK_CHART_VERSION sebelum menjalankan skrip.

### Tentukan subdomain

Arahkan DNS subdomain undangan ke alamat eksternal Traefik. Gunakan nama host tersendiri. Alamat `undangan.example.com` di manifest hanyalah contoh. Pada terminal yang sama, isi pengaturan berikut.

```bash
read -r -p 'Subdomain undangan tanpa https:// atau path: ' INVITATION_HOST
export INVITATION_HOST
read -r -p 'Nama Secret TLS di ciomy, kosongkan untuk HTTP: ' INVITATION_TLS
export INVITATION_TLS
```

Untuk HTTPS, sediakan Secret TLS di namespace ciomy yang sertifikatnya mencakup subdomain undangan. Skrip memakai entrypoint `websecure` jika nama Secret diisi dan `web` apabila kosong. Bila Traefik mengalihkan semua HTTP ke HTTPS, gunakan pengaturan HTTPS. Simpan kunci privat dan kredensial di luar repositori.

### Pilihan A untuk VPS satu node

Jalankan pada node tujuan dengan akses Docker, kubectl dan containerd melalui `k3s ctr` atau `ctr`. Skrip menggunakan Bash dan Python 3 standar.

```bash
bash kubernetes/deploy-local.sh
```

Skrip membangun image dengan tag unik, memeriksa konfigurasi Nginx, mengimpor image ke containerd, menerapkan manifest, lalu menunggu rollout. Untuk pembaruan, jalankan kembali skrip setelah memperbarui kode di VPS.

### Pilihan B dengan registry

Gunakan registry yang bisa diakses setiap node. Siapkan akses pull bila image privat. Masukkan alamat lengkap dengan tag unik seperti `ghcr.io/namaakun/kunikita-invitation:v1`.

```bash
read -r -p 'Image beserta tag: ' INVITATION_IMAGE
export INVITATION_IMAGE
docker build -t "$INVITATION_IMAGE" .
docker run --rm --read-only --tmpfs /tmp "$INVITATION_IMAGE" -t
docker push "$INVITATION_IMAGE"
bash kubernetes/apply.sh --render
```

Jika namespace belum ada, jalankan `kubectl apply -f kubernetes/00-namespace.yaml` sebelum pengujian server. Tinjau manifest dan terapkan setelah hasilnya sesuai.

```bash
bash kubernetes/apply.sh --dry-run=server
bash kubernetes/apply.sh
```

Untuk menjalankan kubectl sendiri, periksa dulu hasil render dan pastikan domain serta image sudah benar.

```bash
bash kubernetes/apply.sh --render > rendered.yaml
kubectl apply -f rendered.yaml
kubectl -n ciomy rollout status deployment/kunikita-invitation
```

### Cek hasil

```bash
kubectl -n ciomy get pods -l app.kubernetes.io/name=kunikita-invitation
kubectl -n ciomy get service/kunikita-invitation ingress/kunikita-invitation
scheme=http
if [ -n "$INVITATION_TLS" ]; then scheme=https; fi
curl --fail --silent --show-error "$scheme://$INVITATION_HOST/healthz"
```

Setelah domain aktif, buka undangan dari HP dan periksa amplop, musik otomatis, animasi tawaf, Google Form, serta lokasi.

## Catatan untuk pengelola

`worker/` dan `scripts/` menyediakan versi Worker dan server lokal. `drizzle/` mempertahankan skema lama. Skrip `scripts/rekap.mjs` hanya untuk arsip SQLite lama milik pengelola. Paket ini tidak berisi jawaban tamu. Docker hanya menyalin konten publik dan konfigurasi Nginx.
