import { NextResponse } from 'next/server';

const API_URL = "https://api.tempmail.lol/v2";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const res = await fetch(`${API_URL}/inbox/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    
    if (!res.ok) {
        return NextResponse.json({ error: "Provider error" }, { status: res.status });
    }
    
    const data = await res.json();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: "Failed to create inbox" }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const token = searchParams.get('token');
    
    if (!token) {
      return NextResponse.json({ error: "Token required" }, { status: 400 });
    }

    const res = await fetch(`${API_URL}/inbox?token=${token}`);
    if (!res.ok) {
        return NextResponse.json({ error: "Provider error" }, { status: res.status });
    }
    
    const data = await res.json();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch inbox" }, { status: 500 });
  }
}
