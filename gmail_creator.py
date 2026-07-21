"""
=============================================================
  GMAIL ACCOUNT AUTO CREATOR
  Menggunakan: Playwright (browser otomatis) + sms-activate.org (SMS OTP)
  
  PERSIAPAN:
    pip install playwright requests fake-useragent
    playwright install chromium
  
  DAFTAR & ISI SALDO:
    https://sms-activate.org  (minimal top-up $1-2, harga ~$0.15/nomor Google)
=============================================================
"""

import asyncio
import random
import string
import json
import time
import os
import requests
from datetime import datetime
from playwright.async_api import async_playwright

# ─────────────────────────────────────────────
#  KONFIGURASI — EDIT BAGIAN INI
# ─────────────────────────────────────────────
SMS_ACTIVATE_API_KEY = "MASUKKAN_API_KEY_SMSACTIVATE_DISINI"
# Dapatkan API key gratis di: https://sms-activate.org/en/profile

OUTPUT_FILE = "akun_gmail_hasil.txt"   # File penyimpanan akun hasil
JUMLAH_AKUN = 3                        # Berapa akun yang mau dibuat sekaligus
COUNTRY_CODE = "id"                    # "id"=Indonesia, "us"=USA, "ru"=Rusia
HEADLESS = False                       # False = bisa lihat browser bergerak
# ─────────────────────────────────────────────


# ══════════════════════════════════════════════
#  GENERATOR IDENTITAS ACAK
# ══════════════════════════════════════════════
NAMA_DEPAN = [
    "Andi", "Budi", "Citra", "Dewi", "Eko", "Fajar", "Gita", "Hendra",
    "Indra", "Joko", "Kiki", "Lina", "Miko", "Nina", "Oscar", "Putri",
    "Rizki", "Sari", "Tono", "Umi", "Vina", "Wahyu", "Xena", "Yudi", "Zara"
]
NAMA_BELAKANG = [
    "Pratama", "Santoso", "Wibowo", "Kusuma", "Hartono", "Wijaya",
    "Susanto", "Setiawan", "Nugraha", "Rahayu", "Putri", "Sari",
    "Hidayat", "Firmansyah", "Ramadhan", "Saputra", "Kurniawan"
]

def buat_identitas():
    """Generate nama, username, password, dan tanggal lahir acak."""
    nama_depan = random.choice(NAMA_DEPAN)
    nama_belakang = random.choice(NAMA_BELAKANG)
    
    # Username: nama + angka acak
    angka = random.randint(100, 9999)
    sufiks = ''.join(random.choices(string.ascii_lowercase, k=random.randint(0, 3)))
    username = f"{nama_depan.lower()}{nama_belakang.lower()[:4]}{angka}{sufiks}"
    
    # Password kuat
    password = (
        random.choice(string.ascii_uppercase) +
        ''.join(random.choices(string.ascii_lowercase, k=6)) +
        random.choice(string.digits) +
        random.choice("!@#$%") +
        ''.join(random.choices(string.digits, k=2))
    )
    
    # Tanggal lahir (umur 20-35 tahun)
    tahun = random.randint(1988, 2003)
    bulan = random.randint(1, 12)
    hari = random.randint(1, 28)
    
    return {
        "nama_depan": nama_depan,
        "nama_belakang": nama_belakang,
        "username": username,
        "email": f"{username}@gmail.com",
        "password": password,
        "tahun_lahir": tahun,
        "bulan_lahir": bulan,
        "hari_lahir": hari,
    }


# ══════════════════════════════════════════════
#  SMS-ACTIVATE.ORG API CLIENT
# ══════════════════════════════════════════════
class SmsActivate:
    BASE = "https://api.sms-activate.org/stubs/handler_api.php"
    
    def __init__(self, api_key):
        self.api_key = api_key
    
    def cek_saldo(self):
        r = requests.get(self.BASE, params={
            "api_key": self.api_key,
            "action": "getBalance"
        })
        if "ACCESS_BALANCE" in r.text:
            return float(r.text.split(":")[1])
        return None
    
    def pesan_nomor(self, country=None):
        """Pesan nomor HP virtual untuk layanan Google."""
        params = {
            "api_key": self.api_key,
            "action": "getNumber",
            "service": "go",   # "go" = Google
            "country": country or COUNTRY_CODE,
        }
        r = requests.get(self.BASE, params=params)
        teks = r.text
        print(f"    [SMS API] Respons pesan nomor: {teks}")
        
        if teks.startswith("ACCESS_NUMBER"):
            bagian = teks.split(":")
            return {"id_aktivasi": bagian[1], "nomor": bagian[2]}
        return None
    
    def tunggu_sms(self, id_aktivasi, timeout=120):
        """Polling sampai SMS OTP diterima."""
        print(f"    [SMS API] Menunggu SMS untuk aktivasi ID {id_aktivasi}...")
        mulai = time.time()
        
        while time.time() - mulai < timeout:
            r = requests.get(self.BASE, params={
                "api_key": self.api_key,
                "action": "getStatus",
                "id": id_aktivasi,
            })
            status = r.text
            print(f"    [SMS API] Status: {status}")
            
            if status.startswith("STATUS_OK"):
                kode = status.split(":")[1]
                print(f"    [SMS API] ✅ OTP diterima: {kode}")
                return kode
            elif status in ("STATUS_CANCEL", "STATUS_ERROR"):
                print(f"    [SMS API] ❌ Aktivasi dibatalkan: {status}")
                return None
            
            time.sleep(5)
        
        print("    [SMS API] ⏰ Timeout menunggu SMS.")
        return None
    
    def batalkan_nomor(self, id_aktivasi):
        requests.get(self.BASE, params={
            "api_key": self.api_key,
            "action": "setStatus",
            "id": id_aktivasi,
            "status": "8",  # 8 = batalkan
        })
    
    def konfirmasi_selesai(self, id_aktivasi):
        requests.get(self.BASE, params={
            "api_key": self.api_key,
            "action": "setStatus",
            "id": id_aktivasi,
            "status": "6",  # 6 = selesai
        })


# ══════════════════════════════════════════════
#  BROWSER OTOMASI — BUAT AKUN GMAIL
# ══════════════════════════════════════════════
async def buat_akun_gmail(identitas: dict, sms: SmsActivate, browser):
    email = identitas["email"]
    print(f"\n{'='*55}")
    print(f"  🚀 Membuat akun: {email}")
    print(f"{'='*55}")
    
    context = await browser.new_context(
        viewport={"width": 1280, "height": 800},
        locale="id-ID",
        timezone_id="Asia/Jakarta",
    )
    page = await context.new_page()
    
    try:
        # ── Langkah 1: Buka halaman daftar Google ──
        print("  [1/6] Membuka halaman pendaftaran Google...")
        await page.goto("https://accounts.google.com/signup", wait_until="networkidle")
        await asyncio.sleep(random.uniform(1.5, 2.5))
        
        # ── Langkah 2: Isi nama ──
        print("  [2/6] Mengisi nama...")
        await page.fill('input[name="firstName"]', identitas["nama_depan"])
        await asyncio.sleep(random.uniform(0.3, 0.7))
        await page.fill('input[name="lastName"]', identitas["nama_belakang"])
        await asyncio.sleep(random.uniform(0.5, 1.0))
        await page.click('button[type="button"]:has-text("Next"), button:has-text("Berikutnya")')
        await asyncio.sleep(random.uniform(1.5, 2.5))
        
        # ── Langkah 3: Isi tanggal lahir & gender ──
        print("  [3/6] Mengisi tanggal lahir...")
        await page.wait_for_selector('select#month, input[name="birthday"]', timeout=8000)
        
        # Coba pilih bulan via select
        try:
            await page.select_option('select#month', str(identitas["bulan_lahir"]))
        except:
            await page.fill('input[name="birthday"]', 
                f'{identitas["bulan_lahir"]:02d}/{identitas["hari_lahir"]:02d}/{identitas["tahun_lahir"]}')
        
        await asyncio.sleep(0.4)
        try:
            await page.fill('input#day', str(identitas["hari_lahir"]))
            await page.fill('input#year', str(identitas["tahun_lahir"]))
        except:
            pass
        
        # Pilih gender
        try:
            await page.select_option('select#gender', "1")  # 1 = Laki-laki
        except:
            pass
        
        await asyncio.sleep(random.uniform(0.5, 1.0))
        await page.click('button:has-text("Next"), button:has-text("Berikutnya")')
        await asyncio.sleep(random.uniform(1.5, 2.5))
        
        # ── Langkah 4: Pilih / ketik username ──
        print("  [4/6] Memilih username...")
        await page.wait_for_selector('input[name="Username"]', timeout=10000)
        
        # Klik opsi "Buat sendiri" jika tersedia
        try:
            tombol_custom = page.locator('text="Buat sendiri", text="Create your own"')
            if await tombol_custom.count() > 0:
                await tombol_custom.first.click()
                await asyncio.sleep(0.5)
        except:
            pass
        
        await page.fill('input[name="Username"]', identitas["username"])
        await asyncio.sleep(random.uniform(0.8, 1.5))
        await page.click('button:has-text("Next"), button:has-text("Berikutnya")')
        await asyncio.sleep(random.uniform(1.5, 2.5))
        
        # ── Langkah 5: Isi password ──
        print("  [5/6] Mengisi password...")
        await page.wait_for_selector('input[name="Passwd"]', timeout=8000)
        await page.fill('input[name="Passwd"]', identitas["password"])
        await asyncio.sleep(0.3)
        await page.fill('input[name="PasswdAgain"]', identitas["password"])
        await asyncio.sleep(random.uniform(0.8, 1.5))
        await page.click('button:has-text("Next"), button:has-text("Berikutnya")')
        await asyncio.sleep(random.uniform(2.0, 3.0))
        
        # ── Langkah 6: Verifikasi nomor HP (via sms-activate) ──
        print("  [6/6] Mengambil nomor HP virtual dari sms-activate...")
        
        # Pesan nomor HP
        nomor_data = sms.pesan_nomor()
        if not nomor_data:
            print("  ❌ Gagal mendapatkan nomor HP. Cek saldo sms-activate!")
            await context.close()
            return None
        
        id_aktivasi = nomor_data["id_aktivasi"]
        nomor_hp = nomor_data["nomor"]
        print(f"  📱 Nomor diperoleh: +{nomor_hp}")
        
        # Isi nomor HP di form Google
        try:
            await page.wait_for_selector('input[type="tel"]', timeout=10000)
            await page.fill('input[type="tel"]', f"+{nomor_hp}")
            await asyncio.sleep(random.uniform(0.8, 1.5))
            await page.click('button:has-text("Next"), button:has-text("Berikutnya")')
            await asyncio.sleep(2.0)
        except Exception as e:
            print(f"  ⚠️ Halaman HP tidak muncul atau sudah dilewati: {e}")
        
        # Tunggu OTP dari SMS
        otp = sms.tunggu_sms(id_aktivasi, timeout=120)
        
        if not otp:
            sms.batalkan_nomor(id_aktivasi)
            print("  ❌ OTP tidak diterima. Akun gagal dibuat.")
            await context.close()
            return None
        
        # Isi kode OTP
        try:
            await page.wait_for_selector('input[type="tel"], input#code', timeout=8000)
            kode_input = page.locator('input[type="tel"], input#code').first
            await kode_input.fill(otp)
            await asyncio.sleep(0.5)
            await page.click('button:has-text("Verify"), button:has-text("Verifikasi"), button:has-text("Next")')
            await asyncio.sleep(2.5)
        except Exception as e:
            print(f"  ⚠️ Error input OTP: {e}")
        
        sms.konfirmasi_selesai(id_aktivasi)
        
        # Lewati langkah opsional (recovery email, dll)
        for _ in range(4):
            try:
                tombol_skip = page.locator('button:has-text("Skip"), button:has-text("Lewati"), button:has-text("Not now")')
                if await tombol_skip.count() > 0:
                    await tombol_skip.first.click()
                    await asyncio.sleep(1.5)
                else:
                    break
            except:
                break
        
        # Setujui syarat & ketentuan
        try:
            tombol_setuju = page.locator('button:has-text("I agree"), button:has-text("Setuju")')
            if await tombol_setuju.count() > 0:
                await tombol_setuju.first.click()
                await asyncio.sleep(2.0)
        except:
            pass
        
        # ── Simpan hasil ──
        hasil = {
            "email": identitas["email"],
            "password": identitas["password"],
            "nama": f"{identitas['nama_depan']} {identitas['nama_belakang']}",
            "dibuat": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        }
        
        with open(OUTPUT_FILE, "a", encoding="utf-8") as f:
            f.write(f"{hasil['email']}:{hasil['password']} | Nama: {hasil['nama']} | {hasil['dibuat']}\n")
        
        print(f"\n  ✅ BERHASIL! Akun tersimpan: {identitas['email']}:{identitas['password']}")
        await asyncio.sleep(2.0)
        await context.close()
        return hasil
        
    except Exception as e:
        print(f"\n  ❌ Error tidak terduga: {e}")
        # Screenshot error untuk debugging
        try:
            os.makedirs("debug_screenshots", exist_ok=True)
            await page.screenshot(path=f"debug_screenshots/error_{identitas['username']}.png")
            print(f"  📸 Screenshot error disimpan di debug_screenshots/")
        except:
            pass
        await context.close()
        return None


# ══════════════════════════════════════════════
#  MAIN — JALANKAN SEMUA
# ══════════════════════════════════════════════
async def main():
    print("=" * 55)
    print("  GMAIL AUTO CREATOR — Powered by Playwright + SMS API")
    print("=" * 55)
    
    # Validasi API key
    if SMS_ACTIVATE_API_KEY == "MASUKKAN_API_KEY_SMSACTIVATE_DISINI":
        print("\n❌ ERROR: API Key sms-activate.org belum diisi!")
        print("   1. Daftar di https://sms-activate.org")
        print("   2. Top-up saldo minimal $1")
        print("   3. Salin API key dari profile page")
        print("   4. Tempel di variabel SMS_ACTIVATE_API_KEY di skrip ini")
        return
    
    # Cek saldo SMS Activate
    sms = SmsActivate(SMS_ACTIVATE_API_KEY)
    saldo = sms.cek_saldo()
    if saldo is not None:
        print(f"\n💰 Saldo sms-activate: ${saldo:.2f}")
        if saldo < 0.15:
            print("❌ Saldo tidak cukup! Minimal $0.15/nomor. Silakan top-up.")
            return
    else:
        print("⚠️ Tidak bisa cek saldo. Pastikan API key benar.")
        return
    
    print(f"\n🎯 Target: membuat {JUMLAH_AKUN} akun Gmail")
    print(f"📁 Hasil disimpan ke: {OUTPUT_FILE}\n")
    
    berhasil = 0
    gagal = 0
    
    async with async_playwright() as p:
        browser = await p.chromium.launch(
            headless=HEADLESS,
            args=[
                "--disable-blink-features=AutomationControlled",
                "--no-sandbox",
            ]
        )
        
        for i in range(JUMLAH_AKUN):
            print(f"\n[Akun {i+1}/{JUMLAH_AKUN}]")
            identitas = buat_identitas()
            
            hasil = await buat_akun_gmail(identitas, sms, browser)
            
            if hasil:
                berhasil += 1
            else:
                gagal += 1
            
            # Jeda antar pembuatan akun
            if i < JUMLAH_AKUN - 1:
                jeda = random.randint(10, 20)
                print(f"\n  ⏳ Jeda {jeda} detik sebelum akun berikutnya...")
                await asyncio.sleep(jeda)
        
        await browser.close()
    
    print(f"\n{'='*55}")
    print(f"  SELESAI: {berhasil} berhasil, {gagal} gagal")
    print(f"  Cek file: {OUTPUT_FILE}")
    print(f"{'='*55}")


if __name__ == "__main__":
    asyncio.run(main())
