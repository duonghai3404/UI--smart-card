import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  PROFILE_CHUNK_SIZE,
  PROFILE_MAX_BYTES,
  PROFILE_SCHEMA_VERSION,
  buildGetProfileApduHex,
  buildSetProfileApduChunksHex,
  buildSetProfileApduHex,
  decodeStudentProfileTlvHex,
  encodeStudentProfileTlvHex,
} from '../lib/student-profile-tlv.ts';

test('TLV encoder and decoder round-trip Vietnamese UTF-8 student profile fields', () => {
  const input = {
    studentCode: 'SV20260001',
    fullName: 'Nguyễn Văn An',
    email: 'sv20260001@students.demo.invalid',
    faculty: 'Công nghệ thông tin',
    major: 'Kỹ thuật phần mềm',
    className: 'KTPM26-01',
    academicYear: '2026-2030',
  };

  const tlvHex = encodeStudentProfileTlvHex(input);
  assert.ok(tlvHex.startsWith('01'));
  assert.ok(tlvHex.length / 2 <= PROFILE_MAX_BYTES);

  const decoded = decodeStudentProfileTlvHex(tlvHex);
  assert.equal(decoded.version, PROFILE_SCHEMA_VERSION);
  assert.deepEqual(decoded.profile, input);

  const setApdu = buildSetProfileApduHex(input);
  assert.ok(setApdu.startsWith('80400000'));
  assert.equal(buildGetProfileApduHex(), '80410000C8');
  assert.equal(buildGetProfileApduHex(200), '804100C8C8');
});

test('buildSetProfileApduChunksHex splits profiles > 200 bytes into CLA=90 and CLA=80 chunks', () => {
  const largeProfile = {
    studentCode: 'SV20260001',
    fullName: 'N'.repeat(180),
    faculty: 'F'.repeat(180),
    major: 'M'.repeat(180),
  };

  const chunks = buildSetProfileApduChunksHex(largeProfile);
  assert.equal(chunks.length, 3);
  assert.ok(chunks[0].startsWith('90400000C8'));
  assert.ok(chunks[1].startsWith('90400000C8'));
  assert.ok(chunks[2].startsWith('80400000'));

  const reassembledHex = chunks.map((cmd) => cmd.slice(10)).join('');
  assert.equal(reassembledHex, encodeStudentProfileTlvHex(largeProfile));
  assert.equal(PROFILE_CHUNK_SIZE, 200);
});

test('TLV encoder and decoder reject empty, oversized (>1024B), or truncated payloads', () => {
  assert.throws(() => encodeStudentProfileTlvHex({}));
  assert.throws(() =>
    encodeStudentProfileTlvHex({
      studentCode: 'A'.repeat(250),
      fullName: 'B'.repeat(250),
      email: 'C'.repeat(250),
      faculty: 'D'.repeat(250),
      major: 'E'.repeat(100),
    }),
  );
  assert.throws(() => decodeStudentProfileTlvHex('0201024142')); // unsupported version
  assert.throws(() => decodeStudentProfileTlvHex('01010541'));   // truncated TLV value
});
