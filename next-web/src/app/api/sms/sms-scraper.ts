import type { SmsCountry, TempPhoneNumber, SmsMessage } from "@/types";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

// ── Country code → flag emoji ──────────────────────────────────────────
const FLAG_OFFSET = 0x1f1e6 - 0x61; // 'a' → regional indicator A
function countryFlag(code: string): string {
  const lower = code.toLowerCase();
  if (lower.length !== 2) return "🌐";
  return String.fromCodePoint(
    lower.charCodeAt(0) + FLAG_OFFSET,
    lower.charCodeAt(1) + FLAG_OFFSET,
  );
}

// ── Simple in-memory cache ─────────────────────────────────────────────
interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry || Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCache<T>(key: string, data: T, ttlMs: number): void {
  cache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

// ── Fetch helper ───────────────────────────────────────────────────────
async function fetchHtml(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "en-US,en;q=0.9",
    },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching ${url}`);
  }
  return response.text();
}

// ── OTP extraction ─────────────────────────────────────────────────────
function extractOtp(body: string): string | undefined {
  // Match 4-8 digit codes near OTP-related keywords
  const patterns = [
    /(?:code|kode|otp|pin|verif\w*|sandi|password|is)\s*(?:is|:)?\s*(\d{4,8})\b/i,
    /\b(\d{4,8})\s*(?:is your|adalah)\s*(?:code|kode|otp|pin|verif\w*)/i,
    /\b(\d{4,8})\b/,
  ];
  for (const pattern of patterns) {
    const match = body.match(pattern);
    if (match?.[1] && match[1].length >= 4) return match[1];
  }
  return undefined;
}

// ── Scrape Countries ───────────────────────────────────────────────────
export async function scrapeCountries(): Promise<SmsCountry[]> {
  // We use freephonenum.com which has US and Canada primarily
  return [
    {
      name: "United States",
      code: "US",
      slug: "us",
      flag: countryFlag("US"),
      numberCount: 35,
    },
    {
      name: "Canada",
      code: "CA",
      slug: "canada",
      flag: countryFlag("CA"),
      numberCount: 15,
    },
  ];
}

// ── Scrape Phone Numbers ───────────────────────────────────────────────
export async function scrapePhoneNumbers(
  countrySlug: string,
  countryName: string,
  countryCode: string,
): Promise<TempPhoneNumber[]> {
  const cacheKey = `numbers:${countrySlug}`;
  const cached = getCached<TempPhoneNumber[]>(cacheKey);
  if (cached) return cached;

  // freephonenum.com uses /us and /canada
  const html = await fetchHtml(`https://freephonenum.com/${countrySlug}`);

  const numbers: TempPhoneNumber[] = [];
  const seen = new Set<string>();

  // Match links like <a href="/us/receive-sms/8044064234" class="...">
  // and extract text like +1 (804) 406-4234
  const linkPattern =
    /<a[^>]+href="\/([^"]+\/receive-sms\/\d+)"[^>]*class="([^"]*)"[\s\S]*?<span[^>]*>\s*(\+1[\d\s()-]+)\s*<\/span>/gi;

  let linkMatch: RegExpExecArray | null;
  while ((linkMatch = linkPattern.exec(html)) !== null) {
    const slug = linkMatch[1]; // e.g. "us/receive-sms/8044064234"
    const className = linkMatch[2];
    const number = linkMatch[3].replace(/\s+/g, " ").trim();

    // Skip inactive/premium numbers that redirect to login
    if (className.includes("opacity-70")) continue;

    if (seen.has(number)) continue;
    seen.add(number);

    numbers.push({
      number,
      country: countryName,
      countryCode,
      slug,
    });
  }

  if (numbers.length > 0) {
    setCache(cacheKey, numbers, 5 * 60 * 1000); // 5 min
  }

  return numbers;
}

// ── Scrape SMS Messages ────────────────────────────────────────────────
export async function scrapeSmsMessages(
  numberSlug: string,
): Promise<SmsMessage[]> {
  const cacheKey = `sms:${numberSlug}`;
  const cached = getCached<SmsMessage[]>(cacheKey);
  if (cached) return cached;

  let html: string;
  try {
    // numberSlug is e.g. "us/receive-sms/8044064234"
    html = await fetchHtml(`https://freephonenum.com/${numberSlug}`);
  } catch (err) {
    console.error("SMS scrape error:", err);
    return [];
  }

  const messages: SmsMessage[] = [];

  // msg block format:
  // <div class="msg" ...>
  //   ...
  //   <span class="font-bold text-sm">TikTok</span>
  //   ...
  //   <div class="text-ink break-words js-msgtext">[TikTok Ads] ...</div>
  // </div>
  const msgPattern =
    /<div[^>]*class="[^"]*msg[^"]*"[\s\S]*?<span[^>]*class="[^"]*font-bold[^"]*"[^>]*>([^<]+)<\/span>[\s\S]*?<div[^>]*class="[^"]*js-msgtext[^"]*"[^>]*>([\s\S]*?)<\/div>/gi;

  let match: RegExpExecArray | null;
  while ((match = msgPattern.exec(html)) !== null) {
    const from = match[1].trim() || "Unknown";
    const body = match[2].replace(/<[^>]*>/g, "").trim();

    if (body) {
      messages.push({
        from,
        body,
        receivedAt: "Recent", // Freephonenum doesn't easily expose time without JS
        otpCode: extractOtp(body),
      });
    }
  }

  if (messages.length > 0) {
    setCache(cacheKey, messages, 15 * 1000); // 15 sec
  }

  return messages;
}
