/**
 * Client kết nối trực tiếp tới Smart Card Simulator Service (http://localhost:8080)
 * Dùng cho giai đoạn phát triển khi chưa có Backend NestJS.
 */

import {
  DEFAULT_APPLET_AID,
  validateJavaCardAid,
  type AidValidationResult,
} from './aid-validation';
import {
  PROFILE_CHUNK_SIZE,
  buildGetProfileApduHex,
  buildSetProfileApduChunksHex,
  decodeStudentProfileTlvHex,
  type StudentCardProfile,
} from './student-profile-tlv';
import {
  type AppletStateName,
  CardApduInputError,
  buildInitializeCardApduHex,
  buildVerifyPinApduHex,
  computePublicKeySha256Fingerprint,
  parseCardInfoHex,
  parseCardStatusHex,
  parsePublicKeyHex,
  parseTransactionCounterHex,
} from './card-apdu';

export {
  DEFAULT_APPLET_AID,
  validateJavaCardAid,
  type AidValidationResult,
  type AppletStateName,
  CardApduInputError,
  buildInitializeCardApduHex,
  buildVerifyPinApduHex,
};

function assertValidAid(aid: string): string {
  const check = validateJavaCardAid(aid);
  if (!check.valid) {
    throw new SimulatorApiError(400, 'INVALID_AID', check.error ?? 'Applet AID không hợp lệ.');
  }
  return check.normalized;
}

const SIMULATOR_BASE_URL =
  process.env.NEXT_PUBLIC_SIMULATOR_URL ?? 'http://localhost:8080';
const SIMULATOR_TOKEN =
  process.env.NEXT_PUBLIC_SIMULATOR_TOKEN ?? 'dev-simulator-secret-token-12345';

export interface SimulatorErrorPayload {
  code: string;
  message: string;
  details: unknown;
}

export class SimulatorApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(
    status: number,
    code: string,
    message: string,
    details: unknown = null,
  ) {
    super(message);
    this.name = 'SimulatorApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface CreateSessionResult {
  sessionId: string;
  cardId: string;
  status: string;
  createdAt: string;
  expiresAt: string;
}

export interface SessionStatusResult {
  sessionId: string;
  cardId: string;
  status: string;
  applet: {
    installed: boolean;
    selected: boolean;
    aid: string | null;
  };
  createdAt: string;
  lastActivityAt: string;
  expiresAt: string;
}

export interface InstallAppletResult {
  sessionId: string;
  status: string;
  appletAid: string;
  installedAt: string;
}

export interface TransmitApduResult {
  sessionId: string;
  command: string;
  response: string;
  data: string;
  sw1: string;
  sw2: string;
  statusWord: string;
  executionTimeMs: number;
}

export interface ResetSessionResult {
  sessionId: string;
  status: string;
  resetMode: string;
  resetAt: string;
}

export interface TerminateSessionResult {
  sessionId: string;
  status: string;
  terminatedAt: string;
}

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: SimulatorErrorPayload;
}

async function requestSimulator<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${SIMULATOR_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${SIMULATOR_TOKEN}`,
      ...init.headers,
    },
  });

  const payload = (await response.json()) as ApiEnvelope<T>;
  if (!response.ok || !payload.success || payload.data === undefined) {
    const err = payload.error;
    throw new SimulatorApiError(
      response.status,
      err?.code ?? 'SIMULATOR_HTTP_ERROR',
      err?.message ?? `Simulator request failed (${response.status})`,
      err?.details ?? null,
    );
  }

  return payload.data;
}

export async function checkSimulatorHealth(): Promise<boolean> {
  try {
    const response = await fetch('/api/simulator/health', { cache: 'no-store' });
    if (!response.ok) return false;
    const body = (await response.json()) as { connected?: boolean };
    return body.connected === true;
  } catch {
    return false;
  }
}

export async function createSimulatorSession(
  cardId?: string,
  profile = 'STUDENT_CARD_V1',
): Promise<CreateSessionResult> {
  return requestSimulator<CreateSessionResult>('/api/v1/simulators', {
    method: 'POST',
    body: JSON.stringify({ cardId, profile }),
  });
}

export async function getSimulatorSessionStatus(
  sessionId: string,
): Promise<SessionStatusResult> {
  return requestSimulator<SessionStatusResult>(
    `/api/v1/simulators/${encodeURIComponent(sessionId)}/status`,
  );
}

export async function installSimulatorApplet(
  sessionId: string,
  appletAid = DEFAULT_APPLET_AID,
  installParameters = '',
): Promise<InstallAppletResult> {
  const normalizedAid = assertValidAid(appletAid);
  return requestSimulator<InstallAppletResult>(
    `/api/v1/simulators/${encodeURIComponent(sessionId)}/applet/install`,
    {
      method: 'POST',
      body: JSON.stringify({ appletAid: normalizedAid, installParameters }),
    },
  );
}

export async function transmitSimulatorApdu(
  sessionId: string,
  commandHex: string,
): Promise<TransmitApduResult> {
  return requestSimulator<TransmitApduResult>(
    `/api/v1/simulators/${encodeURIComponent(sessionId)}/apdu`,
    {
      method: 'POST',
      body: JSON.stringify({ command: commandHex }),
    },
  );
}

export async function selectSimulatorApplet(
  sessionId: string,
  appletAid = DEFAULT_APPLET_AID,
): Promise<TransmitApduResult> {
  const normalizedAid = assertValidAid(appletAid);
  const aidByteLengthHex = (normalizedAid.length / 2)
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
  const selectCommand = `00A40400${aidByteLengthHex}${normalizedAid}`;
  return transmitSimulatorApdu(sessionId, selectCommand);
}

export async function resetSimulatorSession(
  sessionId: string,
  mode: 'RESET_CARD' | 'RECREATE' = 'RESET_CARD',
): Promise<ResetSessionResult> {
  return requestSimulator<ResetSessionResult>(
    `/api/v1/simulators/${encodeURIComponent(sessionId)}/reset`,
    {
      method: 'POST',
      body: JSON.stringify({ mode }),
    },
  );
}

export async function terminateSimulatorSession(
  sessionId: string,
): Promise<TerminateSessionResult> {
  return requestSimulator<TerminateSessionResult>(
    `/api/v1/simulators/${encodeURIComponent(sessionId)}`,
    { method: 'DELETE' },
  );
}

function toApduSimulatorError(err: unknown): never {
  if (err instanceof CardApduInputError) {
    throw new SimulatorApiError(400, err.code, err.message);
  }
  throw err;
}

/**
 * Helper khởi tạo nhanh một thẻ ảo hoàn chỉnh với AID truyền từ UI:
 * Validate AID -> Tạo/khôi phục session -> Cài Applet (nếu chưa cài) -> SELECT Applet.
 */
export async function provisionAndSelectCard(
  cardId?: string,
  appletAid = DEFAULT_APPLET_AID,
): Promise<{
  session: CreateSessionResult;
  selectResult: TransmitApduResult;
}> {
  const normalizedAid = assertValidAid(appletAid);
  const session = await createSimulatorSession(cardId);
  if (session.status === 'READY') {
    await installSimulatorApplet(session.sessionId, normalizedAid);
  }
  const selectResult = await selectSimulatorApplet(session.sessionId, normalizedAid);
  if (selectResult.statusWord !== '9000') {
    throw new SimulatorApiError(
      400,
      'SELECT_APPLET_FAILED',
      `SELECT Applet thất bại (SW=${selectResult.statusWord}). Hãy kiểm tra đúng Applet AID đã cài.`,
    );
  }
  return { session, selectResult };
}

function assertPinVerifySuccess(result: TransmitApduResult): void {
  if (result.statusWord === '9000') return;
  if (result.statusWord.startsWith('63C')) {
    throw new SimulatorApiError(
      401,
      'WRONG_PIN',
      `Sai mã PIN thẻ (SW=${result.statusWord}, còn ${result.statusWord[3]} lần thử).`,
    );
  }
  if (result.statusWord === '6983') {
    throw new SimulatorApiError(
      403,
      'PIN_BLOCKED',
      'Thẻ đã bị khóa PIN (SW=6983).',
    );
  }
  throw new SimulatorApiError(
    400,
    'VERIFY_PIN_FAILED',
    `Xác thực PIN thất bại (SW=${result.statusWord}).`,
  );
}

export async function writeStudentProfileToSimulator(params: {
  cardId: string;
  appletAid?: string;
  pin: string;
  profile: StudentCardProfile & { studentCode: string };
}): Promise<{
  sessionId: string;
  appletAid: string;
  initializedNow: boolean;
  keyGeneratedNow: boolean;
  chunks: number;
  statusWord: string;
}> {
  const normalizedAid = assertValidAid(params.appletAid ?? DEFAULT_APPLET_AID);
  const { session } = await provisionAndSelectCard(params.cardId, normalizedAid);

  const statusResult = await transmitSimulatorApdu(session.sessionId, '8012000006');
  if (statusResult.statusWord !== '9000' || statusResult.data.length < 10) {
    throw new SimulatorApiError(
      400,
      'CARD_STATUS_FAILED',
      `Không đọc được trạng thái thẻ (SW=${statusResult.statusWord}).`,
    );
  }
  const cardState = Number.parseInt(statusResult.data.slice(0, 2), 16);
  const isKeyGenerated = Number.parseInt(statusResult.data.slice(8, 10), 16) === 1;
  if (cardState === 0x03) {
    throw new SimulatorApiError(409, 'CARD_BLOCKED', 'Thẻ ảo đang bị khóa (BLOCKED).');
  }
  if (cardState === 0x04) {
    throw new SimulatorApiError(409, 'CARD_TERMINATED', 'Thẻ ảo đã bị hủy (TERMINATED).');
  }

  let initializedNow = false;
  if (cardState === 0x00) {
    let initHex: string;
    try {
      initHex = buildInitializeCardApduHex(params.cardId, params.profile.studentCode, params.pin);
    } catch (err) {
      toApduSimulatorError(err);
    }
    const initResult = await transmitSimulatorApdu(session.sessionId, initHex);
    if (initResult.statusWord !== '9000') {
      throw new SimulatorApiError(
        400,
        'INIT_CARD_FAILED',
        `Khởi tạo thẻ thất bại (SW=${initResult.statusWord}).`,
      );
    }
    initializedNow = true;
  }

  let verifyHex: string;
  try {
    verifyHex = buildVerifyPinApduHex(params.pin);
  } catch (err) {
    toApduSimulatorError(err);
  }
  const verifyResult = await transmitSimulatorApdu(session.sessionId, verifyHex);
  assertPinVerifySuccess(verifyResult);

  const setRes = await setStudentProfileChunked(session.sessionId, params.profile);
  if (setRes.lastResult.statusWord !== '9000') {
    throw new SimulatorApiError(
      400,
      'SET_PROFILE_FAILED',
      `Ghi hồ sơ TLV lên thẻ thất bại (SW=${setRes.lastResult.statusWord}).`,
    );
  }

  let keyGeneratedNow = false;
  if (!isKeyGenerated) {
    const keyRes = await transmitSimulatorApdu(session.sessionId, '80300000');
    if (keyRes.statusWord !== '9000') {
      throw new SimulatorApiError(
        400,
        'GENERATE_KEY_FAILED',
        `Tạo khóa ECDSA P-256 trên thẻ thất bại (SW=${keyRes.statusWord}).`,
      );
    }
    keyGeneratedNow = true;
  }

  return {
    sessionId: session.sessionId,
    appletAid: normalizedAid,
    initializedNow,
    keyGeneratedNow,
    chunks: setRes.chunks,
    statusWord: setRes.lastResult.statusWord,
  };
}

export interface CardPublicMetadataResult {
  sessionId: string;
  installed: boolean;
  appletAid: string;
  appletState?: AppletStateName;
  studentCodeOnCard?: string | null;
  credentialVersion?: number;
  isPinBlocked?: boolean;
  isKeyGenerated?: boolean;
  transactionCounter?: number;
  credential?: {
    algorithm: string;
    curve: string;
    fingerprint: string;
    publicKeyPreview: string;
  };
}

/**
 * Đọc riêng metadata công khai (Public) của thẻ từ Simulator mà KHÔNG dùng PIN hay private key.
 */
export async function readCardPublicMetadataFromSimulator(
  cardId: string,
  appletAid = DEFAULT_APPLET_AID,
): Promise<CardPublicMetadataResult> {
  const normalizedAid = assertValidAid(appletAid);
  const session = await createSimulatorSession(cardId);
  if (session.status === 'READY') {
    return {
      sessionId: session.sessionId,
      installed: false,
      appletAid: normalizedAid,
    };
  }

  try {
    const selectRes = await selectSimulatorApplet(session.sessionId, normalizedAid);
    if (selectRes.statusWord !== '9000') {
      throw new SimulatorApiError(
        400,
        'SELECT_APPLET_FAILED',
        `SELECT Applet thất bại (SW=${selectRes.statusWord}).`,
      );
    }

    // Simulator khóa theo từng session (tryLock), nên phải gửi APDU tuần tự
    const statusRes = await transmitSimulatorApdu(session.sessionId, '8012000006');
    if (statusRes.statusWord !== '9000') {
      throw new SimulatorApiError(400, 'CARD_STATUS_FAILED', `GET_CARD_STATUS lỗi (SW=${statusRes.statusWord}).`);
    }

    const infoRes = await transmitSimulatorApdu(session.sessionId, '80110000');
    const counterRes = await transmitSimulatorApdu(session.sessionId, '8032000004');

    const statusParsed = parseCardStatusHex(statusRes.data);
    const infoParsed = infoRes.statusWord === '9000' ? parseCardInfoHex(infoRes.data) : null;
    const transactionCounter =
      counterRes.statusWord === '9000' ? parseTransactionCounterHex(counterRes.data) : undefined;

    let credential: CardPublicMetadataResult['credential'];
    if (statusParsed.isKeyGenerated) {
      const pubRes = await transmitSimulatorApdu(session.sessionId, '80310000');
      if (pubRes.statusWord === '9000' && pubRes.data) {
        const parsedKey = parsePublicKeyHex(pubRes.data);
        const fingerprint = await computePublicKeySha256Fingerprint(parsedKey.publicKeyBytes);
        const pubHex = parsedKey.publicKeyHex;
        credential = {
          algorithm: parsedKey.algorithm,
          curve: parsedKey.curve,
          fingerprint,
          publicKeyPreview:
            pubHex.length > 24 ? `${pubHex.slice(0, 14)}…${pubHex.slice(-10)}` : pubHex,
        };
      }
    }

    return {
      sessionId: session.sessionId,
      installed: true,
      appletAid: normalizedAid,
      appletState: statusParsed.appletState,
      studentCodeOnCard: infoParsed?.studentCode ?? null,
      credentialVersion: infoParsed?.credentialVersion,
      isPinBlocked: statusParsed.isPinBlocked,
      isKeyGenerated: statusParsed.isKeyGenerated,
      transactionCounter,
      credential,
    };
  } finally {
    await terminateSimulatorSession(session.sessionId).catch(() => undefined);
  }
}

export async function readStudentProfileFromSimulator(params: {
  cardId: string;
  appletAid?: string;
  pin: string;
}): Promise<{
  sessionId: string;
  appletAid: string;
  chunks: number;
  statusWord: string;
  profile?: StudentCardProfile;
}> {
  const normalizedAid = assertValidAid(params.appletAid ?? DEFAULT_APPLET_AID);
  const session = await createSimulatorSession(params.cardId);
  if (session.status === 'READY') {
    throw new SimulatorApiError(
      404,
      'APPLET_NOT_INSTALLED',
      'Thẻ này chưa được cài Applet hoặc chưa có dữ liệu trên Simulator.',
    );
  }
  const selectRes = await selectSimulatorApplet(session.sessionId, normalizedAid);
  if (selectRes.statusWord !== '9000') {
    throw new SimulatorApiError(
      400,
      'SELECT_APPLET_FAILED',
      `SELECT Applet thất bại (SW=${selectRes.statusWord}).`,
    );
  }
  let verifyHex: string;
  try {
    verifyHex = buildVerifyPinApduHex(params.pin);
  } catch (err) {
    toApduSimulatorError(err);
  }
  const verifyRes = await transmitSimulatorApdu(session.sessionId, verifyHex);
  assertPinVerifySuccess(verifyRes);

  const readRes = await getStudentProfileChunked(session.sessionId);
  return {
    sessionId: session.sessionId,
    appletAid: normalizedAid,
    chunks: readRes.chunks,
    statusWord: readRes.lastResult.statusWord,
    profile: readRes.profile,
  };
}

/**
 * Ghi hồ sơ sinh viên chuẩn TLV xuống thẻ theo từng chunk (tối đa 200B/gói).
 */
export async function setStudentProfileChunked(
  sessionId: string,
  profile: StudentCardProfile,
): Promise<{ chunks: number; lastResult: TransmitApduResult }> {
  const commands = buildSetProfileApduChunksHex(profile);
  let lastResult: TransmitApduResult | null = null;
  for (const cmd of commands) {
    lastResult = await transmitSimulatorApdu(sessionId, cmd);
    if (lastResult.statusWord !== '9000') {
      return { chunks: commands.length, lastResult };
    }
  }
  return { chunks: commands.length, lastResult: lastResult! };
}

/**
 * Đọc toàn bộ hồ sơ sinh viên chuẩn TLV theo từng chunk (offset P1/P2) và giải mã.
 */
export async function getStudentProfileChunked(sessionId: string): Promise<{
  chunks: number;
  lastResult: TransmitApduResult;
  version?: number;
  profile?: StudentCardProfile;
}> {
  let offset = 0;
  let chunks = 0;
  let fullHex = '';
  let lastResult: TransmitApduResult;

  while (true) {
    lastResult = await transmitSimulatorApdu(
      sessionId,
      buildGetProfileApduHex(offset, PROFILE_CHUNK_SIZE),
    );
    chunks += 1;
    if (lastResult.statusWord !== '9000') {
      return { chunks, lastResult };
    }
    fullHex += lastResult.data;
    const bytesRead = lastResult.data.length / 2;
    if (bytesRead < PROFILE_CHUNK_SIZE) {
      break;
    }
    offset += bytesRead;
  }

  if (!fullHex) {
    return { chunks, lastResult };
  }
  const decoded = decodeStudentProfileTlvHex(fullHex);
  return { chunks, lastResult, version: decoded.version, profile: decoded.profile };
}
