import { useState, useEffect } from "react";
import { Settings, PhoneCall, Sparkles } from "lucide-react";
import FreeSmsPanel from "./FreeSmsPanel";
import PremiumSmsPanel from "./PremiumSmsPanel";
import { SmsPoolSettingsModal } from "./SmsPoolSettingsModal";

export default function TempPhonePanel() {
  const [mode, setMode] = useState<"free" | "premium">("free");
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [apiKey, setApiKey] = useState("");

  useEffect(() => {
    const savedKey = localStorage.getItem("smspool_api_key");
    if (savedKey) {
      setApiKey(savedKey);
    }
  }, []);

  const handleModeChange = (newMode: "free" | "premium") => {
    if (newMode === "premium" && !apiKey) {
      setIsSettingsOpen(true);
    } else {
      setMode(newMode);
    }
  };

  const handleKeySaved = (key: string) => {
    setApiKey(key);
    if (key) {
      setMode("premium");
    } else {
      setMode("free");
    }
  };

  return (
    <section className="tab-panel active max-w-4xl mx-auto w-full pb-10">
      
      {/* Header and Toggle */}
      <div className="panel-intro flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <h2 className="flex items-center gap-2">
            <PhoneCall className="w-6 h-6 text-accent" />
            Temporary Phone
          </h2>
          <p className="text-muted mt-1 text-sm">
            Terima SMS OTP untuk verifikasi akun. Pilih mode Gratis atau Premium.
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          {/* Toggle Button Group */}
          <div className="flex p-1 bg-surface-hover border border-line rounded-xl">
            <button
              onClick={() => handleModeChange("free")}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                mode === "free" ? "bg-surface shadow-sm border border-line text-ink" : "text-muted hover:text-ink"
              }`}
            >
              Free (Shared)
            </button>
            <button
              onClick={() => handleModeChange("premium")}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-1 ${
                mode === "premium" ? "bg-accent text-white shadow-sm" : "text-muted hover:text-ink"
              }`}
            >
              <Sparkles className="w-4 h-4" />
              Premium
            </button>
          </div>

          <button
            onClick={() => setIsSettingsOpen(true)}
            className="p-2.5 rounded-xl border border-line bg-surface hover:bg-surface-hover text-muted hover:text-ink transition-colors"
            title="Premium API Settings"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>

      {mode === "free" && (
        <div className="bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 p-4 rounded-xl mb-6 text-sm">
          ⚠️ <strong>Peringatan:</strong> Mode Gratis menggunakan nomor publik. Pesan dapat dilihat oleh siapa saja dan ada kemungkinan ditolak (VoIP detected) oleh aplikasi besar.
        </div>
      )}

      {/* Panels */}
      {mode === "free" ? <FreeSmsPanel /> : <PremiumSmsPanel apiKey={apiKey} />}

      {/* Settings Modal */}
      <SmsPoolSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onKeySaved={handleKeySaved}
      />
    </section>
  );
}
