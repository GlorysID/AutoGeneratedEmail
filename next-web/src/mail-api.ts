import { EmailAttachment, EmailMessage, TempEmail } from "@/types";

const API_URL = "/api/mail";

export class MailApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "MailApiError";
  }
}

export function isAbortError(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

export function getMailErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Terjadi kesalahan saat menghubungi layanan email.";
}

export async function getDomains(signal?: AbortSignal) {
  // Tempmail.lol does not list domains, it assigns one randomly
  return ["TempMail.lol (Random)"];
}

export async function createMailbox(login: string, domain: string): Promise<TempEmail> {
  let payload;
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prefix: login || "user" }),
    });
    payload = await res.json();
  } catch (error) {
    throw new MailApiError("Tidak dapat terhubung ke layanan email. Periksa koneksi Anda.");
  }

  if (!payload || !payload.address || !payload.token) {
    throw new MailApiError("Layanan email tidak mengembalikan kredensial kotak masuk yang valid.");
  }

  return {
    address: payload.address,
    login: payload.address.split("@")[0],
    domain: payload.address.split("@")[1],
    createdAt: Date.now(),
    accountId: payload.address,
    token: payload.token,
  };
}

export async function deleteMailbox(mailbox: TempEmail) {
  // TempMail.lol automatically expires emails, no explicit deletion needed
}

export async function getMessages(mailbox: TempEmail, signal?: AbortSignal) {
  let payload;
  try {
    const res = await fetch(`${API_URL}?token=${mailbox.token}`, { signal });
    payload = await res.json();
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new MailApiError("Gagal mengambil pesan.");
  }

  if (!payload || !Array.isArray(payload.emails)) {
    return [];
  }

  return payload.emails.map((msg: any, index: number) => {
    let dateStr = String(msg.date);
    if (typeof msg.date === "number") {
      dateStr = new Date(msg.date > 9999999999 ? msg.date : msg.date * 1000).toISOString();
    }
    
    return {
      id: String(msg.date || Date.now()) + "-" + index,
      from: msg.from || "Pengirim tidak diketahui",
      subject: msg.subject || "",
      date: dateStr,
      textBody: msg.body,
      htmlBody: msg.html,
      attachments: [],
    };
  });
}

export async function getMessage(mailbox: TempEmail, id: string, signal?: AbortSignal) {
  const messages = await getMessages(mailbox, signal);
  const msg = messages.find((m) => m.id === id);
  if (!msg) throw new MailApiError("Detail pesan dari layanan email tidak valid.");
  return msg;
}

export async function getAttachment(
  mailbox: TempEmail,
  messageId: string,
  attachmentId: string,
) {
  throw new MailApiError("Layanan ini tidak mendukung lampiran.");
}
