import { useState } from "react";

const MAX_DOT_VARIATIONS = 2048;
const MAX_PLUS_ALIASES = 1000;
const MAX_COMBINED_ALIASES = 10000;

export default function GmailGeneratorPanel() {
  const [gmailBase, setGmailBase] = useState("startupfounder");
  const [gmailDomain, setGmailDomain] = useState("gmail.com");
  const [type, setType] = useState<"dot" | "plus" | "both">("dot");
  const [plusPrefix, setPlusPrefix] = useState("reg");
  const [plusCount, setPlusCount] = useState("50");
  const [aliases, setAliases] = useState<string[]>([]);

  const handleGenerate = () => {
    const normalizedBase = gmailBase.trim().toLowerCase();
    if (normalizedBase.includes("@")) {
      alert("Masukkan hanya nama sebelum @. Pilih domain pada kolom di sebelahnya.");
      return;
    }

    if (
      normalizedBase.length < 6
      || normalizedBase.length > 30
      || !/^[a-z0-9.]+$/.test(normalizedBase)
      || normalizedBase.startsWith(".")
      || normalizedBase.endsWith(".")
      || normalizedBase.includes("..")
    ) {
      alert("Nama Gmail harus 6-30 karakter dan hanya berisi huruf, angka, atau titik yang valid.");
      return;
    }

    const localPart = normalizedBase.replace(/\./g, "");
    if (localPart.length < 6) {
      alert("Nama Gmail harus memiliki minimal 6 huruf atau angka setelah titik diabaikan.");
      return;
    }
    const count = Number(plusCount);
    const normalizedPrefix = plusPrefix.trim().toLowerCase();

    if ((type === "plus" || type === "both") && !/^[a-z0-9_-]{1,20}$/.test(normalizedPrefix)) {
      alert("Sufiks plus harus 1-20 karakter dan hanya berisi huruf, angka, garis bawah, atau tanda minus.");
      return;
    }

    if (
      (type === "plus" || type === "both")
      && (!Number.isInteger(count) || count < 1 || count > MAX_PLUS_ALIASES)
    ) {
      alert(`Jumlah baris harus berupa angka 1-${MAX_PLUS_ALIASES}.`);
      return;
    }

    let results: string[] = [];

    if (type === 'dot' || type === 'both') {
      const dotAliases = generateDotTrick(localPart, gmailDomain);
      if (type === 'dot') {
        results = dotAliases;
      } else {
        const sampleSize = Math.min(
          dotAliases.length,
          50,
          Math.floor(MAX_COMBINED_ALIASES / count),
        );
        for (let i = 0; i < sampleSize; i++) {
          const dotLocal = dotAliases[i].split('@')[0];
          results.push(...generatePlusTrick(dotLocal, gmailDomain, normalizedPrefix, count));
        }
      }
    } else if (type === 'plus') {
      results = generatePlusTrick(localPart, gmailDomain, normalizedPrefix, count);
    }

    setAliases(results);
  };

  function generateDotTrick(local: string, domain: string) {
    const results: string[] = [];

    function recurseCapped(index: number, currentStr: string) {
      if (results.length >= MAX_DOT_VARIATIONS) return;
      
      if (index === local.length - 1) {
        results.push(currentStr + local[index] + '@' + domain);
        return;
      }
      
      recurseCapped(index + 1, currentStr + local[index]);
      recurseCapped(index + 1, currentStr + local[index] + '.');
    }
    
    if (local.length > 0) recurseCapped(0, '');
    return results;
  }

  function generatePlusTrick(local: string, domain: string, prefix: string, count: number) {
    const results: string[] = [];
    for (let i = 0; i < count; i++) {
      results.push(`${local}+${prefix}${1 + i}@${domain}`);
    }
    return results;
  }

  const handleCopyAll = async () => {
    try {
      await navigator.clipboard.writeText(aliases.join('\n'));
      alert("Semua alias disalin!");
    } catch {
      alert("Daftar alias gagal disalin. Izinkan akses clipboard lalu coba lagi.");
    }
  };

  const handleDownload = () => {
    const blob = new Blob([aliases.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gmail_aliases_${Date.now()}.txt`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <section className="tab-panel active">
      <div className="panel-intro">
        <h2>Gmail Unlimited Alias</h2>
        <p>Buat ribuan variasi alamat email legal yang mengarah ke satu inbox utama.</p>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-title">Konfigurasi Alias</div>
          
          <div className="form-group">
            <label>Email Gmail Dasar</label>
            <div className="input-container">
              <input 
                type="text" 
                className="input-field" 
                placeholder="contohemail" 
                value={gmailBase}
                onChange={e => setGmailBase(e.target.value)}
              />
              <select className="input-field" value={gmailDomain} onChange={e => setGmailDomain(e.target.value)}>
                <option value="gmail.com">@gmail.com</option>
                <option value="googlemail.com">@googlemail.com</option>
              </select>
            </div>
          </div>
          
          <div className="form-group">
            <label>Tipe Trik Otomasi</label>
            <div className="input-container">
              <select
                className="input-field"
                value={type}
                onChange={e => setType(e.target.value as "dot" | "plus" | "both")}
              >
                <option value="dot">Dot Trick (c.o.n.t.o.h@gmail.com)</option>
                <option value="plus">Plus Trick (contoh+app1@gmail.com)</option>
                <option value="both">Kombinasi Keduanya</option>
              </select>
            </div>
          </div>

          {(type === 'plus' || type === 'both') && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div className="form-group">
                <label>Sufiks Kata (+)</label>
                <div className="input-container">
                  <input type="text" className="input-field" value={plusPrefix} onChange={e => setPlusPrefix(e.target.value)} />
                </div>
              </div>
              <div className="form-group">
                <label>Jumlah Baris</label>
                <div className="input-container">
                  <input
                    type="number"
                    className="input-field"
                    min="1"
                    max={MAX_PLUS_ALIASES}
                    value={plusCount}
                    onChange={e => setPlusCount(e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          <button className="btn btn-primary" onClick={handleGenerate} style={{ marginTop: '16px' }}>
            Generate List Alias
          </button>
        </div>

        <div className="card" style={{ background: '#e0f7fa' }}>
          <div className="card-title">Cara Kerja</div>
          <div className="alert alert-info">
            <strong>Dot/Titik:</strong> Gmail mengabaikan karakter titik dalam username Anda.
          </div>
          <div className="alert alert-warning" style={{ marginTop: '16px' }}>
            <strong>Plus (+):</strong> Gmail mengabaikan semua karakter setelah tanda plus (+).
          </div>
        </div>
      </div>

      {aliases.length > 0 && (
        <div className="card" style={{ marginTop: '32px' }}>
          <div className="card-title" style={{ justifyContent: 'space-between' }}>
            <span>Hasil ({aliases.length})</span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button className="btn btn-secondary" onClick={() => void handleCopyAll()} style={{ fontSize: '0.8rem', padding: '8px 12px' }}>Salin Semua</button>
              <button className="btn btn-primary" onClick={handleDownload} style={{ fontSize: '0.8rem', padding: '8px 12px' }}>Unduh (.txt)</button>
            </div>
          </div>
          <div style={{ maxHeight: '400px', overflowY: 'auto', background: '#f0f0f0', padding: '16px', border: 'var(--border-width) solid var(--border-color)' }}>
            <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.9rem' }}>
              {aliases.join('\n')}
            </pre>
          </div>
        </div>
      )}
    </section>
  );
}
