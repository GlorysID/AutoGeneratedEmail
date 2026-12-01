import { useEffect, useRef, useState } from "react";
import { EmailAttachment, EmailMessage, TempEmail } from "@/types";
import {
  getAttachment,
  getMailErrorMessage,
  getMessage,
  getMessages,
  isAbortError,
} from "@/mail-api";

interface TempMailPanelProps {
  activeTempEmail: TempEmail | null;
}

export default function TempMailPanel({ activeTempEmail }: TempMailPanelProps) {
  const [messages, setMessages] = useState<EmailMessage[]>([]);
  const [activeMessage, setActiveMessage] = useState<EmailMessage | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [downloadingAttachment, setDownloadingAttachment] = useState("");
  const [error, setError] = useState("");
  const detailController = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!activeTempEmail) return;

    const pollingController = new AbortController();
    let requestInFlight = false;

    const fetchMessages = async (isSilent = false) => {
      if (requestInFlight) return;
      requestInFlight = true;
      if (!isSilent) setLoading(true);

      try {
        const nextMessages = await getMessages(activeTempEmail, pollingController.signal);
        setMessages(nextMessages);
        setError("");
      } catch (requestError) {
        if (!isAbortError(requestError)) setError(getMailErrorMessage(requestError));
      } finally {
        requestInFlight = false;
        if (!isSilent) setLoading(false);
      }
    };

    void fetchMessages();
    const intervalId = window.setInterval(() => void fetchMessages(true), 6000);

    return () => {
      window.clearInterval(intervalId);
      pollingController.abort();
      detailController.current?.abort();
    };
  }, [activeTempEmail]);

  const loadMessageDetail = async (id: string) => {
    if (!activeTempEmail) return;

    detailController.current?.abort();
    const controller = new AbortController();
    detailController.current = controller;
    setLoadingDetail(true);

    try {
      const message = await getMessage(activeTempEmail, id, controller.signal);
      setActiveMessage(message);
      setError("");
    } catch (requestError) {
      if (!isAbortError(requestError)) setError(getMailErrorMessage(requestError));
    } finally {
      if (detailController.current === controller) {
        detailController.current = null;
        setLoadingDetail(false);
      }
    }
  };

  const downloadAttachment = async (attachment: EmailAttachment) => {
    if (!activeTempEmail || !activeMessage) return;

    setDownloadingAttachment(attachment.id);
    setError("");
    try {
      const blob = await getAttachment(activeTempEmail, activeMessage.id, attachment.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = attachment.filename;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (requestError) {
      setError(getMailErrorMessage(requestError));
    } finally {
      setDownloadingAttachment("");
    }
  };

  const formatDate = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString("id-ID");
  };

  return (
    <section className="tab-panel active">
      <div className="panel-intro" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2>Disposable Mail</h2>
          <p>Terima email masuk dan OTP instan. Di-refresh otomatis tiap 6 detik.</p>
          <p style={{ marginTop: "6px", fontSize: "0.85rem" }}>
            Didukung oleh <a href="https://mail.tm" target="_blank" rel="noreferrer">Mail.tm</a>.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}

      {!activeTempEmail ? (
        <div className="card" style={{ alignItems: 'center', justifyContent: 'center', height: '400px', textAlign: 'center' }}>
          <h3>Tidak ada email aktif</h3>
          <p>Silakan buat email di sidebar kiri.</p>
        </div>
      ) : (
        <div className="inbox-view">
          <div className="card" style={{ padding: 0 }}>
            <div style={{ padding: '24px', borderBottom: '3px solid black', display: 'flex', justifyContent: 'space-between' }}>
              <div style={{ fontWeight: 'bold' }}>KOTAK MASUK</div>
              <div style={{ background: 'var(--color-success)', padding: '2px 8px', border: '3px solid black', fontSize: '0.8rem', fontWeight: 'bold' }}>ACTIVE</div>
            </div>
            
            <div style={{ padding: '16px', background: '#f0f0f0', borderBottom: '3px solid black', fontSize: '0.9rem', wordBreak: 'break-all' }}>
              <strong>{activeTempEmail.address}</strong>
            </div>

            <div style={{ overflowY: 'auto', flex: 1, padding: '16px' }}>
              {loading ? (
                <div>Loading...</div>
              ) : messages.length === 0 ? (
                <div style={{ textAlign: 'center', marginTop: '40px', color: 'var(--text-muted)' }}>Kotak masuk kosong.</div>
              ) : (
                messages.map(msg => (
                  <div 
                    key={msg.id} 
                    className={`message-item ${activeMessage?.id === msg.id ? 'active' : ''}`}
                    onClick={() => void loadMessageDetail(msg.id)}
                  >
                    <div style={{ fontWeight: 'bold', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{msg.from}</div>
                    <div style={{ fontSize: '0.9rem', margin: '4px 0' }}>{msg.subject || '(Tanpa Subjek)'}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'right' }}>{formatDate(msg.date)}</div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            {loadingDetail ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
                Memuat pesan...
              </div>
            ) : !activeMessage ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
                Pilih pesan untuk dibaca.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                <div style={{ padding: '24px', borderBottom: '3px solid black' }}>
                  <h3 style={{ fontSize: '1.4rem', marginBottom: '16px' }}>{activeMessage.subject || '(Tanpa Subjek)'}</h3>
                  <div style={{ fontSize: '0.9rem' }}>
                    <strong>Dari:</strong> {activeMessage.from} <br/>
                    <strong>Tanggal:</strong> {formatDate(activeMessage.date)}
                  </div>
                </div>
                
                <div style={{ flex: 1, overflowY: 'auto', padding: '24px', background: '#fdfdfd' }}>
                  {activeMessage.htmlBody ? (
                    <iframe 
                      srcDoc={activeMessage.htmlBody} 
                      sandbox=""
                      referrerPolicy="no-referrer"
                      style={{ width: '100%', height: '100%', border: 'none' }}
                      title="Email Content"
                    />
                  ) : (
                    <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>
                      {activeMessage.textBody || '(Kosong)'}
                    </pre>
                  )}
                </div>
                
                {activeMessage.attachments && activeMessage.attachments.length > 0 && (
                  <div style={{ padding: '16px', borderTop: '3px solid black', background: '#ffebee' }}>
                    <strong>Lampiran:</strong>
                    <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                      {activeMessage.attachments.map(att => (
                        <button
                          key={att.id}
                          type="button"
                          disabled={downloadingAttachment === att.id}
                          onClick={() => void downloadAttachment(att)}
                          style={{ padding: '8px 16px', background: 'white', border: '2px solid black', textDecoration: 'none', color: 'black', fontSize: '0.9rem', fontWeight: 'bold' }}
                        >
                          {downloadingAttachment === att.id ? "Mengunduh..." : att.filename}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
