import { NextResponse } from "next/server";
import { scrapeCountries } from "../sms-scraper";

export async function GET() {
  try {
    const countries = await scrapeCountries();
    return NextResponse.json({ countries });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Gagal memuat daftar negara.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
