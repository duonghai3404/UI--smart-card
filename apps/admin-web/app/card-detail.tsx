'use client';

import { useState, type ReactNode } from 'react';
import type { Card, DemoData, Student } from '../lib/mock-types';
import type { CardLifecycleAction } from '../lib/demo-store';
import { DEFAULT_APPLET_AID } from '../lib/simulator-api';

const REASON_OPTIONS: Record<CardLifecycleAction, { value: string; label: string }[]> = {
  SUSPEND: [
    { value: 'LOST_CARD', label: 'LOST_CARD · Sinh viên báo mất thẻ' },
    { value: 'SUSPICIOUS_ACTIVITY', label: 'SUSPICIOUS_ACTIVITY · Hoạt động bất thường' },
    { value: 'ADMIN_REQUEST', label: 'ADMIN_REQUEST · Tạm khóa theo yêu cầu quản trị' },
  ],
  REACTIVATE: [
    { value: 'VERIFIED_OWNER', label: 'VERIFIED_OWNER · Đã xác minh chủ thẻ' },
    { value: 'ADMIN_REQUEST', label: 'ADMIN_REQUEST · Mở khóa theo yêu cầu quản trị' },
  ],
  REVOKE: [
    { value: 'REPLACED', label: 'REPLACED · Thu hồi để cấp thẻ thay thế' },
    { value: 'COMPROMISED', label: 'COMPROMISED · Nghi ngờ lộ thông tin thẻ' },
    { value: 'GRADUATED', label: 'GRADUATED · Sinh viên đã tốt nghiệp / thôi học' },
  ],
};

export function CardDetailContent({
  card,
  owner,
  data,
  formatDate,
  renderBadge,
  onCardUpdated,
}: {
  card: Card;
  owner?: Student;
  data: DemoData;
  formatDate: (value: string) => string;
  renderBadge: (value: string) => ReactNode;
  onCardUpdated: (notice: string) => void;
}) {
  const [assignStudentId, setAssignStudentId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pendingAction, setPendingAction] = useState<CardLifecycleAction | null>(null);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');

  const eligibleStudents = data.students.filter(
    (item) =>
      item.status === 'ACTIVE' &&
      !data.cards.some((existing) => existing.studentId === item.id && existing.isCurrent),
  );

  async function handleAssignStudent() {
    if (!assignStudentId) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/mock/cards/${card.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: assignStudentId }),
      });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(body.error ?? 'Không thể gán sinh viên cho thẻ.');
      const target = eligibleStudents.find((item) => item.id === assignStudentId);
      onCardUpdated(
        `Đã gán thẻ ${card.cardNumber} cho sinh viên ${target?.studentCode ?? assignStudentId}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gán sinh viên cho thẻ.');
    } finally {
      setBusy(false);
    }
  }

  function openLifecycleConfirm(action: CardLifecycleAction) {
    setPendingAction(action);
    setReason(REASON_OPTIONS[action][0].value);
    setNote('');
    setError('');
  }

  async function submitLifecycleAction() {
    if (!pendingAction) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/mock/cards/${card.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: pendingAction,
          reason,
          note: note.trim() || undefined,
        }),
      });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(body.error ?? 'Không thể cập nhật trạng thái thẻ.');
      const actionLabel =
        pendingAction === 'SUSPEND'
          ? 'tạm dừng'
          : pendingAction === 'REACTIVATE'
            ? 'mở khóa'
            : 'thu hồi';
      onCardUpdated(`Đã ${actionLabel} thẻ ${card.cardNumber} (lý do: ${reason}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái thẻ.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <dl className="detail-grid">
        <dt>Sinh viên</dt>
        <dd>{owner ? `${owner.fullName} · ${owner.studentCode}` : 'Chưa gán sinh viên (phôi thẻ trống)'}</dd>
        <dt>Loại thẻ</dt>
        <dd>{card.cardType}</dd>
        <dt>Applet AID</dt>
        <dd className="mono">{card.appletAid ?? DEFAULT_APPLET_AID}</dd>
        <dt>Trạng thái</dt>
        <dd>{renderBadge(card.status)}</dd>
        <dt>Phát hành</dt>
        <dd>{formatDate(card.issuedAt)}</dd>
        <dt>Kích hoạt</dt>
        <dd>{card.activatedAt ? formatDate(card.activatedAt) : 'Chưa kích hoạt'}</dd>
        <dt>Thẻ hiện tại</dt>
        <dd>{card.isCurrent ? 'Có' : 'Không'}</dd>
      </dl>

      {!owner && card.status !== 'REVOKED' && (
        <div className="student-form" style={{ marginTop: 14 }}>
          <label>
            Gán phôi thẻ cho sinh viên
            <select
              value={assignStudentId}
              onChange={(event) => setAssignStudentId(event.target.value)}
            >
              <option value="">-- Chọn sinh viên đang hoạt động --</option>
              {eligibleStudents.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.studentCode} · {item.fullName}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {error && (
        <p className="form-error" role="alert" style={{ marginTop: 12 }}>
          {error}
        </p>
      )}

      <div className="detail-actions">
        {!owner && card.status !== 'REVOKED' && (
          <button
            className="primary-button"
            type="button"
            disabled={busy || !assignStudentId}
            onClick={handleAssignStudent}
          >
            Gán sinh viên
          </button>
        )}
        {card.status === 'ACTIVE' && (
          <button
            className="refresh"
            type="button"
            disabled={busy}
            onClick={() => openLifecycleConfirm('SUSPEND')}
          >
            Tạm dừng thẻ
          </button>
        )}
        {card.status === 'BLOCKED' && (
          <button
            className="refresh"
            type="button"
            disabled={busy}
            onClick={() => openLifecycleConfirm('REACTIVATE')}
          >
            Mở khóa thẻ
          </button>
        )}
        {card.status !== 'REVOKED' && (
          <button
            className="danger-button"
            type="button"
            disabled={busy}
            onClick={() => openLifecycleConfirm('REVOKE')}
          >
            Thu hồi thẻ
          </button>
        )}
      </div>

      {pendingAction && (
        <div className="lifecycle-confirm" role="region" aria-label="Xác nhận thay đổi vòng đời thẻ">
          <strong>
            {pendingAction === 'SUSPEND'
              ? `Xác nhận tạm dừng thẻ ${card.cardNumber}`
              : pendingAction === 'REACTIVATE'
                ? `Xác nhận mở khóa thẻ ${card.cardNumber}`
                : `Cảnh báo: Thu hồi vĩnh viễn thẻ ${card.cardNumber}`}
          </strong>
          <p className="form-note" style={{ marginTop: 6 }}>
            {pendingAction === 'REVOKE'
              ? 'Thao tác thu hồi không thể hoàn tác theo quy trình thông thường; sinh viên sẽ cần cấp thẻ mới.'
              : `Đối tượng bị ảnh hưởng: ${card.cardNumber}${owner ? ` (${owner.studentCode})` : ''}. Thao tác sẽ được ghi vào nhật ký kiểm toán.`}
          </p>
          <div className="student-form" style={{ marginTop: 10 }}>
            <label>
              Lý do
              <select value={reason} onChange={(event) => setReason(event.target.value)}>
                {REASON_OPTIONS[pendingAction].map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Ghi chú (tùy chọn)
              <input
                maxLength={120}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Nhập ghi chú vận hành…"
              />
            </label>
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="refresh"
              disabled={busy}
              onClick={() => setPendingAction(null)}
            >
              Hủy
            </button>
            <button
              type="button"
              className={pendingAction === 'REVOKE' ? 'danger-button' : 'primary-button'}
              disabled={busy}
              onClick={submitLifecycleAction}
            >
              {busy ? 'Đang xử lý…' : 'Xác nhận'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
