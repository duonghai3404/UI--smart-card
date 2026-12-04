import 'package:flutter/foundation.dart';

import 'demo_repository.dart';
import 'simulator_http_io.dart'
    if (dart.library.js_interop) 'simulator_http_web.dart';

class BackendApiException implements Exception {
  const BackendApiException({
    required this.code,
    required this.message,
  });

  final String code;
  final String message;

  @override
  String toString() => '[$code] $message';
}

class BackendAuthUser {
  const BackendAuthUser({
    required this.id,
    required this.username,
    required this.role,
    required this.studentId,
  });

  final int id;
  final String username;
  final String role;
  final String? studentId;

  factory BackendAuthUser.fromJson(Map<String, dynamic> json) =>
      BackendAuthUser(
        id: (json['id'] as num).toInt(),
        username: json['username'] as String,
        role: json['role'] as String,
        studentId: json['studentId'] as String?,
      );
}

class BackendMenuItem {
  const BackendMenuItem({
    required this.id,
    required this.code,
    required this.name,
    required this.price,
    required this.isAvailable,
  });

  final int id;
  final String code;
  final String name;
  final int price;
  final bool isAvailable;

  factory BackendMenuItem.fromJson(Map<String, dynamic> json) =>
      BackendMenuItem(
        id: (json['id'] as num).toInt(),
        code: (json['code'] as String?) ?? '',
        name: (json['name'] as String?) ?? '',
        price: (json['price'] as num).toInt(),
        isAvailable: (json['isAvailable'] as bool?) ?? true,
      );
}

class PaymentConfirmationResult {
  const PaymentConfirmationResult({
    required this.txCode,
    required this.orderCode,
    required this.amount,
    required this.balanceAfter,
    required this.cardCounter,
    required this.verifyStatus,
  });

  final String txCode;
  final String orderCode;
  final int amount;
  final int balanceAfter;
  final int cardCounter;
  final String verifyStatus;

  factory PaymentConfirmationResult.fromJson(Map<String, dynamic> json) =>
      PaymentConfirmationResult(
        txCode: (json['txCode'] as String?) ?? '',
        orderCode: (json['orderCode'] as String?) ?? '',
        amount: (json['amount'] as num).toInt(),
        balanceAfter: (json['balanceAfter'] as num).toInt(),
        cardCounter: (json['cardCounter'] as num).toInt(),
        verifyStatus: (json['verifyStatus'] as String?) ?? 'VERIFIED',
      );
}

/// Client kết nối tới smart-card-BE (:3000) bằng JWT.
/// Không gọi trực tiếp Simulator (:8080) và không giữ SIMULATOR_SERVICE_TOKEN.
class BackendApiService {
  BackendApiService({String? baseUrl})
      : baseUrl = (baseUrl ?? _resolveDefaultBaseUrl()).replaceAll(
          RegExp(r'/+$'),
          '',
        );

  final String baseUrl;
  String? _accessToken;
  BackendAuthUser? _currentUser;

  String? get accessToken => _accessToken;
  BackendAuthUser? get currentUser => _currentUser;
  bool get isSignedIn => _accessToken != null && _currentUser != null;

  static String _resolveDefaultBaseUrl() {
    const defined = String.fromEnvironment(
      'BACKEND_URL',
      defaultValue: 'https://smartcardbe.onrender.com',
    );
    if (defined.isNotEmpty) return defined;
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:3000';
    }
    return 'http://localhost:3000';
  }

  Future<BackendAuthUser> login(String username, String password) async {
    final data = await _requestMap(
      'POST',
      '/api/v1/auth/login',
      auth: false,
      body: {'username': username.trim(), 'password': password},
    );
    final token = data['accessToken'] as String?;
    final userMap = data['user'] as Map<String, dynamic>?;
    if (token == null || userMap == null) {
      throw const BackendApiException(
        code: 'INVALID_LOGIN_RESPONSE',
        message: 'Phản hồi đăng nhập không hợp lệ từ Backend.',
      );
    }
    final user = BackendAuthUser.fromJson(userMap);
    if (user.role != 'STUDENT' || user.studentId == null) {
      throw const BackendApiException(
        code: 'STUDENT_ROLE_REQUIRED',
        message: 'Ứng dụng di động dành cho tài khoản sinh viên (STUDENT).',
      );
    }
    _accessToken = token;
    _currentUser = user;
    return user;
  }

  void logout() {
    _accessToken = null;
    _currentUser = null;
  }

  Future<DemoStudentData> loadStudentDashboard({
    Map<String, dynamic>? unlockedProfile,
  }) async {
    final user = _currentUser;
    if (user == null || user.studentId == null) {
      throw const BackendApiException(
        code: 'UNAUTHORIZED',
        message: 'Vui lòng đăng nhập trước.',
      );
    }
    final studentId = user.studentId!;

    final walletJson = await _requestMap('GET', '/api/v1/wallets/me');
    final cardsList = await _requestList('GET', '/api/v1/cards');
    final txContainer = await _requestMap('GET', '/api/v1/transactions?limit=50');
    final txItems = (txContainer['items'] as List<dynamic>? ?? [])
        .cast<Map<String, dynamic>>();

    var foundCurrent = false;
    final cards = cardsList.map((raw) {
      final map = raw as Map<String, dynamic>;
      final status = (map['cardStatus'] as String?) ?? 'INIT';
      final isCurrent = !foundCurrent && status != 'REVOKED';
      if (isCurrent) foundCurrent = true;
      final cardId = (map['cardId'] as String?) ?? '';
      return DemoCard(
        id: cardId,
        number: cardId.length >= 8
            ? 'SSC-${cardId.substring(0, 8).toUpperCase()}'
            : cardId,
        status: status,
        issuedAt:
            (map['createdAt'] as String?) ?? DateTime.now().toIso8601String(),
        isCurrent: isCurrent,
      );
    }).toList();

    final transactions = txItems.map((tx) {
      final type = (tx['txType'] as String?) ?? 'PAYMENT';
      final orderId = tx['orderId'];
      final verifyStatus = (tx['verifyStatus'] as String?) ?? '';
      return DemoTransaction(
        id: (tx['txCode'] as String?) ?? '${tx['id']}',
        type: type,
        amount: '${tx['amount'] ?? 0}',
        description: type == 'TOP_UP'
            ? 'Nạp tiền vào ví'
            : orderId != null
                ? 'Thanh toán đơn #$orderId ($verifyStatus)'
                : 'Thanh toán thẻ ($verifyStatus)',
        status: verifyStatus == 'VERIFIED' || verifyStatus == 'NOT_APPLICABLE'
            ? 'COMPLETED'
            : verifyStatus,
        createdAt:
            (tx['createdAt'] as String?) ?? DateTime.now().toIso8601String(),
      );
    }).toList();

    final student = DemoStudent(
      id: studentId,
      code: studentId,
      name: (unlockedProfile?['fullName'] as String?) ?? user.username,
      email: (unlockedProfile?['email'] as String?) ??
          '${user.username}@university.edu.vn',
      faculty: (unlockedProfile?['faculty'] as String?) ??
          'Xác thực PIN để giải mã hồ sơ',
      major: (unlockedProfile?['major'] as String?) ?? '—',
      className: (unlockedProfile?['className'] as String?) ?? '—',
      status: (unlockedProfile?['status'] as String?) ?? 'ACTIVE',
    );

    final wallet = DemoWallet(
      id: '${walletJson['id'] ?? studentId}',
      balance: '${walletJson['balance'] ?? 0}',
      status: 'ACTIVE',
    );

    return DemoStudentData(
      student: student,
      wallet: wallet,
      cards: cards,
      transactions: transactions,
    );
  }

  Future<List<BackendMenuItem>> listMenuItems() async {
    final list = await _requestList('GET', '/api/v1/menu-items', auth: false);
    return list
        .map((e) => BackendMenuItem.fromJson(e as Map<String, dynamic>))
        .where((item) => item.isAvailable)
        .toList();
  }

  Future<Map<String, dynamic>> verifyCardPin(String cardId, String pin) {
    return _requestMap(
      'POST',
      '/api/v1/cards/${Uri.encodeComponent(cardId)}/verify-pin',
      body: {'pin': pin},
    );
  }

  Future<Map<String, dynamic>> changeCardPin(
    String cardId,
    String oldPin,
    String newPin,
  ) {
    return _requestMap(
      'POST',
      '/api/v1/cards/${Uri.encodeComponent(cardId)}/change-pin',
      body: {'oldPin': oldPin, 'newPin': newPin},
    );
  }

  Future<Map<String, dynamic>> scanCard(String cardId) {
    return _requestMap(
      'POST',
      '/api/v1/cards/${Uri.encodeComponent(cardId)}/scan',
    );
  }

  Future<Map<String, dynamic>> getStudentProfile(
    String studentId, {
    String? cardId,
  }) async {
    final query = cardId != null ? '?cardId=${Uri.encodeComponent(cardId)}' : '';
    final data = await _requestMap(
      'GET',
      '/api/v1/students/${Uri.encodeComponent(studentId)}/profile$query',
    );
    return (data['profile'] as Map<String, dynamic>?) ?? <String, dynamic>{};
  }

  Future<PaymentConfirmationResult> payForMenuItem({
    required int menuItemId,
    required int quantity,
    required String cardId,
    required String pin,
  }) async {
    final order = await _requestMap(
      'POST',
      '/api/v1/orders',
      body: {
        'items': [
          {'menuItemId': menuItemId, 'quantity': quantity},
        ],
      },
    );
    final orderId = (order['id'] as num).toInt();

    final challenge = await _requestMap(
      'POST',
      '/api/v1/payments/initiate',
      body: {
        'orderId': orderId,
        'cardId': cardId,
      },
    );
    final paymentId = challenge['paymentId'] as String;

    final confirmed = await _requestMap(
      'POST',
      '/api/v1/payments/confirm',
      body: {
        'paymentId': paymentId,
        'pin': pin,
      },
    );

    return PaymentConfirmationResult.fromJson(confirmed);
  }

  Future<Map<String, dynamic>> _requestMap(
    String method,
    String path, {
    Map<String, dynamic>? body,
    bool auth = true,
  }) async {
    final data = await _requestData(method, path, body: body, auth: auth);
    if (data is! Map<String, dynamic>) {
      throw const BackendApiException(
        code: 'INVALID_RESPONSE',
        message: 'Phản hồi Backend không đúng định dạng đối tượng.',
      );
    }
    return data;
  }

  Future<List<dynamic>> _requestList(
    String method,
    String path, {
    Map<String, dynamic>? body,
    bool auth = true,
  }) async {
    final data = await _requestData(method, path, body: body, auth: auth);
    if (data is! List<dynamic>) {
      throw const BackendApiException(
        code: 'INVALID_RESPONSE',
        message: 'Phản hồi Backend không đúng định dạng danh sách.',
      );
    }
    return data;
  }

  Future<dynamic> _requestData(
    String method,
    String path, {
    Map<String, dynamic>? body,
    bool auth = true,
  }) async {
    final payload = await sendSimulatorJson(
      method: method,
      url: '$baseUrl$path',
      bearerToken: auth ? _accessToken : null,
      body: body,
    );
    if (payload['success'] != true) {
      final err = payload['error'] as Map<String, dynamic>?;
      throw BackendApiException(
        code: (err?['code'] as String?) ?? 'BACKEND_ERROR',
        message: (err?['message'] as String?) ??
            (payload['message'] as String?) ??
            'Yêu cầu tới Backend thất bại.',
      );
    }
    return payload['data'];
  }
}
