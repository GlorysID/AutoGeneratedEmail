import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { scrapePhoneNumbers } from "../sms-scraper";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const slug = searchParams.get("slug");
  const name = searchParams.get("name") ?? "Unknown";
  const code = searchParams.get("code") ?? "XX";

  if (!slug) {
    return NextResponse.json(
      { error: "Parameter 'slug' diperlukan." },
      { status: 400 },
    );
  }

  try {
    const numbers = await scrapePhoneNumbers(slug, name, code);
    return NextResponse.json({ numbers });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal memuat daftar nomor telepon.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
