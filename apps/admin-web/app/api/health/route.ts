import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const response = await fetch('http://127.0.0.1:3000/api/v1/health', {
      cache: 'no-store', signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) throw new Error('Backend health request failed');
    return NextResponse.json({ connected: true });
  } catch {
    return NextResponse.json({ connected: false }, { status: 503 });
  }
}
