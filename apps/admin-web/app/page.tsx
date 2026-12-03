'use client';

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import {
  BACKEND_BASE_URL,
  BackendApiError,
  DEFAULT_APPLET_AID,
  checkBackendAndSimulatorHealth,
  clearAuthSession,
  getAuthToken,
  getAuthUser,
  loadAdminDashboardData,
  loginAdmin,
  topUpWalletApi,
  type AuthUser,
} from '../lib/backend-api';
import { queryRows } from '../lib/mock-query';
import type { AuditEvent, DemoData } from '../lib/mock-types';
import { StudentForm } from './student-form';
import { StudentDetailContent } from './student-detail';
import { CardForm } from './card-form';
import { CardDetailContent } from './card-detail';
import { SimulatorPanel } from './simulator-panel';

type Section =
  | 'overview'
  | 'students'
  | 'cards'
  | 'wallets'
  | 'transactions'
  | 'security'
  | 'simulator'
  | 'settings';
type Health = 'checking' | 'online' | 'offline';

const nav: { id: Section; label: string; icon: string }[] = [
  { id: 'overview', label: 'Tổng quan', icon: '◫' },
  { id: 'students', label: 'Sinh viên', icon: '♙' },
  { id: 'cards', label: 'Thẻ', icon: '▤' },
  { id: 'wallets', label: 'Ví sinh viên', icon: '▣' },
  { id: 'transactions', label: 'Giao dịch', icon: '⇄' },
  { id: 'security', label: 'Bảo mật & Nhật ký', icon: '◇' },
  { id: 'simulator', label: 'Mô phỏng thẻ', icon: '◈' },
  { id: 'settings', label: 'Cài đặt', icon: '⚙' },
];

const money = (value: string) =>
  `${new Intl.NumberFormat('vi-VN').format(BigInt(value))} ₫`;
const date = (value: string) =>
  new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(value),
  );
const dateTime = (value: string) =>
  new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(new Date(value));

const statusLabel: Record<string, string> = {
  ACTIVE: 'Hoạt động',
  SUSPENDED: 'Tạm dừng',
  GRADUATED: 'Đã tốt nghiệp',
  PENDING: 'Chờ cấp',
  BLOCKED: 'Đã khóa',
  REVOKED: 'Đã thu hồi',
  COMPLETED: 'Hoàn tất',
  TOP_UP: 'Nạp ví',
  PAYMENT: 'Thanh toán',
  FAILED: 'Thất bại',
  HIGH: 'Cao',
  MEDIUM: 'Trung bình',
  INFO: 'Thông tin',
};
const label = (value: string) => statusLabel[value] ?? value;

function getAuditSeverity(action: string): 'HIGH' | 'MEDIUM' | 'INFO' {
  if (action.includes('REVOKED') || action.includes('BLOCKED') || action.includes('SUSPENDED')) {
    return 'HIGH';
  }
  if (action.includes('REACTIVATED') || action.includes('UPDATED')) {
    return 'MEDIUM';
  }
  return 'INFO';
}

function getAuditCategory(action: string): 'SECURITY' | 'CARD' | 'STUDENT' {
  if (
    action.includes('SUSPENDED') ||
    action.includes('REVOKED') ||
    action.includes('BLOCKED') ||
    action.includes('REACTIVATED')
  ) {
    return 'SECURITY';
  }
  if (action.startsWith('CARD_')) return 'CARD';
  return 'STUDENT';
}

function getRecommendedAction(action: string): string {
  switch (action) {
    case 'CARD_SUSPENDED':
      return 'Xác minh danh tính chủ thẻ trước khi mở khóa lại.';
    case 'CARD_REVOKED':
      return 'Thẻ đã thu hồi vĩnh viễn; tạo và cấp thẻ mới nếu sinh viên còn nhu cầu sử dụng.';
    case 'CARD_REACTIVATED':
      return 'Theo dõi các giao dịch đầu tiên sau khi mở khóa thẻ.';
    case 'CARD_CREATED':
    case 'CARD_ASSIGNED':
      return 'Hoàn tất cài Applet và ghi thông tin nếu thẻ chưa kích hoạt.';
    default:
      return 'Không cần hành động bổ sung; sự kiện đã được lưu nhật ký kiểm toán.';
  }
}

function Badge({ value }: { value: string }) {
  return <span className={`data-badge badge-${value.toLowerCase()}`}>{label(value)}</span>;
}

function Table({
  headings,
  rows,
  empty,
}: {
  headings: string[];
  rows: ReactNode[][];
  empty: string;
}) {
  if (!rows.length) return <div className="table-empty">{empty}</div>;
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            {headings.map((heading) => (
              <th key={heading}>{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Pager({
  page,
  pages,
  total,
  onPage,
}: {
  page: number;
  pages: number;
  total: number;
  onPage: (value: number) => void;
}) {
  return (
    <div className="pager">
      <span>
        {total} kết quả · Trang {page}/{pages}
      </span>
      <div>
        <button type="button" disabled={page === 1} onClick={() => onPage(page - 1)}>
          Trước
        </button>
        <button type="button" disabled={page === pages} onClick={() => onPage(page + 1)}>
          Sau
        </button>
      </div>
    </div>
  );
}

function InfoPage({
  section,
  data,
  health,
  simHealth,
  onUpdated,
}: {
  section: 'simulator' | 'settings';
  data: DemoData;
  health: Health;
  simHealth: Health;
  onUpdated: () => void;
}) {
  const [provFilter, setProvFilter] = useState('ALL');
  if (section === 'simulator') {
    const provItems = data.provisioningHistory.filter(
      (item) => provFilter === 'ALL' || item.status === provFilter,
    );
    return (
      <div className="info-grid">
        <SimulatorPanel cards={data.cards} onUpdated={onUpdated} />
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Tiến trình &amp; Lịch sử cấp thẻ</h2>
              <p>{provItems.length} bản ghi vận hành</p>
            </div>
            <label className="filter-label">
              <select value={provFilter} onChange={(e) => setProvFilter(e.target.value)}>
                <option value="ALL">Tất cả trạng thái</option>
                <option value="ACTIVE">Hoạt động</option>
                <option value="PENDING">Chờ cấp</option>
                <option value="BLOCKED">Đã khóa</option>
                <option value="REVOKED">Đã thu hồi</option>
                <option value="FAILED">Thất bại</option>
              </select>
            </label>
          </div>
          {provItems.slice(0, 12).map((event) => (
            <div className="detail-row" key={event.id}>
              <span>
                {event.note}
                <br />
                <small>{dateTime(event.createdAt)}</small>
              </span>
              <Badge value={event.status} />
            </div>
          ))}
        </section>
      </div>
    );
  }

  const adminUsers = data.users.filter((user) => user.role !== 'STUDENT');
  return (
    <div className="info-grid">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Quản lý người dùng &amp; Phân quyền</h2>
            <p>{adminUsers.length} tài khoản quản trị &amp; vận hành thẻ</p>
          </div>
        </div>
        {adminUsers.map((user) => (
          <div className="detail-row" key={user.id} style={{ alignItems: 'flex-start' }}>
            <div>
              <strong>{user.fullName}</strong>
              <br />
              <small>{user.email}</small>
              <div className="perm-tags">
                {user.permissions.map((perm) => (
                  <span className="perm-tag" key={perm}>
                    {perm}
                  </span>
                ))}
              </div>
            </div>
            <Badge value={user.role} />
          </div>
        ))}
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Cấu hình &amp; Trạng thái dịch vụ</h2>
            <p>Thông số tích hợp hệ thống Smart Student Card</p>
          </div>
        </div>
        <div className="service-row">
          <div className="service-icon">⌘</div>
          <div>
            <strong>Backend API (:3000)</strong>
            <small>Nghiệp vụ xác thực, ví và sổ cái giao dịch</small>
          </div>
          <span className={`service-badge ${health}`}>
            {health === 'online' ? 'Hoạt động' : health === 'offline' ? 'Ngoại tuyến' : 'Đang kiểm tra'}
          </span>
        </div>
        <div className="service-row">
          <div className="service-icon">◈</div>
          <div>
            <strong>Simulator Service (:8080)</strong>
            <small>jCardSim · Thực thi APDU &amp; quản lý thẻ ảo</small>
          </div>
          <span className={`service-badge ${simHealth}`}>
            {simHealth === 'online'
              ? 'Hoạt động'
              : simHealth === 'offline'
                ? 'Ngoại tuyến'
                : 'Đang kiểm tra'}
          </span>
        </div>
        <dl className="detail-grid" style={{ marginTop: 18 }}>
          <dt>Applet AID mặc định</dt>
          <dd className="mono">{DEFAULT_APPLET_AID}</dd>
          <dt>Thuật toán chữ ký</dt>
          <dd className="mono">ECDSA · secp256r1 (P-256)</dd>
          <dt>Chuẩn hồ sơ thẻ</dt>
          <dd className="mono">TLV Schema v1 (Tags 0x01–0x07)</dd>
          <dt>Backend API</dt>
          <dd className="mono">{BACKEND_BASE_URL}</dd>
        </dl>
      </section>
    </div>
  );
}

function Detail({
  data,
  section,
  id,
  onClose,
  onEdit,
  onCreateCard,
  onOpenCard,
  onCardUpdated,
}: {
  data: DemoData;
  section: Section;
  id: string;
  onClose: () => void;
  onEdit: (id: string) => void;
  onCreateCard: (id: string) => void;
  onOpenCard: (cardId: string) => void;
  onCardUpdated: (notice: string) => void;
}) {
  const student = data.students.find((item) => item.id === id);
  const card = data.cards.find((item) => item.id === id);
  const tx = data.transactions.find((item) => item.id === id);
  const wallet = data.wallets.find((item) => item.id === id);
  const auditEvent: AuditEvent | undefined = data.auditEvents.find((item) => item.id === id);

  const ownerId = card
    ? card.studentId
    : (tx?.studentId ?? wallet?.studentId ?? auditEvent?.studentId ?? null);
  const owner = ownerId ? data.students.find((item) => item.id === ownerId) : undefined;

  let eyebrow = 'CHI TIẾT';
  let title = 'Chi tiết';
  let content: ReactNode = null;

  if (section === 'students' && student) {
    eyebrow = 'CHI TIẾT SINH VIÊN';
    title = student.fullName;
    content = (
      <StudentDetailContent
        student={student}
        data={data}
        formatMoney={money}
        formatDate={date}
        renderBadge={(value) => <Badge value={value} />}
        renderTypeLabel={label}
        onEdit={onEdit}
        onCreateCard={onCreateCard}
        onOpenCard={onOpenCard}
      />
    );
  } else if (section === 'cards' && card) {
    eyebrow = 'CHI TIẾT THẺ';
    title = card.cardNumber;
    content = (
      <CardDetailContent
        card={card}
        owner={owner}
        data={data}
        formatDate={date}
        renderBadge={(value) => <Badge value={value} />}
        onCardUpdated={onCardUpdated}
      />
    );
  } else if (section === 'wallets' && wallet) {
    eyebrow = 'CHI TIẾT VÍ SINH VIÊN';
    title = `Ví ${owner?.studentCode ?? wallet.studentId}`;
    const ledgerAccount = data.ledgerAccounts.find((item) => item.walletId === wallet.id);
    const walletTxs = data.transactions.filter((item) => item.walletId === wallet.id);
    content = (
      <WalletDetailContent
        wallet={wallet}
        owner={owner}
        ledgerAccountCode={ledgerAccount?.accountCode}
        walletTxs={walletTxs}
        onTopUpDone={onCardUpdated}
      />
    );
  } else if (section === 'transactions' && tx) {
    eyebrow = 'CHI TIẾT GIAO DỊCH';
    title = `${label(tx.type)} · ${money(tx.amount)}`;
    const txWallet = data.wallets.find((item) => item.id === tx.walletId);
    const txCard = tx.cardId ? data.cards.find((item) => item.id === tx.cardId) : undefined;
    const ledgerTx = data.ledgerTransactions.find((item) => item.referenceId === tx.id);
    const entries = ledgerTx
      ? data.ledgerEntries.filter((entry) => entry.ledgerTransactionId === ledgerTx.id)
      : [];
    const accountsById = new Map(data.ledgerAccounts.map((acc) => [acc.id, acc]));
    const relatedAudits = tx.cardId
      ? data.auditEvents.filter((event) => event.cardId === tx.cardId).slice(0, 4)
      : [];

    content = (
      <>
        <dl className="detail-grid">
          <dt>Sinh viên</dt>
          <dd>
            {owner?.fullName} · {owner?.studentCode}
          </dd>
          <dt>Thẻ liên quan</dt>
          <dd>{txCard?.cardNumber ?? 'Không qua thẻ'}</dd>
          <dt>Nội dung</dt>
          <dd>{tx.description}</dd>
          <dt>Thời gian</dt>
          <dd>{dateTime(tx.createdAt)}</dd>
          <dt>Loại / Hướng</dt>
          <dd>
            {label(tx.type)} · {tx.direction === 'CREDIT' ? 'Ghi có' : 'Ghi nợ'}
          </dd>
          <dt>Trạng thái</dt>
          <dd>
            <Badge value={tx.status} />
          </dd>
          <dt>Số dư ví hiện tại</dt>
          <dd>{txWallet ? money(txWallet.balance) : '—'}</dd>
          <dt>Mã giao dịch</dt>
          <dd className="mono">{tx.id}</dd>
        </dl>

        <h3>Bút toán sổ cái ({entries.length})</h3>
        {entries.length === 0 ? (
          <p className="muted">Không có bút toán sổ cái đính kèm.</p>
        ) : (
          entries.map((entry) => (
            <div className="detail-row" key={entry.id}>
              <span>
                <strong className="mono">{entry.entryType}</strong> ·{' '}
                {accountsById.get(entry.ledgerAccountId)?.accountCode ?? entry.ledgerAccountId}
              </span>
              <span>{money(entry.amount)}</span>
            </div>
          ))
        )}

        {relatedAudits.length > 0 && (
          <>
            <h3>Sự kiện liên quan</h3>
            {relatedAudits.map((event) => (
              <div className="detail-row" key={event.id}>
                <span>
                  <strong className="mono">{event.action}</strong> · {event.description}
                </span>
                <small>{date(event.createdAt)}</small>
              </div>
            ))}
          </>
        )}
      </>
    );
  } else if (section === 'security' && auditEvent) {
    eyebrow = 'CHI TIẾT SỰ KIỆN BẢO MẬT & KIỂM TOÁN';
    title = auditEvent.action;
    const actor = data.users.find((u) => u.id === auditEvent.actorUserId);
    const relatedCard = data.cards.find((c) => c.id === auditEvent.cardId);
    const severity = getAuditSeverity(auditEvent.action);
    content = (
      <dl className="detail-grid">
        <dt>Loại sự kiện</dt>
        <dd className="mono">{auditEvent.action}</dd>
        <dt>Mức độ</dt>
        <dd>
          <Badge value={severity} />
        </dd>
        <dt>Người thực hiện</dt>
        <dd>{actor ? `${actor.fullName} (${actor.role})` : auditEvent.actorUserId}</dd>
        <dt>Sinh viên</dt>
        <dd>{owner ? `${owner.fullName} · ${owner.studentCode}` : auditEvent.studentId}</dd>
        <dt>Thẻ liên quan</dt>
        <dd>{relatedCard?.cardNumber ?? auditEvent.cardId}</dd>
        <dt>Thời gian</dt>
        <dd>{dateTime(auditEvent.createdAt)}</dd>
        <dt>Mô tả</dt>
        <dd>{auditEvent.description}</dd>
        <dt>Khuyến nghị</dt>
        <dd>{getRecommendedAction(auditEvent.action)}</dd>
      </dl>
    );
  }

  return (
    <div className="detail-backdrop" onClick={onClose}>
      <aside
        className="detail-panel"
        onClick={(event) => event.stopPropagation()}
        aria-label={title}
      >
        <button className="close-detail" type="button" onClick={onClose} aria-label="Đóng chi tiết">
          ×
        </button>
        <span className="eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
        {content}
      </aside>
    </div>
  );
}

function WalletDetailContent({
  wallet,
  owner,
  ledgerAccountCode,
  walletTxs,
  onTopUpDone,
}: {
  wallet: DemoData['wallets'][number];
  owner?: DemoData['students'][number];
  ledgerAccountCode?: string;
  walletTxs: DemoData['transactions'];
  onTopUpDone: (notice: string) => void;
}) {
  const [amountInput, setAmountInput] = useState('50000');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function handleTopUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = Number(amountInput);
    if (!Number.isFinite(amount) || amount <= 0) {
      setErr('Số tiền nạp phải là số nguyên dương.');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const res = await topUpWalletApi(wallet.studentId, Math.floor(amount));
      onTopUpDone(
        `Đã nạp ${money(String(res.amount))} vào ví ${res.studentId}. Số dư mới: ${money(String(res.balanceAfter))}.`,
      );
    } catch (e) {
      setErr(
        e instanceof BackendApiError
          ? `[${e.code}] ${e.message}`
          : e instanceof Error
            ? e.message
            : 'Nạp tiền thất bại.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <dl className="detail-grid">
        <dt>Sinh viên</dt>
        <dd>
          {owner?.fullName} · {owner?.studentCode ?? wallet.studentId}
        </dd>
        <dt>Tiền tệ</dt>
        <dd>{wallet.currency}</dd>
        <dt>Số dư hiện tại</dt>
        <dd>{money(wallet.balance)}</dd>
        <dt>Trạng thái</dt>
        <dd>
          <Badge value={wallet.status} />
        </dd>
        <dt>Tài khoản sổ cái</dt>
        <dd className="mono">{ledgerAccountCode ?? '—'}</dd>
        <dt>Mã ví</dt>
        <dd className="mono">{wallet.id}</dd>
      </dl>

      <form onSubmit={handleTopUp} className="student-form" style={{ marginTop: 14 }}>
        <label>
          Nạp tiền vào ví (VND)
          <input
            type="number"
            min={1000}
            step={1000}
            required
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
          />
        </label>
        {err && <p className="form-error" role="alert">{err}</p>}
        <div className="form-actions">
          <button type="submit" className="primary-button" disabled={busy}>
            {busy ? 'Đang nạp…' : 'Nạp ví qua Backend'}
          </button>
        </div>
      </form>

      <h3 style={{ marginTop: 18 }}>Giao dịch gần đây ({walletTxs.length})</h3>
      {walletTxs.length === 0 ? (
        <p className="muted">Chưa có giao dịch trên ví này.</p>
      ) : (
        walletTxs.slice(0, 8).map((item) => (
          <div className="detail-row" key={item.id}>
            <span>
              {label(item.type)} · {item.description}
              <br />
              <small>{date(item.createdAt)}</small>
            </span>
            <span>
              {item.direction === 'CREDIT' ? '+' : '−'}
              {money(item.amount)}
            </span>
          </div>
        ))
      )}
    </>
  );
}

function AdminLoginScreen({
  onLoggedIn,
}: {
  onLoggedIn: (user: AuthUser) => void;
}) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('123456');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const { user } = await loginAdmin(username, password);
      onLoggedIn(user);
    } catch (err) {
      setError(
        err instanceof BackendApiError
          ? `[${err.code}] ${err.message}`
          : err instanceof Error
            ? err.message
            : 'Đăng nhập thất bại.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: 24,
        background: '#f8fafc',
      }}
    >
      <section className="panel" style={{ width: '100%', maxWidth: 420 }}>
        <div className="brand" style={{ marginBottom: 18 }}>
          <div className="brand-mark">S</div>
          <div>
            <strong>Smart Student Card</strong>
            <span>ADMIN CONSOLE · JWT LOGIN</span>
          </div>
        </div>
        <p className="form-note" style={{ marginBottom: 16 }}>
          Đăng nhập vào <code>{BACKEND_BASE_URL}</code> (mặc định: <code>admin</code> /{' '}
          <code>123456</code>).
        </p>
        <form onSubmit={handleSubmit} className="student-form">
          <label>
            Tên đăng nhập
            <input
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </label>
          <label>
            Mật khẩu
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="primary-button" disabled={submitting}>
            {submitting ? 'Đang đăng nhập…' : 'Đăng nhập'}
          </button>
        </form>
      </section>
    </div>
  );
}

export default function AdminPreview() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [section, setSection] = useState<Section>('overview');
  const [health, setHealth] = useState<Health>('checking');
  const [simHealth, setSimHealth] = useState<Health>('checking');
  const [data, setData] = useState<DemoData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [sort, setSort] = useState('default');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState('');
  const [formStudent, setFormStudent] = useState<string | null>(null);
  const [showCardForm, setShowCardForm] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const token = getAuthToken();
    const saved = getAuthUser();
    if (token && saved) {
      setAuthUser(saved);
    }
    setAuthReady(true);
  }, []);

  useEffect(() => {
    if (!authReady || !authUser) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    loadAdminDashboardData(controller.signal)
      .then(setData)
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        if (reason instanceof BackendApiError && reason.status === 401) {
          setAuthUser(null);
          return;
        }
        setError(reason instanceof Error ? reason.message : 'Không tải được dữ liệu từ Backend.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    void checkBackendAndSimulatorHealth().then(({ backendOnline, simulatorOnline }) => {
      if (!controller.signal.aborted) {
        setHealth(backendOnline ? 'online' : 'offline');
        setSimHealth(simulatorOnline ? 'online' : 'offline');
      }
    });
    return () => controller.abort();
  }, [authReady, authUser, refresh]);

  const changeSection = (next: Section) => {
    setSection(next);
    setQuery('');
    setFilter('ALL');
    setDepartmentFilter('ALL');
    setSort('default');
    setDateFrom('');
    setDateTo('');
    setPage(1);
    setDetail('');
  };

  function createCardForStudent(_studentId: string) {
    setDetail('');
    setShowCardForm(true);
  }

  function handleLogout() {
    clearAuthSession();
    setAuthUser(null);
    setData(null);
    setDetail('');
    setNotice('');
  }

  const title = nav.find((item) => item.id === section)?.label ?? 'Tổng quan';
  const studentsById = useMemo(
    () => new Map(data?.students.map((item) => [item.id, item]) ?? []),
    [data],
  );
  const departments = useMemo(
    () => Array.from(new Set((data?.students ?? []).map((item) => item.faculty))).sort((a, b) => a.localeCompare(b, 'vi')),
    [data],
  );
  const currentCards = data?.cards.filter((item) => item.isCurrent) ?? [];
  const availableCards = useMemo(() => (data?.cards ?? []).filter((item) => !item.studentId), [data]);
  const currentCardByStudent = new Map(
    currentCards.filter((item) => item.studentId).map((item) => [item.studentId as string, item]),
  );

  if (!authReady) {
    return null;
  }

  if (!authUser) {
    return (
      <AdminLoginScreen
        onLoggedIn={(user) => {
          setAuthUser(user);
          setRefresh((v) => v + 1);
        }}
      />
    );
  }

  let rows: ReactNode[][] = [];
  let headings: string[] = [];
  let count = 0;
  const size = 12;

  if (data && section !== 'overview' && section !== 'simulator' && section !== 'settings') {
    if (section === 'students') {
      const result = queryRows(data.students, {
        query,
        filter,
        page,
        size,
        text: (item) =>
          `${item.studentCode} ${item.fullName} ${item.email} ${item.faculty} ${item.className}`,
        status: (item) => item.status,
        where: (item) => departmentFilter === 'ALL' || item.faculty === departmentFilter,
        compare:
          sort === 'name'
            ? (a, b) => a.fullName.localeCompare(b.fullName, 'vi')
            : sort === 'newest'
              ? (a, b) => b.createdAt.localeCompare(a.createdAt)
              : undefined,
      });
      count = result.total;
      headings = ['Mã SV', 'Họ tên', 'Email', 'Khoa', 'Trạng thái', 'Thẻ', 'Ngày tạo', ''];
      rows = result.items.map((item) => [
        item.studentCode,
        item.fullName,
        item.email,
        item.faculty,
        <Badge key="s" value={item.status} />,
        <Badge key="c" value={currentCardByStudent.get(item.id)?.status ?? 'PENDING'} />,
        date(item.createdAt),
        <button key="d" className="row-action" type="button" onClick={() => setDetail(item.id)}>
          Xem chi tiết
        </button>,
      ]);
    } else if (section === 'cards') {
      const result = queryRows(data.cards, {
        query,
        filter,
        page,
        size,
        text: (item) => {
          const owner = item.studentId ? studentsById.get(item.studentId) : undefined;
          return `${item.cardNumber} ${owner?.fullName ?? 'Chưa gán sinh viên'} ${owner?.studentCode ?? ''}`;
        },
        status: (item) => item.status,
        compare:
          sort === 'newest'
            ? (a, b) => b.issuedAt.localeCompare(a.issuedAt)
            : sort === 'name'
              ? (a, b) => a.cardNumber.localeCompare(b.cardNumber)
              : undefined,
      });
      count = result.total;
      headings = ['Số thẻ', 'Sinh viên', 'Loại', 'Trạng thái', 'Ngày cấp', ''];
      rows = result.items.map((item) => {
        const owner = item.studentId ? studentsById.get(item.studentId) : undefined;
        return [
          item.cardNumber,
          owner ? `${owner.fullName} (${owner.studentCode})` : 'Chưa gán sinh viên',
          item.cardType,
          <Badge key="s" value={item.status} />,
          date(item.issuedAt),
          <button key="d" className="row-action" type="button" onClick={() => setDetail(item.id)}>
            Xem chi tiết
          </button>,
        ];
      });
    } else if (section === 'wallets') {
      const result = queryRows(data.wallets, {
        query,
        filter,
        page,
        size,
        text: (item) =>
          `${studentsById.get(item.studentId)?.fullName ?? ''} ${studentsById.get(item.studentId)?.studentCode ?? ''}`,
        status: (item) => item.status,
      });
      count = result.total;
      headings = ['Sinh viên', 'Mã SV', 'Số dư', 'Tiền tệ', 'Trạng thái', ''];
      rows = result.items.map((item) => [
        studentsById.get(item.studentId)?.fullName,
        studentsById.get(item.studentId)?.studentCode,
        money(item.balance),
        item.currency,
        <Badge key="s" value={item.status} />,
        <button key="d" className="row-action" type="button" onClick={() => setDetail(item.id)}>
          Xem chi tiết
        </button>,
      ]);
    } else if (section === 'transactions') {
      const result = queryRows(data.transactions, {
        query,
        filter,
        page,
        size,
        text: (item) =>
          `${item.description} ${studentsById.get(item.studentId)?.fullName ?? ''} ${studentsById.get(item.studentId)?.studentCode ?? ''}`,
        status: (item) => item.type,
        where: (item) =>
          (!dateFrom || item.createdAt.slice(0, 10) >= dateFrom) &&
          (!dateTo || item.createdAt.slice(0, 10) <= dateTo),
        compare:
          sort === 'name'
            ? (a, b) => a.description.localeCompare(b.description, 'vi')
            : sort === 'newest'
              ? (a, b) => b.createdAt.localeCompare(a.createdAt)
              : undefined,
      });
      count = result.total;
      headings = ['Ngày', 'Sinh viên', 'Loại', 'Nội dung', 'Số tiền', ''];
      rows = result.items.map((item) => [
        date(item.createdAt),
        studentsById.get(item.studentId)?.fullName,
        <Badge key="t" value={item.type} />,
        item.description,
        `${item.direction === 'CREDIT' ? '+' : '−'}${money(item.amount)}`,
        <button key="d" className="row-action" type="button" onClick={() => setDetail(item.id)}>
          Xem chi tiết
        </button>,
      ]);
    } else {
      const result = queryRows(data.auditEvents, {
        query,
        filter,
        page,
        size,
        text: (item) =>
          `${item.action} ${item.description} ${studentsById.get(item.studentId)?.studentCode ?? ''}`,
        status: (item) => getAuditCategory(item.action),
        compare: sort === 'newest' ? (a, b) => b.createdAt.localeCompare(a.createdAt) : undefined,
      });
      count = result.total;
      headings = ['Ngày', 'Mức độ', 'Sự kiện', 'Sinh viên', 'Mô tả', ''];
      rows = result.items.map((item) => [
        date(item.createdAt),
        <Badge key="sev" value={getAuditSeverity(item.action)} />,
        <span className="mono" key="act">{item.action}</span>,
        studentsById.get(item.studentId)?.studentCode,
        item.description,
        <button key="d" className="row-action" type="button" onClick={() => setDetail(item.id)}>
          Xem chi tiết
        </button>,
      ]);
    }
  }

  const pages = Math.max(1, Math.ceil(count / size));
  const filterOptions =
    section === 'students'
      ? ['ALL', 'ACTIVE', 'SUSPENDED', 'GRADUATED']
      : section === 'cards'
        ? ['ALL', 'ACTIVE', 'PENDING', 'BLOCKED', 'REVOKED']
        : section === 'wallets'
          ? ['ALL', 'ACTIVE', 'SUSPENDED']
          : section === 'transactions'
            ? ['ALL', 'TOP_UP', 'PAYMENT']
            : section === 'security'
              ? ['ALL', 'SECURITY', 'CARD', 'STUDENT']
              : [];

  const filterOptionLabel = (item: string) => {
    if (item === 'ALL') return 'Tất cả';
    if (item === 'SECURITY') return 'Sự kiện bảo mật';
    if (item === 'CARD') return 'Vòng đời thẻ';
    if (item === 'STUDENT') return 'Hồ sơ sinh viên';
    return label(item);
  };

  const selectedActor = {
    id: String(authUser.id),
    fullName: authUser.username,
    role: authUser.role,
  };
  const activeCards = currentCards.filter((item) => item.status === 'ACTIVE').length;
  const pendingCards = currentCards.filter((item) => item.status === 'PENDING').length;
  const blockedCards = data?.cards.filter((item) => item.status === 'BLOCKED').length ?? 0;
  const today = data?.meta.anchorDate.slice(0, 10) ?? '';
  const todayTransactions =
    data?.transactions.filter((item) => item.createdAt.slice(0, 10) === today).length ?? 0;
  const completedTransactions =
    data?.transactions.filter((item) => item.status === 'COMPLETED').length ?? 0;
  const paymentSuccessRate =
    data && data.transactions.length > 0
      ? Math.round((completedTransactions / data.transactions.length) * 100)
      : 100;

  const dayBuckets = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(
      Date.parse(data?.meta.anchorDate ?? '2026-11-28T00:00:00Z') - (6 - index) * 86400000,
    )
      .toISOString()
      .slice(0, 10);
    return {
      day: day.slice(8),
      count: data?.transactions.filter((item) => item.createdAt.slice(0, 10) === day).length ?? 0,
    };
  });
  const maxBucket = Math.max(1, ...dayBuckets.map((item) => item.count));

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Điều hướng quản trị">
        <div className="brand">
          <div className="brand-mark">S</div>
          <div>
            <strong>Smart Student Card</strong>
            <span>ADMIN CONSOLE</span>
          </div>
        </div>
        <div className="side-caption">KHÔNG GIAN LÀM VIỆC</div>
        <nav className="nav-list" aria-label="Trang quản trị">
          {nav.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${section === item.id ? 'selected' : ''}`}
              onClick={() => changeSection(item.id)}
              aria-current={section === item.id ? 'page' : undefined}
            >
              <span className="nav-icon" aria-hidden="true">
                {item.icon}
              </span>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="side-bottom">
          <span className="side-dot" />
          {data ? 'Hệ thống sẵn sàng' : 'Chưa tải dữ liệu'}
          <br />
          <small>{selectedActor?.role ?? 'ADMIN'} · Smart Student Card</small>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="breadcrumb">
            Quản trị <span>/</span> <strong>{title}</strong>
          </div>
          <div className="top-right">
            <span className="quiet-pill">
              {selectedActor.role} · {selectedActor.fullName}
            </span>
            <button type="button" className="refresh" onClick={handleLogout}>
              Đăng xuất
            </button>
            <div className="avatar" aria-label="Quản trị viên">
              {(selectedActor.fullName[0] ?? 'A').toUpperCase()}
            </div>
          </div>
        </header>

        <div className="content">
          <div className="eyebrow">SMART STUDENT CARD · ADMIN</div>
          <div className="heading-row">
            <div>
              <h1>{title}</h1>
              <p>Quản lý sinh viên, thẻ thông minh, ví điện tử, bảo mật và Simulator</p>
            </div>
            <button
              className="refresh"
              type="button"
              onClick={() => {
                setHealth('checking');
                setSimHealth('checking');
                setLoading(true);
                setError('');
                setRefresh((value) => value + 1);
              }}
            >
              ↻ <span>Tải lại</span>
            </button>
          </div>

          {notice && (
            <div className="notice result-notice" role="status">
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice('')} aria-label="Đóng thông báo">
                ×
              </button>
            </div>
          )}

          {loading ? (
            <div className="panel load-state" role="status">
              Đang tải dữ liệu…
            </div>
          ) : error ? (
            <div className="panel load-state error-state" role="alert">
              {error}{' '}
              <button type="button" onClick={() => setRefresh((value) => value + 1)}>
                Thử lại
              </button>
            </div>
          ) : data && section === 'overview' ? (
            <>
              <div className="section-header">
                <h2>Chỉ số tổng quan</h2>
                <span>Cập nhật đến {date(data.meta.anchorDate)}</span>
              </div>

              <div className="metrics">
                {[
                  ['Tổng sinh viên', data.students.length, '♙', 'blue', `${data.students.filter((s) => s.status === 'ACTIVE').length} đang hoạt động`],
                  ['Thẻ đang hoạt động', activeCards, '▤', 'green', `Tổng ${data.cards.length} thẻ đã phát hành`],
                  ['Thẻ chờ cấp', pendingCards, '◷', 'amber', `${availableCards.length} phôi thẻ chưa gán`],
                  ['Thẻ tạm dừng / khóa', blockedCards, '⊘', 'purple', `${data.cards.filter((c) => c.status === 'REVOKED').length} thẻ đã thu hồi`],
                  ['Giao dịch', data.transactions.length, '⇄', 'blue', `${todayTransactions} hôm nay · ${paymentSuccessRate}% thành công`],
                  [
                    'Tổng số dư ví',
                    money(
                      data.wallets
                        .reduce((sum, wallet) => sum + BigInt(wallet.balance), BigInt(0))
                        .toString(),
                    ),
                    '₫',
                    'green',
                    `${data.wallets.length} ví sinh viên`,
                  ],
                ].map(([name, value, icon, tone, sub]) => (
                  <article className="metric" key={String(name)}>
                    <div className={`metric-icon ${tone}`}>{icon}</div>
                    <span className="metric-label">{name}</span>
                    <strong>{value}</strong>
                    <small>{sub}</small>
                  </article>
                ))}
              </div>

              <div className="panels">
                <section className="panel activity">
                  <div className="panel-head">
                    <div>
                      <h2>Giao dịch gần đây</h2>
                      <p>Hoạt động thanh toán &amp; nạp ví mới nhất</p>
                    </div>
                  </div>
                  {data.transactions.slice(0, 6).map((item) => (
                    <div className="activity-row" key={item.id}>
                      <div>
                        <strong>
                          {label(item.type)} · {studentsById.get(item.studentId)?.fullName}
                        </strong>
                        <small>
                          {item.description} · {date(item.createdAt)}
                        </small>
                      </div>
                      <span>
                        {item.direction === 'CREDIT' ? '+' : '−'}
                        {money(item.amount)}
                      </span>
                    </div>
                  ))}
                </section>

                <section className="panel status">
                  <div className="panel-head">
                    <div>
                      <h2>Trạng thái hệ thống &amp; Xu hướng</h2>
                      <p>Giao dịch 7 ngày gần nhất &amp; kết nối dịch vụ</p>
                    </div>
                  </div>
                  <div className="chart" aria-label="Số giao dịch trong 7 ngày">
                    {dayBuckets.map((item, index) => (
                      <div className="chart-column" key={index}>
                        <span>{item.count}</span>
                        <div style={{ height: `${Math.max(8, (item.count / maxBucket) * 100)}%` }} />
                        <small>{item.day}</small>
                      </div>
                    ))}
                  </div>
                  <div className="status-distribution">
                    {['ACTIVE', 'PENDING', 'BLOCKED', 'REVOKED'].map((status) => (
                      <span key={status}>
                        <Badge value={status} />{' '}
                        {data.cards.filter((card) => card.status === status).length}
                      </span>
                    ))}
                  </div>
                  <div className="service-row">
                    <div className="service-icon">⌘</div>
                    <div>
                      <strong>Backend API (:3000)</strong>
                      <small>Health endpoint /api/v1/health</small>
                    </div>
                    <span className={`service-badge ${health}`}>
                      {health === 'online'
                        ? 'Hoạt động'
                        : health === 'offline'
                          ? 'Ngoại tuyến'
                          : 'Đang kiểm tra'}
                    </span>
                  </div>
                  <div className="service-row">
                    <div className="service-icon">◈</div>
                    <div>
                      <strong>Simulator Service (:8080)</strong>
                      <small>Health endpoint /actuator/health</small>
                    </div>
                    <span className={`service-badge ${simHealth}`}>
                      {simHealth === 'online'
                        ? 'Hoạt động'
                        : simHealth === 'offline'
                          ? 'Ngoại tuyến'
                          : 'Đang kiểm tra'}
                    </span>
                  </div>
                </section>
              </div>
            </>
          ) : data && (section === 'simulator' || section === 'settings') ? (
            <InfoPage
              section={section}
              data={data}
              health={health}
              simHealth={simHealth}
              onUpdated={() => setRefresh((value) => value + 1)}
            />
          ) : data ? (
            <section className="panel table-panel">
              <div className="panel-head">
                <div>
                  <h2>Danh sách {title.toLocaleLowerCase('vi')}</h2>
                  <p>Nhấp “Xem chi tiết” để xem thông tin đầy đủ và thao tác</p>
                </div>
                <div className="panel-head-actions">
                  <span className="quiet-pill">{count} bản ghi</span>
                  {section === 'students' && (
                    <button
                      className="primary-button"
                      type="button"
                      onClick={() => setFormStudent('')}
                    >
                      + Thêm sinh viên
                    </button>
                  )}
                  {section === 'cards' && (
                    <button
                      className="primary-button"
                      type="button"
                      onClick={() => setShowCardForm(true)}
                    >
                      + Tạo thẻ
                    </button>
                  )}
                </div>
              </div>

              <div className="table-controls">
                <label className="search-label">
                  Tìm kiếm
                  <input
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setPage(1);
                    }}
                    placeholder="Tên, mã, nội dung…"
                  />
                </label>

                {section === 'students' && (
                  <label className="filter-label">
                    Khoa
                    <select
                      value={departmentFilter}
                      onChange={(event) => {
                        setDepartmentFilter(event.target.value);
                        setPage(1);
                      }}
                    >
                      <option value="ALL">Tất cả khoa</option>
                      {departments.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {filterOptions.length > 0 && (
                  <label className="filter-label">
                    Bộ lọc
                    <select
                      value={filter}
                      onChange={(event) => {
                        setFilter(event.target.value);
                        setPage(1);
                      }}
                    >
                      {filterOptions.map((item) => (
                        <option key={item} value={item}>
                          {filterOptionLabel(item)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="filter-label">
                  Sắp xếp
                  <select
                    value={sort}
                    onChange={(event) => {
                      setSort(event.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="default">Mặc định</option>
                    <option value="newest">Mới nhất</option>
                    <option value="name">Tên / Nội dung A-Z</option>
                  </select>
                </label>

                {section === 'transactions' && (
                  <>
                    <label className="filter-label">
                      Từ ngày
                      <input
                        type="date"
                        value={dateFrom}
                        onChange={(event) => {
                          setDateFrom(event.target.value);
                          setPage(1);
                        }}
                      />
                    </label>
                    <label className="filter-label">
                      Đến ngày
                      <input
                        type="date"
                        value={dateTo}
                        onChange={(event) => {
                          setDateTo(event.target.value);
                          setPage(1);
                        }}
                      />
                    </label>
                  </>
                )}
              </div>

              <Table
                headings={headings}
                rows={rows}
                empty="Không có bản ghi phù hợp với bộ lọc."
              />
              <Pager page={page} pages={pages} total={count} onPage={setPage} />
            </section>
          ) : null}

          <footer>Smart Student Card · Admin Portal</footer>
        </div>
      </main>

      {data && detail && (
        <Detail
          key={detail}
          data={data}
          section={section}
          id={detail}
          onClose={() => setDetail('')}
          onEdit={(id) => {
            setDetail('');
            setFormStudent(id);
          }}
          onCreateCard={createCardForStudent}
          onOpenCard={(cardId) => {
            setSection('cards');
            setDetail(cardId);
          }}
          onCardUpdated={(msg) => {
            setDetail('');
            setNotice(msg);
            setRefresh((value) => value + 1);
          }}
        />
      )}

      {data && formStudent !== null && (
        <StudentForm
          student={data.students.find((item) => item.id === formStudent)}
          availableCards={availableCards}
          currentCard={formStudent ? currentCardByStudent.get(formStudent) : undefined}
          onClose={() => setFormStudent(null)}
          onSaved={(msg) => {
            setFormStudent(null);
            setNotice(msg ?? 'Đã lưu thông tin sinh viên.');
            setRefresh((value) => value + 1);
          }}
        />
      )}

      {data && showCardForm && (
        <CardForm
          students={data.students}
          currentCardByStudent={currentCardByStudent}
          onClose={() => setShowCardForm(false)}
          onCreated={(msg) => {
            setShowCardForm(false);
            setNotice(msg);
            setRefresh((value) => value + 1);
          }}
        />
      )}
    </div>
  );
}
