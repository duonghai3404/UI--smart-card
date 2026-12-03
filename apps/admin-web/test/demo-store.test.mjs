import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { assignOrUpdateCard, createCard, createStudent, DemoInputError, updateStudent } from '../lib/demo-store.ts';

const original = JSON.parse(readFileSync(new URL('../../../fixtures/mock-data.json', import.meta.url), 'utf8'));
const copy = () => structuredClone(original);
const input = { studentCode: 'SV20260101', fullName: 'Nguyễn Văn An', email: 'an.nguyen@gmail.com', faculty: 'Công nghệ thông tin', major: 'Kỹ thuật phần mềm', className: 'KTPM26-01', academicYear: '2026-2030' };

test('student and card mutations preserve relationships and zero wallet', () => {
  const data = copy();
  const student = createStudent(data, input);
  assert.equal(data.wallets.find((item) => item.studentId === student.id)?.balance, '0');
  assert(data.ledgerAccounts.some((item) => item.walletId === data.wallets.find((wallet) => wallet.studentId === student.id)?.id));
  updateStudent(data, student.id, { ...input, fullName: 'Nguyễn Văn Bình' });
  assert.equal(data.users.find((item) => item.id === student.userId)?.fullName, 'Nguyễn Văn Bình');
  const card = createCard(data, student.id);
  assert.equal(card.status, 'PENDING');
  assert.equal(data.provisioningHistory.find((item) => item.cardId === card.id)?.status, 'PENDING');
  assert.throws(() => createCard(data, student.id), (error) => error instanceof DemoInputError && error.status === 409);
  assert.equal(data.ledgerEntries.length, original.ledgerEntries.length);
});

test('validates student code format, email format, duplicates, and suspended student card', () => {
  const data = copy();
  assert.throws(() => createStudent(data, { ...input, studentCode: 'A' }), DemoInputError);
  assert.throws(() => createStudent(data, { ...input, email: 'not-an-email' }), DemoInputError);
  createStudent(data, input);
  assert.throws(() => createStudent(data, input), (error) => error.status === 409);
  const other = data.students[2];
  const updatedOther = updateStudent(data, other.id, {
    studentCode: other.studentCode,
    email: other.email,
    fullName: 'Tên Đã Cập Nhật',
    faculty: other.faculty,
    major: other.major,
    className: other.className,
    academicYear: other.academicYear,
  });
  assert.equal(updatedOther.fullName, 'Tên Đã Cập Nhật');
  const suspended = data.students.find((item) => item.status === 'SUSPENDED');
  data.cards = data.cards.filter((item) => item.studentId !== suspended.id);
  assert.throws(() => createCard(data, suspended.id), (error) => error.status === 409);
});

test('supports creating unassigned blank card then assigning and activating for a new student', () => {
  const data = copy();
  const blankCard = createCard(data, { studentId: null, appletAid: 'F05353430101' });
  assert.equal(blankCard.studentId, null);
  assert.equal(blankCard.isCurrent, false);
  assert.equal(blankCard.status, 'PENDING');
  assert.equal(blankCard.appletAid, 'F05353430101');

  const student = createStudent(data, input);
  const assigned = assignOrUpdateCard(data, blankCard.id, {
    studentId: student.id,
    activate: true,
    note: 'Ghi TLV lên Simulator thành công',
  });
  assert.equal(assigned.studentId, student.id);
  assert.equal(assigned.isCurrent, true);
  assert.equal(assigned.status, 'ACTIVE');
  assert.ok(assigned.activatedAt);
  assert.throws(
    () => assignOrUpdateCard(data, blankCard.id, { studentId: data.students[1].id }),
    (error) => error instanceof DemoInputError && error.status === 409,
  );
});

test('card lifecycle transitions support suspend, reactivate, revoke and enforce state guards', () => {
  const data = copy();
  const student = createStudent(data, input);
  const card = createCard(data, { studentId: student.id });
  assert.throws(
    () => assignOrUpdateCard(data, card.id, { action: 'SUSPEND' }),
    (error) => error instanceof DemoInputError && error.status === 409,
  );

  assignOrUpdateCard(data, card.id, { activate: true });
  assert.equal(card.status, 'ACTIVE');

  assignOrUpdateCard(data, card.id, { action: 'SUSPEND', reason: 'LOST_CARD' });
  assert.equal(card.status, 'BLOCKED');
  assert.equal(data.auditEvents[0].action, 'CARD_SUSPENDED');

  assignOrUpdateCard(data, card.id, { action: 'REACTIVATE', reason: 'VERIFIED_OWNER' });
  assert.equal(card.status, 'ACTIVE');
  assert.equal(data.auditEvents[0].action, 'CARD_REACTIVATED');

  assignOrUpdateCard(data, card.id, { action: 'REVOKE', reason: 'REPLACED' });
  assert.equal(card.status, 'REVOKED');
  assert.equal(card.isCurrent, false);
  assert.equal(data.auditEvents[0].action, 'CARD_REVOKED');

  assert.throws(
    () => assignOrUpdateCard(data, card.id, { action: 'REACTIVATE' }),
    (error) => error instanceof DemoInputError && error.status === 409,
  );
});
