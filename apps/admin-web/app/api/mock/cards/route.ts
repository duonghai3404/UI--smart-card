import { NextResponse } from 'next/server';
import { createCard, demoAvailable, DemoInputError, mutateDemoData, sameOrigin } from '../../../../lib/demo-store';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!demoAvailable()) return NextResponse.json({ error: 'Demo disabled' }, { status: 404 });
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Same-origin request required' }, { status: 403 });
  try {
    const body = await request.json() as { studentId?: unknown };
    if (typeof body.studentId !== 'string') throw new DemoInputError('Thiếu mã sinh viên.');
    const card = await mutateDemoData((data) => createCard(data, body.studentId as string));
    return NextResponse.json({ data: card }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof DemoInputError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: 'Không thể tạo thẻ demo.' }, { status: 500 });
  }
}
