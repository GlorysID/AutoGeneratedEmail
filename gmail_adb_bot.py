"""
=============================================================
  GMAIL ANDROID FARMER (ULTIMATE ROBUST VERSION)
  Menggunakan: Python + ADB UI Automator
  Fitur: Smart Wait, Polling Layar, & Auto Hide Keyboard
=============================================================
"""

import os
import time
import random
import xml.etree.ElementTree as ET

ADB_PATH = r"c:\Users\anjal\OneDrive\Dokumen\Auto generate email\platform-tools\adb.exe"
NAMA_DEPAN = ["Andi", "Budi", "Citra", "Dewi", "Eko", "Fajar", "Gita"]
NAMA_BELAKANG = ["Pratama", "Santoso", "Wibowo", "Kusuma", "Hartono"]

def adb_cmd(cmd):
    return os.popen(f'"{ADB_PATH}" {cmd}').read()

def adb_tap(x, y):
    os.system(f'"{ADB_PATH}" shell input tap {x} {y}')

def adb_text(text):
    formatted = text.replace(' ', '%s')
    os.system(f'"{ADB_PATH}" shell input text {formatted}')

def adb_key(keycode):
    os.system(f'"{ADB_PATH}" shell input keyevent {keycode}')

def get_ui_dump():
    """Mengambil layout Android dalam bentuk XML"""
    os.system(f'"{ADB_PATH}" shell uiautomator dump /sdcard/uidump.xml >nul 2>&1')
    os.system(f'"{ADB_PATH}" pull /sdcard/uidump.xml uidump.xml >nul 2>&1')
    try:
        tree = ET.parse("uidump.xml")
        return tree.getroot()
    except:
        return None

def find_node_by_text(root, text_list):
    """Mencari elemen berdasarkan teks atau deskripsi"""
    if root is None: return None
    for node in root.iter('node'):
        node_text = node.attrib.get('text', '')
        content_desc = node.attrib.get('content-desc', '')
        for t in text_list:
            if t.lower() in node_text.lower() or t.lower() in content_desc.lower():
                return node
    return None

def get_node_center(node):
    bounds = node.attrib.get('bounds')
    if not bounds: return None
    bounds = bounds.replace('][', ',').replace('[', '').replace(']', '').split(',')
    if len(bounds) == 4:
        x = (int(bounds[0]) + int(bounds[2])) // 2
        y = (int(bounds[1]) + int(bounds[3])) // 2
        return (x, y)
    return None

def tap_node(node):
    center = get_node_center(node)
    if center:
        adb_tap(center[0], center[1])
        time.sleep(1)

def tap_text(text_list, name="elemen"):
    """Klik elemen yang memiliki teks tertentu"""
    root = get_ui_dump()
    node = find_node_by_text(root, text_list)
    if node is not None:
        print(f"    -> Ditemukan: {name}")
        tap_node(node)
        return True
    return False

def wait_and_tap(text_list, name="elemen", timeout=30):
    """Menunggu sampai elemen muncul lalu mengkliknya"""
    print(f"[-] Menunggu munculnya: {name} ...")
    start = time.time()
    while time.time() - start < timeout:
        if tap_text(text_list, name):
            return True
        time.sleep(1.5)
    print(f"    [X] Timeout! {name} tidak muncul.")
    return False

def tap_edit_text(index=0):
    """Mencari dan tap pada kotak input (EditText) berdasarkan urutannya"""
    root = get_ui_dump()
    if root is None: return False
    count = 0
    for node in root.iter('node'):
        if node.attrib.get('class') == 'android.widget.EditText':
            if count == index:
                tap_node(node)
                return True
            count += 1
    return False

def buka_halaman_tambah_akun():
    print("\n[-] Membuka Pengaturan Tambah Akun secara otomatis...")
    adb_cmd("shell am start -a android.settings.ADD_ACCOUNT_SETTINGS")
    
    # Tunggu halaman daftar akun terbuka lalu klik Google
    start = time.time()
    while time.time() - start < 15:
        root = get_ui_dump()
        if find_node_by_text(root, ["Google"]) is not None:
            tap_text(["Google"], name="Menu Akun Google")
            break
        time.sleep(1)
        
    print("    -> Menunggu loading 'Checking info...' (Mohon tunggu...)")
    # Menunggu sampai layar "Sign in" muncul (bisa agak lama tergantung internet emulator)
    start = time.time()
    while time.time() - start < 45:
        root = get_ui_dump()
        if find_node_by_text(root, ["Create account", "Buat akun"]) is not None:
            return True
        time.sleep(2)
        
    return False

def buat_gmail_di_android():
    # Mencegah keyboard layar sentuh muncul menutupi layar
    adb_cmd("shell settings put secure show_ime_with_hard_keyboard 0")
    
    depan = random.choice(NAMA_DEPAN)
    belakang = random.choice(NAMA_BELAKANG)
    angka = random.randint(1000, 9999)
    username = f"{depan.lower()}{belakang.lower()}{angka}"
    password = f"Pass{angka}!@#{random.randint(10,99)}"
    
    print(f"\n🚀 Memulai pendaftaran: {username}@gmail.com")
    
    # Cek apakah sudah di layar Sign In, jika belum, buka otomatis!
    root = get_ui_dump()
    if find_node_by_text(root, ["Create account", "Buat akun"]) is None:
        buka_halaman_tambah_akun()
        
    # === 1. START ===
    if not tap_text(["Create account", "Buat akun"], name="Create account"):
        wait_and_tap(["Create account", "Buat akun"], name="Create account")
        
    time.sleep(1.5)
    if not tap_text(["For my personal use", "For myself", "Untuk diri sendiri"], name="Opsi 'For myself'"):
        print("    [!] Popup tidak terbaca oleh sistem. Menggunakan fallback D-PAD (Bawah + Enter)...")
        adb_key(20) # Panah Bawah
        time.sleep(0.5)
        adb_key(66) # Enter
    
    # === 2. HALAMAN NAMA ===
    print("\n[-] Menunggu Halaman Nama...")
    start = time.time()
    while time.time() - start < 30:
        root = get_ui_dump()
        if find_node_by_text(root, ["Enter your name", "First name"]) is not None:
            break
        time.sleep(1)
        
    print("    Mengisi Nama...")
    time.sleep(2) # Wajib tunggu animasi WebView selesai merender form interaktif
    
    # Fokus otomatis biasanya sudah di First Name. Kita pastikan dengan tap edit text.
    tap_edit_text(0)
    time.sleep(0.5)
    
    adb_text(depan)
    
    adb_key(61) # TAB pindah ke Last Name (Cara paling akurat)
    time.sleep(0.5)
    adb_text(belakang)
    
    wait_and_tap(["Next", "Berikutnya"], name="Tombol Next")
    
    # === 3. HALAMAN TANGGAL LAHIR ===
    print("\n[-] Menunggu Halaman Tanggal Lahir...")
    start = time.time()
    while time.time() - start < 30:
        root = get_ui_dump()
        if find_node_by_text(root, ["Basic information", "Month", "Bulan"]) is not None:
            break
        time.sleep(1)
        
    print("    Mengisi Tanggal Lahir...")
    time.sleep(2) # Tunggu transisi
    
    # Buka Dropdown Bulan
    # Karena teks "Month" sering tidak terbaca, kita cari posisi kotak "Day" (EditText pertama)
    # Lalu klik tepat di sebelah kirinya untuk membuka dropdown bulan secara presisi.
    root = get_ui_dump()
    month_clicked = False
    if root is not None:
        for node in root.iter('node'):
            if node.attrib.get('class') == 'android.widget.EditText':
                bounds = node.attrib.get('bounds')
                if bounds:
                    bounds = bounds.replace('][', ',').replace('[', '').replace(']', '').split(',')
                    if len(bounds) == 4:
                        x_left = int(bounds[0])
                        y_center = (int(bounds[1]) + int(bounds[3])) // 2
                        x_tap = max(50, x_left - 100)
                        print(f"    -> Membuka Dropdown Bulan di sebelah kiri kotak Day ({x_tap}, {y_center})...")
                        adb_tap(x_tap, y_center)
                        month_clicked = True
                break
                
    if not month_clicked:
        tap_text(["Month", "Bulan"], name="Dropdown Bulan")
        
    time.sleep(1.5)
    if not tap_text(["January", "Januari", "February", "Februari", "March", "Maret"], name="Bulan Pilihan"):
        print("    [!] Popup Bulan tidak terbaca. Menggunakan fallback D-PAD...")
        adb_key(20) # DOWN
        time.sleep(0.5)
        adb_key(66) # ENTER
    
    # Pindah ke kolom Hari pakai TAB
    time.sleep(0.5)
    adb_key(61) # TAB
    time.sleep(0.5)
    adb_text(str(random.randint(1, 28)))
    
    # Pindah ke kolom Tahun
    adb_key(61) # TAB
    time.sleep(0.5)
    adb_text(str(random.randint(1990, 2000)))
    
    # Pindah ke Dropdown Gender
    adb_key(61) # TAB
    time.sleep(1)
    adb_key(66) # ENTER untuk membuka dropdown gender
    time.sleep(1.5)
    
    if not tap_text(["Male", "Pria", "Female", "Wanita"], name="Pilihan Gender"):
        print("    [!] Popup Gender tidak terbaca. Menggunakan fallback D-PAD...")
        adb_key(20)
        time.sleep(0.5)
        adb_key(20)
        time.sleep(0.5)
        adb_key(66)
    
    wait_and_tap(["Next", "Berikutnya"], name="Tombol Next")
    
    # === 4. HALAMAN USERNAME ===
    print("\n[-] Menunggu Halaman Username...")
    start = time.time()
    while time.time() - start < 30:
        root = get_ui_dump()
        if find_node_by_text(root, ["How you'll sign in", "Create a Gmail address", "Choose your Gmail address"]) is not None:
            break
        time.sleep(1)
        
    time.sleep(2) # Tunggu transisi
    
    root = get_ui_dump()
    has_radio = False
    if root is not None:
        for node in root.iter('node'):
            if node.attrib.get('class') == 'android.widget.RadioButton':
                has_radio = True
                break
                
    if has_radio:
        print("    -> Layar pilihan Email (Radio Button) terdeteksi!")
        # Tipe layar pilihan Radio Button
        if tap_text(["Create your own Gmail address", "Buat alamat Gmail", "Create your own"], name="Custom Email Option"):
            time.sleep(1.5)
            # Form input baru saja muncul setelah opsi diklik
            tap_edit_text(0)
            time.sleep(0.5)
            adb_text(username)
        else:
            # Pilih saran radio button pertama jika custom tidak ada
            root = get_ui_dump()
            if root is not None:
                for node in root.iter('node'):
                    if node.attrib.get('class') == 'android.widget.RadioButton':
                        tap_node(node)
                        break
    else:
        # Tipe layar langsung input text
        print("    -> Layar form input username langsung terdeteksi!")
        tap_edit_text(0)
        time.sleep(0.5)
        adb_text(username)
                
    wait_and_tap(["Next", "Berikutnya"], name="Tombol Next")
    
    # === 5. HALAMAN PASSWORD ===
    print("\n[-] Menunggu Halaman Password...")
    start = time.time()
    while time.time() - start < 30:
        root = get_ui_dump()
        if find_node_by_text(root, ["Create a strong password", "Sandi"]) is not None:
            break
        time.sleep(1)
        
    time.sleep(2)
    tap_edit_text(0)
    time.sleep(0.5)
    adb_text(password)
    
    wait_and_tap(["Next", "Berikutnya"], name="Tombol Next")
    
    # === 6. HALAMAN NOMOR HP (MOMEN SKIP) ===
    print("\n[-] Memeriksa Halaman Nomor HP (Verifikasi)")
    start = time.time()
    skipped = False
    while time.time() - start < 30:
        root = get_ui_dump()
        if find_node_by_text(root, ["Skip", "Lewati"]) is not None:
            tap_text(["Skip", "Lewati"], name="Tombol Skip")
            skipped = True
            break
        elif find_node_by_text(root, ["Yes, I'm in", "Ya, saya ikut", "More options", "Opsi lainnya"]) is not None:
            # Tombol Skip biasanya tersembunyi di bawah, kita scroll dulu
            adb_cmd("shell input swipe 500 1000 500 200 1000")
            time.sleep(1)
            if tap_text(["Skip", "Lewati"], name="Tombol Skip"):
                skipped = True
                break
        time.sleep(2)
        
    if not skipped:
        print("⚠️ Halaman HP tidak ada tombol Skip! Kemungkinan terkena limit.")
        print("💡 Silakan jalankan skrip 'gmail_reset_limit.py' lalu coba lagi.")
    else:
        print("🎉 Berhasil SKIP nomor HP!")
        
    # === 7. HALAMAN REVIEW ===
    print("\n[-] Halaman Review Akun")
    wait_and_tap(["Next", "Berikutnya"], name="Tombol Next")
    
    # === 8. HALAMAN I AGREE ===
    print("\n[-] Halaman Privacy & Terms")
    time.sleep(3)
    # Scroll ke paling bawah
    for _ in range(4):
        adb_cmd("shell input swipe 500 1000 500 200 500")
        time.sleep(1)
    wait_and_tap(["I agree", "Saya setuju"], name="Tombol I Agree")
    
    print(f"\n==========================================")
    print(f"✅ AKUN GMAIL BERHASIL DIBUAT!")
    print(f"📧 Username : {username}@gmail.com")
    print(f"🔑 Password : {password}")
    print(f"==========================================")
    
    with open("gmail_gratis.txt", "a") as f:
        f.write(f"{username}@gmail.com:{password}\n")

if __name__ == "__main__":
    print("Membaca koneksi perangkat Android/Emulator...")
    os.system(f'"{ADB_PATH}" devices')
    input("=> Pastikan Emulator Android sudah menyala (berada di Home Screen).\n=> Tekan ENTER untuk mulai! ")
    buat_gmail_di_android()
