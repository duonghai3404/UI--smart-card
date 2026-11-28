import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

const mockModeRequested = bool.fromEnvironment(
  'MOCK_MODE',
  defaultValue: false,
);
bool get mockModeEnabled => mockModeRequested && !kReleaseMode;

class DemoStudent {
  const DemoStudent({
    required this.id,
    required this.code,
    required this.name,
    required this.email,
    required this.faculty,
    required this.major,
    required this.className,
    required this.status,
  });
  final String id, code, name, email, faculty, major, className, status;
  factory DemoStudent.fromJson(Map<String, dynamic> json) => DemoStudent(
    id: json['id'] as String,
    code: json['studentCode'] as String,
    name: json['fullName'] as String,
    email: json['email'] as String,
    faculty: json['faculty'] as String,
    major: json['major'] as String,
    className: json['className'] as String,
    status: json['status'] as String,
  );
}

class DemoCard {
  const DemoCard({
    required this.id,
    required this.number,
    required this.status,
    required this.issuedAt,
    required this.isCurrent,
  });
  final String id, number, status, issuedAt;
  final bool isCurrent;
  factory DemoCard.fromJson(Map<String, dynamic> json) => DemoCard(
    id: json['id'] as String,
    number: json['cardNumber'] as String,
    status: json['status'] as String,
    issuedAt: json['issuedAt'] as String,
    isCurrent: json['isCurrent'] as bool,
  );
}

class DemoWallet {
  const DemoWallet({
    required this.id,
    required this.balance,
    required this.status,
  });
  final String id, balance, status;
  factory DemoWallet.fromJson(Map<String, dynamic> json) => DemoWallet(
    id: json['id'] as String,
    balance: json['balance'] as String,
    status: json['status'] as String,
  );
}

class DemoTransaction {
  const DemoTransaction({
    required this.id,
    required this.type,
    required this.amount,
    required this.description,
    required this.status,
    required this.createdAt,
  });
  final String id, type, amount, description, status, createdAt;
  factory DemoTransaction.fromJson(Map<String, dynamic> json) =>
      DemoTransaction(
        id: json['id'] as String,
        type: json['type'] as String,
        amount: json['amount'] as String,
        description: json['description'] as String,
        status: json['status'] as String,
        createdAt: json['createdAt'] as String,
      );
}

class DemoStudentData {
  const DemoStudentData({
    required this.student,
    required this.wallet,
    required this.cards,
    required this.transactions,
  });
  final DemoStudent student;
  final DemoWallet wallet;
  final List<DemoCard> cards;
  final List<DemoTransaction> transactions;
  DemoCard? get currentCard {
    for (final card in cards) {
      if (card.isCurrent) return card;
    }
    return null;
  }
}

class DemoRepository {
  const DemoRepository({
    this.endpoint = const String.fromEnvironment('DEMO_API_URL'),
  });
  final String endpoint;

  Future<DemoStudentData?> load() async {
    if (!mockModeEnabled) return null;
    final json = endpoint.isEmpty
        ? await rootBundle.loadString('assets/mock-data.json')
        : await NetworkAssetBundle(Uri.parse(endpoint))
              .loadString('', cache: false);
    return parse(json);
  }

  @visibleForTesting
  static DemoStudentData parse(String source) {
    final root = jsonDecode(source) as Map<String, dynamic>;
    final meta = root['meta'] as Map<String, dynamic>;
    final demoId = meta['demoStudentId'] as String;
    final students = (root['students'] as List<dynamic>)
        .cast<Map<String, dynamic>>();
    final wallets = (root['wallets'] as List<dynamic>)
        .cast<Map<String, dynamic>>();
    final cards = (root['cards'] as List<dynamic>).cast<Map<String, dynamic>>();
    final transactions = (root['transactions'] as List<dynamic>)
        .cast<Map<String, dynamic>>();
    final student = students.singleWhere((item) => item['id'] == demoId);
    final wallet = wallets.singleWhere((item) => item['studentId'] == demoId);
    final studentCards = cards
        .where((item) => item['studentId'] == demoId)
        .map(DemoCard.fromJson)
        .toList();
    final studentTransactions = transactions
        .where((item) => item['studentId'] == demoId)
        .map(DemoTransaction.fromJson)
        .toList();
    return DemoStudentData(
      student: DemoStudent.fromJson(student),
      wallet: DemoWallet.fromJson(wallet),
      cards: studentCards,
      transactions: studentTransactions,
    );
  }
}

String demoMoney(String value) {
  final digits = BigInt.parse(value).toString();
  final chars = digits.split('');
  final result = StringBuffer();
  for (var i = 0; i < chars.length; i++) {
    if (i > 0 && (chars.length - i) % 3 == 0) result.write('.');
    result.write(chars[i]);
  }
  return '$result ₫';
}

String demoDate(String iso) {
  final value = DateTime.parse(iso).toUtc();
  return '${value.day.toString().padLeft(2, '0')}/${value.month.toString().padLeft(2, '0')}/${value.year}';
}
