import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const source = readFileSync(resolve(root, 'fixtures/mock-data.json'));
const mobile = readFileSync(resolve(root, 'apps/student-mobile/assets/mock-data.json'));
assert.deepEqual(source, mobile, 'Mobile fixture differs from shared fixture');
const data = JSON.parse(source.toString('utf8'));
const { students, users, wallets, cards, transactions, ledgerAccounts, ledgerTransactions, ledgerEntries, auditEvents, provisioningHistory } = data;
assert.equal(students.length, 100);
assert.equal(wallets.length, 100);
assert.equal(cards.length, 110);
assert.equal(transactions.length, 500);
assert.equal(ledgerTransactions.length, 500);
assert.equal(ledgerEntries.length, 1000);
assert.equal(provisioningHistory.length, 110);
assert.equal(users.filter((user) => user.role === 'ADMIN').length, 1);
assert.equal(users.filter((user) => user.role === 'CARD_OPERATOR').length, 1);
const validUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ids = new Set();
for (const group of [students, users, wallets, cards, transactions, ledgerAccounts, ledgerTransactions, ledgerEntries, auditEvents, provisioningHistory]) {
  for (const row of group) {
    assert.match(row.id, validUuid);
    assert(!ids.has(row.id), `Duplicate id ${row.id}`);
    ids.add(row.id);
  }
}
const byId = (rows) => new Map(rows.map((row) => [row.id, row]));
const studentsById = byId(students), usersById = byId(users), walletsById = byId(wallets), cardsById = byId(cards), accountsById = byId(ledgerAccounts);
assert(studentsById.has(data.meta.demoStudentId));
const codes = new Set(), emails = new Set(), serials = new Set();
for (const student of students) {
  assert(usersById.has(student.userId));
  assert(!codes.has(student.studentCode)); codes.add(student.studentCode);
  assert(!emails.has(student.email)); emails.add(student.email);
  assert.equal(cards.filter((card) => card.studentId === student.id && card.isCurrent).length, 1);
  assert.equal(wallets.filter((wallet) => wallet.studentId === student.id).length, 1);
}
for (const card of cards) {
  assert(studentsById.has(card.studentId));
  assert(!serials.has(card.cardSerial)); serials.add(card.cardSerial);
  if (!card.isCurrent) assert.equal(card.status, 'REVOKED');
}
for (const wallet of wallets) {
  assert(studentsById.has(wallet.studentId));
  assert(BigInt(wallet.balance) >= 0n);
}
const entriesByTx = new Map();
for (const entry of ledgerEntries) {
  assert(accountsById.has(entry.ledgerAccountId));
  assert(BigInt(entry.amount) > 0n);
  if (!entriesByTx.has(entry.ledgerTransactionId)) entriesByTx.set(entry.ledgerTransactionId, []);
  entriesByTx.get(entry.ledgerTransactionId).push(entry);
}
for (const tx of transactions) {
  assert(studentsById.has(tx.studentId));
  assert(walletsById.has(tx.walletId));
  assert.equal(walletsById.get(tx.walletId).studentId, tx.studentId);
  if (tx.cardId) assert.equal(cardsById.get(tx.cardId)?.studentId, tx.studentId);
  assert.equal(tx.currency, 'VND');
  assert(BigInt(tx.amount) > 0n);
  const time = Date.parse(tx.createdAt);
  assert(time <= Date.parse(data.meta.anchorDate));
  assert(time >= Date.parse(data.meta.anchorDate) - 90 * 86400000);
}
assert(transactions.some((tx) => tx.type === 'TOP_UP'));
assert(transactions.some((tx) => tx.type === 'PAYMENT'));
assert(transactions.some((tx) => tx.createdAt.slice(0, 10) === data.meta.anchorDate.slice(0, 10)));
for (const ledgerTx of ledgerTransactions) {
  const sourceTx = transactions.find((tx) => tx.id === ledgerTx.referenceId);
  assert(sourceTx);
  assert.equal(ledgerTx.status, 'POSTED');
  const entries = entriesByTx.get(ledgerTx.id) ?? [];
  assert.equal(entries.length, 2);
  const debit = entries.filter((entry) => entry.entryType === 'DEBIT').reduce((sum, entry) => sum + BigInt(entry.amount), 0n);
  const credit = entries.filter((entry) => entry.entryType === 'CREDIT').reduce((sum, entry) => sum + BigInt(entry.amount), 0n);
  assert.equal(debit, credit);
  assert.equal(debit, BigInt(sourceTx.amount));
}
for (const wallet of wallets) {
  const account = ledgerAccounts.find((item) => item.walletId === wallet.id);
  assert(account);
  const calculated = ledgerEntries.filter((item) => item.ledgerAccountId === account.id).reduce((sum, item) => sum + (item.entryType === 'CREDIT' ? BigInt(item.amount) : -BigInt(item.amount)), 0n);
  assert.equal(calculated.toString(), wallet.balance);
}
for (const event of auditEvents) assert(studentsById.has(event.studentId) && cardsById.has(event.cardId));
for (const event of provisioningHistory) assert(cardsById.has(event.cardId));
console.log('PASS: fixture counts, UUIDs, relationships, balanced ledger, wallet snapshots, mobile copy');
