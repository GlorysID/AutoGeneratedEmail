import imaplib
import email
import os
import re
import time

# ================= GMAIL CONFIGURATION =================
# Set GMAIL_USER dan GMAIL_APP_PASSWORD melalui environment variable.
GMAIL_USER = os.environ.get("GMAIL_USER", "").strip()
GMAIL_APP_PASSWORD = os.environ.get("GMAIL_APP_PASSWORD", "").replace(" ", "")
# =======================================================

def dapatkan_otp_gmail(target_alias, timeout_seconds=120, interval=5):
    """
    Menghubungkan ke kotak masuk Gmail asli Anda via IMAP dan mencari email
    yang dikirim ke target alias tertentu (contoh: email_asli_anda+alias123@gmail.com)
    untuk mendapatkan kode OTP 4-6 digit secara otomatis.
    """
    if not GMAIL_USER or not GMAIL_APP_PASSWORD:
        raise RuntimeError("Set GMAIL_USER dan GMAIL_APP_PASSWORD sebelum menjalankan skrip.")

    print("[-] Menghubungkan ke imap.gmail.com...")
    waktu_mulai = time.time()
    
    while time.time() - waktu_mulai < timeout_seconds:
        try:
            # Login ke Gmail IMAP menggunakan SSL
            mail = imaplib.IMAP4_SSL("imap.gmail.com")
            mail.login(GMAIL_USER, GMAIL_APP_PASSWORD)
            mail.select("inbox")
            
            # Cari email belum terbaca (UNSEEN)
            status, data = mail.search(None, 'UNSEEN')
            if status == 'OK':
                email_ids = data[0].split()
                # Loop dari email paling baru
                for email_id in reversed(email_ids):
                    status, msg_data = mail.fetch(email_id, '(RFC822)')
                    if status == 'OK':
                        raw_email = msg_data[0][1]
                        msg = email.message_from_bytes(raw_email)
                        
                        # Pastikan email dikirim ke alamat alias yang tepat
                        penerima = msg.get("To", "")
                        if target_alias in penerima:
                            # Ambil isi email
                            body_teks = ""
                            if msg.is_multipart():
                                for bagian in msg.walk():
                                    if bagian.get_content_type() == "text/plain":
                                        body_teks = bagian.get_payload(decode=True).decode()
                                        break
                            else:
                                body_teks = msg.get_payload(decode=True).decode()
                            
                            print(f"[!] Email masuk ke {target_alias} ditemukan!")
                            print(f"[!] Dari: {msg.get('From')} | Subjek: {msg.get('Subject')}")
                            
                            # Cari OTP angka 4-6 digit
                            cocok_otp = re.search(r'\b\d{4,6}\b', body_teks)
                            if cocok_otp:
                                # Tandai email sebagai terbaca (seen) agar tidak diproses ganda
                                mail.store(email_id, '+FLAGS', '\\Seen')
                                mail.logout()
                                return cocok_otp.group(0)
            mail.logout()
        except Exception as e:
            print(f"[x] Error IMAP: {e}")
            
        time.sleep(interval)
        
    print("[x] Waktu habis. OTP tidak ditemukan.")
    return None

if __name__ == "__main__":
    email_registrasi = os.environ.get("GMAIL_TARGET_ALIAS", "").strip()
    if not email_registrasi:
        raise RuntimeError("Set GMAIL_TARGET_ALIAS ke alias yang ingin dipantau.")

    print(f"[*] Menunggu OTP untuk: {email_registrasi}")
    otp = dapatkan_otp_gmail(email_registrasi, timeout_seconds=120)

    if otp:
        print(f"[+] KODE VERIFIKASI GMAIL: {otp}")
    else:
        print("[x] Tidak ada OTP ditemukan dalam 2 menit.")
