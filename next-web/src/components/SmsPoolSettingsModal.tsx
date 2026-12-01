import { useState, useEffect } from "react";
import { X, Key, CheckCircle2, AlertCircle } from "lucide-react";

interface SmsPoolSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onKeySaved: (key: string) => void;
}

export function SmsPoolSettingsModal({ isOpen, onClose, onKeySaved }: SmsPoolSettingsModalProps) {
  const [apiKey, setApiKey] = useState("");
  const [status, setStatus] = useState<"idle" | "testing" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (isOpen) {
      const savedKey = localStorage.getItem("smspool_api_key") || "";
      setApiKey(savedKey);
      setStatus("idle");
      setMessage("");
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = async () => {
    if (!apiKey.trim()) {
      localStorage.removeItem("smspool_api_key");
      onKeySaved("");
      onClose();
      return;
    }

    setStatus("testing");
    setMessage("Testing API Key...");

    try {
      const res = await fetch("/api/smspool", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "balance", apiKey: apiKey.trim() }),
      });
      const data = await res.json();

      if (res.ok && data.balance !== undefined) {
        setStatus("success");
        setMessage(`Success! Balance: $${data.balance}`);
        localStorage.setItem("smspool_api_key", apiKey.trim());
        onKeySaved(apiKey.trim());
        setTimeout(() => onClose(), 1500);
      } else {
        setStatus("error");
        setMessage(data.error || "Invalid API Key");
      }
    } catch (err: unknown) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Failed to test API Key");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-surface border border-line w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-line flex items-center justify-between bg-surface-hover">
          <div className="flex items-center gap-2">
            <Key className="w-5 h-5 text-accent" />
            <h2 className="font-semibold text-lg">Premium SMS Settings</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 -mr-2 text-muted hover:text-ink hover:bg-line rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 flex flex-col gap-4">
          <p className="text-sm text-muted">
            Enter your <strong>SMSPool API Key</strong> to purchase real, non-VoIP numbers. This key is stored securely in your browser's local storage.
          </p>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium pl-1">SMSPool API Key</label>
            <input
              type="password"
              placeholder="e.g. xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
              value={apiKey}
              onChange={(e) => {
                setApiKey(e.target.value);
                setStatus("idle");
                setMessage("");
              }}
              className="w-full bg-body border border-line rounded-xl px-4 py-3 text-ink focus:outline-none focus:ring-2 focus:ring-accent/50 focus:border-accent transition-all"
            />
          </div>

          {status !== "idle" && (
            <div
              className={`flex items-center gap-2 text-sm p-3 rounded-lg border ${
                status === "testing"
                  ? "bg-accent/10 text-accent border-accent/20"
                  : status === "success"
                  ? "bg-green-500/10 text-green-500 border-green-500/20"
                  : "bg-red-500/10 text-red-500 border-red-500/20"
              }`}
            >
              {status === "testing" && <div className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />}
              {status === "success" && <CheckCircle2 className="w-4 h-4" />}
              {status === "error" && <AlertCircle className="w-4 h-4" />}
              {message}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-line bg-surface-hover flex items-center justify-between gap-4">
          <a
            href="https://www.smspool.net/"
            target="_blank"
            rel="noreferrer"
            className="text-sm text-accent hover:underline flex items-center gap-1"
          >
            Get API Key ↗
          </a>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium hover:bg-line transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={status === "testing"}
              className="px-6 py-2 rounded-lg text-sm font-semibold bg-accent text-white hover:bg-accent/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {status === "testing" ? "Testing..." : "Save Key"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
