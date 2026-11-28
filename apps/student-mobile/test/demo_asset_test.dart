import 'package:flutter_test/flutter_test.dart';
import 'package:smart_student_card/demo_repository.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('mock mode loads the shared demo student asset', () async {
    expect(mockModeEnabled, isTrue);
    final data = await const DemoRepository().load();
    expect(data, isNotNull);
    expect(data!.student.code, 'SV20260001');
    expect(data.currentCard?.status, 'ACTIVE');
    expect(data.transactions.length, 5);
    expect(
      BigInt.parse(data.wallet.balance),
      greaterThanOrEqualTo(BigInt.zero),
    );
  }, skip: !mockModeEnabled);
}
