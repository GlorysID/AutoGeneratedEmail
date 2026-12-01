# InfinityMail — Temporary Email & Gmail Alias Generator

Kumpulan tools untuk membuat **email sementara**, **alias Gmail**, dan otomasi akun — tersedia sebagai **web app** (Next.js) dan **skrip Python** (CLI/otomasi Android).

> Dibuat untuk keperluan belajar dan pengujian. Gunakan secara bertanggung jawab dan patuhi Ketentuan Layanan penyedia email.

## Komponen

### 1. Web App — `next-web/`
Antarmuka Next.js 16 (React 19, Tailwind 4) dengan beberapa panel:

| Panel | Fungsi |
|---|---|
| Temp Mail | Kotak masuk email sementara (via TempMail.lol) |
| Temp Phone | Nomor telepon sementara |
| Free SMS | Scraping SMS publik |
| Premium SMS | Integrasi SMSPool (API key diisi pengguna) |
| Gmail Generator | Generator alias `+` Gmail & kode polling IMAP |

```bash
cd next-web
npm install
npm run dev        # http://localhost:3000
```

### 2. Web App Statis — `index.html` + `app.js`
Halaman single-page `InfinityMail` untuk membuat email sementara (1secmail API) dan variasi alias Gmail.

Buka `index.html` langsung di browser.

### 3. Skrip Python

| Skrip | Fungsi | Prasyarat |
|---|---|---|
| `gmail_bot.py` | Kirim/poll OTP via IMAP menggunakan App Password | `GMAIL_USER`, `GMAIL_APP_PASSWORD` (env) |
| `gmail_creator.py` | Buat akun Gmail otomatis (Playwright + SMS OTP) | `pip install playwright requests fake-useragent`, `playwright install chromium` |
| `gmail_adb_bot.py` | Otomasi pembuatan Gmail di emulator Android via ADB | Android SDK `platform-tools` (adb) |
| `gmail_reset_limit.py` | Reset Device ID emulator Android | Android SDK `platform-tools` (adb) |

## Konfigurasi Rahasia

**Tidak ada credential asli di repo ini.** Semua nilai sensitif adalah placeholder:

```bash
# gmail_bot.py membaca dari environment
export GMAIL_USER="akun@gmail.com"
export GMAIL_APP_PASSWORD="abcd efgh ijkl mnop"
```

- `gmail_creator.py` — isi `SMS_ACTIVATE_API_KEY` dengan key milikmu, jangan commit.
- File hasil (`gmail_gratis.txt`, `akun_gmail_hasil.txt`) dan `platform-tools/` otomatis di-ignore.

## Struktur

```
.
├── index.html / app.js / styles.css   # Web app statis (InfinityMail)
├── next-web/                          # Web app Next.js
├── gmail_bot.py                       # Poll OTP via IMAP
├── gmail_creator.py                   # Auto-create via Playwright
├── gmail_adb_bot.py                   # Auto-create via ADB
└── gmail_reset_limit.py               # Reset Device ID via ADB
```

## Lisensi

Proyek pribadi untuk pembelajaran.