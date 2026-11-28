import 'package:material_ui/material_ui.dart';

import 'demo_repository.dart';
import 'demo_payment_flow.dart';

void main() => runApp(const StudentApp());

const navy = Color(0xFF0F172A);
const blue = Color(0xFF2563EB);
const pageBackground = Color(0xFFF8FAFC);

class StudentApp extends StatelessWidget {
  const StudentApp({super.key, this.repository = const DemoRepository()});
  final DemoRepository repository;

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Smart Student Card',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      colorScheme: ColorScheme.fromSeed(seedColor: blue),
      scaffoldBackgroundColor: pageBackground,
      useMaterial3: true,
    ),
    home: StudentShell(repository: repository),
  );
}

class StudentShell extends StatefulWidget {
  const StudentShell({super.key, required this.repository});
  final DemoRepository repository;

  @override
  State<StudentShell> createState() => _StudentShellState();
}

class _StudentShellState extends State<StudentShell> {
  int selected = 0;
  late Future<DemoStudentData?> demoFuture = widget.repository.load();
  bool signedIn = true;
  void refresh() {
    final next = widget.repository.load();
    setState(() {
      demoFuture = next;
    });
  }

  void openPayment(DemoStudentData? data) {
    if (data == null) return;
    Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => DemoPaymentFlow(data: data)),
    );
  }

  @override
  Widget build(BuildContext context) {
    const titles = ['Trang chủ', 'Thẻ của tôi', 'Ví của tôi', 'Hồ sơ'];
    if (!signedIn && mockModeEnabled) {
      return DemoLoginView(
        onLogin: () {
          setState(() => signedIn = true);
          refresh();
        },
      );
    }
    return FutureBuilder<DemoStudentData?>(
      future: demoFuture,
      builder: (context, snapshot) => Scaffold(
        appBar: AppBar(
          backgroundColor: pageBackground,
          actions: [
            IconButton(
              onPressed: refresh,
              tooltip: 'Tải lại dữ liệu demo',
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
                        ? 'Không đọc được dữ liệu demo: ${snapshot.error}'
                        : snapshot.connectionState != ConnectionState.done
                        ? 'Đang tải dữ liệu…'
                        : snapshot.hasData
                        ? 'Dữ liệu demo của ${snapshot.data!.student.code}'
                        : 'Dữ liệu chỉ xuất hiện sau khi đăng nhập và kết nối API.',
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
                      onPayment: () => openPayment(snapshot.data),
                    ),
                    1 => CardView(data: snapshot.data),
                    2 => WalletView(
                      data: snapshot.data,
                      onPayment: () => openPayment(snapshot.data),
                    ),
                    _ => ProfileView(
                      data: snapshot.data,
                      onLogout: () => setState(() => signedIn = false),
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

class DemoLoginView extends StatelessWidget {
  const DemoLoginView({super.key, required this.onLogin});
  final VoidCallback onLogin;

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
                const SizedBox(height: 10),
                const Text(
                  'Phiên xem demo sinh viên SV20260001. Không yêu cầu mật khẩu và không phải đăng nhập thật.',
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 24),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: onLogin,
                    child: const Text('Vào giao diện demo'),
                  ),
                ),
                const SizedBox(height: 12),
                const Text(
                  'Đăng nhập, quên mật khẩu và đổi mật khẩu thật sẽ khả dụng sau khi API xác thực được triển khai.',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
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
                ? 'DỮ LIỆU DEMO: hồ sơ, ví và giao dịch tổng hợp. Không có PIN, chữ ký hoặc thanh toán thật.'
                : 'Bản xem trước giao diện. Chưa có phiên đăng nhập hoặc dữ liệu thẻ, ví và giao dịch.',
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
  const CardView({super.key, required this.data});
  final DemoStudentData? data;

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
                label: 'Trạng thái demo',
                value: data!.currentCard?.status ?? 'UNKNOWN',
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
              const SizedBox(height: 8),
              const Text(
                'Trạng thái chỉ là dữ liệu lịch sử demo; không có xác minh PIN hoặc ký bằng thẻ.',
                style: TextStyle(
                  fontSize: 11,
                  color: Color(0xFF8795A8),
                  height: 1.5,
                ),
              ),
            ],
          ),
        ),
      if (data != null) const SizedBox(height: 16),
      if (data != null)
        const SurfaceCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SectionTitle('Bảo mật thẻ', icon: Icons.shield_outlined),
              SizedBox(height: 12),
              Text('PIN được xử lý bên trong Java Card. Kênh APDU/PIN chưa được phê duyệt nên ứng dụng demo không yêu cầu hoặc lưu PIN.', style: TextStyle(fontSize: 12, color: Color(0xFF64748B))),
              SizedBox(height: 12),
              FilledButton(onPressed: null, child: Text('Đổi PIN · chưa khả dụng')),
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
  const ProfileView({super.key, required this.data, required this.onLogout});
  final DemoStudentData? data;
  final VoidCallback onLogout;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      if (data == null)
        const EmptyState(
          icon: Icons.person_outline,
          title: 'Chưa đăng nhập',
          detail: 'Hồ sơ chỉ hiển thị khi chức năng xác thực sinh viên được hoàn tất.',
        )
      else
        SurfaceCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SectionTitle(
                'Hồ sơ sinh viên demo',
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
            ],
          ),
        ),
      const SizedBox(height: 18),
      if (data != null)
        OutlinedButton.icon(
          onPressed: onLogout,
          icon: const Icon(Icons.logout),
          label: const Text('Thoát phiên xem demo'),
        ),
      const SurfaceCard(
        child: Row(
          children: [
            Icon(Icons.lock_outline, color: blue),
            SizedBox(width: 12),
            Expanded(
              child: Text(
                'Phiên demo chỉ đọc; không phải đăng nhập hoặc ủy quyền thật.',
                style: TextStyle(
                  fontSize: 12,
                  color: Color(0xFF67788F),
                  height: 1.4,
                ),
              ),
            ),
          ],
        ),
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
