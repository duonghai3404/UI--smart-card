import 'dart:convert';
import 'dart:typed_data';

/// Bộ đóng gói & tách bóc hồ sơ sinh viên theo chuẩn TLV của StudentCardApplet:
///   Version(1B = 0x01) | [Tag(1B) | Len(1B) | UTF-8 Value(Len B)]*
class StudentProfileTlv {
  StudentProfileTlv._();

  static const int schemaVersion = 0x01;
  static const int maxBytes = 1024;
  static const int chunkSize = 200;

  static const int tagStudentCode = 0x01;
  static const int tagFullName = 0x02;
  static const int tagEmail = 0x03;
  static const int tagFaculty = 0x04;
  static const int tagMajor = 0x05;
  static const int tagClassName = 0x06;
  static const int tagAcademicYear = 0x07;

  static String encodeHex(StudentCardProfile profile) {
    final builder = BytesBuilder();
    builder.addByte(schemaVersion);
    var fieldCount = 0;

    void writeField(int tag, String? value) {
      final trimmed = value?.trim();
      if (trimmed == null || trimmed.isEmpty) return;
      final encoded = utf8.encode(trimmed);
      if (encoded.length > 255) {
        throw FormatException('Trường tag 0x${tag.toRadixString(16)} vượt quá 255 bytes.');
      }
      builder.addByte(tag);
      builder.addByte(encoded.length);
      builder.add(encoded);
      fieldCount += 1;
    }

    writeField(tagStudentCode, profile.studentCode);
    writeField(tagFullName, profile.fullName);
    writeField(tagEmail, profile.email);
    writeField(tagFaculty, profile.faculty);
    writeField(tagMajor, profile.major);
    writeField(tagClassName, profile.className);
    writeField(tagAcademicYear, profile.academicYear);

    if (fieldCount == 0) {
      throw const FormatException('Cần ít nhất một trường thông tin sinh viên để đóng gói TLV.');
    }

    final bytes = builder.takeBytes();
    if (bytes.length > maxBytes) {
      throw FormatException(
        'Dữ liệu TLV dài ${bytes.length} bytes, vượt giới hạn $maxBytes bytes của thẻ.',
      );
    }

    return bytes
        .map((b) => b.toRadixString(16).padLeft(2, '0').toUpperCase())
        .join();
  }

  static StudentCardProfile decodeHex(String tlvHex) {
    final normalized = tlvHex.replaceAll(RegExp(r'\s+'), '').toUpperCase();
    if (normalized.isEmpty ||
        !RegExp(r'^[0-9A-F]+$').hasMatch(normalized) ||
        normalized.length.isOdd) {
      throw const FormatException('Chuỗi TLV HEX không hợp lệ.');
    }

    final bytes = Uint8List(normalized.length ~/ 2);
    for (var i = 0; i < bytes.length; i += 1) {
      bytes[i] = int.parse(normalized.substring(i * 2, i * 2 + 2), radix: 16);
    }

    if (bytes.length < 3) {
      throw const FormatException('Payload TLV quá ngắn.');
    }
    if (bytes[0] != schemaVersion) {
      throw FormatException('Không hỗ trợ version TLV profile: ${bytes[0]}.');
    }

    String? studentCode;
    String? fullName;
    String? email;
    String? faculty;
    String? major;
    String? className;
    String? academicYear;

    var pos = 1;
    while (pos < bytes.length) {
      if (pos + 2 > bytes.length) {
        throw const FormatException('Header Tag/Length TLV bị cắt cụt.');
      }
      final tag = bytes[pos];
      final len = bytes[pos + 1];
      pos += 2;
      if (pos + len > bytes.length) {
        throw FormatException('Độ dài TLV (tag=$tag) vượt quá payload.');
      }
      final value = utf8.decode(bytes.sublist(pos, pos + len));
      pos += len;

      switch (tag) {
        case tagStudentCode:
          studentCode = value;
        case tagFullName:
          fullName = value;
        case tagEmail:
          email = value;
        case tagFaculty:
          faculty = value;
        case tagMajor:
          major = value;
        case tagClassName:
          className = value;
        case tagAcademicYear:
          academicYear = value;
      }
    }

    return StudentCardProfile(
      studentCode: studentCode,
      fullName: fullName,
      email: email,
      faculty: faculty,
      major: major,
      className: className,
      academicYear: academicYear,
    );
  }

  static List<String> buildSetProfileApduChunksHex(
    StudentCardProfile profile, {
    int size = chunkSize,
  }) {
    if (size <= 0 || size > 255) {
      throw const FormatException('chunkSize phải nằm trong khoảng 1..255 bytes.');
    }
    final tlvHex = encodeHex(profile);
    final totalBytes = tlvHex.length ~/ 2;
    final commands = <String>[];

    for (var offset = 0; offset < totalBytes; offset += size) {
      final end = (offset + size < totalBytes) ? offset + size : totalBytes;
      final chunkHex = tlvHex.substring(offset * 2, end * 2);
      final chunkBytes = end - offset;
      final cla = (end == totalBytes) ? '80' : '90';
      final lcHex = chunkBytes.toRadixString(16).padLeft(2, '0').toUpperCase();
      commands.add('${cla}400000$lcHex$chunkHex');
    }

    return commands;
  }

  static String buildSetProfileApduHex(StudentCardProfile profile) {
    final chunks = buildSetProfileApduChunksHex(profile);
    if (chunks.length > 1) {
      throw const FormatException(
        'Dữ liệu vượt quá 200 bytes; hãy dùng buildSetProfileApduChunksHex().',
      );
    }
    return chunks.first;
  }

  static String buildGetProfileApduHex({int offset = 0, int size = chunkSize}) {
    if (offset < 0 || offset > 0xFFFF) {
      throw const FormatException('Offset đọc profile không hợp lệ.');
    }
    final p1 = ((offset >> 8) & 0xFF).toRadixString(16).padLeft(2, '0').toUpperCase();
    final p2 = (offset & 0xFF).toRadixString(16).padLeft(2, '0').toUpperCase();
    final le = size.toRadixString(16).padLeft(2, '0').toUpperCase();
    return '8041$p1$p2$le';
  }
}

class StudentCardProfile {
  const StudentCardProfile({
    this.studentCode,
    this.fullName,
    this.email,
    this.faculty,
    this.major,
    this.className,
    this.academicYear,
  });

  final String? studentCode;
  final String? fullName;
  final String? email;
  final String? faculty;
  final String? major;
  final String? className;
  final String? academicYear;
}
