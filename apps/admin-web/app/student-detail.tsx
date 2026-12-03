'use client';

import { useState, type ReactNode } from 'react';
import type { DemoData, Student } from '../lib/mock-types';

type StudentTab = 'overview' | 'cards' | 'wallet' | 'transactions' | 'activity';

const TAB_LABELS: { id: StudentTab; label: string }[] = [
  { id: 'overview', label: 'Tổng quan' },
  { id: 'cards', label: 'Thẻ' },
  { id: 'wallet', label: 'Ví' },
  { id: 'transactions', label: 'Giao dịch' },
  { id: 'activity', label: 'Hoạt động' },
];

export function StudentDetailContent({
  student,
  data,
  formatMoney,
  formatDate,
  renderBadge,
  renderTypeLabel,
  onEdit,
  onCreateCard,
  onOpenCard,
}: {
  student: Student;
  data: DemoData;
  formatMoney: (value: string) => string;
  formatDate: (value: string) => string;
  renderBadge: (value: string) => ReactNode;
  renderTypeLabel: (value: string) => string;
  onEdit: (id: string) => void;
  onCreateCard: (id: string) => void;
  onOpenCard: (cardId: string) => void;
}) {
  const [tab, setTab] = useState<StudentTab>('overview');
  const cards = data.cards.filter((item) => item.studentId === student.id);
  const wallet = data.wallets.find((item) => item.studentId === student.id);
  const ledgerAccount = wallet
    ? data.ledgerAccounts.find((item) => item.walletId === wallet.id)
    : undefined;
  const transactions = data.transactions.filter((item) => item.studentId === student.id);
  const events = data.auditEvents.filter((item) => item.studentId === student.id);

  return (
    <>
      <div className="detail-tabs" role="tablist" aria-label="Chi tiết sinh viên">
        {TAB_LABELS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`detail-tab ${tab === item.id ? 'active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          <dl className="detail-grid">
            <dt>Mã sinh viên</dt>
            <dd>{student.studentCode}</dd>
            <dt>Email</dt>
            <dd>{student.email}</dd>
            <dt>Khoa</dt>
            <dd>{student.faculty}</dd>
            <dt>Ngành / Lớp</dt>
            <dd>
              {student.major} · {student.className}
            </dd>
            <dt>Niên khóa</dt>
            <dd>{student.academicYear}</dd>
            <dt>Trạng thái</dt>
            <dd>{renderBadge(student.status)}</dd>
            <dt>Ngày tạo</dt>
            <dd>{formatDate(student.createdAt)}</dd>
          </dl>
          <div className="detail-actions">
            <button type="button" className="primary-button" onClick={() => onEdit(student.id)}>
              Sửa thông tin
            </button>
            {!cards.some((item) => item.isCurrent) && (
              <button
                type="button"
                className="refresh"
                onClick={() => onCreateCard(student.id)}
              >
                Tạo thẻ mới
              </button>
            )}
          </div>
        </>
      )}

      {tab === 'cards' && (
        <>
          <div className="detail-actions" style={{ marginTop: 14 }}>
            {!cards.some((item) => item.isCurrent) && (
              <button
                type="button"
                className="primary-button"
                onClick={() => onCreateCard(student.id)}
              >
                + Tạo thẻ cho sinh viên
              </button>
            )}
          </div>
          {cards.length === 0 ? (
            <p className="muted">Sinh viên chưa có thẻ nào.</p>
          ) : (
            cards.map((item) => (
              <div className="detail-row" key={item.id}>
                <span>
                  <strong>{item.cardNumber}</strong> · {item.cardType}
                  <br />
                  <small>
                    {formatDate(item.issuedAt)}
                    {item.isCurrent ? ' · Thẻ hiện tại' : ''}
                  </small>
                </span>
                <span className="panel-head-actions">
                  {renderBadge(item.status)}
                  <button
                    type="button"
                    className="row-action"
                    onClick={() => onOpenCard(item.id)}
                  >
                    Chi tiết
                  </button>
                </span>
              </div>
            ))
          )}
        </>
      )}

      {tab === 'wallet' && (
        <>
          {wallet ? (
            <dl className="detail-grid" style={{ marginTop: 14 }}>
              <dt>Mã ví</dt>
              <dd className="mono">{wallet.id}</dd>
              <dt>Số dư hiện tại</dt>
              <dd>{formatMoney(wallet.balance)}</dd>
              <dt>Tiền tệ</dt>
              <dd>{wallet.currency}</dd>
              <dt>Trạng thái ví</dt>
              <dd>{renderBadge(wallet.status)}</dd>
              <dt>Tài khoản sổ cái</dt>
              <dd className="mono">{ledgerAccount?.accountCode ?? '—'}</dd>
            </dl>
          ) : (
            <p className="muted">Chưa có thông tin ví.</p>
          )}
        </>
      )}

      {tab === 'transactions' && (
        <>
          {transactions.length === 0 ? (
            <p className="muted">Sinh viên chưa có giao dịch nào.</p>
          ) : (
            transactions.slice(0, 12).map((item) => (
              <div className="detail-row" key={item.id}>
                <span>
                  {renderTypeLabel(item.type)} · {item.description}
                  <br />
                  <small>{formatDate(item.createdAt)}</small>
                </span>
                <span>
                  {item.direction === 'CREDIT' ? '+' : '−'}
                  {formatMoney(item.amount)}
                </span>
              </div>
            ))
          )}
        </>
      )}

      {tab === 'activity' && (
        <>
          {events.length === 0 ? (
            <p className="muted">Chưa có nhật ký hoạt động cho sinh viên này.</p>
          ) : (
            events.slice(0, 15).map((event) => (
              <div className="detail-row" key={event.id}>
                <span>
                  <strong className="mono">{event.action}</strong> · {event.description}
                  <br />
                  <small>{formatDate(event.createdAt)}</small>
                </span>
              </div>
            ))
          )}
        </>
      )}
    </>
  );
}
