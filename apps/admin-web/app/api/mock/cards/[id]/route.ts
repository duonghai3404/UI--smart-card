import { NextResponse } from 'next/server';
import {
  assignOrUpdateCard,
  type CardLifecycleAction,
  demoAvailable,
  DemoInputError,
  mutateDemoData,
  sameOrigin,
} from '../../../../../lib/demo-store';

export const dynamic = 'force-dynamic';

const VALID_ACTIONS = new Set<CardLifecycleAction>(['SUSPEND', 'REACTIVATE', 'REVOKE']);

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!demoAvailable()) return NextResponse.json({ error: 'Demo disabled' }, { status: 404 });
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Same-origin request required' }, { status: 403 });
  try {
    const { id } = await context.params;
    const body = await request.json() as {
      studentId?: unknown;
      activate?: unknown;
      action?: unknown;
      reason?: unknown;
      appletAid?: unknown;
      note?: unknown;
    };
    if (body.studentId !== undefined && typeof body.studentId !== 'string') {
      throw new DemoInputError('Mã sinh viên không hợp lệ.');
    }
    if (body.activate !== undefined && typeof body.activate !== 'boolean') {
      throw new DemoInputError('Trường activate không hợp lệ.');
    }
    if (body.action !== undefined && (typeof body.action !== 'string' || !VALID_ACTIONS.has(body.action as CardLifecycleAction))) {
      throw new DemoInputError('Hành động vòng đời thẻ không hợp lệ.');
    }
    if (body.reason !== undefined && typeof body.reason !== 'string') {
      throw new DemoInputError('Lý do không hợp lệ.');
    }
    if (body.appletAid !== undefined && typeof body.appletAid !== 'string') {
      throw new DemoInputError('Applet AID không hợp lệ.');
    }
    if (body.note !== undefined && typeof body.note !== 'string') {
      throw new DemoInputError('Ghi chú không hợp lệ.');
    }
    const card = await mutateDemoData((data) =>
      assignOrUpdateCard(data, id, {
        studentId: body.studentId as string | undefined,
        activate: body.activate as boolean | undefined,
        action: body.action as CardLifecycleAction | undefined,
        reason: body.reason as string | undefined,
        appletAid: body.appletAid as string | undefined,
        note: body.note as string | undefined,
      }),
    );
    return NextResponse.json({ data: card }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof DemoInputError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: 'Không thể cập nhật thẻ demo.' }, { status: 500 });
  }
}
