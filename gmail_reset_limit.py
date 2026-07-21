"""
=============================================================
  GMAIL LIMIT RESETER (DEVICE ID MAKER)
  Menggunakan: Python + ADB
=============================================================
"""

import os
import random
import time

ADB_PATH = r"c:\Users\anjal\OneDrive\Dokumen\Auto generate email\platform-tools\adb.exe"

def adb_cmd(cmd):
    return os.popen(f'"{ADB_PATH}" {cmd}').read()

def reset_limit():
    print("=========================================================")
    print("♻️ MEMULAI PROSES RESET IDENTITAS EMULATOR")
    print("=========================================================")
    
    # 1. Clear Cache & Data Google Apps
    print("[-] Menghapus riwayat Google Play Services & Framework...")
    adb_cmd("shell pm clear com.google.android.gms")
    adb_cmd("shell pm clear com.google.android.gsf")
    adb_cmd("shell pm clear com.android.vending")
    time.sleep(2)
    
    # 2. Ganti Android ID (Butuh akses root di emulator)
    new_id = ''.join(random.choices('0123456789abcdef', k=16))
    print(f"[-] Mengubah Android Device ID menjadi: {new_id}")
    adb_cmd(f"shell settings put secure android_id {new_id}")
    time.sleep(1)
    
    # 3. Reboot Emulator
    print("[-] Sedang Merestart Emulator Android...")
    adb_cmd("reboot")
    
    print("\n✅ IDENTITAS EMULATOR BERHASIL DI-RESET!")
    print("\n=========================================================")
    print("⚠️ TUGAS ANDA SEKARANG (SANGAT WAJIB) ⚠️")
    print("=========================================================")
    print("Google mencatat ALAMAT IP INTERNET Anda. Anda WAJIB mereset IP:")
    print("👉 Cara 1: Jika pakai Hotspot HP -> Nyalakan Mode Pesawat 5 detik, lalu matikan.")
    print("👉 Cara 2: Jika pakai WiFi Rumah -> Restart modem internet Anda.")
    print("👉 Cara 3: Nyalakan aplikasi VPN (misal: 1.1.1.1 WARP atau lainnya).")
    print("\nSetelah IP direset dan Emulator menyala kembali, jalankan ulang gmail_adb_bot.py!")

if __name__ == "__main__":
    reset_limit()
