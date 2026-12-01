import { useEffect, useRef, useState } from "react";
import type { SmsCountry, TempPhoneNumber, SmsMessage } from "@/types";
import {
  getCountries,
  getPhoneNumbers,
  getSmsMessages,
  getSmsErrorMessage,
  isSmsAbortError,
} from "@/sms-api";

export default function FreeSmsPanel() {
  const [countries, setCountries] = useState<SmsCountry[]>([]);
  const [selectedCountry, setSelectedCountry] = useState<SmsCountry | null>(null);
  const [phoneNumbers, setPhoneNumbers] = useState<TempPhoneNumber[]>([]);
  const [selectedNumber, setSelectedNumber] = useState<TempPhoneNumber | null>(null);
  const [messages, setMessages] = useState<SmsMessage[]>([]);
  const [loadingCountries, setLoadingCountries] = useState(true);
  const [loadingNumbers, setLoadingNumbers] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState("");
  const [copiedText, setCopiedText] = useState("");
  const [countrySearch, setCountrySearch] = useState("");
  const smsController = useRef<AbortController | null>(null);

  // ── Load countries on mount ──────────────────────────────────────────
  useEffect(() => {
    const controller = new AbortController();
    setLoadingCountries(true);

    getCountries(controller.signal)
      .then((data) => {
        setCountries(data);
        setError("");
      })
      .catch((err: unknown) => {
        if (!isSmsAbortError(err)) setError(getSmsErrorMessage(err));
      })
      .finally(() => setLoadingCountries(false));

    return () => controller.abort();
  }, []);

  // ── Load phone numbers when country selected ────────────────────────
  useEffect(() => {
    if (!selectedCountry) {
      setPhoneNumbers([]);
      setSelectedNumber(null);
      setMessages([]);
      return;
    }

    const controller = new AbortController();
    setLoadingNumbers(true);
    setSelectedNumber(null);
    setMessages([]);

    getPhoneNumbers(selectedCountry, controller.signal)
      .then((data) => {
        setPhoneNumbers(data);
        setError("");
      })
      .catch((err: unknown) => {
        if (!isSmsAbortError(err)) setError(getSmsErrorMessage(err));
      })
      .finally(() => setLoadingNumbers(false));

    return () => controller.abort();
  }, [selectedCountry]);

  // ── Poll SMS messages when number selected ──────────────────────────
  useEffect(() => {
    if (!selectedNumber) {
      setMessages([]);
      return;
    }

    smsController.current?.abort();
    const controller = new AbortController();
    smsController.current = controller;
    let requestInFlight = false;

    const fetchMessages = async (isSilent = false) => {
      if (requestInFlight) return;
      requestInFlight = true;
      if (!isSilent) setLoadingMessages(true);

      try {
        const data = await getSmsMessages(selectedNumber.slug, controller.signal);
        setMessages(data);
        setError("");
      } catch (err: unknown) {
        if (!isSmsAbortError(err)) setError(getSmsErrorMessage(err));
      } finally {
        requestInFlight = false;
        if (!isSilent) setLoadingMessages(false);
      }
    };

    void fetchMessages();
    const intervalId = window.setInterval(() => void fetchMessages(true), 10000);

    return () => {
      window.clearInterval(intervalId);
      controller.abort();
    };
  }, [selectedNumber]);

  // ── Copy to clipboard ───────────────────────────────────────────────
  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(text);
      setTimeout(() => setCopiedText(""), 2000);
    } catch {
      setError("Gagal menyalin ke clipboard.");
    }
  };

  // ── Filter countries ────────────────────────────────────────────────
  const filteredCountries = countrySearch.trim()
    ? countries.filter(
        (c) =>
          c.name.toLowerCase().includes(countrySearch.toLowerCase()) ||
          c.code.toLowerCase().includes(countrySearch.toLowerCase()),
      )
    : countries;

  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-300">
      {error && <div className="alert alert-error" role="alert">{error}</div>}

      {/* ── Country Selector ────────────────────────────────────────── */}
      {!selectedCountry ? (
        <div className="card">
          <div className="card-title">🌍 Pilih Negara</div>
          <div className="form-group">
            <div className="input-container">
              <input
                type="text"
                className="input-field"
                placeholder="Cari negara..."
                value={countrySearch}
                onChange={(e) => setCountrySearch(e.target.value)}
              />
            </div>
          </div>

          {loadingCountries ? (
            <div style={{ textAlign: "center", padding: "40px", color: "var(--text-muted)" }}>
              Memuat daftar negara...
            </div>
          ) : filteredCountries.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px", color: "var(--text-muted)" }}>
              {countrySearch ? "Tidak ada negara yang cocok." : "Tidak ada negara tersedia."}
            </div>
          ) : (
            <div className="country-grid">
              {filteredCountries.map((country) => (
                <button
                  key={country.code}
                  className="country-card"
                  onClick={() => {
                    setSelectedCountry(country);
                    setCountrySearch("");
                  }}
                >
                  <span className="country-flag">{country.flag}</span>
                  <div className="country-info">
                    <div className="country-name">{country.name}</div>
                    <div className="country-count">{country.numberCount} nomor aktif</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* ── Breadcrumb / Back ───────────────────────────────────── */}
          <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
            <button
              className="btn"
              onClick={() => {
                setSelectedCountry(null);
                setSelectedNumber(null);
              }}
              style={{ padding: "8px 14px", fontSize: "0.85rem" }}
            >
              ← Kembali
            </button>
            <div style={{ fontWeight: 700, fontSize: "1.1rem" }}>
              {selectedCountry.flag} {selectedCountry.name}
            </div>
            {selectedNumber && (
              <>
                <span style={{ color: "var(--text-muted)" }}>›</span>
                <div style={{ fontWeight: 700, fontSize: "1.1rem" }}>
                  {selectedNumber.number}
                </div>
                <button
                  className="btn"
                  onClick={() => setSelectedNumber(null)}
                  style={{ padding: "8px 14px", fontSize: "0.85rem" }}
                >
                  Ganti Nomor
                </button>
              </>
            )}
          </div>

          {/* ── Phone Numbers List / SMS Inbox ──────────────────────── */}
          {!selectedNumber ? (
            <div className="card">
              <div className="card-title">📞 Pilih Nomor Telepon</div>

              {loadingNumbers ? (
                <div style={{ textAlign: "center", padding: "40px", color: "var(--text-muted)" }}>
                  Memuat nomor telepon...
                </div>
              ) : phoneNumbers.length === 0 ? (
                <div style={{ textAlign: "center", padding: "40px", color: "var(--text-muted)" }}>
                  Tidak ada nomor aktif untuk negara ini.
                </div>
              ) : (
                <div className="phone-grid">
                  {phoneNumbers.map((phone) => (
                    <button
                      key={phone.slug}
                      className="phone-card"
                      onClick={() => setSelectedNumber(phone)}
                    >
                      <div className="phone-number">{phone.number}</div>
                      <div className="phone-action">Lihat SMS →</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="card" style={{ padding: 0 }}>
              {/* ── Inbox Header ──────────────────────────────────────── */}
              <div
                style={{
                  padding: "20px 24px",
                  borderBottom: "3px solid black",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div>
                  <div style={{ fontWeight: "bold", fontSize: "1.1rem" }}>
                    📥 SMS INBOX
                  </div>
                  <div style={{ fontSize: "0.9rem", marginTop: "4px", color: "var(--text-muted)" }}>
                    {selectedNumber.number}
                  </div>
                </div>
                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                  <span className="pulse-indicator" />
                  <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                    Auto-refresh
                  </span>
                  <button
                    className="btn"
                    onClick={() => void copyToClipboard(selectedNumber.number)}
                    style={{ padding: "6px 12px", fontSize: "0.8rem" }}
                  >
                    {copiedText === selectedNumber.number ? "✓ Disalin!" : "📋 Salin Nomor"}
                  </button>
                </div>
              </div>

              {/* ── Messages ──────────────────────────────────────────── */}
              <div style={{ padding: "16px", minHeight: "350px", maxHeight: "550px", overflowY: "auto" }}>
                {loadingMessages ? (
                  <div style={{ textAlign: "center", padding: "60px 0", color: "var(--text-muted)" }}>
                    Memuat pesan SMS...
                  </div>
                ) : messages.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "60px 0", color: "var(--text-muted)" }}>
                    <div style={{ fontSize: "2rem", marginBottom: "12px" }}>📭</div>
                    Belum ada SMS masuk. Tunggu OTP Anda...
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    {messages.map((msg, idx) => (
                      <div key={idx} className="sms-message">
                        <div className="sms-header">
                          <span className="sms-from">{msg.from}</span>
                          <span className="sms-time">{msg.receivedAt}</span>
                        </div>
                        <div className="sms-body">{msg.body}</div>
                        {msg.otpCode && (
                          <button
                            className="otp-badge"
                            onClick={() => void copyToClipboard(msg.otpCode!)}
                            title="Klik untuk menyalin kode OTP"
                          >
                            {copiedText === msg.otpCode
                              ? "✓ Disalin!"
                              : `🔑 OTP: ${msg.otpCode}`}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
