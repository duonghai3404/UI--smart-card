import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:smart_student_card/demo_payment_flow.dart';
import 'package:smart_student_card/demo_repository.dart';

void main() {
  testWidgets(
    'demo payment validates amount and never reports a posted payment',
    (tester) async {
      final data = DemoRepository.parse(
        File('assets/mock-data.json').readAsStringSync(),
      );
      await tester.pumpWidget(MaterialApp(home: DemoPaymentFlow(data: data)));
      await tester.enterText(find.byType(TextField).first, '999999999');
      await tester.tap(find.text('Tiếp tục'));
      await tester.pumpAndSettle();
      expect(find.text('Số dư demo không đủ.'), findsOneWidget);
      await tester.enterText(find.byType(TextField).first, '10000');
      await tester.tap(find.text('Tiếp tục'));
      await tester.pumpAndSettle();
      expect(find.text('Xác nhận yêu cầu'), findsOneWidget);
      await tester.tap(find.text('Xem bước bảo mật demo'));
      await tester.pumpAndSettle();
      expect(find.textContaining('không thu thập PIN'), findsOneWidget);
      await tester.tap(find.text('Xem kết quả mô phỏng'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Chưa thanh toán'), findsOneWidget);
      expect(data.wallet.balance, '545000');
    },
  );
}
