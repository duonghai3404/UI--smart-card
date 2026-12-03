import 'package:flutter_test/flutter_test.dart';
import 'package:smart_student_card/student_profile_tlv.dart';

void main() {
  test('StudentProfileTlv round-trips UTF-8 student fields and builds APDU', () {
    const profile = StudentCardProfile(
      studentCode: 'SV20260001',
      fullName: 'Nguyễn Văn An',
      email: 'sv20260001@students.demo.invalid',
      faculty: 'Công nghệ thông tin',
      major: 'Kỹ thuật phần mềm',
      className: 'KTPM26-01',
      academicYear: '2026-2030',
    );

    final hex = StudentProfileTlv.encodeHex(profile);
    expect(hex.startsWith('01'), isTrue);
    expect(hex.length ~/ 2 <= StudentProfileTlv.maxBytes, isTrue);

    final decoded = StudentProfileTlv.decodeHex(hex);
    expect(decoded.studentCode, profile.studentCode);
    expect(decoded.fullName, profile.fullName);
    expect(decoded.email, profile.email);
    expect(decoded.faculty, profile.faculty);
    expect(decoded.major, profile.major);
    expect(decoded.className, profile.className);
    expect(decoded.academicYear, profile.academicYear);

    expect(
      StudentProfileTlv.buildSetProfileApduHex(profile).startsWith('80400000'),
      isTrue,
    );
    expect(StudentProfileTlv.buildGetProfileApduHex(), '80410000C8');
    expect(StudentProfileTlv.buildGetProfileApduHex(offset: 200), '804100C8C8');
  });

  test('StudentProfileTlv splits payloads > 200 bytes into CLA=90 and CLA=80 chunks', () {
    final largeProfile = StudentCardProfile(
      studentCode: 'SV20260001',
      fullName: 'N' * 180,
      faculty: 'F' * 180,
      major: 'M' * 180,
    );

    final chunks = StudentProfileTlv.buildSetProfileApduChunksHex(largeProfile);
    expect(chunks.length, 3);
    expect(chunks[0].startsWith('90400000C8'), isTrue);
    expect(chunks[1].startsWith('90400000C8'), isTrue);
    expect(chunks[2].startsWith('80400000'), isTrue);

    final reassembled = chunks.map((c) => c.substring(10)).join();
    expect(reassembled, StudentProfileTlv.encodeHex(largeProfile));
  });

  test('StudentProfileTlv rejects empty, oversized (>1024B), or malformed TLV data', () {
    expect(
      () => StudentProfileTlv.encodeHex(const StudentCardProfile()),
      throwsFormatException,
    );
    expect(
      () => StudentProfileTlv.encodeHex(
        StudentCardProfile(
          studentCode: 'A' * 250,
          fullName: 'B' * 250,
          email: 'C' * 250,
          faculty: 'D' * 250,
          major: 'E' * 100,
        ),
      ),
      throwsFormatException,
    );
    expect(
      () => StudentProfileTlv.decodeHex('0201024142'),
      throwsFormatException,
    );
    expect(
      () => StudentProfileTlv.decodeHex('01010541'),
      throwsFormatException,
    );
  });
}
