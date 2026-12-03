'use client';

import { useEffect, useState } from 'react';
import type { Card } from '../lib/mock-types';
import {
  BackendApiError,
  checkBackendAndSimulatorHealth,
  getCardPinStatusApi,
  resetCardApi,
  scanCardApi,
  terminateCardSessionApi,
  verifyCardPinApi,
} from '../lib/backend-api';

export function SimulatorPanel({
  cards = [],
  onUpdated,
}: {
  cards?: Card[];
  onUpdated?: () => void;
}) {
  const activeCards = cards.filter((c) => c.status !== 'REVOKED');
  const [simHealth, setSimHealth] = useState<'checking' | 'online' | 'offline'>('checking');
  const [selectedCardId, setSelectedCardId] = useState<string>(activeCards[0]?.id ?? '');
  const [pinInput, setPinInput] = useState<string>('1234');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [lastResultJson, setLastResultJson] = useState<string>('');

  async function refreshHealth() {
    setSimHealth('checking');
    const { simulatorOnline } = await checkBackendAndSimulatorHealth();
    setSimHealth(simulatorOnline ? 'online' : 'offline');
  }

  useEffect(() => {
    let active = true;
    void checkBackendAndSimulatorHealth().then(({ simulatorOnline }) => {
      if (active) {
        setSimHealth(simulatorOnline ? 'online' : 'offline');
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const effectiveCardId =
    selectedCardId && activeCards.some((c) => c.id === selectedCardId)
      ? selectedCardId
      : (activeCards[0]?.id ?? '');

  async function runAction(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
    } catch (err) {
      if (err instanceof BackendApiError) {
        setError(`[${err.code}] ${err.message}`);
      } else {
        setError(err instanceof Error ? err.message : 'Lỗi không xác định khi gọi Backend');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Điều khiển thẻ ảo qua smart-card-BE</h2>
          <p>Mọi lệnh APDU đi qua Backend (:3000) để đồng bộ session &amp; counter với MySQL</p>
        </div>
        <button className="refresh" type="button" onClick={refreshHealth} disabled={busy}>
          Kiểm tra lại
        </button>
      </div>

      <div className="service-row">
        <strong>Simulator (kiểm tra qua BE)</strong>
        <span className={`service-badge ${simHealth}`}>
          {simHealth === 'online' ? 'Hoạt động' : simHealth === 'offline' ? 'Ngoại tuyến' : 'Đang kiểm tra'}
        </span>
      </div>

      <div className="table-controls" style={{ marginTop: 12 }}>
        <label className="search-label" style={{ flex: 1 }}>
          Chọn thẻ đã phát hành trong MySQL
          <select
            value={effectiveCardId}
            onChange={(e) => setSelectedCardId(e.target.value)}
            disabled={busy || activeCards.length === 0}
          >
            {activeCards.length === 0 ? (
              <option value="">Chưa có thẻ nào — hãy phát hành thẻ ở mục Thẻ</option>
            ) : (
              activeCards.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.cardNumber} · SV {c.studentId ?? '—'} · {c.status}
                </option>
              ))
            )}
          </select>
        </label>
        <label className="search-label" style={{ maxWidth: 180 }}>
          Mã PIN (4–8 ký tự)
          <input
            type="password"
            value={pinInput}
            maxLength={8}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="1234"
          />
        </label>
      </div>

      <div className="detail-actions" style={{ marginTop: 12 }}>
        <button
          className="primary-button"
          type="button"
          disabled={busy || !effectiveCardId}
          onClick={() =>
            runAction(async () => {
              const res = await scanCardApi(effectiveCardId);
              setLastResultJson(JSON.stringify(res, null, 2));
              setMessage(`Quét thẻ thành công (session=${res.sessionId}, SV=${res.studentId})`);
              onUpdated?.();
            })
          }
        >
          Quét thẻ (SCAN)
        </button>
        <button
          className="refresh"
          type="button"
          disabled={busy || !effectiveCardId || pinInput.length < 4}
          onClick={() =>
            runAction(async () => {
              const res = await verifyCardPinApi(effectiveCardId, pinInput);
              setLastResultJson(JSON.stringify(res, null, 2));
              setMessage(`Xác thực PIN thành công · còn ${res.attemptsRemaining} lần thử`);
              onUpdated?.();
            })
          }
        >
          Xác thực PIN
        </button>
        <button
          className="refresh"
          type="button"
          disabled={busy || !effectiveCardId}
          onClick={() =>
            runAction(async () => {
              const res = await getCardPinStatusApi(effectiveCardId);
              setLastResultJson(JSON.stringify(res, null, 2));
              setMessage(
                `PIN status: validated=${res.pinValidated ? 'Có' : 'Chưa'}, blocked=${res.pinBlocked ? 'Có' : 'Không'}`,
              );
            })
          }
        >
          Kiểm tra PIN status
        </button>
        <button
          className="refresh"
          type="button"
          disabled={busy || !effectiveCardId}
          onClick={() =>
            runAction(async () => {
              const res = await resetCardApi(effectiveCardId, 'RESET_CARD');
              setLastResultJson(JSON.stringify(res, null, 2));
              setMessage(`Đã reset thẻ (${res.simulatorStatus})`);
              onUpdated?.();
            })
          }
        >
          Reset thẻ
        </button>
        <button
          className="refresh"
          type="button"
          disabled={busy || !effectiveCardId}
          onClick={() =>
            runAction(async () => {
              const res = await terminateCardSessionApi(effectiveCardId);
              setLastResultJson(JSON.stringify(res, null, 2));
              setMessage(`Đã hủy session ${res.sessionId}`);
              onUpdated?.();
            })
          }
        >
          Hủy session
        </button>
      </div>

      {message && <div className="notice" role="status" style={{ marginTop: 12 }}>{message}</div>}
      {error && <p className="form-error" role="alert" style={{ marginTop: 12 }}>{error}</p>}

      {lastResultJson && (
        <pre
          style={{
            marginTop: 12,
            padding: 12,
            background: '#f8fafc',
            borderRadius: 8,
            fontSize: 12,
            overflowX: 'auto',
          }}
        >
          {lastResultJson}
        </pre>
      )}
    </section>
  );
}
