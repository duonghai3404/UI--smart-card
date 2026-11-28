import 'package:material_ui/material_ui.dart';

import 'demo_repository.dart';

class DemoPaymentFlow extends StatefulWidget {
  const DemoPaymentFlow({super.key, required this.data});
  final DemoStudentData data;

  @override
  State<DemoPaymentFlow> createState() => _DemoPaymentFlowState();
}

class _DemoPaymentFlowState extends State<DemoPaymentFlow> {
  final amount = TextEditingController();
  final description = TextEditingController(text: 'Căng tin demo');
  int step = 0;
  String error = '';

  @override
  void dispose() {
    amount.dispose();
    description.dispose();
    super.dispose();
  }

  void next() {
    final value = BigInt.tryParse(amount.text.trim());
    if (value == null || value <= BigInt.zero) {
      setState(() => error = 'Nhập số tiền VND nguyên dương.');
      return;
    }
    if (value > BigInt.parse(widget.data.wallet.balance)) {
      setState(() => error = 'Số dư demo không đủ.');
      return;
    }
    if (description.text.trim().isEmpty) {
      setState(() => error = 'Nhập nội dung thanh toán demo.');
      return;
    }
    setState(() {
      step = 1;
      error = '';
    });
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Thanh toán demo')),
    body: SafeArea(
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 520),
          child: ListView(
            padding: const EdgeInsets.all(20),
            children: [
              Container(
                padding: const EdgeInsets.all(15),
                decoration: BoxDecoration(
                  color: const Color(0xFFEFF6FF),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Text(
                  'MÔ PHỎNG GIAO DIỆN · Không nhập PIN, không ký bằng thẻ, không gửi Backend và không trừ tiền.',
                  style: TextStyle(
                    color: Color(0xFF1E40AF),
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              const SizedBox(height: 20),
              Text(
                [
                  'Yêu cầu thanh toán',
                  'Xác nhận yêu cầu',
                  'Bước bảo mật',
                  'Kết quả mô phỏng',
                ][step],
                style: const TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 18),
              if (step == 0) ...[
                Text('Số dư ví demo: ${demoMoney(widget.data.wallet.balance)}'),
                const SizedBox(height: 14),
                TextField(
                  controller: amount,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Số tiền VND',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: description,
                  maxLength: 80,
                  decoration: const InputDecoration(
                    labelText: 'Nội dung',
                    border: OutlineInputBorder(),
                  ),
                ),
                if (error.isNotEmpty)
                  Text(error, style: const TextStyle(color: Color(0xFFDC2626))),
                const SizedBox(height: 12),
                FilledButton(onPressed: next, child: const Text('Tiếp tục')),
              ] else if (step == 1) ...[
                Text('Số tiền: ${demoMoney(amount.text.trim())}'),
                Text('Nội dung: ${description.text.trim()}'),
                Text(
                  'Thẻ: ${widget.data.currentCard?.number ?? 'Chưa có'} · ${widget.data.currentCard?.status ?? 'Không khả dụng'}',
                ),
                const SizedBox(height: 18),
                const Text(
                  'Xác nhận này chỉ chuyển sang màn hình minh họa bảo mật. Không tạo giao dịch.',
                ),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: () => setState(() => step = 2),
                  child: const Text('Xem bước bảo mật demo'),
                ),
              ] else if (step == 2) ...[
                const Icon(
                  Icons.shield_outlined,
                  size: 52,
                  color: Color(0xFF2563EB),
                ),
                const SizedBox(height: 12),
                const Text(
                  'Xác minh PIN, chữ ký P-256 và ủy quyền Backend chưa được kết nối. Ứng dụng không thu thập PIN trong chế độ demo.',
                ),
                const SizedBox(height: 18),
                FilledButton(
                  onPressed: () => setState(() => step = 3),
                  child: const Text('Xem kết quả mô phỏng'),
                ),
              ] else ...[
                const Icon(
                  Icons.info_outline,
                  size: 52,
                  color: Color(0xFFD97706),
                ),
                const SizedBox(height: 12),
                const Text(
                  'Chưa thanh toán: không có xác thực thẻ hoặc ghi sổ.',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 8),
                Text(
                  'Yêu cầu minh họa: ${demoMoney(amount.text.trim())} · ${description.text.trim()}',
                ),
                const Text('Số dư và lịch sử giao dịch không thay đổi.'),
                const SizedBox(height: 18),
                FilledButton(
                  onPressed: () => Navigator.of(context).pop(),
                  child: const Text('Về ví'),
                ),
              ],
            ],
          ),
        ),
      ),
    ),
  );
}
