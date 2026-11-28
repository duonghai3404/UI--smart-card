> **Nguồn gốc:** [Mobile & Web UX UI Design System.docx](https://docs.google.com/document/d/1vHUt1CZ72fVye7O3ym1Moctu3V0l-e0A/edit)  
> **Loại:** Nội dung tự động chuyển từ `.docx` sang Markdown; bản gốc tại `../source-docx/`.  
> **Lưu ý:** Có thể cần đối chiếu bản gốc đối với bảng phức tạp, hình vẽ và định dạng đặc biệt.

Mobile & Web UX/UI Design System

**Project:** Smart Student Card  
**Version:** 1.0  
**Status:** Proposed  
**Scope:** Student Mobile App, Admin Web Portal, UX Flows, Screen Architecture, Design System

1\. Design Overview

1.1. Design Goals

Thiết kế trải nghiệm người dùng cho Smart Student Card cần đáp ứng:

> 1\. Dễ sử dụng đối với sinh viên.
>
> 2\. Quản lý tập trung, rõ ràng đối với quản trị viên.
>
> 3\. Thể hiện rõ trạng thái của thẻ và các thao tác bảo mật.
>
> 4\. Tối giản thao tác khi xác thực giao dịch.
>
> 5\. Đồng nhất giao diện giữa Mobile và Web.
>
> 6\. Có khả năng mở rộng khi bổ sung thẻ NTAG vật lý và các nghiệp vụ khác.

1.2. Product Definition

Hệ thống gồm hai ứng dụng chính:

| **Application**    | **Primary User** | **Primary Purpose**                               |
|--------------------|------------------|---------------------------------------------------|
| Student Mobile App | Sinh viên        | Sử dụng thẻ, xem thông tin và thực hiện giao dịch |
| Admin Web Portal   | Quản trị viên    | Quản lý sinh viên, thẻ và hoạt động hệ thống      |

Student Mobile App

Sinh viên có thể:

- Đăng nhập.

- Xem thông tin sinh viên.

- Xem thẻ sinh viên ảo.

- Xem trạng thái thẻ.

- Xác thực PIN khi cần.

- Xem số dư và lịch sử giao dịch.

- Tạo và xác nhận yêu cầu thanh toán.

- Đổi PIN.

- Khóa thẻ hoặc gửi yêu cầu hỗ trợ.

- Quản lý thiết bị và phiên đăng nhập.

Admin Web Portal

Quản trị viên có thể:

- Đăng nhập.

- Xem dashboard.

- Quản lý sinh viên.

- Tạo hồ sơ sinh viên.

- Phát hành và provisioning thẻ.

- Xem trạng thái thẻ.

- Khóa, mở khóa hoặc thu hồi thẻ theo quyền.

- Theo dõi ví và giao dịch.

- Xem audit logs và security events.

- Theo dõi hoạt động Simulator.

1.3. Design Principles

| **Principle**          | **Description**                                       |
|------------------------|-------------------------------------------------------|
| Clarity                | Thông tin quan trọng phải dễ nhận biết                |
| Security First         | Thao tác nhạy cảm cần xác nhận rõ ràng                |
| Consistency            | Các thành phần UI phải nhất quán                      |
| Feedback               | Mọi thao tác cần có trạng thái phản hồi               |
| Progressive Disclosure | Chỉ hiển thị thông tin cần thiết ở từng bước          |
| Error Prevention       | Hạn chế thao tác nhầm với giao dịch và trạng thái thẻ |

2\. Information Architecture

2.1. Mobile App Sitemap

> Student Mobile App  
> │  
> ├── Authentication  
> │ ├── Splash  
> │ ├── Login  
> │ ├── Forgot Password  
> │ └── Session Expired  
> │  
> ├── Home  
> │ ├── Student Summary  
> │ ├── Virtual Card Preview  
> │ ├── Wallet Balance  
> │ ├── Recent Transactions  
> │ └── Quick Actions  
> │  
> ├── My Card  
> │ ├── Card Detail  
> │ ├── Card Status  
> │ ├── Card Information  
> │ ├── PIN Verification  
> │ ├── Change PIN  
> │ └── Card Security  
> │  
> ├── Wallet  
> │ ├── Balance  
> │ ├── Transaction History  
> │ ├── Transaction Detail  
> │ └── Top-up  
> │  
> ├── Payment  
> │ ├── Payment Request  
> │ ├── Payment Confirmation  
> │ ├── PIN Verification  
> │ ├── Signing  
> │ ├── Payment Result  
> │ └── Payment Detail  
> │  
> ├── Profile  
> │ ├── Student Information  
> │ ├── Account Settings  
> │ ├── Security Settings  
> │ └── Change Password  
> │  
> └── More  
> ├── Notifications  
> ├── Help & Support  
> ├── About  
> └── Logout

2.2. Mobile Navigation

Đề xuất Bottom Navigation gồm 4 mục:

| **Tab** | **Purpose**      |
|---------|------------------|
| Home    | Tổng quan        |
| My Card | Thẻ sinh viên    |
| Wallet  | Ví và giao dịch  |
| Profile | Hồ sơ và cài đặt |

Các nghiệp vụ thanh toán được mở từ Home, Wallet hoặc thông báo yêu cầu thanh toán.

Không nên tạo một tab riêng cho mọi nghiệp vụ vì sẽ làm navigation quá phức tạp.

2.3. Admin Web Sitemap

> Admin Web Portal  
> │  
> ├── Authentication  
> │ └── Login  
> │  
> ├── Dashboard  
> │ ├── Overview  
> │ ├── Student Statistics  
> │ ├── Card Statistics  
> │ ├── Transaction Statistics  
> │ └── Recent Activities  
> │  
> ├── Student Management  
> │ ├── Student List  
> │ ├── Create Student  
> │ ├── Student Detail  
> │ ├── Edit Student  
> │ └── Student Activity  
> │  
> ├── Card Management  
> │ ├── Card List  
> │ ├── Create Card  
> │ ├── Card Detail  
> │ ├── Provision Card  
> │ ├── Card Lifecycle  
> │ └── Card Events  
> │  
> ├── Wallet & Transactions  
> │ ├── Wallet List  
> │ ├── Wallet Detail  
> │ ├── Transaction List  
> │ └── Transaction Detail  
> │  
> ├── Security & Audit  
> │ ├── Audit Logs  
> │ ├── Security Events  
> │ └── Failed Operations  
> │  
> ├── Simulator Management  
> │ ├── Simulator Overview  
> │ ├── Service Health  
> │ ├── Provisioning Operations  
> │ └── Simulator Sessions  
> │  
> └── System Settings  
> ├── User Management  
> ├── Role & Permission  
> └── System Configuration

2.4. Web Layout

Đề xuất layout dạng Admin Dashboard:

> ┌───────────────────────────────────────────────────────────┐  
> │ Logo Search Notifications User Menu │  
> ├───────────────┬───────────────────────────────────────────┤  
> │ │ │  
> │ Dashboard │ Page Title │  
> │ │ Breadcrumb │  
> │ Students │ │  
> │ │ Main Content │  
> │ Cards │ │  
> │ │ │  
> │ Transactions │ │  
> │ │ │  
> │ Security │ │  
> │ │ │  
> │ Simulator │ │  
> │ │ │  
> │ Settings │ │  
> │ │ │  
> └───────────────┴───────────────────────────────────────────┘

Desktop:

- Sidebar cố định.

- Topbar cố định.

- Content có thể scroll.

- Các bảng dữ liệu ưu tiên hiển thị đầy đủ thông tin.

Tablet:

- Sidebar có thể thu gọn.

Mobile browser:

- Web Admin chỉ hỗ trợ responsive ở mức xem và thao tác cơ bản.

- Các thao tác quản trị phức tạp ưu tiên desktop.

3\. Mobile User Flows

3.1. Authentication Flow

> Open App  
> \|  
> v  
> Check Existing Session  
> \|  
> ├── Valid Session ──\> Home  
> \|  
> └── Invalid Session  
> \|  
> v  
> Login  
> \|  
> v  
> Validate Credentials  
> \|  
> ┌───┴────┐  
> \| \|  
> Failed Success  
> \| \|  
> v v  
> Show Error Home

Login Screen

Các thành phần:

- Logo và tên hệ thống.

- Student ID / Email.

- Password.

- Show/Hide Password.

- Login button.

- Forgot Password.

Validation:

- Không cho submit khi thiếu trường bắt buộc.

- Loading khi gửi request.

- Thông báo lỗi rõ ràng.

- Không hiển thị chi tiết lỗi nội bộ.

3.2. Home Flow

Home là màn hình tổng quan, cần ưu tiên thông tin mà sinh viên thường xuyên sử dụng.

> Home  
> \|  
> ├── Student Information  
> \|  
> ├── Virtual Card  
> \| └── Open Card Detail  
> \|  
> ├── Wallet Balance  
> \| └── Open Wallet  
> \|  
> ├── Recent Transactions  
> \| └── Transaction Detail  
> \|  
> └── Quick Actions  
> ├── View Card  
> ├── View Wallet  
> └── Payment (if enabled)

Home Screen Layout

> ┌────────────────────────────────┐  
> │ Good morning │  
> │ Student Name │  
> │ Student ID │  
> ├────────────────────────────────┤  
> │ │  
> │ VIRTUAL STUDENT CARD │  
> │ │  
> │ Student Name │  
> │ Student ID │  
> │ School Name │  
> │ │  
> │ Card Status: ACTIVE │  
> ├────────────────────────────────┤  
> │ Wallet Balance │  
> │ 1,500,000 VND │  
> │ │  
> │ \[View Wallet\] │  
> ├────────────────────────────────┤  
> │ Recent Transactions │  
> │ │  
> │ Cafeteria -35,000 │  
> │ Library -10,000 │  
> │ │  
> │ \[View All\] │  
> └────────────────────────────────┘

Thông tin trên card phải được lấy từ API. Không hardcode thông tin sinh viên hoặc trạng thái thẻ.

3.3. Virtual Card Flow

> Home  
> \|  
> v  
> My Card  
> \|  
> v  
> Card Detail  
> \|  
> ├── View Card Information  
> \|  
> ├── View Card Status  
> \|  
> ├── Change PIN  
> \|  
> └── Security Settings

Card Detail Screen

Hiển thị:

- Card visual.

- Card ID dạng rút gọn.

- Student ID.

- Card status.

- Issue date.

- Last activity.

- Card technology: Virtual Java Card.

- Security status.

Không hiển thị private key hoặc dữ liệu bảo mật nội bộ của Applet.

Card Status

| **Status** | **UI Behavior**                      |
|------------|--------------------------------------|
| PENDING    | Chờ phát hành hoặc provisioning      |
| ACTIVE     | Có thể sử dụng                       |
| SUSPENDED  | Tạm ngưng sử dụng                    |
| TERMINATED | Không thể sử dụng                    |
| FAILED     | Provisioning thất bại hoặc cần xử lý |

Các trạng thái này là trạng thái nghiệp vụ của Backend. Không đồng nhất chúng với trạng thái nội bộ Applet.

3.4. Payment Flow

Đây là một trong những flow quan trọng nhất của Mobile App.

> Payment Request  
> \|  
> v  
> Display Payment Information  
> \|  
> v  
> User Reviews Amount  
> \|  
> v  
> Confirm Payment  
> \|  
> v  
> Enter PIN  
> \|  
> v  
> Card Interaction  
> \|  
> v  
> Applet Verifies PIN  
> \|  
> v  
> Applet Signs Transaction  
> \|  
> v  
> Send Signature to Backend  
> \|  
> v  
> Backend Verifies Signature  
> \|  
> v  
> Update Ledger  
> \|  
> v  
> Payment Result

Screen 1 – Payment Confirmation

Hiển thị:

- Merchant name.

- Amount.

- Currency.

- Description.

- Payment ID rút gọn.

- Challenge expiry hoặc thời gian còn lại.

- Wallet balance hiện tại nếu có.

Primary action: Confirm Payment.

Secondary action: Cancel.

Screen 2 – PIN Verification

Yêu cầu:

- PIN input dạng secure numeric input.

- Mặc định ẩn ký tự.

- Không lưu PIN vào local storage.

- Không ghi PIN vào logs.

- Không truyền PIN trong query string hoặc URL.

- Có trạng thái số lần thử còn lại nếu Backend/Applet cung cấp an toàn.

Thông báo:

- PIN không chính xác.

- Thẻ đã bị khóa do vượt quá số lần thử.

- Không thể kết nối thẻ.

- Phiên xác thực đã hết hạn.

**Security UX requirement:** PIN phải được gửi qua interaction channel được thiết kế riêng cho việc giao tiếp với Simulator/Applet. Nếu Backend proxy trực tiếp APDU thì không được mô tả với người dùng hoặc trong tài liệu kỹ thuật rằng Backend không thể nhìn thấy PIN.

Screen 3 – Card Signing

Hiển thị:

- Đang xác thực thẻ.

- Đang ký giao dịch.

- Đang xác minh giao dịch.

Không cho phép người dùng tạo nhiều request ký song song cho cùng một thẻ.

Screen 4 – Payment Result

Success:

- Payment successful.

- Amount.

- Merchant.

- Transaction ID.

- Date/time.

- New wallet balance nếu API trả về.

Failure:

- Payment failed.

- Lý do ở mức người dùng có thể hiểu.

- Retry nếu lỗi có thể thử lại an toàn.

- Back to Home.

Không retry tự động thao tác ký nếu không biết kết quả của lần ký trước. Phải kiểm tra trạng thái payment bằng paymentId trước khi khởi tạo lại.

3.5. Wallet Flow

> Wallet  
> \|  
> ├── Balance  
> \|  
> ├── Transaction History  
> \| \|  
> \| v  
> \| Transaction Detail  
> \|  
> └── Top-up  
> \|  
> v  
> Top-up Request  
> \|  
> v  
> Payment Provider  
> \|  
> v  
> Confirmed / Failed

Wallet Screen

Hiển thị:

- Current balance.

- Recent transactions.

- Transaction filters.

- Top-up action nếu được bật.

Transaction item:

- Title.

- Amount.

- Date/time.

- Status.

- Transaction type.

Transaction Detail

Hiển thị:

- Transaction ID.

- Amount.

- Type.

- Status.

- Description.

- Merchant.

- Created at.

- Completed at.

- Reference ID nếu có.

Không cho phép sinh viên sửa hoặc xóa giao dịch.

3.6. Change PIN Flow

> My Card  
> \|  
> v  
> Security Settings  
> \|  
> v  
> Change PIN  
> \|  
> v  
> Verify Current PIN  
> \|  
> v  
> Enter New PIN  
> \|  
> v  
> Confirm New PIN  
> \|  
> v  
> Applet Updates PIN  
> \|  
> v  
> Success / Error

Yêu cầu:

- PIN mới phải tuân thủ policy.

- Không cho PIN mới trùng PIN cũ nếu policy yêu cầu.

- Không lưu PIN trong app state lâu hơn cần thiết.

- Xóa dữ liệu PIN khỏi UI state sau khi hoàn thành hoặc hủy.

- Nếu thay đổi PIN thất bại, hiển thị trạng thái chính xác; không tự giả định PIN đã được thay đổi.

4\. Admin Web User Flows

4.1. Admin Authentication

> Open Admin Web  
> \|  
> v  
> Login  
> \|  
> v  
> Validate Credentials  
> \|  
> v  
> Check Role / Permission  
> \|  
> ├── Unauthorized ──\> Access Denied  
> \|  
> └── Authorized ────\> Dashboard

Admin Web cần hỗ trợ permission-based UI:

- Ẩn hoặc disable action không có quyền.

- Backend vẫn phải kiểm tra quyền ở mọi request.

- Không dựa vào việc ẩn nút để đảm bảo security.

4.2. Dashboard Flow

Dashboard cung cấp cái nhìn tổng quan.

Các widget:

- Total Students.

- Active Cards.

- Pending Cards.

- Suspended Cards.

- Total Transactions.

- Payment Success Rate.

- Recent Activities.

- Simulator Health.

Không đưa quá nhiều biểu đồ lên dashboard. Ưu tiên thông tin giúp admin nhận biết tình trạng hệ thống.

4.3. Student Management Flow

> Student List  
> \|  
> ├── Search / Filter  
> \|  
> ├── Create Student  
> \| \|  
> \| v  
> \| Student Form  
> \| \|  
> \| v  
> \| Validate  
> \| \|  
> \| v  
> \| Create Student  
> \|  
> └── Student Detail  
> \|  
> ├── Edit Information  
> ├── View Cards  
> ├── View Wallet  
> └── View Activity

Student List

Columns:

- Student ID.

- Full Name.

- Email.

- Department.

- Status.

- Card Status.

- Created At.

- Actions.

Features:

- Search.

- Filter by department.

- Filter by status.

- Pagination.

- Sort.

- Export (future scope).

Student Detail

Tabs:

> 1\. Overview.
>
> 2\. Cards.
>
> 3\. Wallet.
>
> 4\. Transactions.
>
> 5\. Activity.

Không nên nhồi toàn bộ thông tin vào một trang dài.

4.4. Card Provisioning Flow

Đây là flow quan trọng của Admin Web.

> Student Detail  
> \|  
> v  
> Create Card  
> \|  
> v  
> Select Card Type  
> \|  
> v  
> Virtual Java Card  
> \|  
> v  
> Confirm Provisioning  
> \|  
> v  
> Backend Creates Provisioning Operation  
> \|  
> v  
> Simulator Initializes Applet  
> \|  
> v  
> Generate Key Pair  
> \|  
> v  
> Register Public Key  
> \|  
> v  
> Provisioning Result  
> \|  
> ├── Success  
> \| \|  
> \| v  
> \| Card Active  
> \|  
> └── Failed  
> \|  
> v  
> Show Error  
> Keep Card Pending/Failed

Provisioning UI

Thông tin hiển thị:

- Student.

- Card ID.

- Card type.

- Provisioning operation ID.

- Current step.

- Started at.

- Completed at.

- Result.

Các bước trạng thái:

> 1\. Creating card.
>
> 2\. Initializing Applet.
>
> 3\. Generating key pair.
>
> 4\. Registering public key.
>
> 5\. Finalizing provisioning.

Không giả lập trạng thái thành công bằng animation nếu Backend chưa xác nhận.

Provisioning Result

Success:

- Card created.

- Public key registered.

- Card status updated.

- Operation ID.

Failure:

- Step failed.

- Error code.

- Error message.

- Retry availability.

- Operation ID.

Không hiển thị private key hoặc thông tin PIN ban đầu trong màn hình quản trị.

4.5. Card Lifecycle Flow

> Card Detail  
> \|  
> ├── Suspend Card  
> \| \|  
> \| v  
> \| Confirmation Dialog  
> \| \|  
> \| v  
> \| Backend Update  
> \|  
> ├── Reactivate / Unblock  
> \| \|  
> \| v  
> \| Permission Check  
> \|  
> └── Terminate Card  
> \|  
> v  
> Strong Confirmation  
> \|  
> v  
> Backend Update

Các thao tác nguy hiểm cần:

- Confirmation dialog.

- Hiển thị lý do.

- Hiển thị đối tượng bị ảnh hưởng.

- Ghi audit log.

- Kiểm tra permission.

Terminate cần cảnh báo rõ đây là thao tác không thể hoàn tác theo quy trình thông thường.

4.6. Transaction Management Flow

> Transaction List  
> \|  
> ├── Search  
> ├── Filter by Date  
> ├── Filter by Status  
> ├── Filter by Type  
> \|  
> v  
> Transaction Detail  
> \|  
> ├── Payment Information  
> ├── Wallet Information  
> ├── Ledger Entries  
> ├── Signature Verification Result  
> └── Audit Information

Admin không được sửa trực tiếp giao dịch đã hoàn tất.

Các điều chỉnh tài chính phải tạo transaction mới theo nghiệp vụ adjustment, có quyền phù hợp và audit trail.

4.7. Security & Audit Flow

> Security Dashboard  
> \|  
> ├── Failed PIN Attempts  
> ├── Suspicious Payment  
> ├── Provisioning Failures  
> ├── Authentication Events  
> \|  
> v  
> Security Event Detail  
> \|  
> ├── Event Type  
> ├── Severity  
> ├── Related User/Card  
> ├── Timestamp  
> └── Recommended Action

Audit logs phải phân biệt:

- User action.

- Admin action.

- System action.

- Security event.

5\. Shared Design System

5.1. Design Direction

Đề xuất phong cách:

**Modern Campus Fintech**

Đặc điểm:

- Hiện đại.

- Đơn giản.

- Tin cậy.

- Sạch sẽ.

- Có cảm giác công nghệ nhưng không quá phức tạp.

Tránh phong cách:

- Quá nhiều gradient.

- Quá nhiều màu nổi bật.

- Dashboard có quá nhiều card.

- Hiệu ứng animation gây phân tâm.

5.2. Color Tokens

Đề xuất bộ màu khởi đầu:

| **Token**      | **Color** | **Usage**                         |
|----------------|-----------|-----------------------------------|
| Primary        | \#2563EB  | Primary action, active navigation |
| Primary Dark   | \#1D4ED8  | Hover / pressed                   |
| Primary Light  | \#EFF6FF  | Selected background               |
| Secondary      | \#0F766E  | Secondary accent                  |
| Background     | \#F8FAFC  | App background                    |
| Surface        | \#FFFFFF  | Cards, dialogs                    |
| Text Primary   | \#0F172A  | Main text                         |
| Text Secondary | \#64748B  | Supporting text                   |
| Border         | \#E2E8F0  | Divider, outline                  |
| Success        | \#16A34A  | Success state                     |
| Warning        | \#D97706  | Warning state                     |
| Danger         | \#DC2626  | Error / destructive action        |
| Info           | \#0284C7  | Informational state               |

Các màu trạng thái cần được sử dụng nhất quán trên Mobile và Web.

Không chỉ dùng màu để biểu diễn trạng thái. Luôn kết hợp icon hoặc text label.

5.3. Typography

Đề xuất font:

- Inter.

- Roboto.

- Hoặc font hệ thống tương thích.

| **Token**  | **Size** | **Weight** | **Usage**       |
|------------|----------|------------|-----------------|
| Display    | 32px     | Bold       | Hero / balance  |
| H1         | 28px     | Bold       | Page title      |
| H2         | 24px     | SemiBold   | Section title   |
| H3         | 20px     | SemiBold   | Card title      |
| Body Large | 16px     | Regular    | Main content    |
| Body       | 14px     | Regular    | Standard text   |
| Caption    | 12px     | Regular    | Supporting text |
| Button     | 14px     | SemiBold   | Button label    |

Mobile ưu tiên font 14–16px cho nội dung chính.

Web sử dụng hierarchy rõ ràng giữa page title, section title và table content.

5.4. Spacing Scale

Sử dụng hệ spacing cơ sở 4px.

| **Token** | **Value** |
|-----------|-----------|
| space-1   | 4px       |
| space-2   | 8px       |
| space-3   | 12px      |
| space-4   | 16px      |
| space-5   | 20px      |
| space-6   | 24px      |
| space-8   | 32px      |
| space-10  | 40px      |
| space-12  | 48px      |
| space-16  | 64px      |

5.5. Border Radius

| **Token**   | **Value** | **Usage**      |
|-------------|-----------|----------------|
| radius-sm   | 4px       | Small controls |
| radius-md   | 8px       | Input, button  |
| radius-lg   | 12px      | Card           |
| radius-xl   | 16px      | Large surface  |
| radius-full | 999px     | Badge, avatar  |

5.6. Elevation

| **Level** | **Usage**         |
|-----------|-------------------|
| 0         | Flat surface      |
| 1         | Basic card        |
| 2         | Dropdown, popover |
| 3         | Modal, dialog     |
| 4         | Floating overlay  |

Hạn chế shadow quá đậm.

6\. Component Library

6.1. Shared Components

| **Component** | **Description**                          |
|---------------|------------------------------------------|
| Button        | Primary, secondary, outline, destructive |
| Input         | Text, email, password, numeric           |
| Select        | Single/multiple selection                |
| Checkbox      | Boolean selection                        |
| Radio         | Single choice                            |
| Badge         | Status label                             |
| Avatar        | User representation                      |
| Card          | Content container                        |
| Dialog        | Confirmation                             |
| Bottom Sheet  | Mobile contextual action                 |
| Toast         | Short-lived feedback                     |
| Alert         | Persistent warning/error                 |
| Tabs          | Content grouping                         |
| Skeleton      | Loading placeholder                      |
| Empty State   | No data                                  |
| Pagination    | List navigation                          |
| Tooltip       | Contextual explanation                   |

6.2. Button Variants

| **Variant** | **Usage**           |
|-------------|---------------------|
| Primary     | Main action         |
| Secondary   | Secondary action    |
| Outline     | Alternative action  |
| Ghost       | Low-emphasis action |
| Destructive | Delete / terminate  |
| Disabled    | Unavailable action  |
| Loading     | Processing action   |

Quy tắc:

- Một màn hình chỉ nên có một primary action chính.

- Destructive action cần confirmation nếu gây ảnh hưởng dữ liệu.

- Loading button phải ngăn double submit.

6.3. Status Badge

Đề xuất các nhóm:

| **Status** | **Semantic** |
|------------|--------------|
| ACTIVE     | Success      |
| PENDING    | Warning      |
| FAILED     | Danger       |
| SUSPENDED  | Warning      |
| TERMINATED | Neutral      |
| COMPLETED  | Success      |
| PROCESSING | Info         |
| CANCELLED  | Neutral      |

Không tự định nghĩa status mới ở UI nếu Backend chưa có status tương ứng.

6.4. Data Table – Web

Data table cần hỗ trợ:

- Sorting.

- Filtering.

- Pagination.

- Row selection khi cần.

- Empty state.

- Loading state.

- Error state.

- Responsive behavior.

Không dùng table để hiển thị nội dung quá phức tạp trên mobile. Có thể chuyển thành list card.

6.5. Virtual Student Card Component

Đây là component nhận diện quan trọng của hệ thống.

Virtual card gồm:  
- School logo.  
- School name.  
- Student name.  
- Student ID.  
- Card ID rút gọn.  
- Card status.  
- Visual chip/contactless motif mang tính minh họa.

Yêu cầu:

- Không sử dụng QR code giả để thay thế Java Card.

- Không mô tả card visual như thể nó tự thực hiện NFC.

- Trạng thái card lấy từ Backend.

- Không hiển thị private key, PIN hoặc thông tin nội bộ Applet.

6.6. Transaction Item

Thông tin:

- Transaction title.

- Merchant hoặc description.

- Amount.

- Date/time.

- Status.

Quy tắc:

- Debit và credit phải dễ phân biệt.

- Amount sử dụng format tiền tệ VND.

- Không sử dụng số thực cho biểu diễn dữ liệu giao dịch.

- Trạng thái cần có cả text và visual indicator.

7\. Interaction & State Design

7.1. Standard UI States

Mọi màn hình gọi API cần định nghĩa:

| **State**    | **UI Behavior**                  |
|--------------|----------------------------------|
| Initial      | Nội dung mặc định                |
| Loading      | Skeleton hoặc progress           |
| Success      | Hiển thị dữ liệu                 |
| Empty        | Empty state                      |
| Error        | Error state và retry nếu an toàn |
| Offline      | Thông báo mất kết nối            |
| Unauthorized | Yêu cầu đăng nhập lại            |
| Forbidden    | Thông báo không đủ quyền         |

Không để màn hình trắng khi API lỗi.

7.2. Sensitive Actions

Các thao tác cần confirmation:

- Payment.

- Change PIN.

- Suspend card.

- Unblock card.

- Terminate card.

- Admin financial adjustment.

Mức xác nhận phụ thuộc mức độ rủi ro.

7.3. Payment State Mapping

| **Backend State** | **Mobile UI**             |
|-------------------|---------------------------|
| PENDING           | Waiting for authorization |
| PROCESSING        | Processing payment        |
| COMPLETED         | Payment successful        |
| FAILED            | Payment failed            |
| CANCELLED         | Payment cancelled         |
| EXPIRED           | Payment expired           |

UI không được tự chuyển sang COMPLETED chỉ vì nhận được kết quả ký thành công từ Applet. Phải chờ Backend xác nhận thanh toán và cập nhật ledger.

7.4. Card State Mapping

Phân biệt hai lớp trạng thái:

**Backend Card Status**

- PENDING

- ACTIVE

- SUSPENDED

- TERMINATED

- FAILED

**Applet State**

- UNINITIALIZED

- INITIALIZED

- ACTIVE/READY

- BLOCKED

- TERMINATED

Không dùng chung một enum trong code UI cho hai loại trạng thái này.

8\. Responsive Design

8.1. Mobile

Ưu tiên:

- Single-column layout.

- Bottom navigation.

- Touch target tối thiểu khoảng 44–48px.

- Nội dung quan trọng hiển thị trước.

- Form ngắn.

- Bottom sheet cho thao tác phụ.

8.2. Tablet

- Có thể chuyển Bottom Navigation thành Navigation Rail.

- Hai cột khi không gian cho phép.

- Không ép bảng desktop vào màn hình nhỏ.

8.3. Desktop

- Sidebar.

- Topbar.

- Content max-width phù hợp.

- Table và multi-column layout.

- Modal có giới hạn chiều rộng.

- Các form quản trị có thể chia section.

8.4. Responsive Breakpoints

Đề xuất:

| **Breakpoint** | **Width**   | **Layout**         |
|----------------|-------------|--------------------|
| Mobile         | \< 640px    | Single column      |
| Tablet         | 640–1023px  | Compact navigation |
| Desktop        | 1024–1439px | Standard admin     |
| Large Desktop  | \>= 1440px  | Expanded content   |

Breakpoints có thể điều chỉnh trong quá trình implementation.

9\. Accessibility

Yêu cầu cơ bản:

- Text có độ tương phản đủ tốt.

- Button có label rõ ràng.

- Form có label, không chỉ có placeholder.

- Icon button có accessible label.

- Không biểu diễn status chỉ bằng màu sắc.

- Hỗ trợ keyboard navigation trên Web.

- Focus state rõ ràng.

- Hỗ trợ screen reader.

- Form validation có thông báo cụ thể.

10\. Frontend Architecture Mapping

10.1. Mobile – Flutter

Đề xuất feature-based architecture:

> mobile/  
> ├── lib/  
> │ ├── core/  
> │ │ ├── theme/  
> │ │ ├── routing/  
> │ │ ├── network/  
> │ │ ├── storage/  
> │ │ ├── security/  
> │ │ └── widgets/  
> │ │  
> │ ├── features/  
> │ │ ├── auth/  
> │ │ ├── home/  
> │ │ ├── student/  
> │ │ ├── card/  
> │ │ ├── wallet/  
> │ │ ├── payment/  
> │ │ ├── profile/  
> │ │ └── notifications/  
> │ │  
> │ └── main.dart

Các lớp UI:

- Page / Screen.

- Widget.

- Controller hoặc ViewModel.

- Use Case.

- Repository.

- Data Source.

Design tokens được tập trung trong core/theme.

Không để từng feature tự định nghĩa màu, spacing và typography riêng.

10.2. Web – Next.js

Đề xuất:

> admin-web/  
> ├── src/  
> │ ├── app/  
> │ │ ├── (auth)/  
> │ │ └── (dashboard)/  
> │ │  
> │ ├── components/  
> │ │ ├── ui/  
> │ │ ├── layout/  
> │ │ ├── data-display/  
> │ │ └── feedback/  
> │ │  
> │ ├── features/  
> │ │ ├── dashboard/  
> │ │ ├── students/  
> │ │ ├── cards/  
> │ │ ├── wallets/  
> │ │ ├── transactions/  
> │ │ ├── security/  
> │ │ └── simulator/  
> │ │  
> │ ├── lib/  
> │ │ ├── api/  
> │ │ ├── auth/  
> │ │ ├── permissions/  
> │ │ └── utils/  
> │ │  
> │ └── styles/  
> │ └── tokens.css

Component UI dùng chung không chứa nghiệp vụ đặc thù của Student hoặc Card.

11\. API Integration Requirements

Frontend không được truy cập PostgreSQL hoặc Simulator Service trực tiếp theo cách tùy ý.

Mobile

| **Feature**       | **API**                                     |
|-------------------|---------------------------------------------|
| Login             | POST /api/v1/auth/login                     |
| Current User      | GET /api/v1/auth/me                         |
| Student Profile   | GET /api/v1/students/me                     |
| My Cards          | GET /api/v1/cards/me                        |
| Card Detail       | GET /api/v1/cards/{cardId}                  |
| Wallet            | GET /api/v1/wallets/me                      |
| Transactions      | GET /api/v1/wallets/{walletId}/transactions |
| Create Payment    | POST /api/v1/payments                       |
| Authorize Payment | POST /api/v1/payments/{paymentId}/authorize |
| Payment Detail    | GET /api/v1/payments/{paymentId}            |

Các thao tác PIN và APDU cần sử dụng interaction contract đã được thống nhất với Simulator Design. Không gửi PIN trong một request nghiệp vụ thông thường nếu mục tiêu kiến trúc là tránh Backend tiếp xúc PIN.

Admin Web

| **Feature**     | **API**                               |
|-----------------|---------------------------------------|
| Dashboard       | GET /api/v1/admin/dashboard/summary   |
| Student List    | GET /api/v1/students                  |
| Create Student  | POST /api/v1/students                 |
| Student Detail  | GET /api/v1/students/{studentId}      |
| Card List       | GET /api/v1/cards                     |
| Create Card     | POST /api/v1/cards                    |
| Provision Card  | POST /api/v1/cards/{cardId}/provision |
| Suspend Card    | POST /api/v1/cards/{cardId}/suspend   |
| Terminate Card  | POST /api/v1/cards/{cardId}/terminate |
| Transactions    | GET /api/v1/admin/transactions        |
| Security Events | GET /api/v1/admin/security-events     |

Nếu provisioning trả về operation ID, Web cần có cơ chế polling hoặc realtime update để cập nhật tiến trình.

12\. MVP Screen Priority

12.1. Mobile MVP

| **Priority** | **Screen**           | **Description**         |
|--------------|----------------------|-------------------------|
| P0           | Login                | Authentication          |
| P0           | Home                 | Student overview        |
| P0           | My Card              | Virtual card and status |
| P0           | Card Detail          | Card information        |
| P0           | Wallet               | Balance                 |
| P0           | Transaction History  | Transaction list        |
| P0           | Transaction Detail   | Transaction detail      |
| P0           | Payment Confirmation | Confirm payment         |
| P0           | PIN Verification     | Card authorization      |
| P0           | Payment Result       | Success/failure         |
| P1           | Change PIN           | PIN management          |
| P1           | Profile              | Student information     |
| P1           | Notifications        | System notifications    |
| P2           | Top-up               | Wallet top-up           |
| P2           | Help & Support       | Support                 |

12.2. Admin Web MVP

| **Priority** | **Screen**         | **Description**         |
|--------------|--------------------|-------------------------|
| P0           | Login              | Admin authentication    |
| P0           | Dashboard          | System overview         |
| P0           | Student List       | Student management      |
| P0           | Create Student     | Create student          |
| P0           | Student Detail     | Student information     |
| P0           | Card List          | Card management         |
| P0           | Create Card        | Issue virtual card      |
| P0           | Provisioning       | Provisioning progress   |
| P0           | Card Detail        | Card information        |
| P0           | Transaction List   | Transaction management  |
| P0           | Transaction Detail | Transaction detail      |
| P1           | Security Events    | Security monitoring     |
| P1           | Audit Logs         | Audit trail             |
| P1           | Simulator Overview | Simulator status        |
| P1           | User & Permission  | Admin access management |

P2 là các chức năng có thể triển khai sau MVP.

13\. Design Deliverables

Tài liệu này là nền tảng để xây dựng các artifact UI tiếp theo.

| **Deliverable**   | **Output**                    |
|-------------------|-------------------------------|
| UX Flow           | User flow diagram             |
| Sitemap           | Navigation structure          |
| Wireframe         | Low-fidelity screens          |
| UI Design         | High-fidelity screens         |
| Design Tokens     | Colors, typography, spacing   |
| Component Library | Shared components             |
| Mobile Prototype  | Clickable prototype           |
| Web Prototype     | Clickable prototype           |
| UI Specification  | Component behavior and states |

14\. Recommended Implementation Roadmap

Phase 1 – Design Foundation

- Chốt visual direction.

- Chốt color tokens.

- Chốt typography.

- Chốt spacing và radius.

- Xây dựng shared components.

- Xây dựng navigation skeleton.

**Deliverable:** Design system v1.0.

Phase 2 – Mobile UX/UI

- Authentication.

- Home.

- Virtual Card.

- Wallet.

- Transaction History.

- Payment flow.

- PIN flow.

**Deliverable:** Student Mobile App prototype.

Phase 3 – Admin Web UX/UI

- Admin authentication.

- Dashboard.

- Student management.

- Card management.

- Provisioning.

- Transaction management.

**Deliverable:** Admin Web prototype.

Phase 4 – API Integration

- Integrate authentication.

- Integrate student/card APIs.

- Integrate wallet/payment APIs.

- Integrate provisioning operation.

- Handle loading/error/empty states.

**Deliverable:** Functional frontend MVP.

Phase 5 – UX Validation

- Test login.

- Test card provisioning.

- Test payment confirmation.

- Test failed PIN.

- Test suspended card.

- Test payment failure.

- Test responsive layout.

- Test accessibility.

**Deliverable:** UX/UI release candidate.

15\. Open Decisions

| **ID** | **Decision**                                       | **Status**                              |
|--------|----------------------------------------------------|-----------------------------------------|
| UI-01  | Mobile dành cho sinh viên                          | Proposed                                |
| UI-02  | Web dành cho admin                                 | Proposed                                |
| UI-03  | Mobile sử dụng bottom navigation 4 tab             | Proposed                                |
| UI-04  | Web sử dụng sidebar dashboard                      | Proposed                                |
| UI-05  | Modern Campus Fintech visual direction             | Proposed                                |
| UI-06  | Shared design tokens                               | Accepted                                |
| UI-07  | Payment confirmation cần PIN                       | Required by current card security model |
| UI-08  | Mobile trực tiếp kết nối Simulator hay qua Gateway | Pending architecture decision           |
| UI-09  | Top-up thuộc MVP hay phase sau                     | Pending                                 |
| UI-10  | Notification realtime hay polling                  | Pending                                 |
| UI-11  | NTAG card UI                                       | Future scope                            |

16\. Final Recommendation

Nên thiết kế hai ứng dụng theo hai mục tiêu khác nhau:

**Mobile App**

- Ít màn hình.

- Ưu tiên thao tác nhanh.

- Virtual Card là trung tâm trải nghiệm.

- Wallet và Payment là các nghiệp vụ chính.

- PIN interaction phải rõ ràng, an toàn và dễ hiểu.

**Admin Web**

- Ưu tiên khả năng quản trị.

- Dữ liệu có cấu trúc.

- Table, filter và detail view.

- Provisioning phải theo dõi được từng bước.

- Các thao tác ảnh hưởng dữ liệu phải có audit trail.

Không nên bắt đầu bằng việc thiết kế tất cả màn hình chi tiết cùng lúc. Hãy xây Design System trước, sau đó hoàn thiện hai flow quan trọng nhất:

> 1\. **Admin: Create Student → Create Card → Provision Card.**
>
> 2\. **Mobile: View Card → Confirm Payment → Verify PIN → Sign → Payment Result.**

Hai flow này là xương sống trải nghiệm của Smart Student Card MVP.
