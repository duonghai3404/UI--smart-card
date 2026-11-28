> **Nguồn gốc:** [SECURITY DESIGN DOCUMENT.docx](https://docs.google.com/document/d/1p6ZvMNEsqKN4BH4NmQNtLhBN15-ar9xK/edit)  
> **Loại:** Nội dung tự động chuyển từ `.docx` sang Markdown; bản gốc tại `../source-docx/`.  
> **Lưu ý:** Có thể cần đối chiếu bản gốc đối với bảng phức tạp, hình vẽ và định dạng đặc biệt.

SMART STUDENT CARD

SECURITY DESIGN DOCUMENT

**Version:** 1.1  
**Status:** Draft  
**Scope:** Java Card Applet, Simulator Service, Backend, Flutter App, Admin Web  
**Architecture:** Java Card + jCardSim + NestJS + PostgreSQL

1\. Overview

1.1. Purpose

Tài liệu định nghĩa kiến trúc và các cơ chế bảo mật cho hệ thống Smart Student Card.

Các mục tiêu chính:

- Bảo vệ private key của từng thẻ.

- Xác thực chủ thẻ bằng PIN.

- Xác thực tính toàn vẹn và nguồn gốc của giao dịch bằng chữ ký số.

- Ngăn chặn replay attack.

- Kiểm soát vòng đời thẻ và credential.

- Bảo vệ Simulator Service và các API nội bộ.

- Đảm bảo tính toàn vẹn của dữ liệu giao dịch và ví.

1.2. Security Principles

| **Principle**                 | **Description**                                 |
|-------------------------------|-------------------------------------------------|
| Private Key Isolation         | Private key chỉ tồn tại trong Card              |
| PIN Isolation                 | PIN được xác minh tại Applet                    |
| Backend Authority             | Backend quyết định trạng thái nghiệp vụ         |
| Challenge-based Authorization | Mỗi giao dịch có challenge riêng                |
| Monotonic Counter             | Counter không được giảm hoặc quay vòng          |
| Least Privilege               | Thành phần chỉ có quyền cần thiết               |
| Defense in Depth              | Không phụ thuộc vào một cơ chế bảo mật duy nhất |
| Fail Secure                   | Không xác minh được thì từ chối                 |
| Auditability                  | Thao tác nhạy cảm phải có lịch sử               |

1.3. MVP Security Scope

**In scope:**

- ECDSA P-256.

- PIN verification bằng OwnerPIN.

- Transaction counter.

- Backend-generated challenge.

- Signature verification.

- Idempotency.

- Card lifecycle security.

- Simulator session isolation.

- Audit log.

**Out of scope:**

- Offline wallet.

- Secure messaging hoàn chỉnh cho thẻ vật lý.

- Khôi phục private key.

- Hardware Security Module (HSM).

- Sinh trắc học.

- Multi-signature authorization.

2\. Security Architecture

2.1. Trust Boundaries

Hệ thống chia thành bốn vùng:

Zone A – Client

Bao gồm Flutter App và Next.js Admin Web.

Không tin tưởng dữ liệu gửi từ Client. Client có thể bị sửa đổi, reverse engineer hoặc chạy trên thiết bị đã bị kiểm soát.

Client không được quyết định:

- Số dư ví.

- Trạng thái thanh toán.

- Trạng thái thẻ.

- Quyền Admin.

- Tính hợp lệ của chữ ký.

Zone B – Backend

Bao gồm NestJS và PostgreSQL.

Backend là nơi:

- Quản lý danh tính và quyền.

- Quản lý Card Credential.

- Tạo Payment Challenge.

- Xác minh chữ ký.

- Kiểm tra Anti-Replay.

- Ghi nhận Ledger.

- Quản lý Card Status.

Zone C – Java Card

Bao gồm Applet, OwnerPIN, EC Key Pair và Counter.

Applet chịu trách nhiệm:

- Xác thực PIN.

- Bảo vệ private key.

- Tạo chữ ký.

- Quản lý counter.

- Kiểm soát các lệnh APDU.

Zone D – Simulator

Bao gồm Java Simulator Service và jCardSim.

Simulator thực hiện mô phỏng Applet để phục vụ phát triển và kiểm thử.

**Quan trọng:** jCardSim không được xem là ranh giới bảo mật phần cứng. Không được suy luận rằng private key trong simulator có khả năng chống trích xuất tương đương thẻ Java Card vật lý.

2.2. Security Responsibility Matrix

| **Security Operation**  | **Java Card**              | **Backend**          |
|-------------------------|----------------------------|----------------------|
| PIN Verification        | Thực hiện                  | Không nhận PIN       |
| Private Key Generation  | Thực hiện                  | Yêu cầu khởi tạo     |
| Private Key Storage     | Quản lý                    | Không lưu            |
| Public Key Registration | Cung cấp public key        | Lưu và quản lý       |
| Transaction Signing     | Thực hiện                  | Không ký thay thẻ    |
| Signature Verification  | Không                      | Thực hiện            |
| Challenge Generation    | Không                      | Thực hiện            |
| Counter Increment       | Thực hiện                  | Không                |
| Counter Validation      | Không                      | Thực hiện            |
| Payment Authorization   | Không                      | Thực hiện            |
| Wallet Ledger           | Không                      | Thực hiện            |
| Card Suspension         | Có thể phản ánh trạng thái | Quyết định nghiệp vụ |

3\. Threat Model

3.1. Protected Assets

| **Asset**              | **Storage**         | **Criticality** |
|------------------------|---------------------|-----------------|
| Card Private Key       | Java Card           | Critical        |
| PIN Verification State | Java Card           | Critical        |
| PIN Retry Counter      | Java Card           | High            |
| Card Public Key        | Backend             | High            |
| Transaction Counter    | Java Card + Backend | High            |
| Payment Challenge      | Backend             | High            |
| Wallet Balance         | PostgreSQL          | Critical        |
| Ledger Transactions    | PostgreSQL          | Critical        |
| Simulator Session      | Simulator Service   | Medium          |
| Authentication Token   | Client + Backend    | High            |

3.2. Threat Catalog

| **Threat**            | **Description**              | **Mitigation**               |
|-----------------------|------------------------------|------------------------------|
| PIN Brute Force       | Dò PIN liên tục              | OwnerPIN retry limit         |
| Key Extraction        | Lấy private key              | Key isolation                |
| Card Cloning          | Sao chép danh tính thẻ       | Per-card key pair            |
| Transaction Tampering | Sửa amount hoặc merchant     | Signature                    |
| Replay Attack         | Gửi lại giao dịch            | Challenge + counter          |
| Duplicate Payment     | Xử lý giao dịch nhiều lần    | Idempotency + DB constraints |
| Session Hijacking     | Chiếm session simulator      | Authentication + isolation   |
| Privilege Escalation  | Lạm dụng quyền Admin         | RBAC                         |
| MITM                  | Can thiệp dữ liệu truyền tải | TLS                          |
| Database Tampering    | Sửa dữ liệu nghiệp vụ        | DB access control + audit    |

3.3. Security Assumptions

- Backend và PostgreSQL nằm trong môi trường được kiểm soát.

- Java Card vật lý được giả định có khả năng bảo vệ key theo đặc tính của nền tảng và nhà sản xuất.

- Client không được tin cậy tuyệt đối.

- Simulator chỉ phục vụ development/testing.

- Giao dịch thanh toán MVP cần kết nối Backend.

- Backend là nguồn dữ liệu chính thức về số dư và trạng thái thanh toán.

4\. Key Lifecycle Management

4.1. Key Architecture

Mỗi Card có một cặp khóa riêng.

| **Key**                    | **Algorithm**        | **Location**   | **Purpose**             |
|----------------------------|----------------------|----------------|-------------------------|
| Card Private Key           | EC P-256             | Java Card      | Sign transaction        |
| Card Public Key            | EC P-256             | Backend        | Verify signature        |
| Backend TLS Key            | TLS certificate key  | Infrastructure | Secure communication    |
| Backend Application Secret | Strong random secret | Secret Manager | Internal authentication |
| Profile Encryption Key     | Chưa chốt            | Chưa chốt      | Profile encryption      |

Không dùng Card Key cho mục đích TLS hoặc mã hóa profile.

Không dùng chung một private key cho nhiều Card.

4.2. Key Generation

**Nguyên tắc:** Private key được tạo tại nơi thực hiện ký, không được gửi từ Backend xuống Card.

Flow:

> 1\. Admin tạo Card Record.
>
> 2\. Backend tạo Card ở trạng thái PENDING.
>
> 3\. Backend gọi Simulator Service hoặc Card Interface.
>
> 4\. Applet thực hiện Generate Key Pair.
>
> 5\. Applet giữ private key.
>
> 6\. Applet trả public key.
>
> 7\. Backend kiểm tra public key.
>
> 8\. Backend lưu credential.
>
> 9\. Backend hoàn tất provisioning.

Public key cần được lưu kèm:

- Card ID.

- Algorithm.

- Curve.

- Key Version.

- Fingerprint.

- Created At.

- Status.

Không lưu private key trong:

- PostgreSQL.

- Redis.

- Backend log.

- Simulator REST response.

- Client storage.

4.3. Key Registration

Backend chỉ chấp nhận public key khi nó đến từ một quy trình provisioning được xác thực.

Không cho phép Client gửi một public key tùy ý rồi tự liên kết với Card ID.

Trong môi trường thẻ vật lý, cần có quy trình xác minh nguồn gốc thẻ và kênh personalization an toàn. Nếu chưa có cơ chế chứng thực phần cứng, việc đăng ký public key mới chỉ chứng minh quy trình cấp phát nội bộ đã hoàn thành, không tự chứng minh thẻ là thẻ chính hãng.

4.4. Key Rotation

Trigger:

- Nghi ngờ lộ key.

- Thay thẻ vật lý.

- Thay đổi thuật toán.

- Credential hết hạn theo chính sách.

- Thẻ bị can thiệp.

Flow:

> 1\. Backend chuyển Card sang SUSPENDED.
>
> 2\. Từ chối payment mới.
>
> 3\. Thực hiện quy trình xác thực thay thế thẻ.
>
> 4\. Applet sinh key pair mới.
>
> 5\. Backend xác minh và đăng ký public key mới.
>
> 6\. Credential cũ chuyển REVOKED.
>
> 7\. Card được kích hoạt lại sau khi hoàn thành kiểm tra.

Không ghi đè credential cũ. Phải giữ lịch sử để xác minh giao dịch trước đó.

4.5. Key Revocation

Credential có trạng thái:

- ACTIVE

- SUSPENDED

- REVOKED

- EXPIRED

Credential bị REVOKED không được dùng cho giao dịch mới.

Backend phải kiểm tra credential status tại thời điểm xác minh giao dịch.

4.6. Key Loss

Private key không thể được tái tạo từ public key.

Nếu private key bị mất:

> 1\. Suspend Card cũ.
>
> 2\. Tạo Card mới.
>
> 3\. Generate Key Pair mới.
>
> 4\. Register Public Key mới.
>
> 5\. Liên kết Card mới với Student.
>
> 6\. Giữ lịch sử giao dịch cũ.

Không được tự động thay key trong khi vẫn giữ nguyên credential identity mà không có quy trình xác thực.

5\. PIN Security

5.1. PIN Policy

| **Property**    | **Policy**            |
|-----------------|-----------------------|
| Length          | 4–8 digits            |
| Encoding        | ASCII numeric         |
| Retry Limit     | 3                     |
| Validation      | OwnerPIN              |
| Storage         | Java Card             |
| Backend Storage | Không lưu PIN         |
| Transmission    | APDU                  |
| Retry Counter   | Persistent card state |

5.2. PIN Verification Flow

> 1\. Người dùng nhập PIN.
>
> 2\. Flutter App chuyển PIN đến APDU interface.
>
> 3\. Applet nhận VERIFY_PIN.
>
> 4\. Applet gọi OwnerPIN.check().
>
> 5\. Nếu đúng, đánh dấu PIN validated.
>
> 6\. Nếu sai, OwnerPIN giảm số lần thử.
>
> 7\. Nếu hết số lần thử, PIN bị block.

Backend không cần nhận PIN.

5.3. Retry Policy

| **Remaining Attempts** | **Result**       |
|------------------------|------------------|
| 3                      | Normal           |
| 2                      | Warning          |
| 1                      | Critical warning |
| 0                      | Blocked          |

Retry counter không được reset khi:

- SELECT Applet.

- Ngắt kết nối.

- Khởi động lại ứng dụng.

- Tạo Simulator Session mới.

- Reset thông thường nếu thẻ cần giữ trạng thái retry.

Việc bảo toàn retry counter phải được kiểm chứng trên nền tảng Java Card mục tiêu.

5.4. PIN Validation Scope

PIN validation không nên tồn tại vô thời hạn.

Đề xuất:

- Chỉ duy trì trong phạm vi tương tác cần thiết.

- Clear validation khi Applet bị deselect hoặc reset theo chính sách.

- Không lưu PIN plaintext vào persistent memory.

- Không log APDU chứa PIN.

- Không lưu PIN trong Flutter SharedPreferences hoặc Secure Storage.

Nếu cần giữ trạng thái xác thực qua nhiều APDU, cần định nghĩa rõ lifecycle của trạng thái đó.

5.5. PIN Change

Flow:

> 1\. Xác minh PIN cũ.
>
> 2\. Nhận PIN mới.
>
> 3\. Kiểm tra độ dài và format.
>
> 4\. Gọi OwnerPIN.update().
>
> 5\. Clear hoặc duy trì validation theo chính sách đã định nghĩa.
>
> 6\. Trả kết quả.

PIN mới không được gửi đến Backend.

5.6. PIN Unblock

MVP không hỗ trợ Backend tự reset retry counter.

Nếu PIN bị block:

- Thực hiện quy trình hỗ trợ thay thẻ.

- Hoặc bổ sung quy trình quản trị an toàn ở phiên bản sau.

Không triển khai UNBLOCK_PIN chỉ dựa trên Card ID hoặc một request từ Admin.

5.7. PIN Transport Security

OwnerPIN bảo vệ quá trình kiểm tra PIN bên trong Applet, nhưng không tự bảo vệ dữ liệu PIN trên đường truyền APDU.

Cần phân biệt:

- TLS bảo vệ Client ↔ Backend.

- TLS không bảo vệ Client ↔ Card.

- PIN có thể bị lộ nếu thiết bị Client hoặc reader bị kiểm soát.

- Với thẻ vật lý, cần đánh giá secure messaging và môi trường nhập PIN.

6\. Digital Signature

6.1. Purpose

Chữ ký số chứng minh rằng payload giao dịch đã được ký bằng private key tương ứng với public key đã đăng ký.

Chữ ký không tự chứng minh:

- Danh tính thực của người cầm thẻ.

- Số dư ví.

- Tính hợp pháp của merchant.

- Giao dịch đã được Backend hoàn tất.

6.2. Algorithm

| **Property**     | **Value**      |     |     |
|------------------|----------------|-----|-----|
| Key Type         | Elliptic Curve |     |     |
| Curve            | secp256r1      |     |     |
| Signature        | ECDSA          |     |     |
| Hash             | SHA-256        |     |     |
| Output           | R              |     | S   |
| Signature Length | 64 bytes       |     |     |

Cần kiểm tra API thực tế của Java Card và jCardSim.

Nếu API trả DER, phải chuyển đổi sang fixed-width R(32) \|\| S(32) trước khi trả về Backend.

Backend phải xác minh đúng encoding và curve.

6.3. Canonical Signed Payload

MVP sử dụng binary payload có định dạng cố định:

| **Field**     | **Size** | **Description**     |
|---------------|----------|---------------------|
| Domain        | 16 bytes | Domain separation   |
| Version       | 1 byte   | Protocol version    |
| Payment ID    | 16 bytes | UUID binary         |
| Card ID       | 16 bytes | UUID binary         |
| Amount        | 8 bytes  | Unsigned big-endian |
| Currency      | 3 bytes  | ASCII               |
| Merchant Hash | 32 bytes | SHA-256             |
| Challenge     | 32 bytes | Random challenge    |
| Expires At    | 8 bytes  | Unix timestamp      |
| Counter       | 4 bytes  | Unsigned big-endian |

Tổng payload: **137 bytes**.

Applet nhận 133 bytes từ Client/Backend và tự thêm counter 4 bytes trước khi ký.

Domain identifier:

SSC:PAYMENT:V1

Phần còn lại của trường Domain được padding bằng byte 0.

Các bên phải sử dụng cùng một canonical serialization implementation/specification.

Không được ký JSON tùy ý vì thứ tự field, encoding và format số có thể khác nhau.

6.4. Signing Flow

> 1\. Backend tạo Payment Request.
>
> 2\. Backend tạo challenge 32 bytes bằng CSPRNG.
>
> 3\. Backend lưu payment và payload gốc.
>
> 4\. Client nhận thông tin thanh toán.
>
> 5\. Người dùng xác nhận giao dịch và nhập PIN.
>
> 6\. Applet xác minh PIN.
>
> 7\. Applet tăng transaction counter.
>
> 8\. Applet xây dựng canonical payload.
>
> 9\. Applet ký payload.
>
> 10\. Applet trả counter và signature.
>
> 11\. Client gửi kết quả đến Backend.
>
> 12\. Backend xác minh.

6.5. Backend Verification

Backend thực hiện:

> 1\. Tìm Payment Request.
>
> 2\. Kiểm tra Payment Status.
>
> 3\. Kiểm tra Card Status.
>
> 4\. Kiểm tra Credential Status.
>
> 5\. Lấy Public Key đã đăng ký.
>
> 6\. Kiểm tra challenge.
>
> 7\. Kiểm tra payment ID và card ID.
>
> 8\. Kiểm tra amount và currency.
>
> 9\. Kiểm tra merchant hash.
>
> 10\. Kiểm tra thời hạn challenge.
>
> 11\. Kiểm tra counter.
>
> 12\. Xác minh ECDSA.
>
> 13\. Thực hiện payment authorization và ledger posting.

Backend phải lấy dữ liệu chuẩn từ Payment Request đã lưu, không tin payload do Client tự gửi.

6.6. Signature Domain Separation

Domain separation giúp ngăn một chữ ký hợp lệ trong một protocol bị tái sử dụng trong protocol khác.

Mọi bên phải ký đúng chuỗi:

DOMAIN \|\| CANONICAL_PAYMENT_PAYLOAD

Không được bỏ domain prefix ở Backend khi verify.

7\. Anti-Replay Protection

7.1. Objective

Ngăn một chữ ký hợp lệ được tái sử dụng để tạo nhiều giao dịch.

MVP dùng bốn lớp:

> 1\. Challenge.
>
> 2\. Transaction Counter.
>
> 3\. Idempotency.
>
> 4\. Payment State.

7.2. Challenge Management

Backend sinh challenge bằng CSPRNG.

Yêu cầu:

- 32 bytes.

- Gắn với một Payment ID.

- Gắn với một Card ID.

- Có thời hạn.

- Chỉ sử dụng một lần.

- Không tái sử dụng challenge cũ.

Challenge cần được lưu ở dạng có thể đối chiếu an toàn. Có thể lưu hash nếu Backend có thể xác minh payload nhận được mà không cần trả lại challenge cho bên khác.

7.3. Transaction Counter

Counter:

- 32-bit unsigned integer.

- Được lưu trong Card.

- Tăng trước khi ký.

- Không giảm.

- Không wrap.

- Không reset khi reset thông thường.

- Không được Client tự cung cấp giá trị counter.

Nếu counter đạt 0xFFFFFFFF, Applet từ chối ký và yêu cầu quy trình thay thẻ hoặc thay credential.

Counter có thể có khoảng trống nếu thao tác ký thất bại sau khi tăng. Đây là hành vi chấp nhận được.

7.4. Counter Validation

Backend lưu:

> CardSecurityState  
> ├── card_id  
> ├── last_accepted_counter  
> ├── last_signature_at  
> └── updated_at

Điều kiện:

> incoming_counter \> last_accepted_counter

MVP yêu cầu serialize signing operation trên từng Card.

Nếu giao dịch có counter 12 được chấp nhận trước giao dịch counter 11, giao dịch counter 11 sẽ bị từ chối.

7.5. Challenge + Counter + Idempotency

| **Layer**     | **Prevents**                        |
|---------------|-------------------------------------|
| Challenge     | Reusing a signed payment request    |
| Counter       | Old or out-of-order card signatures |
| Idempotency   | Duplicate processing                |
| Payment State | Completing the same payment twice   |

Không một cơ chế đơn lẻ nào thay thế được các cơ chế còn lại.

7.6. Atomic Payment Processing

Quy trình:

> 1\. Verify signature trước transaction database.
>
> 2\. Mở PostgreSQL transaction.
>
> 3\. Lock Payment Request.
>
> 4\. Lock Card Security State.
>
> 5\. Kiểm tra Payment vẫn PENDING.
>
> 6\. Kiểm tra Challenge chưa được consume.
>
> 7\. Kiểm tra Counter hợp lệ.
>
> 8\. Consume Challenge.
>
> 9\. Update Last Accepted Counter.
>
> 10\. Ghi Ledger Transaction.
>
> 11\. Update Payment thành COMPLETED.
>
> 12\. Commit.

Nếu bất kỳ bước nào thất bại, rollback toàn bộ.

Không gọi Simulator Service trong PostgreSQL transaction.

Nếu hai request đồng thời cùng sử dụng một challenge, chỉ một request được phép hoàn tất.

8\. Card Lifecycle Security

8.1. Card State

| **State**     | **Meaning**   |
|---------------|---------------|
| UNINITIALIZED | Chưa khởi tạo |
| INITIALIZED   | Đã khởi tạo   |
| ACTIVE        | Được sử dụng  |
| SUSPENDED     | Tạm khóa      |
| BLOCKED       | Bị khóa       |
| TERMINATED    | Hủy vĩnh viễn |

Phải phân biệt trạng thái Applet và trạng thái nghiệp vụ Backend.

Backend là nguồn chính thức để quyết định Card có được phép thực hiện nghiệp vụ hay không.

8.2. Provisioning

> 1\. Admin tạo Card Record.
>
> 2\. Backend xác minh quyền.
>
> 3\. Applet được khởi tạo.
>
> 4\. Applet sinh Key Pair.
>
> 5\. Backend nhận Public Key.
>
> 6\. Backend đăng ký Credential.
>
> 7\. Backend xác minh provisioning.
>
> 8\. Card được chuyển sang ACTIVE.

Nếu thất bại, Card không được kích hoạt.

8.3. Suspend

Khi thẻ mất hoặc có dấu hiệu bị lộ:

- Backend chuyển Card sang SUSPENDED.

- Payment mới bị từ chối.

- Credential có thể chuyển sang SUSPENDED.

- Ghi Security Event.

- Giữ lịch sử giao dịch.

8.4. Terminate

TERMINATED là trạng thái cuối cùng.

Không cho phép tái kích hoạt credential cũ.

Nếu cần cấp thẻ mới, tạo Card Record mới.

9\. Simulator Security

9.1. Security Model

Simulator chỉ được sử dụng cho:

- Development.

- Integration Testing.

- APDU Testing.

- Signature Testing.

- Security Regression Testing.

Không sử dụng simulator làm kho private key production.

9.2. Session Isolation

Mỗi virtual card có session riêng.

> SimulatorSession  
> ├── session_id  
> ├── card_id  
> ├── simulator_instance  
> ├── status  
> ├── created_at  
> ├── last_activity_at  
> └── expires_at

Yêu cầu:

- Session gắn với đúng Card ID.

- Không truy cập chéo session.

- Session ID đủ khó đoán.

- Session có thời hạn.

- Backend xác thực quyền trước khi gửi APDU.

- Không trả private key qua REST API.

- Không log PIN.

9.3. Simulator Restart

Session metadata không đồng nghĩa với card state persistence.

Nếu process restart và jCardSim mất state:

- Session cũ phải invalidated.

- Backend không được tiếp tục sử dụng Public Key cũ với một key pair mới.

- Phải xác định card state đã mất hay còn phục hồi được.

- Nếu không phục hồi được, thực hiện quy trình provisioning lại.

MVP nên định nghĩa rõ Simulator Service là stateful process và có recovery policy riêng.

9.4. Service-to-Service Security

- Chỉ Backend được gọi Simulator API.

- Không expose Simulator trực tiếp ra Internet.

- Dùng private network.

- Service authentication.

- TLS nếu giao tiếp qua network không tin cậy.

- Rate limit.

- Request validation.

- Audit log.

10\. Backend Security

10.1. Authentication

- Access token có thời hạn ngắn.

- Refresh token có thể revoke.

- Không lưu plaintext refresh token.

- Không log token.

- Kiểm tra token audience, issuer và expiry.

10.2. Authorization

| **Role** | **Permission**               |
|----------|------------------------------|
| STUDENT  | Xem hồ sơ, thực hiện payment |
| ADMIN    | Quản lý sinh viên và thẻ     |
| OPERATOR | Thao tác nghiệp vụ được cấp  |
| SYSTEM   | Giao tiếp nội bộ             |

Các hành động nhạy cảm phải được kiểm soát bằng permission cụ thể, không chỉ dựa trên tên role.

10.3. Database Security

- Không lưu PIN.

- Không lưu Card Private Key.

- Không lưu plaintext secret.

- Sử dụng database role có quyền tối thiểu.

- Mã hóa backup.

- Giới hạn network access.

- Không hard-delete ledger transaction.

- Sử dụng unique constraint cho các định danh chống duplicate.

10.4. Sensitive Logging

Không log:

- PIN.

- Private Key.

- Access Token.

- Refresh Token.

- Full APDU nhạy cảm.

- Encryption Key.

- Sensitive Student Information không cần thiết.

Có thể log:

- Card ID.

- Payment ID.

- Event Type.

- Result.

- Timestamp.

- Correlation ID.

- Error Code.

11\. Audit & Security Events

11.1. Event Catalog

| **Event**                     | **Severity** |
|-------------------------------|--------------|
| PIN_VERIFICATION_FAILED       | Medium       |
| PIN_BLOCKED                   | High         |
| CARD_SUSPENDED                | High         |
| CARD_TERMINATED               | Critical     |
| SIGNATURE_VERIFICATION_FAILED | High         |
| REPLAY_ATTACK_DETECTED        | Critical     |
| COUNTER_ROLLBACK_DETECTED     | Critical     |
| INVALID_SESSION_ACCESS        | High         |
| KEY_ROTATION                  | High         |
| PROVISIONING_FAILED           | Medium       |

11.2. Security Event Schema

> SecurityEvent  
> ├── id  
> ├── actor_id  
> ├── card_id  
> ├── event_type  
> ├── severity  
> ├── source  
> ├── correlation_id  
> ├── metadata  
> ├── created_at  
> └── ip_address

Metadata không được chứa secret.

11.3. Monitoring

Cần cảnh báo:

- Nhiều lần PIN failure.

- Nhiều lần signature verification failure.

- Challenge reuse.

- Counter rollback.

- Một session truy cập nhiều Card ID.

- Admin thực hiện số lượng lớn thao tác nhạy cảm.

- Simulator restart bất thường.

12\. Security Test Plan

12.1. PIN Tests

| **Test**                      | **Expected**                      |
|-------------------------------|-----------------------------------|
| Correct PIN                   | Success                           |
| Wrong PIN                     | Failure                           |
| Three wrong attempts          | Blocked                           |
| SELECT after failure          | Retry count unchanged             |
| Reset card                    | Retry count preserved theo policy |
| Change PIN with wrong old PIN | Rejected                          |
| Change PIN successfully       | New PIN works                     |
| PIN appears in logs           | Must not happen                   |

12.2. Key Tests

| **Test**                    | **Expected**        |
|-----------------------------|---------------------|
| Generate key pair           | Success             |
| Read public key             | Valid               |
| Export private key          | Unsupported         |
| Sign payload                | Success             |
| Verify with Backend         | Success             |
| Verify with wrong key       | Failure             |
| Revoke credential           | Payment rejected    |
| Generate keys for two cards | Different key pairs |

12.3. Signature Tests

| **Test**                   | **Expected** |
|----------------------------|--------------|
| Valid signature            | Accepted     |
| Modified amount            | Rejected     |
| Modified merchant          | Rejected     |
| Modified payment ID        | Rejected     |
| Modified challenge         | Rejected     |
| Modified counter           | Rejected     |
| Wrong domain               | Rejected     |
| Invalid signature encoding | Rejected     |

12.4. Anti-Replay Tests

| **Test**                       | **Expected**           |
|--------------------------------|------------------------|
| Reuse challenge                | Rejected               |
| Reuse payment ID               | No duplicate           |
| Counter lower than accepted    | Rejected               |
| Counter equal to accepted      | Rejected               |
| Expired challenge              | Rejected               |
| Concurrent duplicate request   | One successful payment |
| Same signature submitted twice | One ledger transaction |

12.5. Simulator Tests

| **Test**                    | **Expected**                      |
|-----------------------------|-----------------------------------|
| Access unauthorized session | Rejected                          |
| Access another card session | Rejected                          |
| Invalid session ID          | Rejected                          |
| Restart simulator           | Session invalidated if state lost |
| New key with old credential | Rejected                          |
| PIN in logs                 | Must not appear                   |

13\. Security Acceptance Criteria

MVP đạt yêu cầu khi:

> 1\. Private key được tạo và giữ trong Card.
>
> 2\. Backend chỉ lưu Public Key.
>
> 3\. PIN được xác minh bởi Applet.
>
> 4\. Retry counter được bảo toàn theo chính sách.
>
> 5\. Applet ký đúng canonical payload.
>
> 6\. Backend xác minh được ECDSA signature.
>
> 7\. Payload bị thay đổi sẽ bị từ chối.
>
> 8\. Challenge chỉ sử dụng một lần.
>
> 9\. Counter không giảm hoặc wrap.
>
> 10\. Một Payment không thể được hoàn tất hai lần.
>
> 11\. Simulator session được cô lập theo Card ID.
>
> 12\. Không có PIN/private key trong log.
>
> 13\. Card SUSPENDED không thể thanh toán.
>
> 14\. Ledger được cập nhật nguyên tử.

14\. Open Decisions

| **ID** | **Decision**                     | **Status**           |
|--------|----------------------------------|----------------------|
| SEC-01 | Java Card API hỗ trợ ECDSA P-256 | Prototype required   |
| SEC-02 | Signature output format          | Prototype required   |
| SEC-03 | AES-GCM support                  | Not required for MVP |
| SEC-04 | Secure Messaging                 | Future scope         |
| SEC-05 | PIN Unblock                      | Replace card in MVP  |
| SEC-06 | Counter persistence              | Prototype required   |
| SEC-07 | Simulator persistence            | Prototype required   |
| SEC-08 | Profile encryption key ownership | Not decided          |
| SEC-09 | Backend HSM                      | Future assessment    |

15\. Implementation Roadmap

Phase 1 – Key Prototype

- Tạo EC Key Pair.

- Kiểm tra private key isolation.

- Ký payload.

- Verify bằng Node.js.

- Kiểm tra key persistence.

Phase 2 – PIN Prototype

- OwnerPIN.

- Retry limit.

- PIN blocked.

- PIN change.

- Deselect/reset behavior.

Phase 3 – Signature Protocol

- Canonical payload.

- Domain separation.

- ECDSA.

- Signature encoding.

- Backend verification.

Phase 4 – Anti-Replay

- Challenge generation.

- Expiration.

- One-time consumption.

- Counter validation.

- Idempotency.

- Concurrent request tests.

Phase 5 – System Security

- Authentication.

- Authorization.

- Session isolation.

- Audit logging.

- Security monitoring.

- Recovery testing.

16\. Final Architecture Decision

MVP sử dụng mô hình:

**Java Card**

- OwnerPIN.

- Per-card EC Key Pair.

- ECDSA P-256.

- Transaction Counter.

**Backend**

- Challenge generation.

- Public Key registry.

- Signature verification.

- Anti-Replay.

- Idempotency.

- Payment authorization.

- Ledger.

**Simulator**

- APDU execution.

- Virtual card state.

- Session isolation.

- Development/testing only.

**PostgreSQL**

- Card credential.

- Security state.

- Payment challenge.

- Audit event.

- Ledger transaction.

Nguyên tắc quan trọng nhất: Java Card chứng minh quyền sở hữu private key; Backend quyết định giao dịch có được phép hoàn tất hay không.

Không triển khai Offline Wallet hoặc các tính năng mật mã mở rộng trước khi hoàn thiện và kiểm thử thành công luồng PIN → Sign → Verify → Anti-Replay → Ledger.
