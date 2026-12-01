"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import Sidebar from "@/components/Sidebar";
import TempMailPanel from "@/components/TempMailPanel";
import GmailGeneratorPanel from "@/components/GmailGeneratorPanel";
import DevApiPanel from "@/components/DevApiPanel";
import TempPhonePanel from "@/components/TempPhonePanel";
import { TempEmail } from "@/types";
import { getDomains, getMailErrorMessage, isAbortError } from "@/mail-api";

const EMAILS_STORAGE_KEY = "infinitymail_temp_emails";
const ACTIVE_EMAIL_STORAGE_KEY = "infinitymail_active_email";
const subscribeToHydration = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

function isTempEmail(value: unknown): value is TempEmail {
  if (typeof value !== "object" || value === null) return false;
  const mailbox = value as Record<string, unknown>;
  return typeof mailbox.address === "string"
    && typeof mailbox.login === "string"
    && typeof mailbox.domain === "string"
    && typeof mailbox.createdAt === "number"
    && Number.isFinite(mailbox.createdAt)
    && typeof mailbox.accountId === "string"
    && mailbox.accountId.length > 0
    && typeof mailbox.token === "string"
    && mailbox.token.length > 0
    && mailbox.address === `${mailbox.login}@${mailbox.domain}`;
}

function loadStoredEmails(): TempEmail[] {
  if (typeof window === "undefined") return [];

  try {
    const value: unknown = JSON.parse(localStorage.getItem(EMAILS_STORAGE_KEY) ?? "[]");
    if (!Array.isArray(value)) return [];

    const addresses = new Set<string>();
    return value.filter((mailbox): mailbox is TempEmail => {
      if (!isTempEmail(mailbox) || addresses.has(mailbox.address)) return false;
      addresses.add(mailbox.address);
      return true;
    });
  } catch {
    return [];
  }
}

function loadStoredActiveEmail(): TempEmail | null {
  if (typeof window === "undefined") return null;

  try {
    const value: unknown = JSON.parse(localStorage.getItem(ACTIVE_EMAIL_STORAGE_KEY) ?? "null");
    if (!isTempEmail(value)) return null;
    return loadStoredEmails().find((mailbox) => mailbox.accountId === value.accountId) ?? null;
  } catch {
    return null;
  }
}

export default function Home() {
  const [activeTab, setActiveTab] = useState<"temp-mail" | "gmail-generator" | "dev-api" | "temp-phone">("temp-mail");
  const [tempEmails, setTempEmails] = useState<TempEmail[]>(loadStoredEmails);
  const [activeTempEmail, setActiveTempEmail] = useState<TempEmail | null>(loadStoredActiveEmail);
  const [domains, setDomains] = useState<string[]>([]);
  const [domainError, setDomainError] = useState("");
  const hydrated = useSyncExternalStore(subscribeToHydration, getClientSnapshot, getServerSnapshot);

  useEffect(() => {
    const controller = new AbortController();

    getDomains(controller.signal)
      .then((availableDomains) => {
        setDomains(availableDomains);
        setDomainError("");
      })
      .catch((error: unknown) => {
        if (!isAbortError(error)) setDomainError(getMailErrorMessage(error));
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (hydrated) {
      try {
        localStorage.setItem(EMAILS_STORAGE_KEY, JSON.stringify(tempEmails));
      } catch {
        // The app still works for the current session when storage is blocked.
      }
    }
  }, [tempEmails, hydrated]);

  useEffect(() => {
    if (hydrated) {
      try {
        localStorage.setItem(ACTIVE_EMAIL_STORAGE_KEY, JSON.stringify(activeTempEmail));
      } catch {
        // The app still works for the current session when storage is blocked.
      }
    }
  }, [activeTempEmail, hydrated]);

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      alert("Disalin ke clipboard: " + text);
    } catch {
      alert("Alamat email gagal disalin. Izinkan akses clipboard lalu coba lagi.");
    }
  };

  if (!hydrated) return null;

  return (
    <div className="app-container">
      <Sidebar
        tempEmails={tempEmails}
        setTempEmails={setTempEmails}
        activeTempEmail={activeTempEmail}
        setActiveTempEmail={setActiveTempEmail}
        domains={domains}
        domainError={domainError}
      />

      <main className="main-content">
        <header className="nav-header">
          <nav className="nav-tabs">
            <button
              className={`tab-btn ${activeTab === 'temp-mail' ? 'active' : ''}`}
              onClick={() => setActiveTab('temp-mail')}
            >
              Inbox Temp Mail
            </button>
            <button
              className={`tab-btn ${activeTab === 'gmail-generator' ? 'active' : ''}`}
              onClick={() => setActiveTab('gmail-generator')}
            >
              Gmail Generator
            </button>
            <button
              className={`tab-btn ${activeTab === 'temp-phone' ? 'active' : ''}`}
              onClick={() => setActiveTab('temp-phone')}
            >
              📱 Temp Phone
            </button>
            <button
              className={`tab-btn ${activeTab === 'dev-api' ? 'active' : ''}`}
              onClick={() => setActiveTab('dev-api')}
            >
              API Otomasi
            </button>
          </nav>

          <div className="nav-actions">
            <button
              className="btn btn-secondary"
              disabled={!activeTempEmail}
              onClick={() => {
                if (activeTempEmail) void copyToClipboard(activeTempEmail.address);
              }}
            >
              Salin Email Aktif
            </button>
          </div>
        </header>

        <div className="content-body">
          {activeTab === 'temp-mail' && (
            <TempMailPanel
              key={activeTempEmail?.accountId ?? "empty-inbox"}
              activeTempEmail={activeTempEmail}
            />
          )}
          {activeTab === 'gmail-generator' && (
            <GmailGeneratorPanel />
          )}
          {activeTab === 'temp-phone' && (
            <TempPhonePanel />
          )}
          {activeTab === 'dev-api' && (
            <DevApiPanel />
          )}
        </div>
      </main>
    </div>
  );
}
