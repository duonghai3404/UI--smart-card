'use client';

import { useState, type FormEvent } from 'react';
import type { Student } from '../lib/mock-types';

type Fields = Pick<Student, 'studentCode' | 'fullName' | 'email' | 'faculty' | 'major' | 'className' | 'academicYear'>;
const initial: Fields = { studentCode: '', fullName: '', email: '', faculty: '', major: '', className: '', academicYear: '2026-2030' };
const labels: Record<keyof Fields, string> = {
  studentCode: 'Mã sinh viên demo', fullName: 'Họ tên giả định', email: 'Email demo',
  faculty: 'Khoa', major: 'Ngành', className: 'Lớp', academicYear: 'Niên khóa',
};

export function StudentForm({ student, onClose, onSaved }: { student?: Student; onClose: () => void; onSaved: () => void }) {
  const [fields, setFields] = useState<Fields>(() => student ? Object.fromEntries(Object.keys(initial).map((key) => [key, student[key as keyof Fields]])) as Fields : initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true); setError('');
    try {
      const response = await fetch(student ? `/api/mock/students/${student.id}` : '/api/mock/students', {
        method: student ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Không thể lưu dữ liệu demo.');
      onSaved();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể lưu dữ liệu demo.'); }
    finally { setSaving(false); }
  }
  return <div className="detail-backdrop" onClick={onClose}>
    <section className="detail-panel form-panel" role="dialog" aria-modal="true" aria-label={student ? 'Sửa sinh viên demo' : 'Tạo sinh viên demo'} onClick={(event) => event.stopPropagation()}>
      <button className="close-detail" type="button" onClick={onClose} aria-label="Đóng biểu mẫu">×</button>
      <span className="eyebrow">DỮ LIỆU PHÁT TRIỂN</span><h2>{student ? 'Sửa sinh viên demo' : 'Thêm sinh viên demo'}</h2>
      <p className="form-note">Chỉ dùng danh tính giả. Bản ghi được lưu trong máy phát triển và tồn tại sau khi tải lại trang.</p>
      <form onSubmit={submit} className="student-form">
        {(Object.keys(initial) as (keyof Fields)[]).map((key) => <label key={key}>{labels[key]}
          <input required maxLength={100} value={fields[key]} readOnly={!!student && key === 'studentCode'}
            placeholder={key === 'studentCode' ? 'SVDEMO0001' : key === 'email' ? 'svdemo0001@students.demo.invalid' : undefined}
            onChange={(event) => setFields((previous) => ({ ...previous, [key]: event.target.value }))} />
        </label>)}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions"><button type="button" className="refresh" onClick={onClose}>Hủy</button><button type="submit" className="primary-button" disabled={saving}>{saving ? 'Đang lưu…' : student ? 'Lưu thay đổi' : 'Tạo sinh viên'}</button></div>
      </form>
    </section>
  </div>;
}
