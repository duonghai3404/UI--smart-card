import 'package:flutter/material.dart';

import 'backend_api_service.dart';
import 'demo_payment_flow.dart';
import 'demo_repository.dart';

void main() => runApp(const StudentApp());

const navy = Color(0xFF0F172A);
const blue = Color(0xFF2563EB);
const pageBackground = Color(0xFFF8FAFC);

class StudentApp extends StatelessWidget {
  const StudentApp({super.key, this.api});
  final BackendApiService? api;

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Smart Student Card',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      colorScheme: ColorScheme.fromSeed(seedColor: blue),
      scaffoldBackgroundColor: pageBackground,
      useMaterial3: true,
    ),
    home: StudentShell(api: api ?? BackendApiService()),
  );
}

class StudentShell extends StatefulWidget {
  const StudentShell({super.key, required this.api});
  final BackendApiService api;

  @override
  State<StudentShell> createState() => _StudentShellState();
}

class _StudentShellState extends State<StudentShell> {
  int selected = 0;
  Future<DemoStudentData>? _dataFuture;
  Map<String, dynamic>? _unlockedProfile;

  void _refresh() {
    if (!widget.api.isSignedIn) return;
    final next = widget.api.loadStudentDashboard(
      unlockedProfile: _unlockedProfile,
    );
    setState(() {
      _dataFuture = next;
    });
  }

  Future<void> _openPayment(DemoStudentData? data) async {
    if (data == null) return;
    final paid = await Navigator.of(context).push<bool>(
      MaterialPageRoute<bool>(
        builder: (_) => DemoPaymentFlow(data: data, api: widget.api),
      ),
    );
    if (paid == true) {
      _refresh();
    }
  }

  Future<void> _unlockProfileWithPin(DemoStudentData data) async {
    final card = data.currentCard;
    if (card == null) return;
    final pinCtrl = TextEditingController();
    final pin = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Xác thực PIN thẻ'),
        content: TextField(
          controller: pinCtrl,
          obscureText: true,
          keyboardType: TextInputType.number,
          maxLength: 8,
          decoration: const InputDecoration(
            labelText: 'Mã PIN (4–8 ký tự)',
            border: OutlineInputBorder(),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Hủy'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(pinCtrl.text.trim()),
            child: const Text('Xác thực'),
          ),
        ],
      ),
    );
    pinCtrl.dispose();
    if (pin == null || pin.length < 4 || !mounted) return;

    try {
      await widget.api.verifyCardPin(card.id, pin);
      final profile = await widget.api.getStudentProfile(
        data.student.id,
        cardId: card.id,
      );
      if (!mounted) return;
      _unlockedProfile = profile;
      _refresh();
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Đã giải mã hồ sơ sinh viên từ Backend.')),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Lỗi xác thực PIN: $e')),
      );
    }
  }

  Future<void> _changePinDialog(DemoStudentData data) async {
    final card = data.currentCard;
    if (card == null) return;
    final oldCtrl = TextEditingController();
    final newCtrl = TextEditingController();
    final pins = await showDialog<(String, String)>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Đổi mã PIN thẻ'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: oldCtrl,
              obscureText: true,
              keyboardType: TextInputType.number,
              maxLength: 8,
              decoration: const InputDecoration(
                labelText: 'Mã PIN hiện tại',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: newCtrl,
              obscureText: true,
              keyboardType: TextInputType.number,
              maxLength: 8,
              decoration: const InputDecoration(
                labelText: 'Mã PIN mới (4–8 ký tự)',
                border: OutlineInputBorder(),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Hủy'),
          ),
          FilledButton(
            onPressed: () =>
                Navigator.of(ctx).pop((oldCtrl.text.trim(), newCtrl.text.trim())),
            child: const Text('Đổi PIN'),
          ),
        ],
      ),
    );
    oldCtrl.dispose();
    newCtrl.dispose();
    if (pins == null || !mounted) return;

    try {
      await widget.api.changeCardPin(card.id, pins.$1, pins.$2);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Đổi mã PIN thẻ thành công!')),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Đổi PIN thất bại: $e')),
      );
    }
  }

  Future<void> _scanCard(DemoStudentData data) async {
    final card = data.currentCard;
    if (card == null) return;
    try {
      final res = await widget.api.scanCard(card.id);
      if (!mounted) return;
      final status = res['cardStatus'] as Map<String, dynamic>?;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Quét thẻ OK · PIN validated: ${status?['pinValidated'] == true ? 'Có' : 'Chưa'} · còn ${status?['attemptsRemaining'] ?? 0} lần thử',
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Quét thẻ thất bại: $e')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    const titles = ['Trang chủ', 'Thẻ của tôi', 'Ví của tôi', 'Hồ sơ'];
    if (!widget.api.isSignedIn) {
      return StudentLoginView(
        api: widget.api,
        onLoggedIn: () {
          _unlockedProfile = null;
          _refresh();
        },
      );
    }
    return FutureBuilder<DemoStudentData>(
      future: _dataFuture,
      builder: (context, snapshot) => Scaffold(
        appBar: AppBar(
          backgroundColor: pageBackground,
          actions: [
            IconButton(
              onPressed: _refresh,
              tooltip: 'Tải lại dữ liệu từ Backend',
              icon: const Icon(Icons.refresh),
            ),
          ],
          title: Row(
            children: [
              Container(
                height: 32,
                width: 32,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: blue,
                  borderRadius: BorderRadius.circular(9),
                ),
                child: const Text(
                  'S',
                  style: TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              const Text(
                'Smart Student Card',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
              ),
            ],
          ),
        ),
        body: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 500),
              child: ListView(
                padding: const EdgeInsets.fromLTRB(20, 15, 20, 30),
                children: [
                  PreviewNotice(demo: snapshot.hasData),
                  const SizedBox(height: 24),
                  Text(
                    titles[selected],
                    style: const TextStyle(
                      fontSize: 28,
                      color: navy,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    snapshot.hasError
                        ? 'Lỗi kết nối Backend: ${snapshot.error}'
                        : snapshot.connectionState != ConnectionState.done
                        ? 'Đang tải dữ liệu từ smart-card-BE…'
                        : snapshot.hasData
                        ? 'Tài khoản ${snapshot.data!.student.code} · ${widget.api.baseUrl}'
                        : 'Chưa có dữ liệu.',
                    style: const TextStyle(
                      color: Color(0xFF75849A),
                      fontSize: 13,
                    ),
                  ),
                  const SizedBox(height: 24),
                  switch (selected) {
                    0 => HomeView(
                      data: snapshot.data,
                      onNavigate: (index) => setState(() => selected = index),
                      onPayment: () => _openPayment(snapshot.data),
                    ),
                    1 => CardView(
                      data: snapshot.data,
                      onScan: snapshot.data == null
                          ? null
                          : () => _scanCard(snapshot.data!),
                      onChangePin: snapshot.data == null
                          ? null
                          : () => _changePinDialog(snapshot.data!),
                    ),
                    2 => WalletView(
                      data: snapshot.data,
                      onPayment: () => _openPayment(snapshot.data),
                    ),
                    _ => ProfileView(
                      data: snapshot.data,
                      onUnlockProfile: snapshot.data == null
                          ? null
                          : () => _unlockProfileWithPin(snapshot.data!),
                      onLogout: () {
                        widget.api.logout();
                        setState(() {
                          _dataFuture = null;
                          _unlockedProfile = null;
                          selected = 0;
                        });
                      },
                    ),
                  },
                ],
              ),
            ),
          ),
        ),
        bottomNavigationBar: NavigationBar(
          selectedIndex: selected,
          onDestinationSelected: (index) => setState(() => selected = index),
          destinations: const [
            NavigationDestination(
              icon: Icon(Icons.home_outlined),
              selectedIcon: Icon(Icons.home),
              label: 'Trang chủ',
            ),
            NavigationDestination(
              icon: Icon(Icons.credit_card_outlined),
              selectedIcon: Icon(Icons.credit_card),
              label: 'Thẻ',
            ),
            NavigationDestination(
              icon: Icon(Icons.account_balance_wallet_outlined),
              selectedIcon: Icon(Icons.account_balance_wallet),
              label: 'Ví',
            ),
            NavigationDestination(
              icon: Icon(Icons.person_outline),
              selectedIcon: Icon(Icons.person),
              label: 'Hồ sơ',
            ),
          ],
        ),
      ),
    );
  }
}

class StudentLoginView extends StatefulWidget {
  const StudentLoginView({
    super.key,
    required this.api,
    required this.onLoggedIn,
  });

  final BackendApiService api;
  final VoidCallback onLoggedIn;

  @override
  State<StudentLoginView> createState() => _StudentLoginViewState();
}

class _StudentLoginViewState extends State<StudentLoginView> {
  final _userCtrl = TextEditingController(text: 'sv001');
  final _passCtrl = TextEditingController(text: '123456');
  bool _submitting = false;
  String _error = '';

  @override
  void dispose() {
    _userCtrl.dispose();
    _passCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_submitting) return;
    setState(() {
      _submitting = true;
      _error = '';
    });
    try {
      await widget.api.login(_userCtrl.text, _passCtrl.text);
      if (!mounted) return;
      widget.onLoggedIn();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _submitting = false;
        _error = 'Đăng nhập thất bại: $e';
      });
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 420),
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const CircleAvatar(
                  radius: 32,
                  backgroundColor: blue,
                  child: Text(
                    'S',
                    style: TextStyle(
                      fontSize: 30,
                      color: Colors.white,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
                const SizedBox(height: 20),
                const Text(
                  'Smart Student Card',
                  style: TextStyle(
                    fontSize: 26,
                    color: navy,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  'Đăng nhập JWT vào ${widget.api.baseUrl}',
                  textAlign: TextAlign.center,
                  style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                ),
                const SizedBox(height: 20),
                TextField(
                  controller: _userCtrl,
                  enabled: !_submitting,
                  decoration: const InputDecoration(
                    labelText: 'Tên đăng nhập (ví dụ: sv001)',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _passCtrl,
                  obscureText: true,
                  enabled: !_submitting,
                  decoration: const InputDecoration(
                    labelText: 'Mật khẩu',
                    border: OutlineInputBorder(),
                  ),
                  onSubmitted: (_) => _submit(),
                ),
                if (_error.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Text(
                    _error,
                    style: const TextStyle(color: Color(0xFFDC2626), fontSize: 12),
                  ),
                ],
                const SizedBox(height: 18),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: _submitting ? null : _submit,
                    child: Text(_submitting ? 'Đang đăng nhập…' : 'Đăng nhập'),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}

class PreviewNotice extends StatelessWidget {
  const PreviewNotice({super.key, required this.demo});
  final bool demo;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(14),
    decoration: BoxDecoration(
      color: const Color(0xFFEAF2FF),
      border: Border.all(color: const Color(0xFFCBDDFB)),
      borderRadius: BorderRadius.circular(12),
    ),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Icon(Icons.info_outline, color: blue, size: 19),
        const SizedBox(width: 10),
        Expanded(
          child: Text(
            demo
                ? 'ĐÃ KẾT NỐI SMART-CARD-BE: Số dư, thẻ, PIN và thanh toán đều đồng bộ thực với MySQL & Simulator qua Backend.'
                : 'Đang chờ dữ liệu từ smart-card-BE.',
            style: const TextStyle(
              fontSize: 12,
              color: Color(0xFF355D99),
              height: 1.4,
            ),
          ),
        ),
      ],
    ),
  );
}

class HomeView extends StatelessWidget {
  const HomeView({
    super.key,
    required this.data,
    required this.onNavigate,
    required this.onPayment,
  });

  final DemoStudentData? data;
  final ValueChanged<int> onNavigate;
  final VoidCallback onPayment;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      const Text(
        'Xin chào,',
        style: TextStyle(fontSize: 16, color: Color(0xFF77869C)),
      ),
      const SizedBox(height: 5),
      Text(
        data?.student.name ?? 'Bạn chưa đăng nhập',
        style: const TextStyle(
          fontSize: 22,
          fontWeight: FontWeight.w700,
          color: navy,
        ),
      ),
      if (data != null)
        Text(
          '${data!.student.code} · ${data!.student.className}',
          style: const TextStyle(fontSize: 12, color: Color(0xFF77869C)),
        ),
      const SizedBox(height: 25),
      StudentCardPreview(data: data),
      const SizedBox(height: 18),
      SurfaceCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const SectionTitle(
              'Số dư ví',
              icon: Icons.account_balance_wallet_outlined,
            ),
            const SizedBox(height: 15),
            Text(
              data == null ? '— VND' : demoMoney(data!.wallet.balance),
              style: const TextStyle(
                fontSize: 29,
                color: navy,
                fontWeight: FontWeight.w800,
              ),
            ),
            Text(
              data == null ? 'Chưa có dữ liệu ví' : 'Số dư từ ledger demo',
              style: const TextStyle(fontSize: 12, color: Color(0xFF8794A7)),
            ),
            const SizedBox(height: 15),
            TextButton.icon(
              onPressed: () => onNavigate(2),
              icon: const Icon(Icons.arrow_forward),
              label: const Text('Xem ví'),
            ),
          ],
        ),
      ),
      const SizedBox(height: 18),
      const SectionTitle('Truy cập nhanh', icon: Icons.bolt_outlined),
      const SizedBox(height: 12),
      Row(
        children: [
          Expanded(
            child: QuickAction(
              icon: Icons.credit_card_outlined,
              label: 'Thẻ của tôi',
              onTap: () => onNavigate(1),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: QuickAction(
              icon: Icons.receipt_long_outlined,
              label: 'Giao dịch',
              onTap: () => onNavigate(2),
            ),
          ),
        ],
      ),
      if (data != null)
        Padding(
          padding: const EdgeInsets.only(top: 12),
          child: OutlinedButton.icon(
            onPressed: onPayment,
            icon: const Icon(Icons.receipt_long),
            label: const Text('Xem quy trình thanh toán demo'),
          ),
        ),
      const SizedBox(height: 22),
      const SectionTitle('Giao dịch gần đây', icon: Icons.history),
      const SizedBox(height: 12),
      if (data == null)
        const EmptyState(
          icon: Icons.receipt_long_outlined,
          title: 'Chưa có giao dịch',
          detail: 'Lịch sử sẽ được hiển thị sau khi bạn đăng nhập.',
        )
      else
        TransactionList(transactions: data!.transactions.take(3).toList()),
    ],
  );
}

class StudentCardPreview extends StatelessWidget {
  const StudentCardPreview({super.key, this.data});
  final DemoStudentData? data;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    height: 198,
    padding: const EdgeInsets.all(22),
    decoration: BoxDecoration(
      gradient: const LinearGradient(
        colors: [Color(0xFF142D5A), Color(0xFF315EB8)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ),
      borderRadius: BorderRadius.circular(20),
      boxShadow: const [
        BoxShadow(
          color: Color(0x33274F9A),
          blurRadius: 20,
          offset: Offset(0, 10),
        ),
      ],
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Row(
          children: [
            Icon(Icons.school_outlined, color: Colors.white, size: 23),
            SizedBox(width: 9),
            Text(
              'SMART STUDENT CARD',
              style: TextStyle(
                color: Colors.white,
                fontSize: 11,
                letterSpacing: 1.4,
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
        ),
        const Spacer(),
        const Text(
          'THẺ SINH VIÊN',
          style: TextStyle(
            color: Color(0xFFB9CDEC),
            fontSize: 10,
            letterSpacing: 1.7,
          ),
        ),
        const SizedBox(height: 7),
        Text(
          data?.student.name ?? 'Chưa có thẻ được liên kết',
          style: const TextStyle(
            color: Colors.white,
            fontWeight: FontWeight.w700,
            fontSize: 17,
          ),
        ),
        if (data != null)
          Text(
            '${data!.student.code} · ${data!.currentCard?.number ?? ''}',
            style: const TextStyle(color: Color(0xFFD7E5FB), fontSize: 11),
          ),
        const SizedBox(height: 13),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
          decoration: BoxDecoration(
            color: const Color(0x30FFFFFF),
            borderRadius: BorderRadius.circular(6),
          ),
          child: Text(
            data == null
                ? 'TRẠNG THÁI CHƯA XÁC ĐỊNH'
                : 'TRẠNG THÁI DEMO: ${data!.currentCard?.status ?? 'UNKNOWN'}',
            style: const TextStyle(
              color: Colors.white,
              fontSize: 9,
              letterSpacing: .7,
            ),
          ),
        ),
      ],
    ),
  );
}

class CardView extends StatelessWidget {
  const CardView({
    super.key,
    required this.data,
    this.onScan,
    this.onChangePin,
  });
  final DemoStudentData? data;
  final VoidCallback? onScan;
  final VoidCallback? onChangePin;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      StudentCardPreview(data: data),
      const SizedBox(height: 20),
      if (data == null)
        const EmptyState(
          icon: Icons.shield_outlined,
          title: 'Chưa có thông tin thẻ',
          detail: 'Thông tin thẻ và trạng thái bảo mật chỉ được tải sau khi xác thực.',
        )
      else
        SurfaceCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SectionTitle(
                'Chi tiết thẻ',
                icon: Icons.credit_card_outlined,
              ),
              const SizedBox(height: 15),
              InfoRow(label: 'Số thẻ', value: data!.currentCard?.number ?? '—'),
              InfoRow(
                label: 'Trạng thái',
                value: data!.currentCard?.status ?? 'CHƯA CẤP THẺ',
              ),
              InfoRow(
                label: 'Ngày cấp',
                value: data!.currentCard == null
                    ? '—'
                    : demoDate(data!.currentCard!.issuedAt),
              ),
              if (data!.cards.length > 1)
                InfoRow(
                  label: 'Thẻ cũ',
                  value: '${data!.cards.length - 1} thẻ đã thay thế',
                ),
            ],
          ),
        ),
      if (data != null && data!.currentCard != null) const SizedBox(height: 16),
      if (data != null && data!.currentCard != null)
        SurfaceCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SectionTitle('Bảo mật thẻ (qua Backend)', icon: Icons.shield_outlined),
              const SizedBox(height: 12),
              const Text(
                'Mọi lệnh kiểm tra thẻ và đổi PIN đi qua smart-card-BE tới Java Card Simulator.',
                style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 10,
                runSpacing: 8,
                children: [
                  OutlinedButton(
                    onPressed: onScan,
                    child: const Text('Quét thẻ'),
                  ),
                  FilledButton(
                    onPressed: onChangePin,
                    child: const Text('Đổi mã PIN'),
                  ),
                ],
              ),
            ],
          ),
        ),
    ],
  );
}

class WalletView extends StatelessWidget {
  const WalletView({super.key, required this.data, required this.onPayment});
  final DemoStudentData? data;
  final VoidCallback onPayment;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      SurfaceCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const SectionTitle(
              'Số dư khả dụng',
              icon: Icons.account_balance_wallet_outlined,
            ),
            const SizedBox(height: 18),
            Text(
              data == null ? '— VND' : demoMoney(data!.wallet.balance),
              style: const TextStyle(
                fontSize: 33,
                color: navy,
                fontWeight: FontWeight.w800,
              ),
            ),
            const SizedBox(height: 7),
            Text(
              data == null ? 'Chưa kết nối ví' : 'VND · Dữ liệu demo từ ledger',
              style: const TextStyle(color: Color(0xFF8794A7), fontSize: 12),
            ),
          ],
        ),
      ),
      const SizedBox(height: 22),
      if (data != null)
        OutlinedButton.icon(
          onPressed: onPayment,
          icon: const Icon(Icons.payments_outlined),
          label: const Text('Mô phỏng thanh toán, không ghi sổ'),
        ),
      const SizedBox(height: 12),
      if (data == null)
        const EmptyState(
          icon: Icons.receipt_long_outlined,
          title: 'Chưa có lịch sử giao dịch',
          detail: 'Giao dịch sẽ xuất hiện khi API ví và tài khoản sinh viên sẵn sàng.',
        )
      else
        DemoTransactionHistory(transactions: data!.transactions),
    ],
  );
}

class ProfileView extends StatelessWidget {
  const ProfileView({
    super.key,
    required this.data,
    required this.onLogout,
    this.onUnlockProfile,
  });
  final DemoStudentData? data;
  final VoidCallback onLogout;
  final VoidCallback? onUnlockProfile;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      if (data == null)
        const EmptyState(
          icon: Icons.person_outline,
          title: 'Chưa đăng nhập',
          detail: 'Hồ sơ chỉ hiển thị sau khi đăng nhập JWT.',
        )
      else
        SurfaceCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SectionTitle(
                'Hồ sơ sinh viên',
                icon: Icons.person_outline,
              ),
              const SizedBox(height: 18),
              InfoRow(label: 'Họ tên', value: data!.student.name),
              InfoRow(label: 'Mã sinh viên', value: data!.student.code),
              InfoRow(label: 'Email', value: data!.student.email),
              InfoRow(label: 'Khoa', value: data!.student.faculty),
              InfoRow(label: 'Ngành', value: data!.student.major),
              InfoRow(label: 'Lớp', value: data!.student.className),
              InfoRow(label: 'Trạng thái', value: data!.student.status),
              if (data!.currentCard != null && onUnlockProfile != null) ...[
                const SizedBox(height: 14),
                FilledButton.icon(
                  onPressed: onUnlockProfile,
                  icon: const Icon(Icons.lock_open),
                  label: const Text('Xác thực PIN để giải mã hồ sơ'),
                ),
              ],
            ],
          ),
        ),
      const SizedBox(height: 18),
      if (data != null)
        OutlinedButton.icon(
          onPressed: onLogout,
          icon: const Icon(Icons.logout),
          label: const Text('Đăng xuất'),
        ),
    ],
  );
}

class InfoRow extends StatelessWidget {
  const InfoRow({super.key, required this.label, required this.value});
  final String label, value;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 8),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 125,
          child: Text(
            label,
            style: const TextStyle(fontSize: 12, color: Color(0xFF8290A3)),
          ),
        ),
        Expanded(
          child: Text(
            value,
            style: const TextStyle(
              fontSize: 12,
              color: navy,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
    ),
  );
}

class DemoTransactionHistory extends StatefulWidget {
  const DemoTransactionHistory({super.key, required this.transactions});
  final List<DemoTransaction> transactions;

  @override
  State<DemoTransactionHistory> createState() => _DemoTransactionHistoryState();
}

class _DemoTransactionHistoryState extends State<DemoTransactionHistory> {
  String selectedType = 'ALL';
  @override
  Widget build(BuildContext context) {
    final rows = widget.transactions
        .where((item) => selectedType == 'ALL' || item.type == selectedType)
        .toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        DropdownButtonFormField<String>(
          initialValue: selectedType,
          decoration: const InputDecoration(
            labelText: 'Lọc giao dịch',
            border: OutlineInputBorder(),
          ),
          items: const [
            DropdownMenuItem(value: 'ALL', child: Text('Tất cả')),
            DropdownMenuItem(value: 'TOP_UP', child: Text('Nạp ví')),
            DropdownMenuItem(value: 'PAYMENT', child: Text('Thanh toán')),
          ],
          onChanged: (value) => setState(() => selectedType = value ?? 'ALL'),
        ),
        const SizedBox(height: 12),
        if (rows.isEmpty)
          const EmptyState(
            icon: Icons.receipt_long_outlined,
            title: 'Không có giao dịch',
            detail: 'Hãy chọn bộ lọc khác.',
          )
        else
          TransactionList(transactions: rows),
      ],
    );
  }
}

class TransactionList extends StatelessWidget {
  const TransactionList({super.key, required this.transactions});
  final List<DemoTransaction> transactions;

  @override
  Widget build(BuildContext context) => SurfaceCard(
    child: Column(
      children: [
        for (final transaction in transactions)
          Material(
            color: Colors.transparent,
            child: ListTile(
              contentPadding: EdgeInsets.zero,
              leading: CircleAvatar(
                backgroundColor: const Color(0xFFEDF3FC),
                child: Icon(
                  transaction.type == 'TOP_UP'
                      ? Icons.add
                      : Icons.shopping_bag_outlined,
                  color: blue,
                ),
              ),
              title: Text(
                transaction.description,
                style: const TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                ),
              ),
              subtitle: Text(
                '${demoDate(transaction.createdAt)} · ${transaction.type == 'TOP_UP' ? 'Nạp ví' : 'Thanh toán'} demo',
                style: const TextStyle(fontSize: 11),
              ),
              trailing: Text(
                '${transaction.type == 'TOP_UP' ? '+' : '−'}${demoMoney(transaction.amount)}',
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: transaction.type == 'TOP_UP'
                      ? const Color(0xFF218455)
                      : navy,
                ),
              ),
              onTap: () => showDialog<void>(
                context: context,
                builder: (context) => AlertDialog(
                  title: const Text('Chi tiết giao dịch demo'),
                  content: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(transaction.description),
                      const SizedBox(height: 10),
                      Text('Số tiền: ${demoMoney(transaction.amount)}'),
                      Text('Ngày: ${demoDate(transaction.createdAt)}'),
                      Text('Trạng thái fixture: ${transaction.status}'),
                      const SizedBox(height: 10),
                      const Text(
                        'Không có xác thực thanh toán thật.',
                        style: TextStyle(fontSize: 12),
                      ),
                    ],
                  ),
                  actions: [
                    TextButton(
                      onPressed: () => Navigator.of(context).pop(),
                      child: const Text('Đóng'),
                    ),
                  ],
                ),
              ),
            ),
          ),
      ],
    ),
  );
}

class SurfaceCard extends StatelessWidget {
  const SurfaceCard({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsets.all(20),
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(16),
      border: Border.all(color: const Color(0xFFE5EAF2)),
    ),
    child: child,
  );
}

class SectionTitle extends StatelessWidget {
  const SectionTitle(this.label, {super.key, required this.icon});

  final String label;
  final IconData icon;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Icon(icon, size: 18, color: blue),
      const SizedBox(width: 9),
      Text(
        label,
        style: const TextStyle(
          color: navy,
          fontSize: 15,
          fontWeight: FontWeight.w700,
        ),
      ),
    ],
  );
}

class QuickAction extends StatelessWidget {
  const QuickAction({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Material(
    color: Colors.white,
    borderRadius: BorderRadius.circular(13),
    child: InkWell(
      borderRadius: BorderRadius.circular(13),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(17),
        decoration: BoxDecoration(
          border: Border.all(color: const Color(0xFFE5EAF2)),
          borderRadius: BorderRadius.circular(13),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, color: blue, size: 25),
            const SizedBox(height: 13),
            Text(
              label,
              style: const TextStyle(
                color: navy,
                fontWeight: FontWeight.w700,
                fontSize: 13,
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

class EmptyState extends StatelessWidget {
  const EmptyState({
    super.key,
    required this.icon,
    required this.title,
    required this.detail,
  });

  final IconData icon;
  final String title;
  final String detail;

  @override
  Widget build(BuildContext context) => SurfaceCard(
    child: Column(
      children: [
        Container(
          width: 48,
          height: 48,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: const Color(0xFFEDF3FC),
            borderRadius: BorderRadius.circular(13),
          ),
          child: Icon(icon, color: const Color(0xFF83A1CB)),
        ),
        const SizedBox(height: 14),
        Text(
          title,
          textAlign: TextAlign.center,
          style: const TextStyle(
            fontSize: 14,
            color: navy,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 5),
        Text(
          detail,
          textAlign: TextAlign.center,
          style: const TextStyle(
            fontSize: 12,
            color: Color(0xFF8795A8),
            height: 1.5,
          ),
        ),
      ],
    ),
  );
}
