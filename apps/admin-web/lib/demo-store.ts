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
  if (!/^SVDEMO\d{4,6}$/.test(result.studentCode) && !(exceptId === data.meta.demoStudentId && data.students.find((item) => item.id === exceptId)?.studentCode === result.studentCode)) throw new DemoInputError('Mã demo phải có dạng SVDEMO0001.');
  if (!/^[^\s@]+@[^\s@]+\.demo\.invalid$/.test(result.email)) throw new DemoInputError('Chỉ dùng email giả với miền .demo.invalid.');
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
  data.ledgerAccounts.push({ id: randomUUID(), walletId, accountCode: `DEMO-WALLET-${student.studentCode}`, accountType: 'STUDENT_WALLET', currency: 'VND', status: 'ACTIVE' });
  return student;
}

export function updateStudent(data: DemoData, id: string, input: unknown): Student {
  const student = data.students.find((item) => item.id === id);
  if (!student) throw new DemoInputError('Không tìm thấy sinh viên.', 404);
  if (!student.studentCode.startsWith('SVDEMO') && id !== data.meta.demoStudentId) throw new DemoInputError('Chỉ chỉnh sửa sinh viên demo đã chọn hoặc bản ghi mới.', 403);
  const fields = validateFields(input, data, id);
  if (fields.studentCode !== student.studentCode) throw new DemoInputError('Không thể đổi mã sinh viên đã tạo.');
  Object.assign(student, fields);
  const user = data.users.find((item) => item.id === student.userId);
  if (user) { user.email = student.email; user.fullName = student.fullName; }
  const card = data.cards.find((item) => item.studentId === id && item.isCurrent);
  if (card) data.auditEvents.unshift({ id: randomUUID(), actorUserId: data.users.find((item) => item.role === 'ADMIN')!.id, studentId: id, cardId: card.id, action: 'STUDENT_UPDATED', createdAt: new Date().toISOString(), description: `Cập nhật hồ sơ demo ${student.studentCode}` });
  return student;
}

export function createCard(data: DemoData, studentId: string): Card {
  const student = data.students.find((item) => item.id === studentId);
  if (!student) throw new DemoInputError('Không tìm thấy sinh viên.', 404);
  if (student.status !== 'ACTIVE') throw new DemoInputError('Chỉ tạo thẻ cho sinh viên đang hoạt động.', 409);
  if (data.cards.some((item) => item.studentId === studentId && item.isCurrent)) throw new DemoInputError('Sinh viên đã có thẻ hiện tại.', 409);
  const id = randomUUID(), number = `SSC-DEMO-${randomUUID().slice(0, 8).toUpperCase()}`;
  const card: Card = { id, studentId, cardNumber: number, cardSerial: number, cardType: 'JAVACARD', status: 'PENDING', issuedAt: new Date().toISOString(), activatedAt: null, isCurrent: true };
  data.cards.unshift(card);
  data.provisioningHistory.unshift({ id: randomUUID(), cardId: id, status: 'PENDING', createdAt: card.issuedAt, note: 'Chỉ tạo bản ghi demo. Chưa chạy Applet, cấp khóa hay kiểm tra PIN.' });
  data.auditEvents.unshift({ id: randomUUID(), actorUserId: data.users.find((item) => item.role === 'ADMIN')!.id, studentId, cardId: id, action: 'CARD_CREATED', createdAt: card.issuedAt, description: `Tạo bản ghi thẻ demo cho ${student.studentCode}; chưa provision` });
  return card;
}
