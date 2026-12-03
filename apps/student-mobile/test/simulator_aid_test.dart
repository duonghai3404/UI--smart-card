import 'package:flutter_test/flutter_test.dart';
import 'package:smart_student_card/simulator_service.dart';

void main() {
  test('validateJavaCardAid accepts valid ISO 7816-5 AIDs (5-16 bytes, RID A/D/E/F)', () {
    for (final aid in [
      'A00000000101',
      'f0 53 53 43 01 01',
      'D704000001',
      'E000000001AABBCCDD',
      'F00102030405060708090A0B0C0D0E0F',
    ]) {
      expect(
        SimulatorService.validateJavaCardAid(aid),
        isNull,
        reason: 'Expected valid AID: $aid',
      );
    }
  });

  test('validateJavaCardAid rejects invalid or non-ISO 7816-5 AIDs', () {
    for (final aid in [
      '',
      '   ',
      'F0010203', // < 5 bytes
      'F00102030405060708090A0B0C0D0E0F10', // > 16 bytes
      'F00102030', // odd length
      'F0010203ZZ', // non-hex
      '1234567890', // invalid RID prefix
      '0000000000', // all-zero RID
    ]) {
      expect(
        SimulatorService.validateJavaCardAid(aid),
        isNotNull,
        reason: 'Expected invalid AID: $aid',
      );
    }
  });
}
