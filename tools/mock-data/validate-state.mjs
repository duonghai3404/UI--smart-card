import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const fixture = JSON.parse(readFileSync(resolve('fixtures/mock-data.json'), 'utf8'));
const state = JSON.parse(readFileSync(resolve('.cache/mock-data-state.json'), 'utf8'));
const byId = (rows) => new Map(rows.map((row) => [row.id, row]));
const students = byId(state.students), wallets = byId(state.wallets), cards = byId(state.cards), accounts = byId(state.ledgerAccounts);
assert.equal(new Set(state.students.map((row) => row.studentCode)).size, state.students.length);
assert.equal(new Set(state.students.map((row) => row.email)).size, state.students.length);
for (const student of state.students) {
  assert(state.users.some((user) => user.id === student.userId));
  assert.equal(state.wallets.filter((wallet) => wallet.studentId === student.id).length, 1);
  assert(state.cards.filter((card) => card.studentId === student.id && card.isCurrent).length <= 1);
}
for (const wallet of state.wallets) {
  assert(students.has(wallet.studentId));
  assert(BigInt(wallet.balance) >= 0n);
  const account = state.ledgerAccounts.find((item) => item.walletId === wallet.id);
  assert(account);
  const balance = state.ledgerEntries.filter((entry) => entry.ledgerAccountId === account.id).reduce((sum, entry) => sum + (entry.entryType === 'CREDIT' ? BigInt(entry.amount) : -BigInt(entry.amount)), 0n);
  assert.equal(wallet.balance, balance.toString());
}
for (const card of state.cards) assert(card.studentId === null || students.has(card.studentId));
for (const event of state.auditEvents) assert(students.has(event.studentId) && cards.has(event.cardId));
for (const event of state.provisioningHistory) assert(cards.has(event.cardId));
for (const entry of state.ledgerEntries) assert(accounts.has(entry.ledgerAccountId));
assert.deepEqual(state.ledgerTransactions, fixture.ledgerTransactions, 'Posted ledger transactions must not change');
assert.deepEqual(state.ledgerEntries, fixture.ledgerEntries, 'Posted ledger entries must not change');
assert.deepEqual(state.transactions, fixture.transactions, 'Authorized transaction history must not be synthesized by UI CRUD');
console.log(`PASS: persisted demo state has ${students.size} students, ${wallets.size} wallets, ${cards.size} cards; wallet and immutable ledger invariants hold`);
