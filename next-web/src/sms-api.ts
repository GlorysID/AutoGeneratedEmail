import type { SmsCountry, TempPhoneNumber, SmsMessage } from "@/types";

class SmsApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "SmsApiError";
  }
}

export function isSmsAbortError(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

export function getSmsErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Terjadi kesalahan saat memuat data nomor telepon.";
}

async function smsRequest<T>(
  path: string,
  signal?: AbortSignal,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      cache: "no-store",
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new SmsApiError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new SmsApiError(
      `Server mengembalikan respons non-JSON (HTTP ${response.status}).`,
    );
  }

  if (!response.ok) {
    const errorPayload = payload as Record<string, unknown> | null;
    const message =
      typeof errorPayload?.error === "string"
        ? errorPayload.error
        : `Gagal mengambil data (HTTP ${response.status}).`;
    throw new SmsApiError(message, response.status);
  }

  return payload as T;
}

export async function getCountries(
  signal?: AbortSignal,
): Promise<SmsCountry[]> {
  const data = await smsRequest<{ countries: SmsCountry[] }>(
    "/api/sms/countries",
    signal,
  );
  return data.countries;
}

export async function getPhoneNumbers(
  country: SmsCountry,
  signal?: AbortSignal,
): Promise<TempPhoneNumber[]> {
  const params = new URLSearchParams({
    slug: country.slug,
    name: country.name,
    code: country.code,
  });
  const data = await smsRequest<{ numbers: TempPhoneNumber[] }>(
    `/api/sms/numbers?${params}`,
    signal,
  );
  return data.numbers;
}

export async function getSmsMessages(
  numberSlug: string,
  signal?: AbortSignal,
): Promise<SmsMessage[]> {
  const params = new URLSearchParams({ slug: numberSlug });
  const data = await smsRequest<{ messages: SmsMessage[] }>(
    `/api/sms/messages?${params}`,
    signal,
  );
  return data.messages;
}
