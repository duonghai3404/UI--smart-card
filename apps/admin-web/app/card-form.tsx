'use client';

import { useState, type FormEvent } from 'react';
import type { Card, Student } from '../lib/mock-types';
import {
  DEFAULT_APPLET_AID,
  SimulatorApiError,
  provisionAndSelectCard,
  validateJavaCardAid,
  writeStudentProfileToSimulator,
} from '../lib/simulator-api';

export function CardForm({
  students,
  currentCardByStudent,
  onClose,
  onCreated,
}: {
  students: Student[];
  currentCardByStudent: Map<string, Card>;
  onClose: () => void;
  onCreated: (notice: string) => void;
}) {
  const eligibleStudents = students.filter(
    (s) => s.status === 'ACTIVE' && !currentCardByStudent.has(s.id),
  );
  const [studentId, setStudentId] = useState('');
  const [appletAid, setAppletAid] = useState(DEFAULT_APPLET_AID);
  const [pin, setPin] = useState('1234');
  const [provisionSimulator, setProvisionSimulator] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const aidCheck = validateJavaCardAid(appletAid);
  const selectedStudent = eligibleStudents.find((s) => s.id === studentId);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (!aidCheck.valid) {
      setError(aidCheck.error ?? 'Applet AID không hợp lệ.');
      return;
    }
    if (selectedStudent && provisionSimulator && (pin.length < 4 || pin.length > 8)) {
      setError('Mã PIN khởi tạo thẻ phải dài từ 4 đến 8 ký tự.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const response = await fetch('/api/mock/cards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: selectedStudent ? selectedStudent.id : null,
          appletAid: aidCheck.normalized,
          cardType: 'JAVACARD',
        }),
      });
      const body = (await response.json()) as { data?: Card; error?: string };
      if (!response.ok || !body.data) {
        throw new Error(body.error ?? 'Không thể tạo thẻ demo.');
      }

      const createdCard = body.data;
      if (!provisionSimulator) {
        onCreated(
          selectedStudent
            ? `Đã tạo thẻ ${createdCard.cardNumber} cho ${selectedStudent.studentCode} (chưa cài lên Simulator).`
            : `Đã tạo thẻ mới ${createdCard.cardNumber} (chưa gán sinh viên).`,
        );
        return;
      }

      try {
        if (selectedStudent) {
          const simResult = await writeStudentProfileToSimulator({
            cardId: createdCard.id,
            appletAid: aidCheck.normalized,
            pin,
            profile: {
              studentCode: selectedStudent.studentCode,
              fullName: selectedStudent.fullName,
              email: selectedStudent.email,
              faculty: selectedStudent.faculty,
              major: selectedStudent.major,
              className: selectedStudent.className,
              academicYear: selectedStudent.academicYear,
            },
          });
          await fetch(`/api/mock/cards/${createdCard.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              activate: true,
              appletAid: aidCheck.normalized,
              note: `Đã cài Applet & ghi hồ sơ TLV lên Simulator (session=${simResult.sessionId}).`,
            }),
          });
          onCreated(
            `Đã tạo thẻ ${createdCard.cardNumber}, gán cho ${selectedStudent.studentCode} và ghi TLV lên Simulator (session=${simResult.sessionId}, SW=${simResult.statusWord}).`,
          );
        } else {
          const { session, selectResult } = await provisionAndSelectCard(
            createdCard.id,
            aidCheck.normalized,
          );
          onCreated(
            `Đã tạo phôi thẻ ${createdCard.cardNumber} & cài Applet lên Simulator (session=${session.sessionId}, AID=${aidCheck.normalized}, SW=${selectResult.statusWord}).`,
          );
        }
      } catch (simErr) {
        const reason =
          simErr instanceof SimulatorApiError
            ? `[${simErr.code}] ${simErr.message}`
            : simErr instanceof Error
              ? simErr.message
              : 'Không kết nối được Simulator (:8080).';
        onCreated(
          `Đã tạo thẻ ${createdCard.cardNumber} (PENDING), nhưng chưa cài được lên Simulator (:8080): ${reason}`,
        );
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể tạo thẻ demo.');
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
        aria-label="Tạo thẻ mới"
        onClick={(event) => event.stopPropagation()}
      >
        <button className="close-detail" type="button" onClick={onClose} aria-label="Đóng biểu mẫu">
          ×
        </button>
        <span className="eyebrow">QUẢN LÝ THẺ</span>
        <h2>Tạo thẻ mới</h2>
        <p className="form-note">
          Tạo phôi thẻ mới để chọn khi thêm sinh viên, hoặc gán ngay cho một sinh viên đang hoạt động chưa có thẻ.
        </p>
        <form onSubmit={submit} className="student-form">
          <label>
            Applet AID (HEX chuẩn Java Card 5–16 bytes)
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
            Gán sinh viên ngay (tùy chọn)
            <select value={studentId} onChange={(event) => setStudentId(event.target.value)}>
              <option value="">Chưa gán sinh viên (tạo phôi thẻ trống)</option>
              {eligibleStudents.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.studentCode} · {student.fullName}
                </option>
              ))}
            </select>
          </label>

          {selectedStudent && provisionSimulator && (
            <label>
              Mã PIN khởi tạo thẻ (4–8 ký tự)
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
          )}

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={provisionSimulator}
              onChange={(event) => setProvisionSimulator(event.target.checked)}
            />
            <span>Cài đặt sẵn Applet lên Simulator (:8080)</span>
          </label>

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
              disabled={saving || !aidCheck.valid}
            >
              {saving ? 'Đang tạo…' : 'Tạo thẻ'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
