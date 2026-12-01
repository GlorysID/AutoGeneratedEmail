export default function DevApiPanel() {
  return (
    <section className="tab-panel active">
      <div className="panel-intro">
        <h2>Skrip Integrasi & API</h2>
        <p>Gunakan endpoint resmi Mail.tm atau contoh parser di bawah untuk membaca email dan mengekstrak OTP secara otomatis.</p>
      </div>

      <div className="card" style={{ background: "#e3f2fd" }}>
        <div className="card-title">Endpoint Mail.tm (Gratis tanpa API key)</div>
        <div style={{ marginTop: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
          <div style={{ background: "white", padding: "16px", border: "3px solid black", fontWeight: "bold" }}>
            <span style={{ color: "var(--color-primary)" }}>GET</span> https://api.mail.tm/domains
          </div>
          <div style={{ background: "white", padding: "16px", border: "3px solid black", fontWeight: "bold" }}>
            <span style={{ color: "var(--color-primary)" }}>POST</span> https://api.mail.tm/accounts dan /token
          </div>
          <div style={{ background: "white", padding: "16px", border: "3px solid black", fontWeight: "bold" }}>
            <span style={{ color: "var(--color-primary)" }}>GET</span> https://api.mail.tm/messages (Bearer token)
          </div>
        </div>
        <p>
          Dokumentasi dan layanan disediakan oleh{" "}
          <a href="https://docs.mail.tm" target="_blank" rel="noreferrer">Mail.tm</a>.
        </p>
      </div>

      <div className="card">
        <div className="card-title">Contoh Skrip Python (OTP Parser)</div>
        <div style={{ background: "#282c34", color: "#abb2bf", padding: "24px", borderRadius: "0", border: "3px solid black", overflowX: "auto", fontFamily: "monospace", fontSize: "0.9rem", lineHeight: "1.5" }}>
          <pre>{`import os
import re
import time
import requests

BASE_URL = "https://api.mail.tm"

def json_response(response):
    response.raise_for_status()
    if "json" not in response.headers.get("content-type", "").lower():
        raise RuntimeError("Server tidak mengembalikan JSON")
    return response.json()

def wait_for_otp(address, password, timeout=60):
    session = requests.Session()
    auth = json_response(session.post(
        f"{BASE_URL}/token",
        json={"address": address, "password": password},
        timeout=15,
    ))
    session.headers["Authorization"] = f"Bearer {auth['token']}"
    start = time.time()

    print(f"Menunggu OTP di {address}...")
    while time.time() - start < timeout:
        inbox = json_response(session.get(f"{BASE_URL}/messages", timeout=15))
        messages = inbox.get("hydra:member", [])

        if messages:
            msg_id = messages[0]["id"]
            message = json_response(session.get(
                f"{BASE_URL}/messages/{msg_id}", timeout=15
            ))
            match = re.search(r'\\b\\d{4,6}\\b', message.get("text", ""))
            if match:
                return match.group(0)

        time.sleep(5)

    return None

otp = wait_for_otp(
    os.environ["MAILTM_ADDRESS"],
    os.environ["MAILTM_PASSWORD"],
)
print("OTP Diterima:", otp)`}</pre>
        </div>
      </div>
    </section>
  );
}
