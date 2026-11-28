import 'package:flutter_test/flutter_test.dart';
import 'package:smart_student_card/demo_repository.dart';

const endpoint = String.fromEnvironment('DEMO_API_URL');
const expectedName = String.fromEnvironment('EXPECTED_DEMO_NAME');
const expectedMajor = String.fromEnvironment('EXPECTED_DEMO_MAJOR');

void main() {
  test(
    'student repository reads only current demo student from Admin data source',
    () async {
      final data = await const DemoRepository().load();
      expect(data, isNotNull);
      expect(data!.student.code, 'SV20260001');
      if (expectedName.isNotEmpty) expect(data.student.name, expectedName);
      if (expectedMajor.isNotEmpty) expect(data.student.major, expectedMajor);
      expect(data.wallet.balance, '545000');
      expect(data.currentCard, isNotNull);
    },
    skip: endpoint.isEmpty || !mockModeEnabled
        ? 'Requires demo API and MOCK_MODE=true'
        : null,
  );
}
