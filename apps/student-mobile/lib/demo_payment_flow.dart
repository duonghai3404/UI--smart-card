import 'package:flutter/material.dart';

import 'backend_api_service.dart';
import 'demo_repository.dart';

class DemoPaymentFlow extends StatefulWidget {
  const DemoPaymentFlow({
    super.key,
    required this.data,
    required this.api,
  });

  final DemoStudentData data;
  final BackendApiService api;

  @override
  State<DemoPaymentFlow> createState() => _DemoPaymentFlowState();
}

class _DemoPaymentFlowState extends State<DemoPaymentFlow> {
  final pinController = TextEditingController();
  List<BackendMenuItem> _menuItems = [];
  BackendMenuItem? _selectedItem;
  int _quantity = 1;
  bool _loadingMenu = true;
  bool _submitting = false;
  int step = 0;
  String error = '';
  String pinError = '';
  PaymentConfirmationResult? _receipt;

  @override
  void initState() {
    super.initState();
    _loadMenu();
  }

  @override
  void dispose() {
    pinController.dispose();
    super.dispose();
  }

  Future<void> _loadMenu() async {
    try {
      final items = await widget.api.listMenuItems();
      if (!mounted) return;
      setState(() {
        _menuItems = items;
        _selectedItem = items.isNotEmpty ? items.first : null;
        _loadingMenu = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loadingMenu = false;
        error = 'Không tải được thực đơn từ Backend: $e';
      });
    }
  }

  int get _totalAmount => (_selectedItem?.price ?? 0) * _quantity;

  void _goToConfirm() {
    if (_selectedItem == null) {
      setState(() => error = 'Vui lòng chọn món ăn.');
      return;
    }
    if (widget.data.currentCard == null) {
      setState(() => error = 'Bạn chưa có thẻ thông minh đang hoạt động.');
      return;
    }
    if (BigInt.from(_totalAmount) > BigInt.parse(widget.data.wallet.balance)) {
      setState(() => error = 'Số dư ví không đủ để thanh toán.');
      return;
    }
    setState(() {
      error = '';
      step = 1;
    });
  }

  Future<void> _confirmPaymentWithBackend() async {
    final card = widget.data.currentCard;
    final item = _selectedItem;
    if (card == null || item == null) return;

    final pin = pinController.text.trim();
    if (pin.length < 4 || pin.length > 8) {
      setState(() => pinError = 'Mã PIN phải dài từ 4 đến 8 ký tự.');
      return;
    }

    setState(() {
      _submitting = true;
      pinError = '';
    });

    try {
      final result = await widget.api.payForMenuItem(
        menuItemId: item.id,
        quantity: _quantity,
        cardId: card.id,
        pin: pin,
      );
      if (!mounted) return;
      setState(() {
        _receipt = result;
        _submitting = false;
        step = 3;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _submitting = false;
        pinError = 'Thanh toán thất bại: $e';
      });
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Thanh toán căn tin')),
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
                  'KẾT NỐI THẬT · Đơn hàng, challenge 116B, ký ECDSA P-256 trên thẻ ảo và trừ tiền ví đều đi qua smart-card-BE.',
                  style: TextStyle(
                    color: Color(0xFF1E40AF),
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              const SizedBox(height: 20),
              Text(
                [
                  'Chọn món ăn',
                  'Xác nhận đơn hàng',
                  'Xác thực PIN & Ký thẻ',
                  'Kết quả thanh toán',
                ][step],
                style: const TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 18),
              if (step == 0) ...[
                Text('Số dư ví: ${demoMoney(widget.data.wallet.balance)}'),
                const SizedBox(height: 14),
                if (_loadingMenu)
                  const Center(child: CircularProgressIndicator())
                else if (_menuItems.isEmpty)
                  const Text('Chưa có món ăn nào trên hệ thống.')
                else ...[
                  DropdownButtonFormField<int>(
                    initialValue: _selectedItem?.id,
                    decoration: const InputDecoration(
                      labelText: 'Món ăn căn tin',
                      border: OutlineInputBorder(),
                    ),
                    items: _menuItems
                        .map(
                          (item) => DropdownMenuItem<int>(
                            value: item.id,
                            child: Text(
                              '${item.name} · ${demoMoney('${item.price}')}',
                            ),
                          ),
                        )
                        .toList(),
                    onChanged: (id) {
                      setState(() {
                        _selectedItem = _menuItems.firstWhere((e) => e.id == id);
                      });
                    },
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      const Text('Số lượng:'),
                      const SizedBox(width: 12),
                      IconButton(
                        onPressed: _quantity > 1
                            ? () => setState(() => _quantity -= 1)
                            : null,
                        icon: const Icon(Icons.remove_circle_outline),
                      ),
                      Text(
                        '$_quantity',
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      IconButton(
                        onPressed: () => setState(() => _quantity += 1),
                        icon: const Icon(Icons.add_circle_outline),
                      ),
                      const Spacer(),
                      Text(
                        'Tổng: ${demoMoney('$_totalAmount')}',
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ],
                  ),
                ],
                if (error.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 10),
                    child: Text(
                      error,
                      style: const TextStyle(color: Color(0xFFDC2626)),
                    ),
                  ),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: _loadingMenu ? null : _goToConfirm,
                  child: const Text('Tiếp tục'),
                ),
              ] else if (step == 1) ...[
                Text('Món: ${_selectedItem?.name ?? ''} × $_quantity'),
                Text('Tổng tiền: ${demoMoney('$_totalAmount')}'),
                Text(
                  'Thẻ: ${widget.data.currentCard?.number ?? 'Chưa có'} · ${widget.data.currentCard?.status ?? ''}',
                ),
                const SizedBox(height: 18),
                FilledButton(
                  onPressed: () => setState(() => step = 2),
                  child: const Text('Nhập mã PIN để ký thanh toán'),
                ),
              ] else if (step == 2) ...[
                const Icon(
                  Icons.shield_outlined,
                  size: 52,
                  color: Color(0xFF2563EB),
                ),
                const SizedBox(height: 12),
                const Text(
                  'Nhập mã PIN thẻ (4–8 ký tự). smart-card-BE sẽ xác thực PIN, gửi challenge 116B cho thẻ ký ECDSA P-256 và trừ tiền ví.',
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: pinController,
                  obscureText: true,
                  enabled: !_submitting,
                  keyboardType: TextInputType.number,
                  maxLength: 8,
                  decoration: const InputDecoration(
                    labelText: 'Mã PIN thẻ',
                    border: OutlineInputBorder(),
                  ),
                ),
                if (pinError.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Text(
                      pinError,
                      style: const TextStyle(color: Color(0xFFDC2626)),
                    ),
                  ),
                FilledButton(
                  onPressed: _submitting ? null : _confirmPaymentWithBackend,
                  child: Text(
                    _submitting
                        ? 'Đang ký thẻ & thanh toán...'
                        : 'Xác nhận thanh toán',
                  ),
                ),
              ] else ...[
                const Icon(
                  Icons.check_circle_outline,
                  size: 52,
                  color: Color(0xFF16A34A),
                ),
                const SizedBox(height: 12),
                const Text(
                  'Thanh toán thành công!',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 8),
                if (_receipt != null) ...[
                  Text('Mã đơn: ${_receipt!.orderCode}'),
                  Text('Mã giao dịch: ${_receipt!.txCode}'),
                  Text('Số tiền: ${demoMoney('${_receipt!.amount}')}'),
                  Text('Số dư sau GD: ${demoMoney('${_receipt!.balanceAfter}')}'),
                  Text(
                    'Counter thẻ: ${_receipt!.cardCounter} · ${_receipt!.verifyStatus}',
                  ),
                ],
                const SizedBox(height: 18),
                FilledButton(
                  onPressed: () => Navigator.of(context).pop(true),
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
