'use client';

import { useEffect, useState } from 'react';
import {
  DEFAULT_APPLET_AID,
  SimulatorApiError,
  checkSimulatorHealth,
  getSimulatorSessionStatus,
  getStudentProfileChunked,
  provisionAndSelectCard,
  resetSimulatorSession,
  selectSimulatorApplet,
  setStudentProfileChunked,
  terminateSimulatorSession,
  transmitSimulatorApdu,
  validateJavaCardAid,
  type SessionStatusResult,
  type TransmitApduResult,
} from '../lib/simulator-api';
import type { StudentCardProfile } from '../lib/student-profile-tlv';

const SAMPLE_INIT_APDU =
  '801000001C010102030405060708090A0B0C0D0E0F100553563030310431323334';
const SAMPLE_VERIFY_PIN_APDU = '80200000050431323334';

export function SimulatorPanel() {
  const [simHealth, setSimHealth] = useState<'checking' | 'online' | 'offline'>('checking');
  const [sessionId, setSessionId] = useState<string>('');
  const [sessions, setSessions] = useState<{ sessionId: string; aid: string; status: string }[]>([]);
  const [appletAidInput, setAppletAidInput] = useState<string>(DEFAULT_APPLET_AID);
  const [sessionStatus, setSessionStatus] = useState<SessionStatusResult | null>(null);
  const [apduInput, setApduInput] = useState<string>(SAMPLE_VERIFY_PIN_APDU);
  const [lastApdu, setLastApdu] = useState<TransmitApduResult | null>(null);
  const [tlvProfileInput, setTlvProfileInput] = useState<StudentCardProfile>({
    studentCode: 'SV001',
    fullName: 'Nguyễn Văn A',
    faculty: 'CNTT',
    major: 'Kỹ thuật phần mềm',
    className: 'KTPM26-01',
  });
  const [decodedTlvProfile, setDecodedTlvProfile] = useState<StudentCardProfile | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>('');
  const [error, setError] = useState<string>('');

  async function refreshHealth() {
    setSimHealth('checking');
    const ok = await checkSimulatorHealth();
    setSimHealth(ok ? 'online' : 'offline');
  }

  useEffect(() => {
    let active = true;
    void checkSimulatorHealth().then((ok) => {
      if (active) {
        setSimHealth(ok ? 'online' : 'offline');
      }
    });
    return () => {
      active = false;
    };
  }, []);

  async function runAction(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
    } catch (err) {
      if (err instanceof SimulatorApiError) {
        setError(`[${err.code}] ${err.message}`);
      } else {
        setError(err instanceof Error ? err.message : 'Lỗi không xác định khi gọi Simulator');
      }
    } finally {
      setBusy(false);
    }
  }

  const aidValidation = validateJavaCardAid(appletAidInput);

  async function handleProvision() {
    if (!aidValidation.valid) {
      setError(aidValidation.error ?? 'Applet AID không hợp lệ.');
      return;
    }
    await runAction(async () => {
      const { session, selectResult } = await provisionAndSelectCard(undefined, aidValidation.normalized);
      setAppletAidInput(aidValidation.normalized);
      setSessionId(session.sessionId);
      setLastApdu(selectResult);
      const status = await getSimulatorSessionStatus(session.sessionId);
      setSessionStatus(status);
      setSessions((prev) => [
        { sessionId: session.sessionId, aid: aidValidation.normalized, status: status.status },
        ...prev.filter((item) => item.sessionId !== session.sessionId),
      ]);
      setMessage(
        `Đã tạo session ${session.sessionId}, cài Applet AID=${aidValidation.normalized} & SELECT (SW=${selectResult.statusWord})`,
      );
    });
  }

  async function handleSendApdu(command: string) {
    if (!sessionId) {
      setError('Hãy bấm "Tạo & Provision thẻ ảo" trước.');
      return;
    }
    await runAction(async () => {
      const result = await transmitSimulatorApdu(sessionId, command.trim());
      setLastApdu(result);
      const status = await getSimulatorSessionStatus(sessionId);
      setSessionStatus(status);
      setMessage(`APDU đã thực thi · SW=${result.statusWord} (${result.executionTimeMs}ms)`);
    });
  }

  async function handleReset() {
    if (!sessionId) return;
    await runAction(async () => {
      const res = await resetSimulatorSession(sessionId, 'RESET_CARD');
      const status = await getSimulatorSessionStatus(sessionId);
      setSessionStatus(status);
      setMessage(`Đã reset thẻ (${res.status})`);
    });
  }

  async function handleTerminate(targetId = sessionId) {
    if (!targetId) return;
    await runAction(async () => {
      await terminateSimulatorSession(targetId);
      setSessions((prev) => prev.filter((item) => item.sessionId !== targetId));
      setMessage(`Đã hủy session ${targetId}`);
      if (targetId === sessionId) {
        setSessionId('');
        setSessionStatus(null);
        setLastApdu(null);
      }
    });
  }

  async function handleSelectSession(targetId: string) {
    await runAction(async () => {
      const status = await getSimulatorSessionStatus(targetId);
      setSessionId(targetId);
      setSessionStatus(status);
      setSessions((prev) =>
        prev.map((item) => (item.sessionId === targetId ? { ...item, status: status.status } : item)),
      );
      setMessage(`Đã chuyển sang session ${targetId} (${status.status})`);
    });
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Simulator Service (jCardSim :8080)</h2>
          <p>Kết nối trực tiếp tới smart-card-simulator để tạo thẻ ảo và gửi APDU</p>
        </div>
        <button className="refresh" type="button" onClick={refreshHealth} disabled={busy}>
          Kiểm tra lại
        </button>
      </div>

      <div className="service-row">
        <strong>Simulator health</strong>
        <span className={`service-badge ${simHealth}`}>
          {simHealth === 'online' ? 'Hoạt động' : simHealth === 'offline' ? 'Ngoại tuyến' : 'Đang kiểm tra'}
        </span>
      </div>

      <div className="service-row">
        <strong>Session hiện tại</strong>
        <span className={`service-badge ${sessionId ? 'online' : 'offline'}`}>
          {sessionId || 'Chưa tạo'}
        </span>
      </div>

      <div className="table-controls" style={{ marginTop: 12 }}>
        <label className="search-label" style={{ flex: 1 }}>
          Applet AID (HEX chuẩn Java Card: 5–16 bytes, RID bắt đầu A/D/E/F)
          <input
            value={appletAidInput}
            onChange={(e) => setAppletAidInput(e.target.value)}
            placeholder="Ví dụ: A00000000101 hoặc F05353430101"
          />
          {!aidValidation.valid && (
            <small style={{ color: '#b85b50', fontWeight: 600 }}>{aidValidation.error}</small>
          )}
        </label>
      </div>

      <div className="detail-actions" style={{ marginTop: 12 }}>
        <button
          className="primary-button"
          type="button"
          onClick={handleProvision}
          disabled={busy || !aidValidation.valid}
        >
          Tạo &amp; Provision thẻ ảo
        </button>
        <button
          className="refresh"
          type="button"
          onClick={() => handleSendApdu(SAMPLE_INIT_APDU)}
          disabled={busy || !sessionId}
        >
          Init thẻ (PIN 1234)
        </button>
        <button
          className="refresh"
          type="button"
          onClick={() => handleSendApdu(SAMPLE_VERIFY_PIN_APDU)}
          disabled={busy || !sessionId}
        >
          Verify PIN (1234)
        </button>
        <button className="refresh" type="button" onClick={handleReset} disabled={busy || !sessionId}>
          Reset thẻ
        </button>
        <button className="refresh" type="button" onClick={() => handleTerminate()} disabled={busy || !sessionId}>
          Hủy session
        </button>
      </div>

      <div className="table-controls" style={{ marginTop: 14 }}>
        <label className="search-label" style={{ flex: 1 }}>
          Lệnh APDU (HEX)
          <input
            value={apduInput}
            onChange={(e) => setApduInput(e.target.value)}
            placeholder="Ví dụ: 00A4040006A00000000101"
          />
        </label>
        <button
          className="primary-button"
          type="button"
          onClick={() => handleSendApdu(apduInput)}
          disabled={busy || !sessionId || !apduInput.trim()}
        >
          Gửi APDU
        </button>
        <button
          className="refresh"
          type="button"
          onClick={() =>
            runAction(async () => {
              if (!sessionId) return;
              const targetAid = sessionStatus?.applet.aid ?? aidValidation.normalized;
              const res = await selectSimulatorApplet(sessionId, targetAid);
              setLastApdu(res);
              const status = await getSimulatorSessionStatus(sessionId);
              setSessionStatus(status);
              setMessage(`SELECT Applet (${targetAid}) SW=${res.statusWord}`);
            })
          }
          disabled={busy || !sessionId || (!sessionStatus?.applet.aid && !aidValidation.valid)}
        >
          SELECT Applet
        </button>
      </div>

      <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid #eef0f5' }}>
        <strong style={{ fontSize: 12, color: '#263a57' }}>
          Hồ sơ sinh viên chuẩn TLV (Version 0x01 · Tag 01–07)
        </strong>
        <div className="table-controls" style={{ marginTop: 10 }}>
          <label className="search-label" style={{ minWidth: 140 }}>
            Mã SV (Tag 01)
            <input
              value={tlvProfileInput.studentCode ?? ''}
              onChange={(e) =>
                setTlvProfileInput((prev) => ({ ...prev, studentCode: e.target.value }))
              }
            />
          </label>
          <label className="search-label" style={{ minWidth: 180 }}>
            Họ tên (Tag 02)
            <input
              value={tlvProfileInput.fullName ?? ''}
              onChange={(e) =>
                setTlvProfileInput((prev) => ({ ...prev, fullName: e.target.value }))
              }
            />
          </label>
          <label className="search-label" style={{ minWidth: 140 }}>
            Khoa (Tag 04)
            <input
              value={tlvProfileInput.faculty ?? ''}
              onChange={(e) =>
                setTlvProfileInput((prev) => ({ ...prev, faculty: e.target.value }))
              }
            />
          </label>
          <label className="search-label" style={{ minWidth: 160 }}>
            Ngành (Tag 05)
            <input
              value={tlvProfileInput.major ?? ''}
              onChange={(e) =>
                setTlvProfileInput((prev) => ({ ...prev, major: e.target.value }))
              }
            />
          </label>
          <label className="search-label" style={{ minWidth: 130 }}>
            Lớp (Tag 06)
            <input
              value={tlvProfileInput.className ?? ''}
              onChange={(e) =>
                setTlvProfileInput((prev) => ({ ...prev, className: e.target.value }))
              }
            />
          </label>
        </div>
        <div className="detail-actions">
          <button
            className="primary-button"
            type="button"
            disabled={busy || !sessionId}
            onClick={() =>
              runAction(async () => {
                if (!sessionId) return;
                const { chunks, lastResult } = await setStudentProfileChunked(
                  sessionId,
                  tlvProfileInput,
                );
                setLastApdu(lastResult);
                setMessage(
                  `SET_PROFILE TLV (${chunks} chunk) SW=${lastResult.statusWord} (${lastResult.executionTimeMs}ms)`,
                );
              })
            }
          >
            Ghi Profile TLV (80 40)
          </button>
          <button
            className="refresh"
            type="button"
            disabled={busy || !sessionId}
            onClick={() =>
              runAction(async () => {
                if (!sessionId) return;
                const { chunks, lastResult, version, profile } =
                  await getStudentProfileChunked(sessionId);
                setLastApdu(lastResult);
                if (lastResult.statusWord === '9000' && profile) {
                  setDecodedTlvProfile(profile);
                  setMessage(
                    `Đọc & giải mã TLV thành công (${chunks} chunk, version 0x0${version})`,
                  );
                } else {
                  setDecodedTlvProfile(null);
                  setMessage(`GET_PROFILE trả về SW=${lastResult.statusWord}`);
                }
              })
            }
          >
            Đọc &amp; Giải mã Profile TLV (80 41)
          </button>
        </div>
        {decodedTlvProfile && (
          <dl className="detail-grid" style={{ marginTop: 10 }}>
            <dt>Mã SV (01)</dt>
            <dd>{decodedTlvProfile.studentCode ?? '—'}</dd>
            <dt>Họ tên (02)</dt>
            <dd>{decodedTlvProfile.fullName ?? '—'}</dd>
            <dt>Khoa (04)</dt>
            <dd>{decodedTlvProfile.faculty ?? '—'}</dd>
            <dt>Ngành (05)</dt>
            <dd>{decodedTlvProfile.major ?? '—'}</dd>
            <dt>Lớp (06)</dt>
            <dd>{decodedTlvProfile.className ?? '—'}</dd>
          </dl>
        )}
      </div>

      {message && <div className="notice" role="status" style={{ marginTop: 12 }}>{message}</div>}
      {error && <p className="form-error" role="alert" style={{ marginTop: 12 }}>{error}</p>}

      {sessionStatus && (
        <dl className="detail-grid" style={{ marginTop: 12 }}>
          <dt>Trạng thái session</dt>
          <dd>{sessionStatus.status}</dd>
          <dt>Applet AID</dt>
          <dd>{sessionStatus.applet.aid ?? '—'}</dd>
          <dt>Installed / Selected</dt>
          <dd>
            {sessionStatus.applet.installed ? 'Có' : 'Không'} /{' '}
            {sessionStatus.applet.selected ? 'Có' : 'Không'}
          </dd>
        </dl>
      )}

      {lastApdu && (
        <dl className="detail-grid" style={{ marginTop: 12 }}>
          <dt>Command</dt>
          <dd><code>{lastApdu.command}</code></dd>
          <dt>Status Word</dt>
          <dd><code>{lastApdu.statusWord}</code></dd>
          <dt>Response HEX</dt>
          <dd><code>{lastApdu.response}</code></dd>
          <dt>Thời gian</dt>
          <dd>{lastApdu.executionTimeMs} ms</dd>
        </dl>
      )}

      {sessions.length > 0 && (
        <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid #eef0f5' }}>
          <strong style={{ fontSize: 12, color: '#263a57' }}>
            Simulator Sessions trong phiên ({sessions.length})
          </strong>
          {sessions.map((item) => (
            <div className="detail-row" key={item.sessionId}>
              <span>
                <code className="mono">{item.sessionId}</code> · AID {item.aid} · <small>{item.status}</small>
              </span>
              <span className="panel-head-actions">
                <button
                  type="button"
                  className="row-action"
                  disabled={busy}
                  onClick={() => handleSelectSession(item.sessionId)}
                >
                  Chọn
                </button>
                <button
                  type="button"
                  className="row-action"
                  disabled={busy}
                  onClick={() => handleTerminate(item.sessionId)}
                >
                  Hủy
                </button>
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
