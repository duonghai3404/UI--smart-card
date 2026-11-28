import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:smart_student_card/demo_repository.dart';
import 'package:smart_student_card/main.dart';

class FixtureRepository extends DemoRepository {
  const FixtureRepository(this.data);
  final DemoStudentData data;
  @override
  Future<DemoStudentData?> load() async => data;
}

void main() {
  test('mock mode is off without an explicit dart-define', () {
    expect(mockModeEnabled, isFalse);
  });

  testWidgets('demo student uses shared fixture across home, wallet and card', (
    tester,
  ) async {
    final fixture = DemoRepository.parse(
      File('assets/mock-data.json').readAsStringSync(),
    );
    await tester.pumpWidget(StudentApp(repository: FixtureRepository(fixture)));
    await tester.pumpAndSettle();
    expect(find.text(fixture.student.name), findsWidgets);
    expect(find.text(demoMoney(fixture.wallet.balance)), findsOneWidget);

    await tester.tap(find.text('Ví'));
    await tester.pumpAndSettle();
    expect(find.text(demoMoney(fixture.wallet.balance)), findsOneWidget);
    expect(find.text(fixture.transactions.first.description), findsWidgets);
    await tester.ensureVisible(
      find.text(fixture.transactions.first.description).first,
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text(fixture.transactions.first.description).first);
    await tester.pumpAndSettle();
    expect(find.text('Chi tiết giao dịch demo'), findsOneWidget);
    await tester.tap(find.text('Đóng'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Thẻ'));
    await tester.pumpAndSettle();
    expect(find.text(fixture.currentCard!.number), findsWidgets);
  });
}
