import { DEFAULT_APPLET_AID, validateJavaCardAid } from './aid-validation';
import type {
  AuditEvent,
  Card,
  CardStatus,
  DemoData,
  ProvisioningEvent,
  Student,
  Transaction,
  Wallet,
} from './mock-types';

export { DEFAULT_APPLET_AID, validateJavaCardAid };

export const BACKEND_BASE_URL = (
  process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:3000'
).replace(/\/+$/, '');

const TOKEN_STORAGE_KEY = 'ssc_admin_access_token';
const USER_STORAGE_KEY = 'ssc_admin_user';

export interface AuthUser {
  id: number;
  username: string;
  role: 'ADMIN' | 'CANTEEN_STAFF' | 'STUDENT';
  studentId: string | null;
}

export class BackendApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, code: string, message: string, details: unknown = null) {
    super(message);
    this.name = 'BackendApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getAuthUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function setAuthSession(token: string, user: AuthUser): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  window.localStorage.removeItem(USER_STORAGE_KEY);
}

interface BackendEnvelope<T> {
  success: boolean;
  data?: T;
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
  message?: string;
}

async function requestBackend<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    auth?: boolean;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const { method = 'GET', body, auth = true, signal } = options;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  if (auth) {
    const token = getAuthToken();
    if (!token) {
      throw new BackendApiError(401, 'UNAUTHORIZED', 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    }
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${BACKEND_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: 'no-store',
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new BackendApiError(
      503,
      'BACKEND_UNAVAILABLE',
      `Không kết nối được tới Backend API (${BACKEND_BASE_URL}). Hãy kiểm tra server đang chạy.`,
    );
  }

  const rawText = await response.text();
  let payload: BackendEnvelope<T> | null = null;
  if (rawText) {
    try {
      payload = JSON.parse(rawText) as BackendEnvelope<T>;
    } catch {
      payload = null;
    }
  }

  if (response.status === 401 && auth) {
    clearAuthSession();
  }

  if (!response.ok || !payload || payload.success !== true || payload.data === undefined) {
    const errCode = payload?.error?.code ?? `HTTP_${response.status}`;
    const errMsg =
      payload?.error?.message ??
      payload?.message ??
      `Backend request failed (${response.status})`;
    throw new BackendApiError(response.status, errCode, errMsg, payload?.error?.details ?? null);
  }

  return payload.data;
}

export async function loginAdmin(username: string, password: string): Promise<{
  accessToken: string;
  user: AuthUser;
}> {
  const data = await requestBackend<{ accessToken: string; user: AuthUser }>(
    '/api/v1/auth/login',
    {
      method: 'POST',
      auth: false,
      body: { username: username.trim(), password },
    },
  );
  if (data.user.role !== 'ADMIN' && data.user.role !== 'CANTEEN_STAFF') {
    throw new BackendApiError(
      403,
      'FORBIDDEN',
      'Tài khoản này không có quyền truy cập trang quản trị.',
    );
  }
  setAuthSession(data.accessToken, data.user);
  return data;
}

export async function checkBackendAndSimulatorHealth(): Promise<{
  backendOnline: boolean;
  simulatorOnline: boolean;
}> {
  try {
    const response = await fetch('/api/health', { cache: 'no-store' });
    if (!response.ok) return { backendOnline: false, simulatorOnline: false };
    const body = (await response.json()) as { connected?: boolean; simulator?: string };
    return {
      backendOnline: body.connected === true,
      simulatorOnline: body.simulator === 'connected',
    };
  } catch {
    return { backendOnline: false, simulatorOnline: false };
  }
}

export interface BackendStudent {
  studentId: string;
  userId: number;
  username?: string;
  fullName: string;
  email: string;
  faculty: string;
  major: string;
  className: string;
  academicYear: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'GRADUATED';
  createdAt: string;
  updatedAt?: string;
}

export interface BackendCard {
  cardId: string;
  studentId: string;
  appletAid: string;
  publicKeyHex: string | null;
  lastCounter: number;
  cardStatus: 'INIT' | 'ACTIVE' | 'BLOCKED' | 'REVOKED';
  pinBlocked: boolean;
  pinAttemptsRemaining: number;
  simulatorSessionId: string | null;
  simulatorStatus: string | null;
  sessionExpiresAt: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface BackendWallet {
  id: number;
  studentId: string;
  balance: number;
  currency: 'VND';
  status: string;
  updatedAt: string;
}

export interface BackendTransaction {
  id: number;
  txCode: string;
  studentId: string;
  cardId: string | null;
  orderId: number | null;
  actorUserId: number;
  txType: 'TOP_UP' | 'PAYMENT';
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  cardCounter: number | null;
  verifyStatus: string;
  failureReason: string | null;
  createdAt: string;
}

export interface BackendApduLog {
  id: number;
  sessionId: string;
  cardId: string | null;
  commandName: string;
  commandHexMasked: string;
  statusWord: string;
  executionTimeMs: number | null;
  createdAt: string;
}

export async function createStudentApi(payload: {
  studentCode: string;
  fullName: string;
  email: string;
  faculty: string;
  major: string;
  className: string;
  academicYear: string;
}): Promise<BackendStudent> {
  return requestBackend<BackendStudent>('/api/v1/students', {
    method: 'POST',
    body: {
      studentId: payload.studentCode,
      ...payload,
    },
  });
}

export async function updateStudentApi(
  studentId: string,
  payload: {
    fullName: string;
    email: string;
    faculty: string;
    major: string;
    className: string;
    academicYear: string;
  },
): Promise<BackendStudent> {
  return requestBackend<BackendStudent>(`/api/v1/students/${encodeURIComponent(studentId)}`, {
    method: 'PUT',
    body: payload,
  });
}

export async function issueCardApi(payload: {
  studentId: string;
  initialPin: string;
  appletAid?: string;
}): Promise<BackendCard> {
  return requestBackend<BackendCard>('/api/v1/cards/issue', {
    method: 'POST',
    body: payload,
  });
}

export async function updateCardStatusApi(
  cardId: string,
  action: 'SUSPEND' | 'REACTIVATE' | 'REVOKE',
): Promise<BackendCard> {
  return requestBackend<BackendCard>(`/api/v1/cards/${encodeURIComponent(cardId)}/status`, {
    method: 'PATCH',
    body: { action },
  });
}

export async function scanCardApi(cardId: string): Promise<{
  cardId: string;
  studentId: string;
  sessionId: string;
  cardInfo: {
    protocolVersion: number;
    state: number;
    cardId: string;
    studentId: string;
    credentialVersion: number;
  };
  cardStatus: {
    state: number;
    pinBlocked: boolean;
    attemptsRemaining: number;
    pinValidated: boolean;
    keyInitialized: boolean;
    profileInitialized: boolean;
  };
}> {
  return requestBackend(`/api/v1/cards/${encodeURIComponent(cardId)}/scan`, {
    method: 'POST',
  });
}

export async function verifyCardPinApi(cardId: string, pin: string): Promise<{
  cardId: string;
  verified: boolean;
  attemptsRemaining: number;
  pinBlocked: boolean;
}> {
  return requestBackend(`/api/v1/cards/${encodeURIComponent(cardId)}/verify-pin`, {
    method: 'POST',
    body: { pin },
  });
}

export async function getCardPinStatusApi(cardId: string): Promise<{
  cardId: string;
  pinInitialized: boolean;
  pinValidated: boolean;
  attemptsRemaining: number;
  pinBlocked: boolean;
}> {
  return requestBackend(`/api/v1/cards/${encodeURIComponent(cardId)}/pin-status`, {
    method: 'GET',
  });
}

export async function resetCardApi(
  cardId: string,
  mode: 'RESET_CARD' | 'RECREATE' = 'RESET_CARD',
): Promise<{
  cardId: string;
  sessionId: string;
  resetMode: string;
  simulatorStatus: string;
  resetAt: string;
}> {
  return requestBackend(`/api/v1/cards/${encodeURIComponent(cardId)}/reset`, {
    method: 'POST',
    body: { mode },
  });
}

export async function terminateCardSessionApi(cardId: string): Promise<{
  cardId: string;
  sessionId: string;
  simulatorStatus: string;
  terminatedAt: string;
}> {
  return requestBackend(`/api/v1/cards/${encodeURIComponent(cardId)}/session`, {
    method: 'DELETE',
  });
}

export async function topUpWalletApi(studentId: string, amount: number): Promise<{
  transactionId: number;
  txCode: string;
  studentId: string;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
}> {
  return requestBackend('/api/v1/admin/wallets/top-up', {
    method: 'POST',
    body: { studentId, amount },
  });
}

function mapCardStatus(status: BackendCard['cardStatus']): CardStatus {
  if (status === 'INIT') return 'PENDING';
  return status;
}

export async function loadAdminDashboardData(signal?: AbortSignal): Promise<DemoData> {
  const user = getAuthUser();
  const [studentsRes, cardsRes, walletsRes, txRes, apduLogsRes] = await Promise.all([
    requestBackend<BackendStudent[]>('/api/v1/students', { signal }),
    requestBackend<BackendCard[]>('/api/v1/cards', { signal }),
    requestBackend<BackendWallet[]>('/api/v1/wallets', { signal }),
    requestBackend<{ items: BackendTransaction[] }>('/api/v1/transactions?limit=100', { signal }),
    user?.role === 'ADMIN'
      ? requestBackend<BackendApduLog[]>('/api/v1/admin/apdu-logs?limit=50', { signal }).catch(
          () => [] as BackendApduLog[],
        )
      : Promise.resolve([] as BackendApduLog[]),
  ]);

  const students: Student[] = studentsRes.map((s) => ({
    id: s.studentId,
    userId: String(s.userId),
    studentCode: s.studentId,
    fullName: s.fullName,
    email: s.email || `${s.studentId.toLowerCase()}@university.edu.vn`,
    faculty: s.faculty || 'Chưa cập nhật',
    major: s.major || 'Chưa cập nhật',
    className: s.className || 'Chưa cập nhật',
    academicYear: s.academicYear || '—',
    status: s.status ?? 'ACTIVE',
    createdAt: s.createdAt ?? new Date().toISOString(),
  }));

  const latestActiveCardByStudent = new Set<string>();
  const cards: Card[] = cardsRes.map((c) => {
    const status = mapCardStatus(c.cardStatus);
    const isCurrent =
      status !== 'REVOKED' && !latestActiveCardByStudent.has(c.studentId);
    if (isCurrent) {
      latestActiveCardByStudent.add(c.studentId);
    }
    return {
      id: c.cardId,
      studentId: c.studentId,
      cardNumber: `SSC-${c.cardId.slice(0, 8).toUpperCase()}`,
      cardSerial: c.cardId,
      cardType: 'JAVACARD',
      status,
      issuedAt: c.createdAt ?? new Date().toISOString(),
      activatedAt: status === 'ACTIVE' ? (c.updatedAt ?? c.createdAt) : null,
      isCurrent,
      appletAid: c.appletAid,
    };
  });

  const wallets: Wallet[] = walletsRes.map((w) => ({
    id: String(w.id),
    studentId: w.studentId,
    currency: 'VND',
    status: w.status ?? 'ACTIVE',
    balance: String(w.balance ?? 0),
  }));

  const walletIdByStudent = new Map(wallets.map((w) => [w.studentId, w.id]));

  const transactions: Transaction[] = (txRes.items ?? []).map((tx) => ({
    id: tx.txCode || String(tx.id),
    studentId: tx.studentId,
    cardId: tx.cardId,
    walletId: walletIdByStudent.get(tx.studentId) ?? '',
    type: tx.txType,
    amount: String(tx.amount),
    currency: 'VND',
    direction: tx.txType === 'TOP_UP' ? 'CREDIT' : 'DEBIT',
    status: 'COMPLETED',
    description:
      tx.txType === 'TOP_UP'
        ? `Nạp tiền vào ví (${tx.txCode.slice(0, 8)})`
        : tx.orderId
          ? `Thanh toán đơn #${tx.orderId} · ${tx.verifyStatus}`
          : `Thanh toán thẻ · ${tx.verifyStatus}`,
    createdAt: tx.createdAt ?? new Date().toISOString(),
  }));

  const cardById = new Map(cardsRes.map((c) => [c.cardId, c]));

  const provisioningHistory: ProvisioningEvent[] = apduLogsRes.map((log) => ({
    id: String(log.id),
    cardId: log.cardId ?? '',
    status: log.statusWord === '9000' ? 'ACTIVE' : 'FAILED',
    createdAt: log.createdAt,
    note: `${log.commandName} · SW=${log.statusWord}${log.executionTimeMs != null ? ` (${log.executionTimeMs}ms)` : ''} · session=${log.sessionId}`,
  }));

  const auditEvents: AuditEvent[] = apduLogsRes.map((log) => {
    const card = log.cardId ? cardById.get(log.cardId) : undefined;
    return {
      id: `apdu-${log.id}`,
      actorUserId: user ? String(user.id) : 'system',
      studentId: card?.studentId ?? '',
      cardId: log.cardId ?? '',
      action: `APDU_${log.commandName}`,
      createdAt: log.createdAt,
      description: `${log.commandHexMasked} · SW=${log.statusWord}`,
    };
  });

  return {
    meta: {
      schemaVersion: 1,
      seed: 'live-backend',
      anchorDate: new Date().toISOString(),
      demoStudentId: students[0]?.id ?? '',
      disclaimer: 'Dữ liệu thực từ smart-card-BE (:3000)',
    },
    users: user
      ? [
          {
            id: String(user.id),
            email: `${user.username}@smartcard.local`,
            fullName: user.username,
            status: 'ACTIVE',
            role: user.role,
            permissions:
              user.role === 'ADMIN'
                ? ['STUDENTS_RW', 'CARDS_ISSUE', 'WALLETS_TOPUP', 'APDU_LOGS']
                : ['ORDERS_CREATE', 'CARDS_SCAN', 'PAYMENTS'],
          },
        ]
      : [],
    students,
    wallets,
    cards,
    transactions,
    auditEvents,
    provisioningHistory,
    ledgerAccounts: [],
    ledgerTransactions: [],
    ledgerEntries: [],
  };
}
