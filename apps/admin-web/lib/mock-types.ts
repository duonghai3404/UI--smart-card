export type StudentStatus = 'ACTIVE' | 'SUSPENDED' | 'GRADUATED';
export type CardStatus = 'PENDING' | 'ACTIVE' | 'BLOCKED' | 'REVOKED';
export type TransactionType = 'TOP_UP' | 'PAYMENT';

export interface DemoUser {
  id: string; email: string; fullName: string; status: string; role: string; permissions: string[];
}
export interface Student {
  id: string; userId: string; studentCode: string; fullName: string; email: string;
  faculty: string; major: string; className: string; academicYear: string;
  status: StudentStatus; createdAt: string;
}
export interface Wallet {
  id: string; studentId: string; currency: 'VND'; status: string; balance: string;
}
export interface Card {
  id: string; studentId: string | null; cardNumber: string; cardSerial: string;
  cardType: string; status: CardStatus; issuedAt: string; activatedAt: string | null; isCurrent: boolean;
  appletAid?: string;
}
export interface Transaction {
  id: string; studentId: string; cardId: string | null; walletId: string;
  type: TransactionType; amount: string; currency: 'VND'; direction: 'CREDIT' | 'DEBIT';
  status: 'COMPLETED'; description: string; createdAt: string;
}
export interface AuditEvent {
  id: string; actorUserId: string; studentId: string; cardId: string;
  action: string; createdAt: string; description: string;
}
export interface ProvisioningEvent {
  id: string; cardId: string; status: string; createdAt: string; note: string;
}
export interface DemoData {
  meta: { schemaVersion: number; seed: string; anchorDate: string; demoStudentId: string; disclaimer: string };
  users: DemoUser[]; students: Student[]; wallets: Wallet[]; cards: Card[];
  transactions: Transaction[]; auditEvents: AuditEvent[]; provisioningHistory: ProvisioningEvent[];
  ledgerAccounts: { id: string; walletId: string | null; accountCode: string; accountType: string; currency: 'VND'; status: string }[];
  ledgerTransactions: { id: string; referenceType: string; referenceId: string; transactionType: string; status: string; currency: 'VND'; postedAt: string }[];
  ledgerEntries: { id: string; ledgerTransactionId: string; ledgerAccountId: string; entryType: 'DEBIT' | 'CREDIT'; amount: string; createdAt: string }[];
}
