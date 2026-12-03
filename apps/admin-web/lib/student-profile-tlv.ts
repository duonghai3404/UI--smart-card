/**
 * Bộ đóng gói & tách bóc hồ sơ sinh viên theo chuẩn TLV của StudentCardApplet:
 *   Version(1B = 0x01) | [Tag(1B) | Len(1B) | UTF-8 Value(Len B)]*
 */

export const PROFILE_SCHEMA_VERSION = 0x01;
export const PROFILE_MAX_BYTES = 1024;
export const PROFILE_CHUNK_SIZE = 200;

export const PROFILE_TAGS = {
  studentCode: 0x01,
  fullName: 0x02,
  email: 0x03,
  faculty: 0x04,
  major: 0x05,
  className: 0x06,
  academicYear: 0x07,
} as const;

export type StudentProfileField = keyof typeof PROFILE_TAGS;

export type StudentCardProfile = Partial<Record<StudentProfileField, string>>;

const TAG_TO_FIELD = new Map<number, StudentProfileField>(
  (Object.entries(PROFILE_TAGS) as [StudentProfileField, number][]).map(
    ([field, tag]) => [tag, field],
  ),
);

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0').toUpperCase()).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const normalized = hex.replace(/\s+/g, '').toUpperCase();
  if (!normalized || !/^[0-9A-F]+$/.test(normalized) || normalized.length % 2 !== 0) {
    throw new Error('Chuỗi TLV HEX không hợp lệ.');
  }
  const bytes = new Uint8Array(normalized.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(normalized.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export function encodeStudentProfileTlvHex(profile: StudentCardProfile): string {
  const chunks: number[] = [PROFILE_SCHEMA_VERSION];
  let fieldCount = 0;

  for (const [field, tag] of Object.entries(PROFILE_TAGS) as [StudentProfileField, number][]) {
    const rawValue = profile[field]?.trim();
    if (!rawValue) continue;

    const encoded = textEncoder.encode(rawValue);
    if (encoded.length > 255) {
      throw new Error(`Trường ${field} vượt quá 255 bytes UTF-8.`);
    }
    chunks.push(tag, encoded.length, ...encoded);
    fieldCount += 1;
  }

  if (fieldCount === 0) {
    throw new Error('Cần ít nhất một trường thông tin sinh viên để đóng gói TLV.');
  }
  if (chunks.length > PROFILE_MAX_BYTES) {
    throw new Error(
      `Dữ liệu hồ sơ TLV dài ${chunks.length} bytes, vượt giới hạn ${PROFILE_MAX_BYTES} bytes của thẻ.`,
    );
  }

  return bytesToHex(Uint8Array.from(chunks));
}

export function decodeStudentProfileTlvHex(tlvHex: string): {
  version: number;
  profile: StudentCardProfile;
} {
  const bytes = hexToBytes(tlvHex);
  if (bytes.length < 3) {
    throw new Error('Payload TLV quá ngắn.');
  }

  const version = bytes[0];
  if (version !== PROFILE_SCHEMA_VERSION) {
    throw new Error(`Không hỗ trợ version TLV profile: 0x${version.toString(16).padStart(2, '0')}`);
  }

  const profile: StudentCardProfile = {};
  let pos = 1;
  while (pos < bytes.length) {
    if (pos + 2 > bytes.length) {
      throw new Error('Header Tag/Length TLV bị cắt cụt.');
    }
    const tag = bytes[pos];
    const len = bytes[pos + 1];
    pos += 2;
    if (pos + len > bytes.length) {
      throw new Error(`Độ dài giá trị TLV (tag=0x${tag.toString(16)}) vượt quá payload.`);
    }
    const field = TAG_TO_FIELD.get(tag);
    if (field) {
      profile[field] = textDecoder.decode(bytes.subarray(pos, pos + len));
    }
    pos += len;
  }

  return { version, profile };
}

export function buildSetProfileApduChunksHex(
  profile: StudentCardProfile,
  chunkSize = PROFILE_CHUNK_SIZE,
): string[] {
  if (chunkSize <= 0 || chunkSize > 255) {
    throw new Error('chunkSize phải nằm trong khoảng 1..255 bytes.');
  }
  const tlvHex = encodeStudentProfileTlvHex(profile);
  const totalBytes = tlvHex.length / 2;
  const commands: string[] = [];

  for (let offset = 0; offset < totalBytes; offset += chunkSize) {
    const end = Math.min(totalBytes, offset + chunkSize);
    const chunkHex = tlvHex.slice(offset * 2, end * 2);
    const chunkBytes = end - offset;
    const isLast = end === totalBytes;
    const cla = isLast ? '80' : '90';
    const lcHex = chunkBytes.toString(16).padStart(2, '0').toUpperCase();
    commands.push(`${cla}400000${lcHex}${chunkHex}`);
  }

  return commands;
}

export function buildSetProfileApduHex(profile: StudentCardProfile): string {
  const chunks = buildSetProfileApduChunksHex(profile, PROFILE_CHUNK_SIZE);
  if (chunks.length > 1) {
    throw new Error(
      `Dữ liệu vượt quá ${PROFILE_CHUNK_SIZE} bytes; hãy dùng buildSetProfileApduChunksHex().`,
    );
  }
  return chunks[0];
}

export function buildGetProfileApduHex(
  offset = 0,
  chunkSize = PROFILE_CHUNK_SIZE,
): string {
  if (offset < 0 || offset > 0xffff) {
    throw new Error('Offset đọc profile không hợp lệ.');
  }
  const p1 = ((offset >> 8) & 0xff).toString(16).padStart(2, '0').toUpperCase();
  const p2 = (offset & 0xff).toString(16).padStart(2, '0').toUpperCase();
  const le = chunkSize.toString(16).padStart(2, '0').toUpperCase();
  return `8041${p1}${p2}${le}`;
}
