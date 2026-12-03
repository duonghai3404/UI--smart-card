import 'dart:convert';

import 'package:flutter/material.dart';

import 'demo_repository.dart';
import 'simulator_service.dart';
import 'student_profile_tlv.dart';

class DemoPaymentFlow extends StatefulWidget {
  const DemoPaymentFlow({super.key, required this.data});
  final DemoStudentData data;

  @override
  State<DemoPaymentFlow> createState() => _DemoPaymentFlowState();
}

class _DemoPaymentFlowState extends State<DemoPaymentFlow> {
  final amount = TextEditingController();
  final description = TextEditingController(text: 'Căng tin demo');
  final appletAidController = TextEditingController(
    text: SimulatorService.defaultAppletAid,
  );
  final pinController = TextEditingController(text: '1234');
  final _simulator = SimulatorService();
  int step = 0;
  String error = '';
  String pinError = '';
  String? _sessionId;
  String? _provisionedAid;
  bool _initialized = false;
  bool _verifying = false;
  String? _lastStatusWord;
  StudentCardProfile? _cardTlvProfile;
  String _tlvStatus = '';

  @override
  void dispose() {
    amount.dispose();
    description.dispose();
    appletAidController.dispose();
    pinController.dispose();
    super.dispose();
  }

  String _buildVerifyPinApdu(String pin) {
    final pinBytes = utf8.encode(pin);
    final pinHex = pinBytes
        .map((b) => b.toRadixString(16).padLeft(2, '0').toUpperCase())
        .join();
    final pinLenHex = pinBytes.length
        .toRadixString(16)
        .padLeft(2, '0')
        .toUpperCase();
    final lcHex = (pinBytes.length + 1)
        .toRadixString(16)
        .padLeft(2, '0')
        .toUpperCase();
    return '80200000$lcHex$pinLenHex$pinHex';
  }

  Future<void> _verifyPinWithSimulator() async {
    final aidError = SimulatorService.validateJavaCardAid(
      appletAidController.text,
    );
    if (aidError != null) {
      setState(() => pinError = aidError);
      return;
    }
    final normalizedAid = SimulatorService.normalizeAid(
      appletAidController.text,
    );

    final pin = pinController.text.trim();
    if (pin.length < 4) {
      setState(() => pinError = 'Nhập mã PIN tối thiểu 4 ký tự.');
      return;
    }

    setState(() {
      _verifying = true;
      pinError = '';
    });

    try {
      if (_sessionId == null || _provisionedAid != normalizedAid) {
        final res = await _simulator.provisionAndSelect(
          cardId: widget.data.currentCard?.id,
          appletAid: normalizedAid,
        );
        _sessionId = res.session.sessionId;
        _provisionedAid = normalizedAid;
        _initialized = false;
      }
      if (!_initialized) {
        await _simulator.transmitApdu(
          _sessionId!,
          '801000001C010102030405060708090A0B0C0D0E0F100553563030310431323334',
        );
        _initialized = true;
      }

      final apduResult = await _simulator.transmitApdu(
        _sessionId!,
        _buildVerifyPinApdu(pin),
      );

      if (!mounted) return;
      _lastStatusWord = apduResult.statusWord;

      if (apduResult.isSuccess) {
        setState(() {
          _verifying = false;
          step = 3;
        });
      } else if (apduResult.statusWord.startsWith('63C')) {
        final remaining = apduResult.statusWord.substring(3);
        setState(() {
          _verifying = false;
          pinError = 'Sai PIN (SW=${apduResult.statusWord}), còn $remaining lần thử.';
        });
      } else if (apduResult.statusWord == '6983') {
        setState(() {
          _verifying = false;
          pinError = 'Thẻ đã bị khóa PIN (SW=6983).';
        });
      } else {
        setState(() {
          _verifying = false;
          pinError = 'Thẻ trả về mã SW=${apduResult.statusWord}.';
        });
      }
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _verifying = false;
        pinError = 'Không kết nối được Simulator: $e';
      });
    }
  }

  Future<void> _syncTlvProfileWithSimulator() async {
    if (_sessionId == null) return;
    setState(() => _tlvStatus = 'Đang ghi & đọc hồ sơ TLV...');
    try {
      final student = widget.data.student;
      final writeRes = await _simulator.setStudentProfile(
        _sessionId!,
        StudentCardProfile(
          studentCode: student.code,
          fullName: student.name,
          email: student.email,
          faculty: student.faculty,
          major: student.major,
          className: student.className,
        ),
      );
      if (!writeRes.isSuccess) {
        if (!mounted) return;
        setState(() => _tlvStatus = 'SET_PROFILE lỗi SW=${writeRes.statusWord}');
        return;
      }
      final readRes = await _simulator.getStudentProfile(_sessionId!);
      if (!mounted) return;
      setState(() {
        _cardTlvProfile = readRes.profile;
        _tlvStatus = readRes.apduResult.isSuccess
            ? 'Đã ghi & tách bóc TLV thành công (SW=9000)'
            : 'GET_PROFILE lỗi SW=${readRes.apduResult.statusWord}';
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _tlvStatus = 'Lỗi TLV: $e');
    }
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
                  'Nhập Applet AID (chuẩn Java Card 5–16 bytes HEX) và mã PIN thẻ ảo (PIN mặc định: 1234) để gửi tới smart-card-simulator.',
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: appletAidController,
                  enabled: !_verifying,
                  maxLength: 32,
                  decoration: const InputDecoration(
                    labelText: 'Applet AID (HEX, ví dụ A00000000101)',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: pinController,
                  obscureText: true,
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
                  onPressed: _verifying ? null : _verifyPinWithSimulator,
                  child: Text(
                    _verifying
                        ? 'Đang xác thực qua Simulator...'
                        : 'Xác thực PIN qua Simulator',
                  ),
                ),
                const SizedBox(height: 8),
                TextButton(
                  onPressed: _verifying ? null : () => setState(() => step = 3),
                  child: const Text('Bỏ qua (xem kết quả mô phỏng)'),
                ),
              ] else ...[
                Icon(
                  _lastStatusWord == '9000'
                      ? Icons.check_circle_outline
                      : Icons.info_outline,
                  size: 52,
                  color: _lastStatusWord == '9000'
                      ? const Color(0xFF16A34A)
                      : const Color(0xFFD97706),
                ),
                const SizedBox(height: 12),
                Text(
                  _lastStatusWord == '9000'
                      ? 'Xác thực PIN thẻ ảo thành công (SW=9000)!'
                      : 'Chưa thanh toán: không có xác thực thẻ hoặc ghi sổ.',
                  style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 8),
                Text(
                  'Yêu cầu minh họa: ${demoMoney(amount.text.trim())} · ${description.text.trim()}',
                ),
                if (_sessionId != null)
                  Text('Simulator Session: $_sessionId · SW=$_lastStatusWord'),
                const Text('Số dư ví demo chưa trừ vì chưa nối Backend NestJS.'),
                if (_lastStatusWord == '9000' && _sessionId != null) ...[
                  const SizedBox(height: 12),
                  OutlinedButton(
                    onPressed: _syncTlvProfileWithSimulator,
                    child: const Text('Ghi & Đọc Profile TLV từ thẻ'),
                  ),
                  if (_tlvStatus.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 6),
                      child: Text(_tlvStatus),
                    ),
                  if (_cardTlvProfile != null)
                    Text(
                      'TLV đã giải mã: ${_cardTlvProfile!.studentCode ?? ''} · '
                      '${_cardTlvProfile!.fullName ?? ''} · '
                      '${_cardTlvProfile!.major ?? ''}',
                    ),
                ],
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
