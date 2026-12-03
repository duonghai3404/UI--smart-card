import 'package:flutter/foundation.dart';

import 'simulator_http_io.dart'
    if (dart.library.js_interop) 'simulator_http_web.dart';
import 'student_profile_tlv.dart';

/// Client kết nối trực tiếp tới Smart Card Simulator Service
/// Dùng cho giai đoạn phát triển khi chưa có Backend NestJS.
///
/// Mặc định:
/// - Android Emulator: http://10.0.2.2:8080
/// - Flutter Web / iOS Simulator / Desktop: http://localhost:8080
/// Có thể ghi đè bằng `--dart-define=SIMULATOR_URL=http://<IP>:8080`
class SimulatorService {
  SimulatorService({
    String? baseUrl,
    this.token = const String.fromEnvironment(
      'SIMULATOR_TOKEN',
      defaultValue: 'dev-simulator-secret-token-12345',
    ),
  }) : baseUrl = baseUrl ?? _resolveDefaultBaseUrl();

  static const String defaultAppletAid = 'A00000000101';

  static String normalizeAid(String aid) =>
      aid.replaceAll(RegExp(r'\s+'), '').toUpperCase();

  /// Validate Java Card AID theo chuẩn ISO/IEC 7816-4 & 7816-5.
  /// Trả về `null` nếu hợp lệ, ngược lại trả về thông báo lỗi.
  static String? validateJavaCardAid(String aid) {
    final normalized = normalizeAid(aid);
    if (normalized.isEmpty) {
      return 'Applet AID không được để trống.';
    }
    if (!RegExp(r'^[0-9A-F]+$').hasMatch(normalized) ||
        normalized.length.isOdd) {
      return 'Applet AID phải là chuỗi HEX hợp lệ có độ dài chẵn.';
    }
    final byteLen = normalized.length ~/ 2;
    if (byteLen < 5 || byteLen > 16) {
      return 'Applet AID chuẩn Java Card phải dài 5–16 bytes (10–32 ký tự HEX).';
    }
    const validRidStarts = {'A', 'D', 'E', 'F'};
    if (!validRidStarts.contains(normalized[0])) {
      return 'Byte đầu của RID phải bắt đầu bằng A, D, E hoặc F (ISO 7816-5).';
    }
    if (normalized.startsWith('0000000000')) {
      return 'RID không được toàn số 0.';
    }
    return null;
  }

  final String baseUrl;
  final String token;

  static String _resolveDefaultBaseUrl() {
    const defined = String.fromEnvironment('SIMULATOR_URL');
    if (defined.isNotEmpty) return defined;
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:8080';
    }
    return 'http://localhost:8080';
  }

  Future<bool> checkHealth() async {
    try {
      final response = await _sendJson('GET', '/actuator/health', auth: false);
      return response['status'] == 'UP';
    } catch (_) {
      return false;
    }
  }

  Future<SimulatorSessionInfo> createSession({
    String? cardId,
    String profile = 'STUDENT_CARD_V1',
  }) async {
    final data = await _requestData('POST', '/api/v1/simulators', body: {
      'cardId': ?cardId,
      'profile': profile,
    });
    return SimulatorSessionInfo.fromJson(data);
  }

  Future<SimulatorSessionInfo> getSessionStatus(String sessionId) async {
    final data = await _requestData(
      'GET',
      '/api/v1/simulators/${Uri.encodeComponent(sessionId)}/status',
    );
    return SimulatorSessionInfo.fromJson(data);
  }

  Future<void> installApplet(
    String sessionId, {
    String appletAid = defaultAppletAid,
    String installParameters = '',
  }) async {
    final err = validateJavaCardAid(appletAid);
    if (err != null) {
      throw SimulatorApiException(code: 'INVALID_AID', message: err);
    }
    final normalizedAid = normalizeAid(appletAid);
    await _requestData(
      'POST',
      '/api/v1/simulators/${Uri.encodeComponent(sessionId)}/applet/install',
      body: {
        'appletAid': normalizedAid,
        'installParameters': installParameters,
      },
    );
  }

  Future<ApduResult> transmitApdu(String sessionId, String commandHex) async {
    final data = await _requestData(
      'POST',
      '/api/v1/simulators/${Uri.encodeComponent(sessionId)}/apdu',
      body: {'command': commandHex},
    );
    return ApduResult.fromJson(data);
  }

  Future<ApduResult> selectApplet(
    String sessionId, {
    String appletAid = defaultAppletAid,
  }) {
    final err = validateJavaCardAid(appletAid);
    if (err != null) {
      throw SimulatorApiException(code: 'INVALID_AID', message: err);
    }
    final normalizedAid = normalizeAid(appletAid);
    final aidLenHex = (normalizedAid.length ~/ 2)
        .toRadixString(16)
        .padLeft(2, '0')
        .toUpperCase();
    return transmitApdu(sessionId, '00A40400$aidLenHex$normalizedAid');
  }

  Future<void> resetSession(
    String sessionId, {
    String mode = 'RESET_CARD',
  }) async {
    await _requestData(
      'POST',
      '/api/v1/simulators/${Uri.encodeComponent(sessionId)}/reset',
      body: {'mode': mode},
    );
  }

  Future<void> terminateSession(String sessionId) async {
    await _requestData(
      'DELETE',
      '/api/v1/simulators/${Uri.encodeComponent(sessionId)}',
    );
  }

  /// Khởi tạo nhanh thẻ ảo với AID truyền từ UI: tạo session -> cài Applet -> SELECT Applet.
  Future<({SimulatorSessionInfo session, ApduResult selectResult})>
      provisionAndSelect({
    String? cardId,
    String appletAid = defaultAppletAid,
  }) async {
    final err = validateJavaCardAid(appletAid);
    if (err != null) {
      throw SimulatorApiException(code: 'INVALID_AID', message: err);
    }
    final normalizedAid = normalizeAid(appletAid);
    final session = await createSession(cardId: cardId);
    await installApplet(session.sessionId, appletAid: normalizedAid);
    final selectResult =
        await selectApplet(session.sessionId, appletAid: normalizedAid);
    return (session: session, selectResult: selectResult);
  }

  Future<ApduResult> setStudentProfile(
    String sessionId,
    StudentCardProfile profile,
  ) async {
    final commands = StudentProfileTlv.buildSetProfileApduChunksHex(profile);
    late ApduResult lastRes;
    for (final cmd in commands) {
      lastRes = await transmitApdu(sessionId, cmd);
      if (!lastRes.isSuccess) {
        return lastRes;
      }
    }
    return lastRes;
  }

  Future<({ApduResult apduResult, StudentCardProfile? profile})>
      getStudentProfile(String sessionId) async {
    var offset = 0;
    final fullHex = StringBuffer();
    late ApduResult lastRes;

    while (true) {
      lastRes = await transmitApdu(
        sessionId,
        StudentProfileTlv.buildGetProfileApduHex(offset: offset),
      );
      if (!lastRes.isSuccess) {
        return (apduResult: lastRes, profile: null);
      }
      fullHex.write(lastRes.data);
      final bytesRead = lastRes.data.length ~/ 2;
      if (bytesRead < StudentProfileTlv.chunkSize) {
        break;
      }
      offset += bytesRead;
    }

    final assembled = fullHex.toString();
    if (assembled.isNotEmpty) {
      return (
        apduResult: lastRes,
        profile: StudentProfileTlv.decodeHex(assembled),
      );
    }
    return (apduResult: lastRes, profile: null);
  }

  Future<Map<String, dynamic>> _requestData(
    String method,
    String path, {
    Map<String, dynamic>? body,
  }) async {
    final payload = await _sendJson(method, path, body: body, auth: true);
    if (payload['success'] != true || payload['data'] is! Map<String, dynamic>) {
      final err = payload['error'] as Map<String, dynamic>?;
      throw SimulatorApiException(
        code: err?['code'] as String? ?? 'SIMULATOR_ERROR',
        message: err?['message'] as String? ?? 'Simulator request failed',
      );
    }
    return payload['data'] as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> _sendJson(
    String method,
    String path, {
    Map<String, dynamic>? body,
    required bool auth,
  }) {
    return sendSimulatorJson(
      method: method,
      url: '$baseUrl$path',
      bearerToken: auth ? token : null,
      body: body,
    );
  }
}

class SimulatorSessionInfo {
  const SimulatorSessionInfo({
    required this.sessionId,
    required this.cardId,
    required this.status,
  });

  final String sessionId;
  final String cardId;
  final String status;

  factory SimulatorSessionInfo.fromJson(Map<String, dynamic> json) =>
      SimulatorSessionInfo(
        sessionId: json['sessionId'] as String,
        cardId: (json['cardId'] as String?) ?? '',
        status: json['status'] as String,
      );
}

class ApduResult {
  const ApduResult({
    required this.sessionId,
    required this.command,
    required this.response,
    required this.data,
    required this.statusWord,
    required this.executionTimeMs,
  });

  final String sessionId;
  final String command;
  final String response;
  final String data;
  final String statusWord;
  final int executionTimeMs;

  bool get isSuccess => statusWord == '9000';

  factory ApduResult.fromJson(Map<String, dynamic> json) => ApduResult(
        sessionId: json['sessionId'] as String,
        command: json['command'] as String,
        response: json['response'] as String,
        data: (json['data'] as String?) ?? '',
        statusWord: json['statusWord'] as String,
        executionTimeMs: (json['executionTimeMs'] as num?)?.toInt() ?? 0,
      );
}

class SimulatorApiException implements Exception {
  const SimulatorApiException({
    required this.code,
    required this.message,
  });

  final String code;
  final String message;

  @override
  String toString() => 'SimulatorApiException($code): $message';
}
