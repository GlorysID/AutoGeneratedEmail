import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { scrapeSmsMessages } from "../sms-scraper";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const slug = searchParams.get("slug");

  if (!slug) {
    return NextResponse.json(
      { error: "Parameter 'slug' diperlukan." },
      { status: 400 },
    );
  }

  try {
    const messages = await scrapeSmsMessages(slug);
    return NextResponse.json({ messages });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Gagal memuat pesan SMS.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
