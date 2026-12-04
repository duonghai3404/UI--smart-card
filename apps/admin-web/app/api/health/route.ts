import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const backendUrl = (
    process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://127.0.0.1:3000'
  ).replace(/\/+$/, '');
  try {
    const response = await fetch(`${backendUrl}/api/v1/health`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) throw new Error('Backend health request failed');
    const body = (await response.json()) as {
      database?: string;
      simulator?: string;
    };
    return NextResponse.json({
      connected: true,
      database: body.database ?? 'unknown',
      simulator: body.simulator ?? 'disconnected',
    });
  } catch {
    return NextResponse.json(
      { connected: false, database: 'disconnected', simulator: 'disconnected' },
      { status: 503 },
    );
  }
}
