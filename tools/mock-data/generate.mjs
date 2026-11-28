import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const output = resolve(root, 'fixtures/mock-data.json');
const mobileOutput = resolve(root, 'apps/student-mobile/assets/mock-data.json');
const dayStart = Date.parse('2026-11-28T00:00:00.000Z');
const anchor = Date.parse('2026-11-28T23:59:59.000Z');
let state = 0x5c2026;
function random() {
  state ^= state << 13;
  state ^= state >>> 17;
  state ^= state << 5;
  return (state >>> 0) / 4294967296;
}
const pick = (items) => items[Math.floor(random() * items.length)];
const uuid = (type, number) => {
  const hex = createHash('sha256').update(`ssc-demo-v1:${type}:${number}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};
const isoDay = (daysAgo, hour = 8) => new Date(dayStart - daysAgo * 86400000 + hour * 3600000).toISOString();
const surnames = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Võ', 'Vũ', 'Đặng', 'Bùi'];
const middles = ['Minh', 'Gia', 'Thanh', 'Hải', 'Ngọc', 'Quang', 'Thu', 'Đức', 'Bảo', 'Thảo'];
const given = ['An', 'Bình', 'Chi', 'Dũng', 'Hà', 'Huy', 'Khang', 'Linh', 'Mai', 'Nam', 'Phúc', 'Quỳnh', 'Trang', 'Vy'];
const programs = [
  ['Công nghệ thông tin', 'Kỹ thuật phần mềm', 'KTPM'],
  ['Công nghệ thông tin', 'Hệ thống thông tin', 'HTTT'],
  ['Kinh tế', 'Quản trị kinh doanh', 'QTKD'],
  ['Kinh tế', 'Kế toán', 'KT'],
  ['Điện - Điện tử', 'Kỹ thuật điện tử', 'DT'],
  ['Ngoại ngữ', 'Ngôn ngữ Anh', 'NNA'],
];
const merchants = ['Căng tin A', 'Căng tin B', 'Nhà sách', 'Quầy in tài liệu', 'Cửa hàng sinh viên'];
const students = [], users = [], wallets = [], cards = [], transactions = [];
const ledgerAccounts = [], ledgerTransactions = [], ledgerEntries = [], auditEvents = [], provisioningHistory = [];
const clearingId = uuid('ledger-account', 1001);
const merchantId = uuid('ledger-account', 1002);
ledgerAccounts.push(
  { id: clearingId, walletId: null, accountCode: 'DEMO-CLEARING', accountType: 'SYSTEM_CLEARING', currency: 'VND', status: 'ACTIVE' },
  { id: merchantId, walletId: null, accountCode: 'DEMO-MERCHANT', accountType: 'MERCHANT_SETTLEMENT', currency: 'VND', status: 'ACTIVE' },
);
const admin = { id: uuid('user', 1001), email: 'admin@ssc.demo.invalid', fullName: 'Quản trị viên Demo', status: 'ACTIVE', role: 'ADMIN', permissions: ['dashboard.read', 'student.read', 'card.read', 'wallet.read', 'transaction.read', 'audit.read'] };
const operator = { id: uuid('user', 1002), email: 'operator@ssc.demo.invalid', fullName: 'Nhân viên thẻ Demo', status: 'ACTIVE', role: 'CARD_OPERATOR', permissions: ['student.read', 'card.read'] };
users.push(admin, operator);

for (let i = 0; i < 100; i++) {
  const id = uuid('student', i);
  const userId = uuid('user', i);
  const walletId = uuid('wallet', i);
  const cardId = uuid('card', i);
  const name = `${surnames[i % surnames.length]} ${middles[Math.floor(i / 10)]} ${given[(i * 7) % given.length]}`;
  const program = programs[i % programs.length];
  const studentStatus = i >= 96 ? 'GRADUATED' : i >= 90 ? 'SUSPENDED' : 'ACTIVE';
  const cardStatus = i >= 90 ? 'BLOCKED' : i >= 80 ? 'PENDING' : 'ACTIVE';
  const code = `SV2026${String(i + 1).padStart(4, '0')}`;
  const email = `${code.toLowerCase()}@students.demo.invalid`;
  users.push({ id: userId, email, fullName: name, status: studentStatus === 'SUSPENDED' ? 'LOCKED' : 'ACTIVE', role: 'STUDENT', permissions: ['student.read.self', 'card.read.self', 'wallet.read.self', 'transaction.read.self'] });
  students.push({ id, userId, studentCode: code, fullName: name, email, faculty: program[0], major: program[1], className: `${program[2]}26-${String(Math.floor(i / 25) + 1).padStart(2, '0')}`, academicYear: '2026-2030', status: studentStatus, createdAt: isoDay(120) });
  wallets.push({ id: walletId, studentId: id, currency: 'VND', status: 'ACTIVE', balance: '0' });
  ledgerAccounts.push({ id: uuid('ledger-account', i), walletId, accountCode: `DEMO-WALLET-${code}`, accountType: 'STUDENT_WALLET', currency: 'VND', status: 'ACTIVE' });
  cards.push({ id: cardId, studentId: id, cardNumber: `SSC-2026-${String(i + 1).padStart(6, '0')}`, cardSerial: `SSC-2026-${String(i + 1).padStart(6, '0')}`, cardType: 'JAVACARD', status: cardStatus, issuedAt: isoDay(119), activatedAt: cardStatus === 'PENDING' ? null : isoDay(118), isCurrent: true });
  provisioningHistory.push({ id: uuid('provisioning', i), cardId, status: cardStatus === 'PENDING' ? 'PENDING' : 'COMPLETED', createdAt: isoDay(119), note: 'Bản ghi lịch sử demo; không có khóa hoặc PIN' });
  auditEvents.push({ id: uuid('audit', i), actorUserId: admin.id, studentId: id, cardId, action: 'CARD_CREATED', createdAt: isoDay(119), description: `Tạo thẻ demo cho ${code}` });
  if (i < 10) {
    const oldId = uuid('historical-card', i);
    cards.push({ id: oldId, studentId: id, cardNumber: `SSC-2025-${String(i + 1).padStart(6, '0')}`, cardSerial: `SSC-2025-${String(i + 1).padStart(6, '0')}`, cardType: 'JAVACARD', status: 'REVOKED', issuedAt: isoDay(360), activatedAt: isoDay(359), isCurrent: false });
    provisioningHistory.push({ id: uuid('historical-provisioning', i), cardId: oldId, status: 'COMPLETED', createdAt: isoDay(360), note: 'Thẻ demo đã được thay thế' });
    auditEvents.push({ id: uuid('historical-audit', i), actorUserId: operator.id, studentId: id, cardId: oldId, action: 'CARD_REVOKED', createdAt: isoDay(120), description: `Thay thế thẻ demo của ${code}` });
  }
}

let txNumber = 0;
function post(studentIndex, type, amount, daysAgo, description) {
  const student = students[studentIndex];
  const wallet = wallets[studentIndex];
  const card = cards.find((item) => item.studentId === student.id && item.isCurrent);
  const id = uuid('transaction', txNumber);
  const ledgerId = uuid('ledger-transaction', txNumber);
  const createdAt = isoDay(daysAgo, 8 + (txNumber % 11));
  const direction = type === 'TOP_UP' ? 'CREDIT' : 'DEBIT';
  const accountId = uuid('ledger-account', studentIndex);
  const debitAccount = type === 'TOP_UP' ? clearingId : accountId;
  const creditAccount = type === 'TOP_UP' ? accountId : merchantId;
  const newBalance = BigInt(wallet.balance) + (type === 'TOP_UP' ? BigInt(amount) : -BigInt(amount));
  if (newBalance < 0n) throw new Error(`Negative balance for ${student.studentCode}`);
  wallet.balance = newBalance.toString();
  transactions.push({ id, studentId: student.id, cardId: type === 'PAYMENT' ? card.id : null, walletId: wallet.id, type, amount: String(amount), currency: 'VND', direction, status: 'COMPLETED', description, createdAt });
  ledgerTransactions.push({ id: ledgerId, referenceType: 'DEMO_TRANSACTION', referenceId: id, transactionType: type, status: 'POSTED', currency: 'VND', postedAt: createdAt });
  ledgerEntries.push(
    { id: uuid('ledger-entry-debit', txNumber), ledgerTransactionId: ledgerId, ledgerAccountId: debitAccount, entryType: 'DEBIT', amount: String(amount), createdAt },
    { id: uuid('ledger-entry-credit', txNumber), ledgerTransactionId: ledgerId, ledgerAccountId: creditAccount, entryType: 'CREDIT', amount: String(amount), createdAt },
  );
  txNumber++;
}
for (let i = 0; i < 100; i++) {
  post(i, 'TOP_UP', 250000 + (i % 5) * 50000, 89, 'Nạp ví demo ban đầu');
  for (let j = 0; j < 4; j++) {
    const daysAgo = Math.floor(random() * 89);
    const canPay = i < 80 && j !== 1 && BigInt(wallets[i].balance) >= 120000n;
    if (canPay) post(i, 'PAYMENT', (10 + Math.floor(random() * 9) * 5) * 1000, daysAgo, pick(merchants));
    else post(i, 'TOP_UP', (5 + Math.floor(random() * 8)) * 50000, daysAgo, 'Nạp ví demo');
  }
}
transactions.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
const data = { meta: { schemaVersion: 1, seed: 'ssc-demo-v1-0x5c2026', anchorDate: new Date(anchor).toISOString(), demoStudentId: students[0].id, disclaimer: 'DEMO ONLY: synthetic history, no PIN, signature, authorization or production posting' }, users, students, wallets, cards, transactions, ledgerAccounts, ledgerTransactions, ledgerEntries, auditEvents, provisioningHistory };
const json = `${JSON.stringify(data, null, 2)}\n`;
for (const path of [output, mobileOutput]) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, json); }
console.log(`Generated ${students.length} students, ${wallets.length} wallets, ${cards.length} cards, ${transactions.length} transactions, ${ledgerEntries.length} balanced entries`);
