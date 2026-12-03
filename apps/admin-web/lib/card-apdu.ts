const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: false });

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0').toUpperCase()).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/\s+/g, '');
  if (!clean || clean.length % 2 !== 0 || !/^[0-9A-Fa-f]+$/.test(clean)) {
    throw new CardApduInputError('INVALID_HEX', 'Dữ liệu HEX từ thẻ không hợp lệ.');
  }
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export type AppletStateName =
  | 'UNINITIALIZED'
  | 'INITIALIZED'
  | 'ACTIVE'
  | 'BLOCKED'
  | 'TERMINATED'
  | 'UNKNOWN';

export function mapAppletStateName(stateByte: number): AppletStateName {
  switch (stateByte) {
    case 0x00:
      return 'UNINITIALIZED';
    case 0x01:
      return 'INITIALIZED';
    case 0x02:
      return 'ACTIVE';
    case 0x03:
      return 'BLOCKED';
    case 0x04:
      return 'TERMINATED';
    default:
      return 'UNKNOWN';
  }
}

export function parseCardStatusHex(dataHex: string): {
  cardStateByte: number;
  appletState: AppletStateName;
  isPinBlocked: boolean;
  isKeyGenerated: boolean;
} {
  const bytes = hexToBytes(dataHex);
  if (bytes.length < 5) {
    throw new CardApduInputError('INVALID_RESPONSE', 'Phản hồi GET_CARD_STATUS quá ngắn.');
  }
  return {
    cardStateByte: bytes[0],
    appletState: mapAppletStateName(bytes[0]),
    isPinBlocked: bytes[1] === 1,
    isKeyGenerated: bytes[4] === 1,
  };
}

export function parseCardInfoHex(dataHex: string): {
  protocolVersion: number;
  appletState: AppletStateName;
  cardIdHex: string;
  studentCode: string | null;
  credentialVersion: number;
} {
  const bytes = hexToBytes(dataHex);
  if (bytes.length < 20) {
    throw new CardApduInputError('INVALID_RESPONSE', 'Phản hồi GET_CARD_INFO quá ngắn.');
  }
  const protocolVersion = bytes[0];
  const appletState = mapAppletStateName(bytes[1]);
  const cardIdHex = bytesToHex(bytes.subarray(2, 18));
  const studentIdLen = bytes[18];
  if (19 + studentIdLen + 1 > bytes.length) {
    throw new CardApduInputError('INVALID_RESPONSE', 'Độ dài studentId trong GET_CARD_INFO không khớp.');
  }
  const studentCode =
    studentIdLen > 0 ? textDecoder.decode(bytes.subarray(19, 19 + studentIdLen)) : null;
  const credentialVersion = bytes[19 + studentIdLen];
  return {
    protocolVersion,
    appletState,
    cardIdHex,
    studentCode,
    credentialVersion,
  };
}

export function parseTransactionCounterHex(dataHex: string): number {
  const bytes = hexToBytes(dataHex);
  if (bytes.length < 4) {
    throw new CardApduInputError('INVALID_RESPONSE', 'Phản hồi GET_TRANSACTION_COUNTER quá ngắn.');
  }
  return (((bytes[0] << 24) >>> 0) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0;
}

export function parsePublicKeyHex(dataHex: string): {
  algorithm: string;
  curve: string;
  publicKeyHex: string;
  publicKeyBytes: Uint8Array;
} {
  const bytes = hexToBytes(dataHex);
  if (bytes.length < 3) {
    throw new CardApduInputError('INVALID_RESPONSE', 'Phản hồi GET_PUBLIC_KEY quá ngắn.');
  }
  const algByte = bytes[0];
  const keyLen = bytes[1];
  if (2 + keyLen > bytes.length || keyLen === 0) {
    throw new CardApduInputError('INVALID_RESPONSE', 'Độ dài public key không hợp lệ.');
  }
  const publicKeyBytes = bytes.subarray(2, 2 + keyLen);
  return {
    algorithm: algByte === 0x01 ? 'ECDSA' : `ALG_0x${algByte.toString(16).padStart(2, '0').toUpperCase()}`,
    curve: algByte === 0x01 ? 'secp256r1' : 'unknown',
    publicKeyHex: bytesToHex(publicKeyBytes),
    publicKeyBytes,
  };
}

export async function computePublicKeySha256Fingerprint(
  publicKeyBytes: Uint8Array,
): Promise<string> {
  const copy = new Uint8Array(publicKeyBytes.length);
  copy.set(publicKeyBytes);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', copy.buffer);
  const hashHex = bytesToHex(new Uint8Array(digest)).toLowerCase();
  return `sha256:${hashHex}`;
}

function encodeCardId16Hex(cardId: string): string {
  const compactUuid = cardId.replace(/-/g, '');
  if (/^[0-9a-fA-F]{32}$/.test(compactUuid)) {
    return compactUuid.toUpperCase();
  }
  const buf = new Uint8Array(16);
  const encoded = textEncoder.encode(cardId);
  buf.set(encoded.subarray(0, 16));
  return bytesToHex(buf);
}

export class CardApduInputError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'CardApduInputError';
    this.code = code;
  }
}

export function buildInitializeCardApduHex(
  cardId: string,
  studentCode: string,
  pin: string,
): string {
  const codeBytes = textEncoder.encode(studentCode.trim());
  if (codeBytes.length === 0 || codeBytes.length > 32) {
    throw new CardApduInputError(
      'INVALID_STUDENT_CODE',
      'Mã sinh viên ghi xuống thẻ phải từ 1 đến 32 bytes UTF-8.',
    );
  }
  const pinBytes = textEncoder.encode(pin);
  if (pinBytes.length < 4 || pinBytes.length > 8) {
    throw new CardApduInputError(
      'INVALID_PIN',
      'Mã PIN Java Card phải dài từ 4 đến 8 ký tự.',
    );
  }

  const cardIdHex = encodeCardId16Hex(cardId);
  const codeLenHex = codeBytes.length.toString(16).padStart(2, '0').toUpperCase();
  const pinLenHex = pinBytes.length.toString(16).padStart(2, '0').toUpperCase();
  const lc = 1 + 16 + 1 + codeBytes.length + 1 + pinBytes.length;
  const lcHex = lc.toString(16).padStart(2, '0').toUpperCase();

  return `80100000${lcHex}01${cardIdHex}${codeLenHex}${bytesToHex(codeBytes)}${pinLenHex}${bytesToHex(pinBytes)}`;
}

export function buildVerifyPinApduHex(pin: string): string {
  const pinBytes = textEncoder.encode(pin);
  if (pinBytes.length < 4 || pinBytes.length > 8) {
    throw new CardApduInputError(
      'INVALID_PIN',
      'Mã PIN Java Card phải dài từ 4 đến 8 ký tự.',
    );
  }
  const pinLenHex = pinBytes.length.toString(16).padStart(2, '0').toUpperCase();
  const lcHex = (pinBytes.length + 1).toString(16).padStart(2, '0').toUpperCase();
  return `80200000${lcHex}${pinLenHex}${bytesToHex(pinBytes)}`;
}
