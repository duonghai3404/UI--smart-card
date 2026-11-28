import { NextResponse } from 'next/server';
import { demoAvailable, DemoInputError, mutateDemoData, sameOrigin, updateStudent } from '../../../../../lib/demo-store';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!demoAvailable()) return NextResponse.json({ error: 'Demo disabled' }, { status: 404 });
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Same-origin request required' }, { status: 403 });
  try {
    const { id } = await context.params;
    const input = await request.json() as unknown;
    const student = await mutateDemoData((data) => updateStudent(data, id, input));
    return NextResponse.json({ data: student }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof DemoInputError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: 'Không thể sửa sinh viên demo.' }, { status: 500 });
  }
}
