import { NextResponse } from 'next/server';
import { createStudent, demoAvailable, DemoInputError, mutateDemoData, sameOrigin } from '../../../../lib/demo-store';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!demoAvailable()) return NextResponse.json({ error: 'Demo disabled' }, { status: 404 });
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Same-origin request required' }, { status: 403 });
  try {
    const input = await request.json() as unknown;
    const student = await mutateDemoData((data) => createStudent(data, input));
    return NextResponse.json({ data: student }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof DemoInputError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: 'Không thể lưu sinh viên demo.' }, { status: 500 });
  }
}
