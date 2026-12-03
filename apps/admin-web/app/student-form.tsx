'use client';

import { useState, type FormEvent } from 'react';
import type { Card, Student } from '../lib/mock-types';
import {
  DEFAULT_APPLET_AID,
  SimulatorApiError,
  validateJavaCardAid,
  writeStudentProfileToSimulator,
} from '../lib/simulator-api';

type Fields = Pick<
  Student,
  'studentCode' | 'fullName' | 'email' | 'faculty' | 'major' | 'className' | 'academicYear'
>;
const initial: Fields = {
  studentCode: '',
  fullName: '',
  email: '',
  faculty: '',
  major: '',
  className: '',
  academicYear: '2026-2030',
};
const labels: Record<keyof Fields, string> = {
  studentCode: 'Mã sinh viên',
  fullName: 'Họ và tên',
  email: 'Email',
  faculty: 'Khoa',
  major: 'Ngành',
  className: 'Lớp',
  academicYear: 'Niên khóa',
};

export function StudentForm({
  student,
  availableCards = [],
  currentCard,
  onClose,
  onSaved,
}: {
  student?: Student;
  availableCards?: Card[];
  currentCard?: Card;
  onClose: () => void;
  onSaved: (notice?: string) => void;
}) {
  const [fields, setFields] = useState<Fields>(() =>
    student
      ? (Object.fromEntries(
          Object.keys(initial).map((key) => [key, student[key as keyof Fields]]),
        ) as Fields)
      : initial,
  );
  const [selectedCardId, setSelectedCardId] = useState<string>('');
  const [syncCurrentCard, setSyncCurrentCard] = useState<boolean>(false);
  const [appletAid, setAppletAid] = useState<string>(
    currentCard?.appletAid ?? DEFAULT_APPLET_AID,
  );
  const [pin, setPin] = useState<string>('1234');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const selectedUnassignedCard = availableCards.find((c) => c.id === selectedCardId);
  const targetCard = currentCard && syncCurrentCard ? currentCard : selectedUnassignedCard;
  const aidCheck = validateJavaCardAid(appletAid);

  function handleSelectCard(nextId: string) {
    setSelectedCardId(nextId);
    const chosen = availableCards.find((c) => c.id === nextId);
    if (chosen?.appletAid) {
      setAppletAid(chosen.appletAid);
    } else if (!chosen) {
      setAppletAid(DEFAULT_APPLET_AID);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    if (targetCard) {
      if (!aidCheck.valid) {
        setError(aidCheck.error ?? 'Applet AID không hợp lệ.');
        return;
      }
      if (pin.length < 4 || pin.length > 8) {
        setError('Mã PIN thẻ phải dài từ 4 đến 8 ký tự.');
        return;
      }
    }

    setSaving(true);
    setError('');
    try {
      const response = await fetch(
        student ? `/api/mock/students/${student.id}` : '/api/mock/students',
        {
          method: student ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(fields),
        },
      );
      const result = (await response.json()) as { data?: Student; error?: string };
      if (!response.ok || !result.data) {
        throw new Error(result.error ?? 'Không thể lưu dữ liệu demo.');
      }

      const savedStudent = result.data;
      if (!targetCard) {
        onSaved(student ? 'Đã cập nhật thông tin sinh viên.' : 'Đã thêm sinh viên mới.');
        return;
      }

      if (!currentCard || targetCard.id !== currentCard.id) {
        const assignRes = await fetch(`/api/mock/cards/${targetCard.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            studentId: savedStudent.id,
            appletAid: aidCheck.normalized,
            note: `Đã gán thẻ ${targetCard.cardNumber} cho ${savedStudent.studentCode}.`,
          }),
        });
        const assignBody = (await assignRes.json()) as { error?: string };
        if (!assignRes.ok) {
          onSaved(
            `Đã lưu sinh viên ${savedStudent.studentCode}, nhưng gán thẻ ${targetCard.cardNumber} thất bại: ${assignBody.error ?? 'Lỗi không xác định'}`,
          );
          return;
        }
      }

      try {
        const simRes = await writeStudentProfileToSimulator({
          cardId: targetCard.id,
          appletAid: aidCheck.normalized,
          pin,
          profile: {
            studentCode: savedStudent.studentCode,
            fullName: savedStudent.fullName,
            email: savedStudent.email,
            faculty: savedStudent.faculty,
            major: savedStudent.major,
            className: savedStudent.className,
            academicYear: savedStudent.academicYear,
          },
        });

        await fetch(`/api/mock/cards/${targetCard.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            activate: true,
            appletAid: aidCheck.normalized,
            note: `Đã lưu thông tin sinh viên (${savedStudent.studentCode}) vào thẻ Simulator (session=${simRes.sessionId}, SW=${simRes.statusWord}).`,
          }),
        });

        onSaved(
          `Đã lưu ${savedStudent.studentCode} và ghi hồ sơ TLV vào thẻ ${targetCard.cardNumber} qua Simulator (session=${simRes.sessionId}, SW=${simRes.statusWord}).`,
        );
      } catch (simErr) {
        const reason =
          simErr instanceof SimulatorApiError
            ? `[${simErr.code}] ${simErr.message}`
            : simErr instanceof Error
              ? simErr.message
              : 'Không kết nối được Simulator (:8080).';
        onSaved(
          `Đã lưu sinh viên ${savedStudent.studentCode} & gán thẻ ${targetCard.cardNumber}, nhưng ghi dữ liệu vào thẻ Simulator thất bại: ${reason}`,
        );
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể lưu dữ liệu demo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="detail-backdrop" onClick={onClose}>
      <section
        className="detail-panel form-panel"
        role="dialog"
        aria-modal="true"
        aria-label={student ? 'Sửa sinh viên demo' : 'Tạo sinh viên demo'}
        onClick={(event) => event.stopPropagation()}
      >
        <button className="close-detail" type="button" onClick={onClose} aria-label="Đóng biểu mẫu">
          ×
        </button>
        <span className="eyebrow">QUẢN LÝ SINH VIÊN</span>
        <h2>{student ? 'Sửa thông tin sinh viên' : 'Thêm sinh viên'}</h2>
        <p className="form-note">
          Nhập thông tin hồ sơ sinh viên và tùy chọn gán thẻ đã tạo để đồng bộ dữ liệu xuống Simulator (:8080).
        </p>
        <form onSubmit={submit} className="student-form">
          {(Object.keys(initial) as (keyof Fields)[]).map((key) => (
            <label key={key}>
              {labels[key]}
              <input
                type={key === 'email' ? 'email' : 'text'}
                required
                maxLength={100}
                value={fields[key]}
                readOnly={!!student && key === 'studentCode'}
                placeholder={
                  key === 'studentCode'
                    ? 'SV20260101'
                    : key === 'email'
                      ? 'nguyenvana@university.edu.vn'
                      : undefined
                }
                onChange={(event) =>
                  setFields((previous) => ({ ...previous, [key]: event.target.value }))
                }
              />
            </label>
          ))}

          {currentCard ? (
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={syncCurrentCard}
                onChange={(event) => setSyncCurrentCard(event.target.checked)}
              />
              <span>Ghi lại hồ sơ TLV vào thẻ hiện tại ({currentCard.cardNumber}) qua Simulator</span>
            </label>
          ) : (
            <label>
              Chọn thẻ đã tạo để lưu thông tin (tùy chọn)
              <select
                value={selectedCardId}
                onChange={(event) => handleSelectCard(event.target.value)}
              >
                <option value="">Không gán thẻ ngay</option>
                {availableCards.map((card) => (
                  <option key={card.id} value={card.id}>
                    {card.cardNumber} · {card.status}
                    {card.appletAid ? ` · AID ${card.appletAid}` : ''}
                  </option>
                ))}
              </select>
            </label>
          )}

          {targetCard && (
            <>
              <label>
                Applet AID ghi xuống thẻ
                <input
                  required
                  maxLength={32}
                  value={appletAid}
                  onChange={(event) => setAppletAid(event.target.value)}
                  placeholder="A00000000101"
                />
                {!aidCheck.valid && (
                  <small style={{ color: '#dc2626' }}>{aidCheck.error}</small>
                )}
              </label>
              <label>
                Mã PIN thẻ (4–8 ký tự, mặc định 1234)
                <input
                  type="password"
                  required
                  minLength={4}
                  maxLength={8}
                  value={pin}
                  onChange={(event) => setPin(event.target.value)}
                  placeholder="1234"
                />
              </label>
            </>
          )}

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions">
            <button type="button" className="refresh" onClick={onClose}>
              Hủy
            </button>
            <button
              type="submit"
              className="primary-button"
              disabled={saving || (!!targetCard && !aidCheck.valid)}
            >
              {saving
                ? 'Đang lưu…'
                : targetCard
                  ? student
                    ? 'Lưu & Ghi vào thẻ'
                    : 'Tạo SV & Ghi vào thẻ'
                  : student
                    ? 'Lưu thay đổi'
                    : 'Tạo sinh viên'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
