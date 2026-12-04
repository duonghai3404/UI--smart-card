import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Checks Simulator availability through smart-card-BE (/api/v1/health)
 * so the browser never talks directly to the Simulator service.
 */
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
    const body = (await response.json()) as { simulator?: string };
    const connected = body.simulator === 'connected';
    return NextResponse.json(
      { connected, status: connected ? 'UP' : 'DOWN' },
      { status: connected ? 200 : 503 },
    );
  } catch {
    return NextResponse.json({ connected: false, status: 'DOWN' }, { status: 503 });
  }
}
