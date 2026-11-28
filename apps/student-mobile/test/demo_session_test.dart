import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:smart_student_card/demo_repository.dart';
import 'package:smart_student_card/main.dart';

class LocalDemoRepository extends DemoRepository {
  const LocalDemoRepository(this.data);
  final DemoStudentData data;
  @override
  Future<DemoStudentData?> load() async => data;
}

void main() {
  testWidgets(
    'demo session exits and re-enters without pretending to authenticate',
    (tester) async {
      final data = DemoRepository.parse(
        File('assets/mock-data.json').readAsStringSync(),
      );
      await tester.pumpWidget(
        StudentApp(repository: LocalDemoRepository(data)),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Hồ sơ'));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Thoát phiên xem demo'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Thoát phiên xem demo'));
      await tester.pumpAndSettle();
      expect(find.text('Vào giao diện demo'), findsOneWidget);
      expect(find.textContaining('không phải đăng nhập thật'), findsOneWidget);
      await tester.tap(find.text('Vào giao diện demo'));
      await tester.pumpAndSettle();
      expect(find.text(data.student.name), findsWidgets);
    },
    skip: !mockModeEnabled,
  );
}
