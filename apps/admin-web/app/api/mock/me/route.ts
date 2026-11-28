import { NextResponse } from 'next/server';
import { demoAvailable, readDemoData } from '../../../../lib/demo-store';

export const dynamic = 'force-dynamic';

function headers(request: Request) {
  const origin = request.headers.get('origin') ?? '';
  const result = new Headers({ 'Cache-Control': 'no-store' });
  if (/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin)) { result.set('Access-Control-Allow-Origin', origin); result.set('Vary', 'Origin'); }
  return result;
}

export async function GET(request: Request) {
  if (!demoAvailable()) return NextResponse.json({ error: 'Demo disabled' }, { status: 404, headers: headers(request) });
  try {
    const data = await readDemoData();
    const id = data.meta.demoStudentId;
    return NextResponse.json({
      meta: { schemaVersion: data.meta.schemaVersion, demoStudentId: id, disclaimer: data.meta.disclaimer },
      students: data.students.filter((item) => item.id === id),
      wallets: data.wallets.filter((item) => item.studentId === id),
      cards: data.cards.filter((item) => item.studentId === id),
      transactions: data.transactions.filter((item) => item.studentId === id),
    }, { headers: headers(request) });
  } catch { return NextResponse.json({ error: 'Demo source unavailable' }, { status: 503, headers: headers(request) }); }
}
