'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadDemoData } from '../lib/mock-client';
import { queryRows } from '../lib/mock-query';
import type { DemoData } from '../lib/mock-types';
import { StudentForm } from './student-form';

type Section = 'overview' | 'students' | 'cards' | 'wallets' | 'transactions' | 'security' | 'simulator' | 'settings';
type Health = 'checking' | 'online' | 'offline';
const nav: { id: Section; label: string; icon: string }[] = [
  { id: 'overview', label: 'Tổng quan', icon: '◫' },
  { id: 'students', label: 'Sinh viên', icon: '♙' },
  { id: 'cards', label: 'Thẻ', icon: '▤' },
  { id: 'wallets', label: 'Ví sinh viên', icon: '▣' },
  { id: 'transactions', label: 'Giao dịch', icon: '⇄' },
  { id: 'security', label: 'Nhật ký hoạt động', icon: '◇' },
  { id: 'simulator', label: 'Mô phỏng thẻ', icon: '◈' },
  { id: 'settings', label: 'Cài đặt', icon: '⚙' },
];
const money = (value: string) => `${new Intl.NumberFormat('vi-VN').format(BigInt(value))} ₫`;
const date = (value: string) => new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value));
const statusLabel: Record<string, string> = { ACTIVE: 'Hoạt động', SUSPENDED: 'Tạm dừng', GRADUATED: 'Đã tốt nghiệp', PENDING: 'Chờ cấp', BLOCKED: 'Đã khóa', REVOKED: 'Đã thay thế', COMPLETED: 'Hoàn tất', TOP_UP: 'Nạp ví', PAYMENT: 'Thanh toán' };
const label = (value: string) => statusLabel[value] ?? value;

function Badge({ value }: { value: string }) {
  return <span className={`data-badge badge-${value.toLowerCase()}`}>{label(value)}</span>;
}

function Table({ headings, rows, empty }: { headings: string[]; rows: ReactNode[][]; empty: string }) {
  if (!rows.length) return <div className="table-empty">{empty}</div>;
  return <div className="table-scroll"><table className="data-table"><thead><tr>{headings.map((heading) => <th key={heading}>{heading}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table></div>;
}

function Pager({ page, pages, total, onPage }: { page: number; pages: number; total: number; onPage: (value: number) => void }) {
  return <div className="pager"><span>{total} kết quả · Trang {page}/{pages}</span><div><button type="button" disabled={page === 1} onClick={() => onPage(page - 1)}>Trước</button><button type="button" disabled={page === pages} onClick={() => onPage(page + 1)}>Sau</button></div></div>;
}

function InfoPage({ section, data, health }: { section: 'simulator' | 'settings'; data: DemoData; health: Health }) {
  if (section === 'simulator') return <div className="info-grid"><section className="panel"><h2>Simulator Service</h2><p className="muted">Chưa có endpoint health hoặc session registry của Java + jCardSim trong ứng dụng này.</p><div className="service-row"><strong>Backend health</strong><span className={`service-badge ${health}`}>{health === 'online' ? 'Hoạt động' : 'Không khả dụng'}</span></div><div className="service-row"><strong>Simulator sessions</strong><span className="service-badge offline">Chưa kết nối</span></div><p className="form-note">Không thể provision thẻ hay gửi APDU từ giao diện demo.</p></section><section className="panel"><h2>Tiến trình cấp thẻ trong dữ liệu demo</h2><p className="muted">{data.provisioningHistory.length} bản ghi lịch sử; thẻ mới chỉ có trạng thái PENDING.</p>{data.provisioningHistory.slice(0, 6).map((event) => <div className="detail-row" key={event.id}><span>{event.note}</span><Badge value={event.status} /></div>)}</section></div>;
  return <div className="info-grid"><section className="panel"><h2>Nhân vật demo</h2><p className="muted">Bộ chọn trên thanh đầu trang chỉ thay đổi nhãn hiển thị; chưa có xác thực hoặc RBAC thật.</p>{data.users.filter((user) => user.role !== 'STUDENT').map((user) => <div className="detail-row" key={user.id}><span><strong>{user.fullName}</strong><br /><small>{user.email}</small></span><Badge value={user.role} /></div>)}</section><section className="panel"><h2>Chế độ phát triển</h2><dl className="detail-grid"><dt>Nguồn dữ liệu</dt><dd>Fixture + tệp lưu cục bộ</dd><dt>Ghi tài chính</dt><dd>Không khả dụng</dd><dt>Thanh toán</dt><dd>Chỉ minh họa trên mobile</dd><dt>Reset</dt><dd><code>node tools/mock-data/reset.mjs</code></dd></dl><p className="form-note">Cài đặt tài khoản, mật khẩu và phân quyền sẽ cần API xác thực đã được phê duyệt.</p></section></div>;
}

function Detail({ data, section, id, onClose, onEdit, onCreateCard }: { data: DemoData; section: Section; id: string; onClose: () => void; onEdit: (id: string) => void; onCreateCard: (id: string) => void }) {
  const student = data.students.find((item) => item.id === id);
  const card = data.cards.find((item) => item.id === id);
  const tx = data.transactions.find((item) => item.id === id);
  const wallet = data.wallets.find((item) => item.id === id);
  const owner = data.students.find((item) => item.id === (card?.studentId ?? tx?.studentId ?? wallet?.studentId));
  let title = 'Chi tiết';
  let content: ReactNode = null;
  if (section === 'students' && student) {
    const cards = data.cards.filter((item) => item.studentId === student.id);
    const wallet = data.wallets.find((item) => item.studentId === student.id);
    const recent = data.transactions.filter((item) => item.studentId === student.id).slice(0, 5);
    title = student.fullName;
    content = <><dl className="detail-grid"><dt>Mã sinh viên</dt><dd>{student.studentCode}</dd><dt>Email</dt><dd>{student.email}</dd><dt>Khoa</dt><dd>{student.faculty}</dd><dt>Ngành / Lớp</dt><dd>{student.major} · {student.className}</dd><dt>Trạng thái</dt><dd><Badge value={student.status} /></dd><dt>Số dư ví</dt><dd>{wallet ? money(wallet.balance) : '—'}</dd></dl><div className="detail-actions">{(student.studentCode.startsWith('SVDEMO') || student.id === data.meta.demoStudentId) && <button type="button" className="primary-button" onClick={() => onEdit(student.id)}>Sửa hồ sơ demo</button>}{!cards.some((item) => item.isCurrent) && <button type="button" className="primary-button" onClick={() => onCreateCard(student.id)}>Tạo thẻ chờ cấp</button>}</div><h3>Thẻ ({cards.length})</h3>{cards.map((item) => <div className="detail-row" key={item.id}>{item.cardNumber} <Badge value={item.status} /></div>)}<h3>Giao dịch gần đây</h3>{recent.map((item) => <div className="detail-row" key={item.id}>{label(item.type)} · {money(item.amount)} <small>{date(item.createdAt)}</small></div>)}</>;
  } else if (section === 'cards' && card) {
    title = card.cardNumber;
    const history = data.provisioningHistory.filter((item) => item.cardId === card.id);
    content = <><dl className="detail-grid"><dt>Sinh viên</dt><dd>{owner?.fullName} · {owner?.studentCode}</dd><dt>Loại thẻ</dt><dd>{card.cardType}</dd><dt>Trạng thái</dt><dd><Badge value={card.status} /></dd><dt>Phát hành</dt><dd>{date(card.issuedAt)}</dd><dt>Thẻ hiện tại</dt><dd>{card.isCurrent ? 'Có' : 'Không'}</dd></dl><div className="detail-actions"><button className="refresh" type="button" disabled title="Cần Simulator, APDU và chính sách lifecycle được phê duyệt">Provision thẻ · chưa khả dụng</button><button className="refresh" type="button" disabled title="Chưa có API lifecycle an toàn">Tạm dừng / thay thế · chưa khả dụng</button></div><h3>Lịch sử cấp thẻ</h3>{history.map((item) => <div className="detail-row" key={item.id}>{item.note} <small>{date(item.createdAt)}</small></div>)}</>;
  } else if (section === 'wallets' && wallet) {
    title = `Ví ${owner?.studentCode}`;
    content = <dl className="detail-grid"><dt>Sinh viên</dt><dd>{owner?.fullName}</dd><dt>Tiền tệ</dt><dd>{wallet.currency}</dd><dt>Số dư từ ledger demo</dt><dd>{money(wallet.balance)}</dd><dt>Trạng thái</dt><dd><Badge value={wallet.status} /></dd></dl>;
  } else if (section === 'transactions' && tx) {
    title = `${label(tx.type)} · ${money(tx.amount)}`;
    content = <dl className="detail-grid"><dt>Sinh viên</dt><dd>{owner?.fullName} · {owner?.studentCode}</dd><dt>Nội dung</dt><dd>{tx.description}</dd><dt>Ngày</dt><dd>{date(tx.createdAt)}</dd><dt>Loại</dt><dd>{label(tx.type)} · {tx.direction === 'CREDIT' ? 'Ghi có' : 'Ghi nợ'}</dd><dt>Trạng thái dữ liệu demo</dt><dd><Badge value={tx.status} /></dd><dt>Mã tham chiếu</dt><dd className="mono">{tx.id}</dd></dl>;
  }
  return <div className="detail-backdrop" onClick={onClose}><aside className="detail-panel" onClick={(event) => event.stopPropagation()} aria-label="Chi tiết dữ liệu demo"><button className="close-detail" type="button" onClick={onClose} aria-label="Đóng chi tiết">×</button><span className="eyebrow">DỮ LIỆU DEMO</span><h2>{title}</h2>{content}<p className="detail-disclaimer">Thông tin này chỉ thuộc fixture phát triển, không phản ánh xác thực thẻ hoặc thanh toán thật.</p></aside></div>;
}

export default function AdminPreview() {
  const [section, setSection] = useState<Section>('overview');
  const [health, setHealth] = useState<Health>('checking');
  const [data, setData] = useState<DemoData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [sort, setSort] = useState('default');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState('');
  const [actorId, setActorId] = useState('');
  const [formStudent, setFormStudent] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    loadDemoData(controller.signal).then(setData).catch((reason: Error) => { if (!controller.signal.aborted) setError(reason.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    fetch('/api/health', { cache: 'no-store' }).then((response) => setHealth(response.ok ? 'online' : 'offline')).catch(() => setHealth('offline'));
    return () => controller.abort();
  }, [refresh]);
  const changeSection = (next: Section) => { setSection(next); setQuery(''); setFilter('ALL'); setSort('default'); setDateFrom(''); setDateTo(''); setPage(1); setDetail(''); };
  async function createDemoCard(studentId: string) {
    if (!window.confirm('Tạo bản ghi thẻ PENDING cho sinh viên này? Chưa có khóa, PIN hoặc provisioning thật.')) return;
    try {
      const response = await fetch('/api/mock/cards', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ studentId }) });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error ?? 'Không tạo được thẻ demo.');
      setNotice('Đã tạo bản ghi thẻ PENDING. Provisioning thật chưa khả dụng.'); setDetail(''); setRefresh((value) => value + 1);
    } catch (reason) { setNotice(reason instanceof Error ? reason.message : 'Không tạo được thẻ demo.'); }
  }
  const title = nav.find((item) => item.id === section)?.label ?? 'Tổng quan';
  const studentsById = useMemo(() => new Map(data?.students.map((item) => [item.id, item]) ?? []), [data]);
  const currentCards = data?.cards.filter((item) => item.isCurrent) ?? [];
  const currentCardByStudent = new Map(currentCards.map((item) => [item.studentId, item]));
  let rows: ReactNode[][] = [];
  let headings: string[] = [];
  let count = 0;
  const size = 12;
  if (data && section !== 'overview' && section !== 'simulator' && section !== 'settings') {
    if (section === 'students') {
      const result = queryRows(data.students, { query, filter, page, size, text: (item) => `${item.studentCode} ${item.fullName} ${item.email} ${item.faculty} ${item.className}`, status: (item) => item.status, compare: sort === 'name' ? (a, b) => a.fullName.localeCompare(b.fullName, 'vi') : sort === 'newest' ? (a, b) => b.createdAt.localeCompare(a.createdAt) : undefined });
      count = result.total; headings = ['Mã SV', 'Họ tên', 'Khoa / Lớp', 'Trạng thái', 'Thẻ', ''];
      rows = result.items.map((item) => [item.studentCode, item.fullName, `${item.faculty} · ${item.className}`, <Badge key="s" value={item.status} />, <Badge key="c" value={currentCardByStudent.get(item.id)?.status ?? 'PENDING'} />, <button key="d" className="row-action" type="button" onClick={() => setDetail(item.id)}>Xem chi tiết</button>]);
    } else if (section === 'cards') {
      const result = queryRows(data.cards, { query, filter, page, size, text: (item) => `${item.cardNumber} ${studentsById.get(item.studentId)?.fullName ?? ''} ${studentsById.get(item.studentId)?.studentCode ?? ''}`, status: (item) => item.status, compare: sort === 'newest' ? (a, b) => b.issuedAt.localeCompare(a.issuedAt) : sort === 'name' ? (a, b) => a.cardNumber.localeCompare(b.cardNumber) : undefined });
      count = result.total; headings = ['Số thẻ', 'Sinh viên', 'Loại', 'Trạng thái', 'Ngày cấp', ''];
      rows = result.items.map((item) => [item.cardNumber, studentsById.get(item.studentId)?.fullName, item.cardType, <Badge key="s" value={item.status} />, date(item.issuedAt), <button key="d" className="row-action" type="button" onClick={() => setDetail(item.id)}>Xem chi tiết</button>]);
    } else if (section === 'wallets') {
      const result = queryRows(data.wallets, { query, filter: 'ALL', page, size, text: (item) => `${studentsById.get(item.studentId)?.fullName ?? ''} ${studentsById.get(item.studentId)?.studentCode ?? ''}` });
      count = result.total; headings = ['Sinh viên', 'Mã SV', 'Số dư', 'Tiền tệ', 'Trạng thái', ''];
      rows = result.items.map((item) => [studentsById.get(item.studentId)?.fullName, studentsById.get(item.studentId)?.studentCode, money(item.balance), item.currency, <Badge key="s" value={item.status} />, <button key="d" className="row-action" type="button" onClick={() => setDetail(item.id)}>Xem chi tiết</button>]);
    } else if (section === 'transactions') {
      const result = queryRows(data.transactions, { query, filter, page, size, text: (item) => `${item.description} ${studentsById.get(item.studentId)?.fullName ?? ''} ${studentsById.get(item.studentId)?.studentCode ?? ''}`, status: (item) => item.type, where: (item) => (!dateFrom || item.createdAt.slice(0, 10) >= dateFrom) && (!dateTo || item.createdAt.slice(0, 10) <= dateTo), compare: sort === 'name' ? (a, b) => a.description.localeCompare(b.description, 'vi') : sort === 'newest' ? (a, b) => b.createdAt.localeCompare(a.createdAt) : undefined });
      count = result.total; headings = ['Ngày', 'Sinh viên', 'Loại', 'Nội dung', 'Số tiền', ''];
      rows = result.items.map((item) => [date(item.createdAt), studentsById.get(item.studentId)?.fullName, <Badge key="t" value={item.type} />, item.description, `${item.direction === 'CREDIT' ? '+' : '−'}${money(item.amount)}`, <button key="d" className="row-action" type="button" onClick={() => setDetail(item.id)}>Xem chi tiết</button>]);
    } else {
      const result = queryRows(data.auditEvents, { query, filter: 'ALL', page, size, text: (item) => `${item.action} ${item.description} ${studentsById.get(item.studentId)?.studentCode ?? ''}` });
      count = result.total; headings = ['Ngày', 'Sự kiện', 'Sinh viên', 'Mô tả'];
      rows = result.items.map((item) => [date(item.createdAt), item.action, studentsById.get(item.studentId)?.studentCode, item.description]);
    }
  }
  const pages = Math.max(1, Math.ceil(count / size));
  const filterOptions = section === 'students' ? ['ALL', 'ACTIVE', 'SUSPENDED', 'GRADUATED'] : section === 'cards' ? ['ALL', 'ACTIVE', 'PENDING', 'BLOCKED', 'REVOKED'] : section === 'transactions' ? ['ALL', 'TOP_UP', 'PAYMENT'] : [];
  const selectedStudent = data?.students.find((item) => item.id === data.meta.demoStudentId);
  const demoActors = data?.users.filter((item) => item.role === 'ADMIN' || item.role === 'CARD_OPERATOR') ?? [];
  const selectedActor = demoActors.find((item) => item.id === actorId) ?? demoActors[0];
  const activeCards = currentCards.filter((item) => item.status === 'ACTIVE').length;
  const pendingCards = currentCards.filter((item) => item.status === 'PENDING').length;
  const today = data?.meta.anchorDate.slice(0, 10) ?? '';
  const todayTransactions = data?.transactions.filter((item) => item.createdAt.slice(0, 10) === today).length ?? 0;
  const dayBuckets = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(Date.parse(data?.meta.anchorDate ?? '2026-11-28T00:00:00Z') - (6 - index) * 86400000).toISOString().slice(0, 10);
    return { day: day.slice(8), count: data?.transactions.filter((item) => item.createdAt.slice(0, 10) === day).length ?? 0 };
  });
  const maxBucket = Math.max(1, ...dayBuckets.map((item) => item.count));
  return <div className="app-shell"><aside className="sidebar" aria-label="Điều hướng quản trị"><div className="brand"><div className="brand-mark">S</div><div><strong>Smart Student Card</strong><span>ADMIN CONSOLE</span></div></div><div className="side-caption">KHÔNG GIAN LÀM VIỆC</div><nav className="nav-list" aria-label="Trang quản trị">{nav.map((item) => <button key={item.id} type="button" className={`nav-item ${section === item.id ? 'selected' : ''}`} onClick={() => changeSection(item.id)} aria-current={section === item.id ? 'page' : undefined}><span className="nav-icon" aria-hidden="true">{item.icon}</span>{item.label}</button>)}</nav><div className="side-bottom"><span className="side-dot" />{data ? 'Dữ liệu demo · Lưu cục bộ' : 'Chưa bật dữ liệu demo'}<br /><small>Không phải tài khoản đã xác thực</small></div></aside>
    <main className="main"><header className="topbar"><div className="breadcrumb">Quản trị <span>/</span> <strong>{title}</strong></div><div className="top-right"><span className="preview-tag">DEMO · KHÔNG CÓ XÁC THỰC</span>{demoActors.length > 0 && <select className="actor-select" aria-label="Chọn nhân vật demo" value={selectedActor?.id ?? ''} onChange={(event) => setActorId(event.target.value)}>{demoActors.map((actor) => <option key={actor.id} value={actor.id}>{actor.role} · {actor.fullName}</option>)}</select>}<div className="avatar" aria-label="Chế độ demo">D</div></div></header><div className="content"><div className="eyebrow">SMART STUDENT CARD · ADMIN</div><div className="heading-row"><div><h1>{title}</h1><p>{data ? `Dữ liệu phát triển · ${data.meta.anchorDate.slice(0, 10)} · Sinh viên demo: ${selectedStudent?.studentCode}` : 'Màn hình quản trị sẽ hiển thị dữ liệu khi bật MOCK_MODE.'}</p></div><button className="refresh" type="button" onClick={() => { setHealth('checking'); setLoading(true); setError(''); setRefresh((value) => value + 1); }}>↻ <span>Tải lại</span></button></div>
      <div className="notice" role="status"><span className="notice-icon">i</span><span>{data ? `DỮ LIỆU DEMO: ${selectedActor?.fullName ?? 'tài khoản demo'} chỉ là nhân vật hiển thị, không phải đăng nhập hay phân quyền thật. Không có PIN, chữ ký hoặc thanh toán thật.` : 'Chế độ demo mặc định tắt. Bật MOCK_MODE=true chỉ trong môi trường phát triển.'}</span></div>{notice && <div className="notice result-notice" role="status">{notice}<button type="button" onClick={() => setNotice('')} aria-label="Đóng thông báo">×</button></div>}
      {loading ? <div className="panel load-state" role="status">Đang tải dữ liệu…</div> : error ? <div className="panel load-state error-state" role="alert">{error} <button type="button" onClick={() => setRefresh((value) => value + 1)}>Thử lại</button></div> : data && section === 'overview' ? <><div className="section-header"><h2>Chỉ số tổng quan</h2><span>Ngày tham chiếu {date(data.meta.anchorDate)}</span></div><div className="quick-actions"><button className="primary-button" type="button" onClick={() => { changeSection('students'); setFormStudent(''); }}>+ Thêm sinh viên demo</button><button className="refresh" type="button" onClick={() => changeSection('cards')}>Xem thẻ</button></div><div className="metrics">{[
        ['Tổng sinh viên', data.students.length, '♙', 'blue'], ['Thẻ đang hoạt động', activeCards, '▤', 'green'], ['Thẻ chờ cấp', pendingCards, '◷', 'amber'], ['Giao dịch hôm nay', todayTransactions, '⇄', 'purple'], ['Tổng số dư ví', money(data.wallets.reduce((sum, wallet) => sum + BigInt(wallet.balance), BigInt(0)).toString()), '₫', 'green'],
      ].map(([name, value, icon, tone]) => <article className="metric" key={name}><div className={`metric-icon ${tone}`}>{icon}</div><span className="metric-label">{name}</span><strong>{value}</strong><small>Dữ liệu demo</small></article>)}</div><div className="panels"><section className="panel activity"><div className="panel-head"><div><h2>Giao dịch gần đây</h2><p>Hoạt động từ fixture dùng chung</p></div><span className="quiet-pill">DEMO</span></div>{data.transactions.slice(0, 5).map((item) => <div className="activity-row" key={item.id}><div><strong>{label(item.type)} · {studentsById.get(item.studentId)?.fullName}</strong><small>{item.description} · {date(item.createdAt)}</small></div><span>{money(item.amount)}</span></div>)}</section><section className="panel status"><div className="panel-head"><div><h2>Trạng thái và xu hướng</h2><p>Giao dịch demo trong 7 ngày gần nhất</p></div></div><div className="chart" aria-label="Số giao dịch trong 7 ngày">{dayBuckets.map((item, index) => <div className="chart-column" key={index}><span>{item.count}</span><div style={{ height: `${Math.max(8, item.count / maxBucket * 100)}%` }} /><small>{item.day}</small></div>)}</div><div className="status-distribution">{['ACTIVE','PENDING','BLOCKED','REVOKED'].map((status) => <span key={status}><Badge value={status} /> {data.cards.filter((card) => card.status === status).length}</span>)}</div><div className="service-row"><div className="service-icon">⌘</div><div><strong>Backend API</strong><small>Chỉ kiểm tra health endpoint</small></div><span className={`service-badge ${health}`}>{health === 'online' ? 'Hoạt động' : health === 'offline' ? 'Ngoại tuyến' : 'Đang kiểm tra'}</span></div></section></div></> : data && (section === 'simulator' || section === 'settings') ? <InfoPage section={section} data={data} health={health} /> : data ? <section className="panel table-panel"><div className="panel-head"><div><h2>Danh sách {title.toLocaleLowerCase('vi')}</h2><p>Nhấp “Xem chi tiết” để xem quan hệ dữ liệu</p></div><div className="panel-head-actions"><span className="quiet-pill">{count} bản ghi</span>{section === 'students' && <button className="primary-button" type="button" onClick={() => setFormStudent('')}>+ Thêm sinh viên</button>}</div></div><div className="table-controls"><label className="search-label">Tìm kiếm<input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Tên, mã, nội dung…" /></label>{filterOptions.length > 0 && <label className="filter-label">Bộ lọc<select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1); }}>{filterOptions.map((item) => <option key={item} value={item}>{item === 'ALL' ? 'Tất cả' : label(item)}</option>)}</select></label>}<label className="filter-label">Sắp xếp<select value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}><option value="default">Mặc định</option><option value="newest">Mới nhất</option><option value="name">Tên / Nội dung A-Z</option></select></label>{section === 'transactions' && <><label className="filter-label">Từ ngày<input type="date" value={dateFrom} onChange={(event) => { setDateFrom(event.target.value); setPage(1); }} /></label><label className="filter-label">Đến ngày<input type="date" value={dateTo} onChange={(event) => { setDateTo(event.target.value); setPage(1); }} /></label></>}</div><Table headings={headings} rows={rows} empty="Không có bản ghi phù hợp với bộ lọc." /><Pager page={page} pages={pages} total={count} onPage={setPage} /></section> : null}
      <footer>Smart Student Card · Dữ liệu giả lập dùng cho phát triển · Không xử lý thanh toán thật</footer></div></main>{data && detail && <Detail data={data} section={section} id={detail} onClose={() => setDetail('')} onEdit={(id) => { setDetail(''); setFormStudent(id); }} onCreateCard={createDemoCard} />}{data && formStudent !== null && <StudentForm student={data.students.find((item) => item.id === formStudent)} onClose={() => setFormStudent(null)} onSaved={() => { setFormStudent(null); setNotice('Đã lưu sinh viên demo.'); setRefresh((value) => value + 1); }} />}</div>;
}
