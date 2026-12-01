import { useState, useEffect, useRef } from "react";
import { CheckCircle2, Copy, ShieldCheck, Clock, XCircle, Search } from "lucide-react";

interface PremiumSmsPanelProps {
  apiKey: string;
}

interface SmsPoolCountry {
  ID: string;
  name: string;
  short_name: string;
}

interface SmsPoolService {
  ID: string;
  name: string;
}

interface ActiveOrder {
  order_id: string;
  number: string;
  country: string;
  service: string;
  expires_in: number;
}

export default function PremiumSmsPanel({ apiKey }: PremiumSmsPanelProps) {
  const [balance, setBalance] = useState<string>("...");
  const [countries, setCountries] = useState<SmsPoolCountry[]>([]);
  const [services, setServices] = useState<SmsPoolService[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [selectedCountry, setSelectedCountry] = useState<string>("");
  const [selectedService, setSelectedService] = useState<string>("");
  const [serviceSearch, setServiceSearch] = useState("");
  
  const [ordering, setOrdering] = useState(false);
  const [orderError, setOrderError] = useState("");
  
  const [activeOrder, setActiveOrder] = useState<ActiveOrder | null>(null);
  const [smsText, setSmsText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Reference for interval
  const timerRef = useRef<number | null>(null);

  // Load initial data
  useEffect(() => {
    let isMounted = true;
    const loadData = async () => {
      setLoading(true);
      try {
        // Balance
        const balRes = await fetch("/api/smspool", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "balance", apiKey }),
        });
        const balData = await balRes.json();
        if (isMounted && balData.balance !== undefined) setBalance(balData.balance);

        // Countries
        const cRes = await fetch("/api/smspool", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "countries", apiKey }),
        });
        const cData = await cRes.json();
        if (isMounted && Array.isArray(cData)) setCountries(cData);

        // Services
        const sRes = await fetch("/api/smspool", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "services", apiKey }),
        });
        const sData = await sRes.json();
        if (isMounted && Array.isArray(sData)) setServices(sData);

      } catch (err) {
        console.error("Failed to load SMSPool data", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    loadData();
    return () => { isMounted = false; };
  }, [apiKey]);

  const handlePurchase = async () => {
    if (!selectedCountry || !selectedService) {
      setOrderError("Please select a Country and a Service.");
      return;
    }
    setOrdering(true);
    setOrderError("");

    try {
      const res = await fetch("/api/smspool", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          action: "purchase", 
          apiKey,
          country: selectedCountry,
          service: selectedService 
        }),
      });
      const data = await res.json();

      if (res.ok && data.success === 1) {
        setActiveOrder({
          order_id: data.order_id,
          number: data.number,
          country: data.country,
          service: data.service,
          expires_in: 1200 // Default 20 mins approx
        });
        setSmsText(null);
      } else {
        setOrderError(data.error || "Failed to purchase number (Out of stock or low balance).");
      }
    } catch (err: any) {
      setOrderError(err.message || "Network error while purchasing.");
    } finally {
      setOrdering(false);
    }
  };

  const handleCancel = async () => {
    if (!activeOrder) return;
    try {
      const res = await fetch("/api/smspool", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel", apiKey, orderid: activeOrder.order_id }),
      });
      const data = await res.json();
      if (data.success === 1) {
         setActiveOrder(null);
         setSmsText(null);
         // Refresh balance
         const balRes = await fetch("/api/smspool", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "balance", apiKey }),
         });
         const balData = await balRes.json();
         if (balData.balance !== undefined) setBalance(balData.balance);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Poll for SMS
  useEffect(() => {
    if (!activeOrder || smsText) return;

    const checkSms = async () => {
      try {
        const res = await fetch("/api/smspool", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "check", apiKey, orderid: activeOrder.order_id }),
        });
        const data = await res.json();
        
        // Status 3 = SMS received
        if (data.status === 3 && data.sms) {
          setSmsText(data.full_sms || data.sms);
        } else if (data.status === 6) {
          // Status 6 = Expired/Cancelled
          setActiveOrder(null);
        }
      } catch (err) {
        console.error("SMS check error:", err);
      }
    };

    timerRef.current = window.setInterval(checkSms, 5000); // Check every 5 seconds

    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [activeOrder, apiKey, smsText]);

  const copyNumber = async () => {
    if (activeOrder) {
      await navigator.clipboard.writeText(activeOrder.number);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const filteredServices = services.filter(s => s.name.toLowerCase().includes(serviceSearch.toLowerCase()));

  if (loading) {
    return <div className="text-center py-8 text-muted">Loading SMSPool Data...</div>;
  }

  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-300">
      
      {/* Dashboard Top */}
      <div className="flex items-center justify-between p-4 bg-surface-hover rounded-xl border border-line">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-8 h-8 text-green-500" />
          <div>
            <h3 className="font-semibold text-lg">Premium Active</h3>
            <p className="text-sm text-muted">Connected to SMSPool.net</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-sm text-muted">Balance</p>
          <p className="font-bold text-xl text-accent">${balance}</p>
        </div>
      </div>

      {orderError && <div className="alert alert-error">{orderError}</div>}

      {!activeOrder ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Service Selector */}
          <div className="card">
            <div className="card-title">1. Pilih Layanan (Service)</div>
            <div className="form-group mb-4">
              <div className="input-container relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  type="text"
                  placeholder="Cari layanan (mis. OpenAI, WhatsApp)"
                  value={serviceSearch}
                  onChange={(e) => setServiceSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <div className="max-h-60 overflow-y-auto border border-line rounded-lg bg-body">
              {filteredServices.slice(0, 100).map((s) => (
                <button
                  key={s.ID}
                  onClick={() => setSelectedService(s.ID)}
                  className={`w-full text-left px-4 py-2 text-sm border-b border-line last:border-b-0 hover:bg-surface-hover transition-colors ${selectedService === s.ID ? 'bg-accent/10 text-accent font-semibold' : 'text-ink'}`}
                >
                  {s.name}
                </button>
              ))}
              {filteredServices.length === 0 && (
                <div className="p-4 text-sm text-muted text-center">Service not found.</div>
              )}
            </div>
          </div>

          {/* Country Selector */}
          <div className="card">
            <div className="card-title">2. Pilih Negara (Country)</div>
            <div className="max-h-80 overflow-y-auto border border-line rounded-lg bg-body mt-2">
              {countries.map((c) => (
                <button
                  key={c.ID}
                  onClick={() => setSelectedCountry(c.ID)}
                  className={`w-full text-left px-4 py-2 text-sm border-b border-line last:border-b-0 hover:bg-surface-hover transition-colors ${selectedCountry === c.ID ? 'bg-accent/10 text-accent font-semibold' : 'text-ink'}`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-2 pt-2">
            <button
              onClick={handlePurchase}
              disabled={ordering || !selectedCountry || !selectedService}
              className="btn btn-primary w-full py-3 text-base flex justify-center items-center gap-2"
            >
              {ordering ? "Memproses Order..." : "Beli Nomor Sekarang"}
            </button>
          </div>
        </div>
      ) : (
        /* Active Order View */
        <div className="card border-accent/20 shadow-[0_0_20px_rgba(var(--accent-rgb),0.1)]">
          <div className="text-center pb-6 border-b border-line">
            <p className="text-sm text-muted uppercase tracking-wider mb-2 font-semibold">Active Number</p>
            <div className="text-4xl md:text-5xl font-mono font-bold text-accent mb-4 tracking-tight">
              {activeOrder.number}
            </div>
            <button
              onClick={copyNumber}
              className="inline-flex items-center gap-2 px-6 py-2 rounded-full bg-accent/10 text-accent hover:bg-accent/20 transition-colors font-medium text-sm"
            >
              {copied ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? "Disalin!" : "Salin Nomor"}
            </button>
          </div>

          <div className="py-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg">Pesan SMS Masuk</h3>
              {!smsText && (
                <div className="flex items-center gap-2 text-sm text-amber-500 font-medium">
                  <Clock className="w-4 h-4 animate-spin-slow" />
                  Menunggu SMS...
                </div>
              )}
            </div>

            {smsText ? (
              <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-xl">
                <p className="text-green-600 font-mono text-sm leading-relaxed whitespace-pre-wrap">
                  {smsText}
                </p>
              </div>
            ) : (
              <div className="p-8 text-center bg-surface-hover rounded-xl border border-line border-dashed">
                <p className="text-muted text-sm">
                  Gunakan nomor di atas pada aplikasi <strong>{activeOrder.service}</strong>. 
                  <br/>Tunggu beberapa saat, SMS OTP akan muncul di sini secara otomatis.
                </p>
              </div>
            )}
          </div>

          <div className="pt-4 flex justify-end gap-3 border-t border-line">
            {!smsText && (
               <button
                 onClick={handleCancel}
                 className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"
               >
                 <XCircle className="w-4 h-4" />
                 Batalkan & Refund Saldo
               </button>
            )}
            {smsText && (
               <button
                 onClick={() => { setActiveOrder(null); setSmsText(null); }}
                 className="btn btn-primary"
               >
                 Selesai / Pesan Baru
               </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
