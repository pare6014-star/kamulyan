import fs from 'node:fs';
import path from 'node:path';

function imgDataUri(relPath) {
  const buf = fs.readFileSync(path.resolve(relPath));
  return `data:image/png;base64,${buf.toString('base64')}`;
}

const logo = imgDataUri('public/assets/aistudio/image_e66404f3.png');
const imgLogin = imgDataUri('.playwright-cli/pres-01-login.png');
const imgLapakMain = imgDataUri('.playwright-cli/pres-02-lapak-main.png');
const imgLapakPopup = imgDataUri('.playwright-cli/pres-03-lapak-popup.png');
const imgLapakCheckout = imgDataUri('.playwright-cli/pres-04-lapak-checkout.png');
const imgIkanMain = imgDataUri('.playwright-cli/pres-05-ikan-main.png');
const imgIkanPopup = imgDataUri('.playwright-cli/pres-06-ikan-popup.png');
const imgWarung = imgDataUri('.playwright-cli/pres-07-warung.png');
const imgProfit = imgDataUri('.playwright-cli/pres-08-profit.png');
const imgSettings = imgDataUri('.playwright-cli/pres-09-settings.png');

const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Presentasi Aplikasi Kasir Tirta Kamulyan</title>
  <style>
    @page {
      size: 1280px 720px;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif;
      color: #0F172A;
      background: #E2E8F0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .slide {
      width: 1280px;
      height: 720px;
      background: #FFFFFF;
      position: relative;
      overflow: hidden;
      page-break-after: always;
      display: flex;
      flex-direction: column;
      padding: 36px 52px 30px;
    }
    .slide:last-child {
      page-break-after: auto;
    }

    /* Subtle water wave accent */
    .wave-bg {
      position: absolute;
      right: -40px;
      bottom: -20px;
      width: 460px;
      height: 180px;
      opacity: 0.08;
      pointer-events: none;
    }

    /* Header Bar */
    .slide-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1.5px solid #E2E8F0;
      padding-bottom: 12px;
      margin-bottom: 18px;
      flex-shrink: 0;
    }
    .slide-tag {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #0F766E;
      margin-bottom: 4px;
    }
    .slide-title {
      font-size: 26px;
      font-weight: 800;
      color: #0F172A;
      letter-spacing: -0.02em;
    }
    .header-logo {
      height: 44px;
      width: auto;
      object-fit: contain;
      mix-blend-mode: multiply;
    }

    /* Footer */
    .slide-footer {
      margin-top: auto;
      padding-top: 10px;
      border-top: 1px solid #F1F5F9;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      color: #64748B;
      font-weight: 500;
      flex-shrink: 0;
    }

    /* Cover Slide */
    .cover {
      background: linear-gradient(135deg, #F0FDFA 0%, #FFFFFF 48%, #EFF6FF 100%);
      justify-content: space-between;
      padding: 52px 64px 40px;
    }
    .cover-center {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      margin-top: 14px;
    }
    .cover-logo {
      height: 155px;
      width: auto;
      object-fit: contain;
      mix-blend-mode: multiply;
      margin-bottom: 20px;
    }
    .cover-kicker {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #0369A1;
      margin-bottom: 12px;
    }
    .cover h1 {
      font-size: 42px;
      font-weight: 800;
      color: #0F172A;
      letter-spacing: -0.03em;
      line-height: 1.16;
      max-width: 860px;
    }
    .cover-sub {
      margin-top: 14px;
      font-size: 18px;
      color: #475569;
      max-width: 760px;
      line-height: 1.5;
    }
    .cover-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
      margin-top: 32px;
      width: 100%;
    }
    .cover-card {
      background: #FFFFFF;
      border: 1.5px solid #E2E8F0;
      border-radius: 16px;
      padding: 16px 18px;
      text-align: left;
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.04);
    }
    .cover-card-num {
      font-size: 12px;
      font-weight: 800;
      color: #0F766E;
      margin-bottom: 4px;
    }
    .cover-card h3 {
      font-size: 15px;
      font-weight: 700;
      color: #0F172A;
      margin-bottom: 4px;
    }
    .cover-card p {
      font-size: 12.5px;
      color: #64748B;
      line-height: 1.4;
    }

    /* Two-column layouts */
    .cols-2 {
      display: grid;
      grid-template-columns: 1fr 1.15fr;
      gap: 32px;
      align-items: center;
      flex: 1;
      min-height: 0;
    }
    .cols-2-wide-left {
      display: grid;
      grid-template-columns: 1.2fr 1fr;
      gap: 32px;
      align-items: center;
      flex: 1;
      min-height: 0;
    }
    .cols-phones {
      display: grid;
      grid-template-columns: 1.05fr 0.95fr;
      gap: 28px;
      align-items: center;
      flex: 1;
      min-height: 0;
    }
    .phones-pair {
      display: flex;
      gap: 18px;
      justify-content: center;
      align-items: center;
    }

    /* Screenshot frames */
    .screen-frame {
      background: #F8FAFC;
      border: 1.5px solid #CBD5E1;
      border-radius: 18px;
      padding: 10px;
      box-shadow: 0 12px 30px rgba(15, 23, 42, 0.09);
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .screen-frame img {
      width: 100%;
      height: auto;
      max-height: 465px;
      object-fit: contain;
      border-radius: 10px;
      border: 1px solid #E2E8F0;
      background: #FFFFFF;
    }
    .phone-frame {
      background: #0F172A;
      border-radius: 24px;
      padding: 8px;
      box-shadow: 0 14px 32px rgba(15, 23, 42, 0.16);
      width: 222px;
      flex-shrink: 0;
    }
    .phone-frame.single {
      width: 230px;
    }
    .phone-frame img {
      width: 100%;
      height: auto;
      max-height: 455px;
      object-fit: contain;
      border-radius: 17px;
      display: block;
      background: #FFFFFF;
    }
    .caption {
      margin-top: 8px;
      font-size: 11.5px;
      font-weight: 600;
      color: #475569;
      text-align: center;
    }

    /* Content Cards & Steps */
    .stack {
      display: flex;
      flex-direction: column;
      gap: 13px;
    }
    .info-card {
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-left: 4px solid #0F766E;
      border-radius: 14px;
      padding: 13px 16px;
    }
    .info-card.sky { border-left-color: #0369A1; }
    .info-card.amber { border-left-color: #B45309; }
    .info-card.emerald { border-left-color: #047857; }
    .info-card h3 {
      font-size: 15px;
      font-weight: 700;
      color: #0F172A;
      margin-bottom: 3px;
    }
    .info-card p {
      font-size: 13px;
      color: #475569;
      line-height: 1.45;
    }

    .step-item {
      display: flex;
      gap: 13px;
      align-items: flex-start;
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 14px;
      padding: 12px 15px;
    }
    .step-num {
      width: 28px;
      height: 28px;
      border-radius: 9px;
      background: #0F766E;
      color: #FFFFFF;
      font-weight: 800;
      font-size: 14px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      margin-top: 1px;
    }
    .step-item h4 {
      font-size: 14.5px;
      font-weight: 700;
      color: #0F172A;
      margin-bottom: 2px;
    }
    .step-item p {
      font-size: 12.8px;
      color: #475569;
      line-height: 1.45;
    }

    .note-box {
      background: #F0FDFA;
      border: 1px solid #99F6E4;
      border-radius: 12px;
      padding: 11px 14px;
      font-size: 12.8px;
      color: #115E59;
      line-height: 1.45;
    }
    .note-box.amber {
      background: #FFFBEB;
      border-color: #FDE68A;
      color: #92400E;
    }
    strong { color: #0F172A; }
  </style>
</head>
<body>

  <!-- SLIDE 1: COVER -->
  <section class="slide cover">
    <div style="display:flex; justify-content:space-between; align-items:center; font-size:13px; font-weight:600; color:#0F766E;">
      <span>PANDUAN &amp; PRESENTASI APLIKASI</span>
      <span>Pemancingan · Penjualan Ikan · Warung</span>
    </div>

    <div class="cover-center">
      <img src="${logo}" alt="Logo Tirta Kamulyan" class="cover-logo" />
      <p class="cover-kicker">Sugeng Rahayu di Tirta Kamulyan</p>
      <h1>Aplikasi Kasir &amp; Manajemen Usaha Tirta Kamulyan</h1>
      <p class="cover-sub">
        Panduan lengkap mengenai kegunaan fitur, pembagian peran kasir, serta langkah penggunaan
        sehari-hari untuk mencatat tiket 100 lapak, penjualan ikan, warung, hingga laporan profit bersih.
      </p>

      <div class="cover-grid">
        <div class="cover-card">
          <div class="cover-card-num">01 · LAPAK</div>
          <h3>Tiket 100 Lapak</h3>
          <p>Pilih nomor kosong lewat pop-up, hitung durasi mancing, dan bayar di akhir.</p>
        </div>
        <div class="cover-card">
          <div class="cover-card-num">02 · IKAN</div>
          <h3>Jual &amp; Modal Ikan</h3>
          <p>Catat berat (kg), harga jual ke lapak pembeli, serta modal beli stok per ekor.</p>
        </div>
        <div class="cover-card">
          <div class="cover-card-num">03 · WARUNG</div>
          <h3>Kasir Warung Manual</h3>
          <p>Catat jualan makanan/minuman dan pengeluaran modal warung secara manual.</p>
        </div>
        <div class="cover-card">
          <div class="cover-card-num">04 · PROFIT</div>
          <h3>Profit Harian &amp; Bulanan</h3>
          <p>Rekap uang masuk, modal keluar, profit bersih, dan ekspor Excel/CSV.</p>
        </div>
      </div>
    </div>

    <div class="slide-footer">
      <span>Tirta Kamulyan — Sistem Kasir Terpadu</span>
      <span>Halaman 1 dari 9</span>
    </div>
  </section>

  <!-- SLIDE 2: KEGUNAAN & MANFAAT -->
  <section class="slide">
    <header class="slide-header">
      <div>
        <p class="slide-tag">01 · Kegunaan Aplikasi</p>
        <h2 class="slide-title">Mengapa Menggunakan Aplikasi Tirta Kamulyan?</h2>
      </div>
      <img src="${logo}" alt="Tirta Kamulyan" class="header-logo" />
    </header>

    <div class="cols-2">
      <div class="stack">
        <div class="info-card">
          <h3>1. Pencatatan Tiket, Ikan &amp; Warung Terpisah Jelas</h3>
          <p>
            Menu <strong>Lapak</strong> khusus tiket mancing, menu <strong>Ikan</strong> khusus timbangan &amp; stok ikan,
            dan menu <strong>Warung</strong> khusus jajan/minuman agar kasir tidak bingung saat ramai.
          </p>
        </div>
        <div class="info-card sky">
          <h3>2. Pengawasan Lapak Tanpa Angka Memenuhi Layar</h3>
          <p>
            Layar utama hanya menampilkan jumlah <strong>Lapak Terisi</strong>, <strong>Lapak Kosong</strong>,
            dan daftar pemancing yang sedang berjalan. Nomor 1–100 hanya muncul saat pop-up diklik.
          </p>
        </div>
        <div class="info-card amber">
          <h3>3. Transparansi Modal Keluar &amp; Profit Bersih</h3>
          <p>
            Tab Lapak, Ikan, dan Warung hanya menampilkan catatan penjualan, sedangkan seluruh
            <strong>modal keluar &amp; pemasukan</strong> direkap lengkap di tab <strong>Laporan Profit</strong>.
          </p>
        </div>
        <div class="info-card emerald">
          <h3>4. Kontrol Hak Akses Master &amp; Kasir</h3>
          <p>
            <strong>Kasir</strong> bisa mencatat transaksi dan membatalkan salah input (tetap tercatat di riwayat),
            sedangkan hanya <strong>Master</strong> yang berhak mengubah tarif dan menghapus permanen.
          </p>
        </div>
      </div>

      <div class="screen-frame">
        <img src="${imgLogin}" alt="Tampilan Halaman Masuk Tirta Kamulyan" />
        <p class="caption">Tampilan Awal: Mendukung Login Google (Cloud Firebase) &amp; Akun Operator</p>
      </div>
    </div>

    <div class="slide-footer">
      <span>Tirta Kamulyan — Kegunaan &amp; Manfaat</span>
      <span>Halaman 2 dari 9</span>
    </div>
  </section>

  <!-- SLIDE 3: CARA MASUK & PERAN OPERATOR -->
  <section class="slide">
    <header class="slide-header">
      <div>
        <p class="slide-tag">02 · Persiapan &amp; Akses</p>
        <h2 class="slide-title">Cara Masuk ke Aplikasi &amp; Pembagian Peran</h2>
      </div>
      <img src="${logo}" alt="Tirta Kamulyan" class="header-logo" />
    </header>

    <div class="cols-2">
      <div class="screen-frame">
        <img src="${imgLogin}" alt="Halaman Login" />
        <p class="caption">Pilih Masuk dengan Google untuk sinkronisasi cloud atau masukkan akun operator</p>
      </div>

      <div class="stack">
        <div class="step-item">
          <div class="step-num">1</div>
          <div>
            <h4>Opsi Cloud: Klik &ldquo;Masuk dengan Google&rdquo;</h4>
            <p>
              Direkomendasikan untuk penyimpanan otomatis ke database <strong>Firebase Cloud Firestore</strong>.
              Data tetap aman tersimpan walau ganti HP atau komputer.
            </p>
          </div>
        </div>

        <div class="step-item">
          <div class="step-num">2</div>
          <div>
            <h4>Opsi Operator: Masukkan Username &amp; Password</h4>
            <p>
              Bisa langsung masuk menggunakan akun <strong>Master</strong> (<code>admin1</code>) atau
              <strong>Kasir</strong> (<code>admin2</code>), lalu tekan tombol <strong>Masuk ke Kasir</strong>.
            </p>
          </div>
        </div>

        <div class="info-card">
          <h3>Hak Akses Master</h3>
          <p>
            Akses penuh: Check-in/out lapak, jual &amp; modal ikan/warung, batalkan transaksi,
            <strong>ubah tarif per jam</strong>, <strong>hapus permanen</strong>, serta impor/reset data.
          </p>
        </div>

        <div class="info-card sky">
          <h3>Hak Akses Kasir</h3>
          <p>
            Akses operasional harian: Catat tiket lapak, jual/modal ikan, jual/modal warung, serta
            <strong>batalkan transaksi</strong> dengan alasan pembatalan (tidak bisa menghapus permanen).
          </p>
        </div>
      </div>
    </div>

    <div class="slide-footer">
      <span>Tirta Kamulyan — Cara Masuk &amp; Peran</span>
      <span>Halaman 3 dari 9</span>
    </div>
  </section>

  <!-- SLIDE 4: MENU LAPAK - BELI TIKET -->
  <section class="slide">
    <header class="slide-header">
      <div>
        <p class="slide-tag">03 · Panduan Menu Lapak (Langkah 1)</p>
        <h2 class="slide-title">Cara Beli Tiket &amp; Pilih Nomor Lapak Kosong</h2>
      </div>
      <img src="${logo}" alt="Tirta Kamulyan" class="header-logo" />
    </header>

    <div class="cols-phones">
      <div class="phones-pair">
        <div>
          <div class="phone-frame">
            <img src="${imgLapakMain}" alt="Layar Utama Lapak" />
          </div>
          <p class="caption">A. Ringkasan Terisi/Kosong &amp; Daftar Aktif</p>
        </div>
        <div>
          <div class="phone-frame">
            <img src="${imgLapakPopup}" alt="Pop-up Pilih Nomor Lapak Kosong" />
          </div>
          <p class="caption">B. Pop-up Pilih Nomor Kosong (1–100)</p>
        </div>
      </div>

      <div class="stack">
        <div class="step-item">
          <div class="step-num">1</div>
          <div>
            <h4>Pantau Jumlah Lapak Terisi &amp; Kosong</h4>
            <p>
              Di bagian paling atas tab <strong>Lapak</strong>, kasir langsung melihat jumlah lapak terisi
              dan sisa lapak yang masih kosong dari total 100 lapak.
            </p>
          </div>
        </div>

        <div class="step-item">
          <div class="step-num">2</div>
          <div>
            <h4>Tekan Tombol &ldquo;+ Beli Tiket&rdquo;</h4>
            <p>
              Akan muncul pop-up di tengah layar yang hanya menampilkan nomor lapak yang masih kosong.
              Gunakan kolom pencarian jika ingin langsung mengetik nomor tertentu.
            </p>
          </div>
        </div>

        <div class="step-item">
          <div class="step-num">3</div>
          <div>
            <h4>Klik Nomor Lapak &amp; Isi Nama Pemancing</h4>
            <p>
              Setelah nomor diklik, masukkan nama pemancing (opsional) dan catatan (misal: 2 joran),
              lalu tekan <strong>Mulai Mancing Sekarang</strong>. Jam masuk otomatis tercatat.
            </p>
          </div>
        </div>

        <div class="note-box">
          <strong>Tips Cepat:</strong> Pemancing yang sedang aktif otomatis muncul di daftar
          <em>Pemancing Sedang Aktif</em> lengkap dengan durasi berjalan dan estimasi tagihan sementara.
        </div>
      </div>
    </div>

    <div class="slide-footer">
      <span>Tirta Kamulyan — Menu Tiket Lapak</span>
      <span>Halaman 4 dari 9</span>
    </div>
  </section>

  <!-- SLIDE 5: MENU LAPAK - CHECKOUT BAYAR DI AKHIR -->
  <section class="slide">
    <header class="slide-header">
      <div>
        <p class="slide-tag">04 · Panduan Menu Lapak (Langkah 2)</p>
        <h2 class="slide-title">Cara Selesai Mancing, Pindah Lapak &amp; Batalkan Sesi</h2>
      </div>
      <img src="${logo}" alt="Tirta Kamulyan" class="header-logo" />
    </header>

    <div class="cols-2">
      <div style="display:flex; flex-direction:column; align-items:center;">
        <div class="phone-frame single">
          <img src="${imgLapakCheckout}" alt="Pop-up Hitung Durasi dan Bayar Tiket" />
        </div>
        <p class="caption">Pop-up Detail Lapak Terisi saat pemancing selesai</p>
      </div>

      <div class="stack">
        <div class="step-item">
          <div class="step-num">1</div>
          <div>
            <h4>Ketuk Nama / Nomor Pemancing di Daftar Aktif</h4>
            <p>
              Saat pemancing selesai, ketuk baris lapaknya. Sistem otomatis menghitung
              <strong>Durasi Berjalan</strong>, <strong>Durasi Ditagih</strong> (sesuai tarif minimal &amp; kelipatan),
              dan <strong>Total Bayar Tiket</strong>.
            </p>
          </div>
        </div>

        <div class="step-item">
          <div class="step-num">2</div>
          <div>
            <h4>Tekan &ldquo;Selesai &amp; Bayar Tiket&rdquo;</h4>
            <p>
              Uang tiket otomatis masuk ke <strong>Riwayat Tiket Hari Ini</strong> dan laporan <strong>Profit</strong>,
              lalu nomor lapak langsung kembali menjadi kosong.
            </p>
          </div>
        </div>

        <div class="step-item">
          <div class="step-num">3</div>
          <div>
            <h4>Pindah Lapak atau Batalkan Sesi (Jika Perlu)</h4>
            <p>
              Gunakan <strong>Pindah Lapak</strong> bila pemancing berpindah tempat. Jika salah klik nomor,
              tekan <strong>Batalkan Sesi</strong> — catatan batal tetap disimpan atas nama operator yang membatalkan.
            </p>
          </div>
        </div>

        <div class="note-box amber">
          <strong>Khusus Master:</strong> Tersedia kolom <em>Ubah Nominal Manual</em> di halaman bayar apabila
          ada penyesuaian harga atau diskon khusus untuk pemancing.
        </div>
      </div>
    </div>

    <div class="slide-footer">
      <span>Tirta Kamulyan — Penyelesaian Tiket</span>
      <span>Halaman 5 dari 9</span>
    </div>
  </section>

  <!-- SLIDE 6: MENU IKAN -->
  <section class="slide">
    <header class="slide-header">
      <div>
        <p class="slide-tag">05 · Panduan Menu Ikan</p>
        <h2 class="slide-title">Mencatat Jual Ikan (kg) &amp; Modal Beli Ikan (ekor)</h2>
      </div>
      <img src="${logo}" alt="Tirta Kamulyan" class="header-logo" />
    </header>

    <div class="cols-2-wide-left">
      <div style="display:flex; gap:14px; align-items:center;">
        <div class="screen-frame" style="flex:1.45;">
          <img src="${imgIkanMain}" alt="Halaman Catatan Ikan" />
          <p class="caption">Form Jual / Modal Ikan &amp; Riwayat Penjualan</p>
        </div>
        <div style="flex:0.75; display:flex; flex-direction:column; align-items:center;">
          <div class="phone-frame" style="width:195px; padding:7px; border-radius:20px;">
            <img src="${imgIkanPopup}" alt="Pop-up Pilih Lapak Pembeli Ikan" style="border-radius:14px;" />
          </div>
          <p class="caption">Pop-up Lapak Pembeli</p>
        </div>
      </div>

      <div class="stack">
        <div class="step-item">
          <div class="step-num">1</div>
          <div>
            <h4>Mode &ldquo;Jual Ikan&rdquo;: Pilih Lapak Pembeli</h4>
            <p>
              Klik <strong>Pilih Nomor Lapak Pembeli</strong> untuk memunculkan pop-up nomor lapak
              (lapak yang sedang terisi otomatis disorot di bagian atas, atau pilih <em>Pembeli Umum</em>).
            </p>
          </div>
        </div>

        <div class="step-item">
          <div class="step-num">2</div>
          <div>
            <h4>Ketik Berat (kg) &amp; Harga Jual Manual</h4>
            <p>
              Masukkan berat timbangan ikan (misal: <code>2.5</code> kg) dan nominal harga jual secara manual,
              lalu tekan <strong>Simpan Jual Ikan</strong>.
            </p>
          </div>
        </div>

        <div class="step-item">
          <div class="step-num">3</div>
          <div>
            <h4>Mode &ldquo;Modal Beli Ikan&rdquo;: Input Jumlah Ekor</h4>
            <p>
              Pindah ke tombol <strong>Modal Beli Ikan</strong> untuk mencatat pembelian stok/bibit ikan:
              ketik <strong>Jumlah Ikan (ekor)</strong> dan nominal modalnya.
            </p>
          </div>
        </div>

        <div class="note-box">
          <strong>Tampilan Bersih:</strong> Riwayat di tab <em>Ikan</em> hanya menampilkan penjualan ikan hari ini.
          Catatan <em>Modal Beli Ikan</em> otomatis masuk ke tab <strong>Laporan Profit</strong>.
        </div>
      </div>
    </div>

    <div class="slide-footer">
      <span>Tirta Kamulyan — Menu Ikan</span>
      <span>Halaman 6 dari 9</span>
    </div>
  </section>

  <!-- SLIDE 7: MENU WARUNG -->
  <section class="slide">
    <header class="slide-header">
      <div>
        <p class="slide-tag">06 · Panduan Menu Warung</p>
        <h2 class="slide-title">Mencatat Jualan Warung &amp; Modal Pengeluaran</h2>
      </div>
      <img src="${logo}" alt="Tirta Kamulyan" class="header-logo" />
    </header>

    <div class="cols-2-wide-left">
      <div class="screen-frame">
        <img src="${imgWarung}" alt="Halaman Kasir Warung" />
        <p class="caption">Tab Warung: Form Jualan / Modal Manual &amp; Riwayat Penjualan Warung</p>
      </div>

      <div class="stack">
        <div class="step-item">
          <div class="step-num">1</div>
          <div>
            <h4>Pilih Mode &ldquo;Jualan&rdquo; atau &ldquo;Modal&rdquo;</h4>
            <p>
              Gunakan <strong>Jualan</strong> untuk penjualan kopi, makanan, camilan, atau pemasukan lain.
              Gunakan <strong>Modal</strong> untuk belanja stok warung atau pengeluaran operasional lainnya.
            </p>
          </div>
        </div>

        <div class="step-item">
          <div class="step-num">2</div>
          <div>
            <h4>Ketik Nominal &amp; Keterangan Secara Manual</h4>
            <p>
              Semua nominal diketik langsung tanpa tombol pintasan agar akurat sesuai transaksi asli.
              Isi keterangan manual (misal: <em>3 Kopi hitam &amp; 3 mie rebus</em> atau <em>Gas LPG</em>).
            </p>
          </div>
        </div>

        <div class="step-item">
          <div class="step-num">3</div>
          <div>
            <h4>Cek Riwayat Jualan &amp; Pembatalan</h4>
            <p>
              Riwayat di bawah form khusus menampilkan jualan warung hari ini. Jika ada salah ketik,
              ketuk ikon batal (lingkaran silang) untuk membatalkan dengan catatan alasan.
            </p>
          </div>
        </div>

        <div class="note-box">
          <strong>Catatan Modal:</strong> Seluruh data <em>Modal / Pengeluaran Warung</em> otomatis dikumpulkan
          bersama modal ikan di tab <strong>Laporan Profit</strong>.
        </div>
      </div>
    </div>

    <div class="slide-footer">
      <span>Tirta Kamulyan — Menu Warung</span>
      <span>Halaman 7 dari 9</span>
    </div>
  </section>

  <!-- SLIDE 8: MENU PROFIT -->
  <section class="slide">
    <header class="slide-header">
      <div>
        <p class="slide-tag">07 · Panduan Laporan Keuangan</p>
        <h2 class="slide-title">Memantau Profit Harian, Bulanan &amp; Ekspor CSV</h2>
      </div>
      <img src="${logo}" alt="Tirta Kamulyan" class="header-logo" />
    </header>

    <div class="cols-2-wide-left">
      <div class="screen-frame">
        <img src="${imgProfit}" alt="Halaman Laporan Profit" />
        <p class="caption">Tab Laporan Profit: Uang Masuk, Uang Keluar/Modal, Profit Bersih &amp; Filter Rincian</p>
      </div>

      <div class="stack">
        <div class="step-item">
          <div class="step-num">1</div>
          <div>
            <h4>Pilih Periode &ldquo;Profit Harian&rdquo; atau &ldquo;Profit Bulanan&rdquo;</h4>
            <p>
              Pilih tanggal tertentu untuk melihat laporan harian, atau pilih <strong>Profit Bulanan</strong>
              untuk melihat rekap tanggal per tanggal dalam satu bulan penuh.
            </p>
          </div>
        </div>

        <div class="step-item">
          <div class="step-num">2</div>
          <div>
            <h4>Lihat 3 Angka Kunci Secara Instan</h4>
            <p>
              <strong>Total Uang Masuk</strong> (Tiket + Ikan + Warung), <strong>Total Uang Keluar / Modal</strong>
              (Modal Ikan + Modal Warung), dan <strong>Profit Bersih</strong> (Uang Masuk &minus; Modal).
            </p>
          </div>
        </div>

        <div class="step-item">
          <div class="step-num">3</div>
          <div>
            <h4>Saring Rincian &amp; Ekspor Laporan ke CSV</h4>
            <p>
              Saring transaksi berdasarkan Status (Aktif/Batal), Kategori, atau Operator (Master/Kasir).
              Tekan <strong>Ekspor CSV</strong> untuk mengunduh tabel laporan yang bisa dibuka di Excel.
            </p>
          </div>
        </div>

        <div class="note-box amber">
          <strong>Akurasi Hitungan:</strong> Hanya transaksi berstatus <em>Aktif</em> yang dihitung ke profit.
          Transaksi yang dibatalkan tetap tampil tercoret agar pemilik mudah melakukan audit.
        </div>
      </div>
    </div>

    <div class="slide-footer">
      <span>Tirta Kamulyan — Laporan Profit Harian &amp; Bulanan</span>
      <span>Halaman 8 dari 9</span>
    </div>
  </section>

  <!-- SLIDE 9: AKUN, TARIF & CADANGAN -->
  <section class="slide">
    <header class="slide-header">
      <div>
        <p class="slide-tag">08 · Pengaturan &amp; Keamanan Data</p>
        <h2 class="slide-title">Mengatur Tarif Tiket &amp; Cadangan Data (Master)</h2>
      </div>
      <img src="${logo}" alt="Tirta Kamulyan" class="header-logo" />
    </header>

    <div class="cols-2-wide-left">
      <div class="screen-frame">
        <img src="${imgSettings}" alt="Halaman Akun dan Tarif" />
        <p class="caption">Tab Akun &amp; Tarif: Operator Aktif, Pengaturan Tarif Durasi, dan Cadangan JSON</p>
      </div>

      <div class="stack">
        <div class="step-item">
          <div class="step-num">1</div>
          <div>
            <h4>Atur Tarif Tiket Durasi (Khusus Master)</h4>
            <p>
              Ubah <strong>Tarif per Jam</strong>, <strong>Minimal Tagih (Menit)</strong>, dan
              <strong>Kelipatan Hitung</strong> (per 15 / 30 / 60 menit). Tersedia simulasi hitungan otomatis sebelum disimpan.
            </p>
          </div>
        </div>

        <div class="step-item">
          <div class="step-num">2</div>
          <div>
            <h4>Cadangkan &amp; Pulihkan Data JSON</h4>
            <p>
              Tekan <strong>Unduh Cadangan (JSON)</strong> untuk menyimpan arsip lengkap seluruh transaksi.
              Master juga dapat memakai <strong>Impor Cadangan</strong> jika ingin memulihkan data.
            </p>
          </div>
        </div>

        <div class="step-item">
          <div class="step-num">3</div>
          <div>
            <h4>Alur Kerja Harian Singkat</h4>
            <p>
              <strong>Buka:</strong> Masuk dengan Google / akun operator &rarr;
              <strong>Operasional:</strong> Layani tiket lapak, timbang ikan, &amp; catat warung &rarr;
              <strong>Tutup:</strong> Cek <em>Profit Harian</em> lalu ekspor CSV bila diperlukan.
            </p>
          </div>
        </div>

        <div class="note-box">
          <strong>Siap di Semua Perangkat:</strong> Desain responsif otomatis menyesuaikan layar HP
          (navigasi jempol di bawah) maupun layar komputer kasir.
        </div>
      </div>
    </div>

    <div class="slide-footer">
      <span>Tirta Kamulyan — Pengaturan &amp; Ringkasan</span>
      <span>Halaman 9 dari 9</span>
    </div>
  </section>

</body>
</html>`;

fs.writeFileSync('.playwright-cli/presentation.html', html, 'utf8');
console.log('Generated .playwright-cli/presentation.html successfully.');
