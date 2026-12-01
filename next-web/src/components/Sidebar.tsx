import { useState } from "react";
import { TempEmail } from "@/types";
import {
  createMailbox,
  deleteMailbox,
  getMailErrorMessage,
  MailApiError,
} from "@/mail-api";

interface SidebarProps {
  tempEmails: TempEmail[];
  setTempEmails: React.Dispatch<React.SetStateAction<TempEmail[]>>;
  activeTempEmail: TempEmail | null;
  setActiveTempEmail: React.Dispatch<React.SetStateAction<TempEmail | null>>;
  domains: string[];
  domainError: string;
}

export default function Sidebar({
  tempEmails,
  setTempEmails,
  activeTempEmail,
  setActiveTempEmail,
  domains,
  domainError,
}: SidebarProps) {
  const [customPrefix, setCustomPrefix] = useState("");
  const [customDomain, setCustomDomain] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const selectedDomain = domains.includes(customDomain) ? customDomain : domains[0] ?? "";

  const randomLogin = () => {
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    let login = "";
    for (let i = 0; i < 12; i++) {
      login += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return login;
  };

  const generateTempEmail = async (isRandom: boolean) => {
    if (domains.length === 0) {
      setError(domainError || "Domain email masih dimuat. Coba lagi sebentar.");
      return;
    }

    const customLogin = customPrefix.trim().toLowerCase();
    if (
      !isRandom
      && (
        !/^[a-z0-9][a-z0-9_.-]{1,28}[a-z0-9]$/.test(customLogin)
        || customLogin.includes("..")
      )
    ) {
      setError("Nama email harus 3-30 karakter, diawali/diakhiri huruf atau angka, dan tidak memakai titik berurutan.");
      return;
    }

    const customAddress = `${customLogin}@${selectedDomain}`;
    const existing = !isRandom
      ? tempEmails.find((mailbox) => mailbox.address === customAddress)
      : undefined;
    if (existing) {
      setActiveTempEmail(existing);
      setError("Alamat tersebut sudah ada di daftar Anda.");
      return;
    }

    setCreating(true);
    setError("");

    try {
      const attempts = isRandom ? 3 : 1;
      let mailbox: TempEmail | null = null;
      let lastError: unknown;

      for (let attempt = 0; attempt < attempts; attempt++) {
        const login = isRandom ? randomLogin() : customLogin;
        const domain = isRandom
          ? domains[Math.floor(Math.random() * domains.length)]
          : selectedDomain;

        try {
          mailbox = await createMailbox(login, domain);
          break;
        } catch (requestError) {
          lastError = requestError;
          if (!(isRandom && requestError instanceof MailApiError && requestError.status === 422)) {
            throw requestError;
          }
        }
      }

      if (!mailbox) throw lastError;
      setTempEmails((current) => [
        mailbox,
        ...current.filter((item) => item.address !== mailbox.address),
      ]);
      setActiveTempEmail(mailbox);
      if (!isRandom) setCustomPrefix("");
    } catch (requestError) {
      setError(getMailErrorMessage(requestError));
    } finally {
      setCreating(false);
    }
  };

  const deleteTempEmail = (address: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const mailbox = tempEmails.find((item) => item.address === address);
    const filtered = tempEmails.filter(em => em.address !== address);
    setTempEmails(filtered);
    if (activeTempEmail?.address === address) {
      setActiveTempEmail(filtered.length > 0 ? filtered[0] : null);
    }

    if (mailbox) {
      void deleteMailbox(mailbox).catch((requestError: unknown) => {
        setError(`Alamat dihapus dari perangkat, tetapi akun layanan gagal dihapus: ${getMailErrorMessage(requestError)}`);
      });
    }
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="logo-icon">IM</div>
        <div className="logo-text">
          <h1>InfinityMail</h1>
          <p>Otomasi Startup</p>
        </div>
      </div>
      
      <div className="sidebar-section">
        <div className="section-title">Email Temporary</div>
        
        <button
          className="btn btn-sidebar-action"
          disabled={creating || domains.length === 0}
          onClick={() => void generateTempEmail(true)}
        >
          {creating ? "Membuat alamat..." : "+ Generate Acak Instan"}
        </button>

        {(error || domainError) && (
          <div className="alert alert-error" role="alert">
            {error || domainError}
          </div>
        )}

        {!domainError && domains.length === 0 && (
          <div style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>Memuat domain email...</div>
        )}
        
        <div className="form-group" style={{ marginTop: '16px' }}>
          <label>Custom Nama Email</label>
          <div className="input-container">
            <input 
              type="text" 
              className="input-field" 
              placeholder="prefix_custom" 
              value={customPrefix}
              onChange={(e) => setCustomPrefix(e.target.value)}
            />
            <select 
              className="input-field" 
              value={selectedDomain}
              onChange={(e) => setCustomDomain(e.target.value)}
              disabled={domains.length === 0 || creating}
            >
              {domains.map(d => (
                <option key={d} value={d}>@{d}</option>
              ))}
            </select>
          </div>
          <button
            className="btn btn-secondary"
            disabled={creating || domains.length === 0}
            style={{ marginTop: '8px' }}
            onClick={() => void generateTempEmail(false)}
          >
            Buat Email Custom
          </button>
        </div>
        
        <div className="section-title" style={{ marginTop: '24px' }}>Kotak Aktif Anda</div>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {tempEmails.length === 0 ? (
            <div style={{ padding: '10px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>Belum ada email.</div>
          ) : (
            tempEmails.map(email => (
              <div 
                key={email.address} 
                className={`email-item ${activeTempEmail?.address === email.address ? 'active' : ''}`}
                onClick={() => setActiveTempEmail(email)}
              >
                <div style={{ overflow: 'hidden' }}>
                  <div style={{ fontWeight: '700', fontSize: '0.9rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {email.address}
                  </div>
                  <div style={{ fontSize: '0.75rem', marginTop: '4px' }}>
                    {new Date(email.createdAt).toLocaleTimeString()}
                  </div>
                </div>
                <button
                  aria-label={`Hapus ${email.address}`}
                  title="Hapus alamat"
                  onClick={(e) => deleteTempEmail(email.address, e)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2rem' }}
                >
                  ×
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </aside>
  );
}
