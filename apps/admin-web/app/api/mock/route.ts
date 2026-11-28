import { NextResponse } from 'next/server';
import { demoAvailable, readDemoData } from '../../../lib/demo-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!demoAvailable()) {
    return NextResponse.json({ error: 'Mock mode is disabled' }, { status: 404 });
  }
  try {
    const data = await readDemoData();
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Generate demo fixture first' }, { status: 503 });
  }
}
