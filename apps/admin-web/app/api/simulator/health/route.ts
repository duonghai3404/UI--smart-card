import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const baseUrl = process.env.NEXT_PUBLIC_SIMULATOR_URL ?? 'http://127.0.0.1:8080';
  try {
    const response = await fetch(`${baseUrl}/actuator/health`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) throw new Error('Simulator health request failed');
    const body = (await response.json()) as { status?: string };
    const connected = body.status === 'UP';
    return NextResponse.json({ connected, status: body.status ?? 'UNKNOWN' }, { status: connected ? 200 : 503 });
  } catch {
    return NextResponse.json({ connected: false, status: 'DOWN' }, { status: 503 });
  }
}
