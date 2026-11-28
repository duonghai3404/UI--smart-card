import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createCard, createStudent, DemoInputError, updateStudent } from '../lib/demo-store.ts';

const original = JSON.parse(readFileSync(new URL('../../../fixtures/mock-data.json', import.meta.url), 'utf8'));
const copy = () => structuredClone(original);
const input = { studentCode: 'SVDEMO0001', fullName: 'Sinh Viên Demo', email: 'svdemo0001@students.demo.invalid', faculty: 'Công nghệ thông tin', major: 'Kỹ thuật phần mềm', className: 'KTPM26-01', academicYear: '2026-2030' };

test('student and card demo mutations preserve relationships and zero wallet', () => {
  const data = copy();
  const student = createStudent(data, input);
  assert.equal(data.wallets.find((item) => item.studentId === student.id)?.balance, '0');
  assert(data.ledgerAccounts.some((item) => item.walletId === data.wallets.find((wallet) => wallet.studentId === student.id)?.id));
  updateStudent(data, student.id, { ...input, fullName: 'Sinh Viên Đã Sửa' });
  assert.equal(data.users.find((item) => item.id === student.userId)?.fullName, 'Sinh Viên Đã Sửa');
  const card = createCard(data, student.id);
  assert.equal(card.status, 'PENDING');
  assert.equal(data.provisioningHistory.find((item) => item.cardId === card.id)?.status, 'PENDING');
  assert.throws(() => createCard(data, student.id), (error) => error instanceof DemoInputError && error.status === 409);
  assert.equal(data.ledgerEntries.length, original.ledgerEntries.length);
});

test('rejects real-looking email, duplicate code, edits to other seed records and suspended student card', () => {
  const data = copy();
  assert.throws(() => createStudent(data, { ...input, email: 'person@gmail.com' }), DemoInputError);
  createStudent(data, input);
  assert.throws(() => createStudent(data, input), (error) => error.status === 409);
  const other = data.students[2];
  assert.throws(() => updateStudent(data, other.id, { ...input, studentCode: other.studentCode, email: other.email }), (error) => error.status === 403);
  const suspended = data.students.find((item) => item.status === 'SUSPENDED');
  data.cards = data.cards.filter((item) => item.studentId !== suspended.id);
  assert.throws(() => createCard(data, suspended.id), (error) => error.status === 409);
});
