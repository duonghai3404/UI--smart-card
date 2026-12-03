import { randomUUID } from 'node:crypto';
import { mkdir, open, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import type { Card, DemoData, Student } from './mock-types';

const root = resolve(process.cwd(), '../..');
const fixturePath = resolve(root, 'fixtures/mock-data.json');
const statePath = resolve(root, '.cache/mock-data-state.json');
let writeQueue: Promise<unknown> = Promise.resolve();

export class DemoInputError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

export function demoAvailable() {
  return process.env.NODE_ENV !== 'production' && process.env.MOCK_MODE === 'true';
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  try { return !!origin && !!host && new URL(origin).host === host; }
  catch { return false; }
}

export async function readDemoData(): Promise<DemoData> {
  try { return JSON.parse(await readFile(statePath, 'utf8')) as DemoData; }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    return JSON.parse(await readFile(fixturePath, 'utf8')) as DemoData;
  }
}

async function persist(data: DemoData) {
  await mkdir(dirname(statePath), { recursive: true });
  const temporary = `${statePath}.${randomUUID()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(data, null, 2)}\n`, { flag: 'wx' });
  await rename(temporary, statePath);
}

export function mutateDemoData<T>(operation: (data: DemoData) => T | Promise<T>): Promise<T> {
  const result = writeQueue.then(async () => {
    await mkdir(dirname(statePath), { recursive: true });
    const lockPath = `${statePath}.lock`;
    let lock: Awaited<ReturnType<typeof open>> | undefined;
    for (let attempt = 0; attempt < 100 && !lock; attempt++) {
      try { lock = await open(lockPath, 'wx'); }
      catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
        await setTimeout(20);
      }
    }
    if (!lock) throw new DemoInputError('Nguồn dữ liệu demo đang bận. Thử lại sau.', 503);
    try {
      const data = await readDemoData();
      const value = await operation(data);
      await persist(data);
      return value;
    } finally { await lock.close(); await unlink(lockPath); }
  });
  writeQueue = result.catch(() => undefined);
  return result;
}

type StudentFields = Pick<Student, 'studentCode' | 'fullName' | 'email' | 'faculty' | 'major' | 'className' | 'academicYear'>;
const required: (keyof StudentFields)[] = ['studentCode', 'fullName', 'email', 'faculty', 'major', 'className', 'academicYear'];

function validateFields(input: unknown, data: DemoData, exceptId?: string): StudentFields {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new DemoInputError('Dữ liệu biểu mẫu không hợp lệ.');
  const raw = input as Record<string, unknown>;
  const result = {} as Record<keyof StudentFields, string>;
  for (const key of required) {
    const value = raw[key];
    if (typeof value !== 'string' || !value.trim() || value.trim().length > 100) throw new DemoInputError(`Trường ${key} bắt buộc và tối đa 100 ký tự.`);
    result[key] = value.trim();
  }
  result.studentCode = result.studentCode.toUpperCase();
  result.email = result.email.toLowerCase();
  if (!/^[A-Z0-9_-]{3,20}$/.test(result.studentCode)) {
    throw new DemoInputError('Mã sinh viên chỉ gồm chữ, số, dấu - hoặc _ (3–20 ký tự).');
  }
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(result.email)) {
    throw new DemoInputError('Địa chỉ email không đúng định dạng.');
  }
  if (data.students.some((student) => student.id !== exceptId && (student.studentCode === result.studentCode || student.email === result.email)) || data.users.some((user) => user.email === result.email && data.students.find((student) => student.id === exceptId)?.userId !== user.id)) throw new DemoInputError('Mã sinh viên hoặc email đã tồn tại.', 409);
  return result;
}

export function createStudent(data: DemoData, input: unknown): Student {
  const fields = validateFields(input, data);
  const id = randomUUID(), userId = randomUUID(), walletId = randomUUID();
  const student: Student = { id, userId, ...fields, status: 'ACTIVE', createdAt: new Date().toISOString() };
  data.students.unshift(student);
  data.users.push({ id: userId, email: student.email, fullName: student.fullName, status: 'ACTIVE', role: 'STUDENT', permissions: ['student.read.self', 'card.read.self', 'wallet.read.self', 'transaction.read.self'] });
  data.wallets.push({ id: walletId, studentId: id, currency: 'VND', status: 'ACTIVE', balance: '0' });
  data.ledgerAccounts.push({ id: randomUUID(), walletId, accountCode: `WALLET-${student.studentCode}`, accountType: 'STUDENT_WALLET', currency: 'VND', status: 'ACTIVE' });
  return student;
}

export function updateStudent(data: DemoData, id: string, input: unknown): Student {
  const student = data.students.find((item) => item.id === id);
  if (!student) throw new DemoInputError('Không tìm thấy sinh viên.', 404);
  const fields = validateFields(input, data, id);
  if (fields.studentCode !== student.studentCode) throw new DemoInputError('Không thể đổi mã sinh viên đã tạo.');
  Object.assign(student, fields);
  const user = data.users.find((item) => item.id === student.userId);
  if (user) { user.email = student.email; user.fullName = student.fullName; }
  const card = data.cards.find((item) => item.studentId === id && item.isCurrent);
  if (card) data.auditEvents.unshift({ id: randomUUID(), actorUserId: data.users.find((item) => item.role === 'ADMIN')!.id, studentId: id, cardId: card.id, action: 'STUDENT_UPDATED', createdAt: new Date().toISOString(), description: `Cập nhật hồ sơ sinh viên ${student.studentCode}` });
  return student;
}

export interface CreateCardInput {
  studentId?: string | null;
  appletAid?: string;
  cardType?: string;
}

export type CardLifecycleAction = 'SUSPEND' | 'REACTIVATE' | 'REVOKE';

export interface UpdateCardInput {
  studentId?: string;
  activate?: boolean;
  action?: CardLifecycleAction;
  reason?: string;
  appletAid?: string;
  note?: string;
}

export function createCard(data: DemoData, studentIdOrInput?: string | CreateCardInput | null): Card {
  const input: CreateCardInput =
    typeof studentIdOrInput === 'string'
      ? { studentId: studentIdOrInput }
      : (studentIdOrInput ?? {});
  const studentId = typeof input.studentId === 'string' && input.studentId.trim() ? input.studentId.trim() : null;
  const appletAid = typeof input.appletAid === 'string' && input.appletAid.trim()
    ? input.appletAid.replace(/\s+/g, '').toUpperCase()
    : undefined;
  const cardType = typeof input.cardType === 'string' && input.cardType.trim()
    ? input.cardType.trim().toUpperCase()
    : 'JAVACARD';

  let student: Student | undefined;
  if (studentId) {
    student = data.students.find((item) => item.id === studentId);
    if (!student) throw new DemoInputError('Không tìm thấy sinh viên.', 404);
    if (student.status !== 'ACTIVE') throw new DemoInputError('Chỉ tạo thẻ cho sinh viên đang hoạt động.', 409);
    if (data.cards.some((item) => item.studentId === studentId && item.isCurrent)) {
      throw new DemoInputError('Sinh viên đã có thẻ hiện tại.', 409);
    }
  }

  const id = randomUUID(), number = `SSC-DEMO-${randomUUID().slice(0, 8).toUpperCase()}`;
  const card: Card = {
    id,
    studentId,
    cardNumber: number,
    cardSerial: number,
    cardType,
    status: 'PENDING',
    issuedAt: new Date().toISOString(),
    activatedAt: null,
    isCurrent: !!studentId,
    ...(appletAid ? { appletAid } : {}),
  };
  data.cards.unshift(card);
  data.provisioningHistory.unshift({
    id: randomUUID(),
    cardId: id,
    status: 'PENDING',
    createdAt: card.issuedAt,
    note: student
      ? `Tạo bản ghi thẻ demo cho ${student.studentCode}; chưa ghi hồ sơ Simulator.`
      : 'Tạo phôi thẻ demo chưa gán sinh viên.',
  });
  if (student) {
    data.auditEvents.unshift({
      id: randomUUID(),
      actorUserId: data.users.find((item) => item.role === 'ADMIN')!.id,
      studentId: student.id,
      cardId: id,
      action: 'CARD_CREATED',
      createdAt: card.issuedAt,
      description: `Tạo bản ghi thẻ demo cho ${student.studentCode}; chưa provision`,
    });
  }
  return card;
}

export function assignOrUpdateCard(data: DemoData, cardId: string, input: UpdateCardInput): Card {
  const card = data.cards.find((item) => item.id === cardId);
  if (!card) throw new DemoInputError('Không tìm thấy thẻ.', 404);

  const now = new Date().toISOString();
  const nextStudentId = typeof input.studentId === 'string' && input.studentId.trim()
    ? input.studentId.trim()
    : card.studentId;

  let student: Student | undefined;
  if (nextStudentId) {
    student = data.students.find((item) => item.id === nextStudentId);
    if (!student) throw new DemoInputError('Không tìm thấy sinh viên.', 404);
    if (card.studentId && card.studentId !== nextStudentId) {
      throw new DemoInputError('Thẻ này đã được gán cho sinh viên khác.', 409);
    }
    if (student.status !== 'ACTIVE') {
      throw new DemoInputError('Chỉ gán thẻ cho sinh viên đang hoạt động.', 409);
    }
    if (data.cards.some((item) => item.id !== cardId && item.studentId === nextStudentId && item.isCurrent)) {
      throw new DemoInputError('Sinh viên đã có thẻ hiện tại.', 409);
    }
    card.studentId = nextStudentId;
    card.isCurrent = true;
  }

  if (typeof input.appletAid === 'string' && input.appletAid.trim()) {
    card.appletAid = input.appletAid.replace(/\s+/g, '').toUpperCase();
  }

  if (input.activate) {
    card.status = 'ACTIVE';
    card.activatedAt = card.activatedAt ?? now;
  }

  let auditAction = input.activate ? 'CARD_ACTIVATED' : 'CARD_ASSIGNED';
  let defaultNote = input.activate
    ? 'Đã gán sinh viên và đồng bộ hồ sơ lên Simulator.'
    : 'Đã cập nhật thông tin gán thẻ demo.';

  if (input.action === 'SUSPEND') {
    if (card.status !== 'ACTIVE') {
      throw new DemoInputError('Chỉ có thể tạm dừng thẻ đang ở trạng thái hoạt động (ACTIVE).', 409);
    }
    card.status = 'BLOCKED';
    auditAction = 'CARD_SUSPENDED';
    defaultNote = `Tạm dừng thẻ${input.reason ? ` (${input.reason})` : ''}`;
  } else if (input.action === 'REACTIVATE') {
    if (card.status !== 'BLOCKED') {
      throw new DemoInputError('Chỉ có thể mở khóa thẻ đang bị tạm dừng/khóa (BLOCKED).', 409);
    }
    card.status = 'ACTIVE';
    card.activatedAt = card.activatedAt ?? now;
    auditAction = 'CARD_REACTIVATED';
    defaultNote = `Mở khóa thẻ${input.reason ? ` (${input.reason})` : ''}`;
  } else if (input.action === 'REVOKE') {
    if (card.status === 'REVOKED') {
      throw new DemoInputError('Thẻ đã được thu hồi trước đó.', 409);
    }
    card.status = 'REVOKED';
    card.isCurrent = false;
    auditAction = 'CARD_REVOKED';
    defaultNote = `Thu hồi thẻ vĩnh viễn${input.reason ? ` (${input.reason})` : ''}`;
  }

  const note = typeof input.note === 'string' && input.note.trim()
    ? input.note.trim()
    : defaultNote;

  data.provisioningHistory.unshift({
    id: randomUUID(),
    cardId: card.id,
    status: card.status,
    createdAt: now,
    note,
  });

  if (student) {
    data.auditEvents.unshift({
      id: randomUUID(),
      actorUserId: data.users.find((item) => item.role === 'ADMIN')!.id,
      studentId: student.id,
      cardId: card.id,
      action: auditAction,
      createdAt: now,
      description: `${note} (${student.studentCode} · ${card.cardNumber})`,
    });
  }

  return card;
}
