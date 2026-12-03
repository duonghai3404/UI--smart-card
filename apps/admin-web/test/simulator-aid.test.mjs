import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateJavaCardAid } from '../lib/aid-validation.ts';
import {
  CardApduInputError,
  buildInitializeCardApduHex,
  buildVerifyPinApduHex,
  computePublicKeySha256Fingerprint,
  parseCardInfoHex,
  parseCardStatusHex,
  parsePublicKeyHex,
  parseTransactionCounterHex,
} from '../lib/card-apdu.ts';

test('validateJavaCardAid accepts valid ISO 7816-5 AIDs (5-16 bytes, RID A/D/E/F)', () => {
  for (const validAid of [
    'A00000000101',
    'f0 53 53 43 01 01',
    'D704000001',
    'E000000001AABBCCDD',
    'F00102030405060708090A0B0C0D0E0F',
  ]) {
    const res = validateJavaCardAid(validAid);
    assert.equal(res.valid, true, `Expected valid AID: ${validAid}`);
    assert.equal(res.normalized, validAid.replace(/\s+/g, '').toUpperCase());
  }
});

test('validateJavaCardAid rejects malformed, out-of-range, or invalid RID prefix AIDs', () => {
  for (const invalidAid of [
    '',
    '   ',
    'F0010203',                           // 4 bytes (< 5)
    'F00102030405060708090A0B0C0D0E0F10', // 17 bytes (> 16)
    'F00102030',                          // odd length
    'F0010203ZZ',                         // non-hex
    '1234567890',                         // invalid RID prefix
    '0000000000',                         // all-zero RID
  ]) {
    const res = validateJavaCardAid(invalidAid);
    assert.equal(res.valid, false, `Expected invalid AID: ${invalidAid}`);
    assert.ok(res.error);
  }
});

test('buildInitializeCardApduHex and buildVerifyPinApduHex match StudentCardApplet layout', () => {
  const initHex = buildInitializeCardApduHex(
    '01020304-0506-0708-090A-0B0C0D0E0F10',
    'SV001',
    '1234',
  );
  assert.equal(
    initHex,
    '801000001C010102030405060708090A0B0C0D0E0F100553563030310431323334',
  );
  assert.equal(buildVerifyPinApduHex('1234'), '80200000050431323334');
  assert.throws(
    () => buildVerifyPinApduHex('123'),
    (error) => error instanceof CardApduInputError && error.code === 'INVALID_PIN',
  );
});

test('public card APDU parsers decode status, info, counter, ECDSA public key and fingerprint without PIN', async () => {
  const status = parseCardStatusHex('020003000100');
  assert.equal(status.appletState, 'ACTIVE');
  assert.equal(status.isPinBlocked, false);
  assert.equal(status.isKeyGenerated, true);

  // ver=01 | state=02 | 16B cardId | len=05 "SV001" | credVer=01
  const info = parseCardInfoHex('0102' + '11'.repeat(16) + '055356303031' + '01');
  assert.equal(info.appletState, 'ACTIVE');
  assert.equal(info.studentCode, 'SV001');
  assert.equal(info.credentialVersion, 1);

  assert.equal(parseTransactionCounterHex('0000002A'), 42);

  // alg=01 | len=04 | 4 bytes demo pubkey
  const pub = parsePublicKeyHex('010404010203');
  assert.equal(pub.algorithm, 'ECDSA');
  assert.equal(pub.curve, 'secp256r1');
  assert.equal(pub.publicKeyHex, '04010203');
  const fp = await computePublicKeySha256Fingerprint(pub.publicKeyBytes);
  assert.match(fp, /^sha256:[0-9a-f]{64}$/);
});
