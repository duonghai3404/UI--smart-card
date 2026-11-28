> **Nguồn gốc:** [SECURITY DESIGN DOCUMENT_2.docx](https://docs.google.com/document/d/1AEuxUvxqazdQegxiiuNVmWb01Wl_2ZDf/edit)  
> **Loại:** Nội dung tự động chuyển từ `.docx` sang Markdown; bản gốc tại `../source-docx/`.  
> **Lưu ý:** Có thể cần đối chiếu bản gốc đối với bảng phức tạp, hình vẽ và định dạng đặc biệt.

SMART STUDENT CARD

SECURITY DESIGN DOCUMENT

**Version:** 1.0  
**Status:** Draft  
**Scope:** Java Card Applet, Simulator Service, Backend, Flutter App, Admin Web  
**Technology:** Java Card, jCardSim, NestJS, PostgreSQL, Flutter, Next.js

1\. Mục tiêu và phạm vi bảo mật

1.1. Mục tiêu

Security Design định nghĩa các cơ chế bảo vệ cho hệ thống Smart Student Card, tập trung vào:

> 1\. Quản lý vòng đời khóa mật mã (Key Lifecycle).
>
> 2\. Xác thực PIN và chống dò PIN (PIN Security).
>
> 3\. Xác thực giao dịch bằng chữ ký số (Digital Signature).
>
> 4\. Chống replay attack và giả mạo giao dịch (Anti-Replay).
>
> 5\. Bảo vệ vòng đời thẻ (Card Lifecycle Security).
>
> 6\. Bảo vệ giao tiếp giữa các thành phần.
>
> 7\. Quản lý sự kiện bảo mật và xử lý sự cố.

1.2. Nguyên tắc thiết kế

| **Nguyên tắc**          | **Mô tả**                                                          |
|-------------------------|--------------------------------------------------------------------|
| Private key isolation   | Private key không được rời khỏi Java Card                          |
| PIN isolation           | Backend không nhận hoặc lưu PIN dạng plaintext                     |
| Backend authoritative   | Backend là nguồn dữ liệu chính thức về trạng thái thẻ và giao dịch |
| Challenge-based signing | Mỗi giao dịch cần một challenge riêng                              |
| Monotonic counter       | Transaction counter không được giảm hoặc quay vòng                 |
| Least privilege         | Mỗi thành phần chỉ được thực hiện các thao tác cần thiết           |
| Fail secure             | Khi không xác minh được, từ chối giao dịch                         |
| Auditability            | Các thao tác nhạy cảm phải có audit log                            |

1.3. Ngoài phạm vi

Phiên bản MVP chưa triển khai:

- Offline wallet có số dư được lưu trực tiếp trên thẻ.

- Chuyển tiền P2P không cần Backend.

- Khôi phục private key đã mất.

- Xác thực danh tính bằng CCCD/NFC.

- Secure Element hoặc HSM chuyên dụng cho toàn bộ Backend.

2\. Threat Model

2.1. Tài sản cần bảo vệ

| **Asset**            | **Nơi lưu trữ**              | **Mức độ** |
|----------------------|------------------------------|------------|
| Card Private Key     | Java Card                    | Critical   |
| Card PIN             | Java Card thông qua OwnerPIN | Critical   |
| Card Public Key      | Backend                      | High       |
| Transaction Counter  | Java Card và Backend         | High       |
| Payment Challenge    | Backend                      | High       |
| Student Information  | Backend                      | High       |
| Wallet Balance       | PostgreSQL                   | Critical   |
| Transaction Ledger   | PostgreSQL                   | Critical   |
| Simulator Session    | Simulator Service            | Medium     |
| Authentication Token | Client / Backend             | High       |

2.2. Các đối tượng tấn công

- Người sử dụng cố tình nhập sai PIN nhiều lần.

- Người nhặt được thẻ bị mất.

- Người có quyền truy cập điện thoại của sinh viên.

- Ứng dụng client bị sửa đổi hoặc reverse engineer.

- Kẻ tấn công gửi lại một request thanh toán đã ký.

- Kẻ tấn công thay đổi số tiền hoặc merchant trong request.

- Kẻ tấn công giả mạo card ID hoặc public key.

- Kẻ tấn công chiếm quyền truy cập Simulator Service.

- Nhân viên quản trị lạm dụng quyền cấp phát hoặc khóa thẻ.

2.3. Threat Matrix

| **Threat**            | **Mục tiêu tấn công**       | **Biện pháp**                           |
|-----------------------|-----------------------------|-----------------------------------------|
| PIN Brute Force       | Dò PIN                      | OwnerPIN, giới hạn số lần thử           |
| Key Extraction        | Trích xuất private key      | Key isolation, không export private key |
| Transaction Tampering | Sửa amount/merchant         | Digital signature                       |
| Replay Attack         | Gửi lại giao dịch           | Challenge, counter, idempotency         |
| Card Cloning          | Sao chép thông tin thẻ      | Private key authentication              |
| Session Hijacking     | Chiếm phiên Simulator       | Authentication, session isolation       |
| Privilege Escalation  | Lạm dụng quyền Admin        | RBAC, audit log                         |
| Database Compromise   | Đọc hoặc sửa dữ liệu        | Access control, encryption, backup      |
| MITM                  | Thay đổi dữ liệu truyền tải | TLS, request authentication             |

3\. Security Architecture

3.1. Trust Boundary

Hệ thống có bốn vùng tin cậy:

Zone 1 – Client Environment

Bao gồm:

- Flutter Student App.

- Next.js Admin Web.

- NFC Reader hoặc PC/SC Bridge.

Không mặc định tin cậy dữ liệu từ Client.

Client không được phép tự quyết định:

- Số dư ví.

- Trạng thái thẻ.

- Trạng thái giao dịch.

- Quyền truy cập chức năng quản trị.

Zone 2 – Backend Environment

Bao gồm:

- NestJS API.

- PostgreSQL.

- Authentication Service.

- Payment Service.

- Card Management Service.

Backend chịu trách nhiệm:

- Xác minh chữ ký.

- Quản lý challenge.

- Kiểm tra transaction counter.

- Quản lý trạng thái thẻ.

- Ghi nhận giao dịch.

Zone 3 – Java Card Environment

Bao gồm:

- Java Card Applet.

- OwnerPIN.

- EC Key Pair.

- Transaction Counter.

- Signature Engine.

Đây là nơi lưu trữ private key và thực hiện ký giao dịch.

Zone 4 – Simulator Environment

Bao gồm:

- Java Simulator Service.

- jCardSim.

- Virtual Card Session.

Simulator được xem là môi trường mô phỏng phục vụ phát triển và kiểm thử.

Không được coi simulator là môi trường bảo mật tương đương một thẻ Java Card vật lý.

3.2. Security Flow

<img src="../assets/security-design-v1.0/media/a440fd52abf7af44dd427c987b5ad0f9d5128cf2.png" style="width:6.5in;height:7.11458in" />

4\. Key Lifecycle Management

4.1. Key Architecture

Mỗi thẻ có một cặp khóa mật mã riêng biệt.

**Algorithm mục tiêu:**

- Key Type: Elliptic Curve Cryptography.

- Curve: NIST P-256 / secp256r1.

- Signature: ECDSA.

- Hash: SHA-256.

| **Key**                    | **Location**           | **Purpose**             |
|----------------------------|------------------------|-------------------------|
| Card Private Key           | Java Card              | Ký giao dịch            |
| Card Public Key            | Backend                | Xác minh chữ ký         |
| Backend TLS Private Key    | Backend Infrastructure | TLS                     |
| Backend Application Secret | Secret Manager         | Ký hoặc xác thực nội bộ |
| Profile Encryption Key     | Chưa chốt              | Mã hóa dữ liệu hồ sơ    |

Card Private Key và Backend Private Key là hai loại khóa độc lập, không được sử dụng thay thế cho nhau.

4.2. Key Generation

Private key được tạo trực tiếp bên trong Java Card.

Quy trình:

> 1\. Backend tạo Card Record với trạng thái PENDING.
>
> 2\. Backend yêu cầu Applet tạo Key Pair.
>
> 3\. Applet sinh EC Key Pair.
>
> 4\. Private key được giữ bên trong Card.
>
> 5\. Applet trả về Public Key.
>
> 6\. Backend lưu Public Key.
>
> 7\. Backend kiểm tra tính hợp lệ của Public Key.
>
> 8\. Backend hoàn thành quá trình provisioning.

**Security Requirements:**

- Không truyền private key qua APDU.

- Không lưu private key trong PostgreSQL.

- Không lưu private key trong log.

- Không gửi private key về Simulator Service API response.

- Không sử dụng chung một cặp khóa cho nhiều thẻ.

Với simulator, private key có thể tồn tại trong bộ nhớ hoặc trạng thái mô phỏng của jCardSim. Đây không phải bảo đảm chống trích xuất như phần cứng Java Card thực tế.

4.3. Key Registration

Backend cần lưu:

> CardCredential  
> ├── id  
> ├── card_id  
> ├── public_key  
> ├── algorithm  
> ├── curve  
> ├── key_version  
> ├── fingerprint  
> ├── created_at  
> ├── revoked_at  
> └── status

Public Key phải được liên kết với đúng Card ID.

Backend không được tin tưởng Public Key do Client gửi kèm một giao dịch.

4.4. Key Rotation

Key Rotation được thực hiện khi:

- Nghi ngờ private key bị lộ.

- Thẻ cần thay thế.

- Thuật toán hoặc phiên bản khóa cần nâng cấp.

- Thẻ có dấu hiệu bị can thiệp.

Quy trình:

> 1\. Backend chuyển thẻ sang trạng thái SUSPENDED.
>
> 2\. Backend khởi tạo quy trình thay thế khóa.
>
> 3\. Thẻ tạo cặp khóa mới.
>
> 4\. Backend xác minh public key mới.
>
> 5\. Backend ghi nhận credential mới.
>
> 6\. Credential cũ chuyển sang REVOKED.
>
> 7\. Thẻ được kích hoạt lại sau khi hoàn thành kiểm tra.

Không được ghi đè credential cũ mà không giữ lịch sử.

4.5. Key Revocation

Một credential có thể có các trạng thái:

- ACTIVE

- SUSPENDED

- REVOKED

- EXPIRED

Khi credential bị revoke:

- Không chấp nhận chữ ký từ public key đó.

- Không cho phép giao dịch mới.

- Ghi nhận security event.

- Giữ lịch sử giao dịch trước đó để phục vụ đối soát.

4.6. Key Loss

Không có quy trình khôi phục private key từ Backend.

Nếu private key bị mất:

> 1\. Khóa thẻ cũ.
>
> 2\. Tạo thẻ mới.
>
> 3\. Sinh Key Pair mới.
>
> 4\. Đăng ký Public Key mới.
>
> 5\. Liên kết thẻ mới với sinh viên.
>
> 6\. Giữ nguyên lịch sử giao dịch và ví ở Backend.

5\. PIN Security

5.1. PIN Policy

| **Property**     | **Value**            |
|------------------|----------------------|
| PIN Length       | 4–8 bytes            |
| PIN Format       | Numeric ASCII        |
| Maximum Attempts | 3                    |
| Storage          | OwnerPIN             |
| Backend Storage  | Không lưu PIN        |
| PIN Transmission | APDU đến Card        |
| Retry Counter    | Quản lý bởi OwnerPIN |

PIN là dữ liệu bí mật của chủ thẻ.

Backend chỉ được biết kết quả xác thực nếu nghiệp vụ cần, không được nhận PIN plaintext.

5.2. PIN Verification

Quy trình:

> 1\. Người dùng nhập PIN trên Flutter App.
>
> 2\. Client gửi lệnh VERIFY_PIN đến Card.
>
> 3\. Applet gọi OwnerPIN.check().
>
> 4\. Nếu PIN chính xác:

- Applet cho phép thực hiện thao tác yêu cầu PIN.

- OwnerPIN đánh dấu trạng thái validated.

> 5\. Nếu PIN sai:

- Giảm số lần thử còn lại.

- Trả về Status Word tương ứng.

> 6\. Nếu hết số lần thử:

- PIN chuyển sang trạng thái blocked.

5.3. PIN Retry Policy

| **Attempts Remaining** | **Behavior**          |
|------------------------|-----------------------|
| 3                      | Bình thường           |
| 2                      | Cảnh báo              |
| 1                      | Cảnh báo nghiêm trọng |
| 0                      | Block PIN             |

Không cho phép Client tự tăng lại số lần thử.

Không reset retry counter bằng cách:

- Khởi động lại ứng dụng.

- Ngắt kết nối NFC.

- Tạo session mới.

- Gửi lại SELECT APDU.

Retry counter phải được quản lý bởi cơ chế persistent của thẻ.

5.4. PIN Validation Scope

PIN validation không nên được xem là một trạng thái xác thực vĩnh viễn.

Đề xuất:

- Chỉ có hiệu lực trong phiên tương tác cần thiết.

- Xóa trạng thái validated khi Applet bị deselect hoặc reset theo lifecycle đã định nghĩa.

- Yêu cầu xác thực lại khi cần.

- Không giữ PIN plaintext trong persistent memory.

Cần kiểm tra chính xác hành vi của OwnerPIN và cơ chế clear-on-deselect trên nền tảng Java Card mục tiêu.

5.5. PIN Change

Quy trình:

> 1\. Người dùng nhập PIN cũ.
>
> 2\. Applet xác minh PIN cũ.
>
> 3\. Người dùng nhập PIN mới.
>
> 4\. Applet kiểm tra chính sách PIN.
>
> 5\. Applet cập nhật PIN bằng OwnerPIN.update().
>
> 6\. Applet reset trạng thái validation theo chính sách đã chọn.
>
> 7\. Backend chỉ ghi nhận sự kiện đổi PIN thành công, không ghi nhận PIN.

5.6. PIN Unblock

MVP không hỗ trợ Backend tự ý reset PIN.

Khi PIN bị block:

- Người dùng phải thực hiện quy trình hỗ trợ cấp lại hoặc thay thế thẻ.

- Nếu bổ sung chức năng unblock trong tương lai, cần một quy trình xác thực quản trị bằng khóa hoặc secure channel riêng.

- Không được tạo một APDU UNBLOCK_PIN không có cơ chế xác thực quản trị.

5.7. PIN Security Risks

Một điểm quan trọng: PIN được nhập trên điện thoại và truyền qua APDU không tự động được mã hóa.

Do đó:

- TLS chỉ bảo vệ kết nối Internet giữa Client và Backend.

- TLS không bảo vệ APDU giữa điện thoại và thẻ.

- Thiết bị Client bị malware có thể ghi nhận PIN.

- Reader hoặc môi trường NFC bị kiểm soát có thể quan sát dữ liệu APDU.

Đối với thẻ vật lý, cần đánh giá secure messaging hoặc cơ chế bảo vệ tương đương nếu yêu cầu bảo mật cao. Không được mặc định rằng chỉ dùng OwnerPIN là đủ để chống thiết bị đọc độc hại.

6\. Digital Signature Security

6.1. Mục tiêu

Digital Signature chứng minh rằng giao dịch đã được một thẻ sở hữu private key tương ứng phê duyệt.

Chữ ký không tự xác nhận:

- Người sử dụng là ai ngoài đời thực.

- Merchant có hợp pháp hay không.

- Số dư ví còn đủ hay không.

- Giao dịch đã được thanh toán thành công hay chưa.

Các kiểm tra nghiệp vụ này vẫn thuộc Backend.

6.2. Signature Algorithm

| **Property**       | **Value**     |     |     |
|--------------------|---------------|-----|-----|
| Key Algorithm      | EC            |     |     |
| Curve              | secp256r1     |     |     |
| Signature          | ECDSA         |     |     |
| Hash               | SHA-256       |     |     |
| Signature Encoding | Fixed-width R |     | S   |
| Signature Size     | 64 bytes      |     |     |

Nếu Java Card API trả về chữ ký dạng DER, Applet hoặc lớp tích hợp cần chuẩn hóa về định dạng R(32) \|\| S(32).

Backend phải sử dụng đúng định dạng khi xác minh.

6.3. Signed Payload

Payload cần có cấu trúc nhị phân thống nhất.

| **Field**        | **Size** | **Description**     |
|------------------|----------|---------------------|
| Domain           | 16 bytes | Protocol identifier |
| Protocol Version | 1 byte   | Version             |
| Payment ID       | 16 bytes | UUID                |
| Card ID          | 16 bytes | UUID                |
| Amount           | 8 bytes  | Unsigned big-endian |
| Currency         | 3 bytes  | ASCII, ví dụ VND    |
| Merchant Hash    | 32 bytes | SHA-256             |
| Challenge        | 32 bytes | Random nonce        |
| Expires At       | 8 bytes  | Unix timestamp      |
| Counter          | 4 bytes  | Monotonic counter   |

Domain identifier đề xuất:

SSC:PAYMENT:V1

Có thể padding phần còn lại bằng byte 0 để tạo trường cố định 16 bytes.

Tổng kích thước payload là 137 bytes.

Trong đó:

- Dữ liệu Backend/Client cung cấp: 133 bytes.

- Counter do Applet tự sinh: 4 bytes.

- Tổng dữ liệu được ký: 137 bytes.

**Lưu ý:** Đây là cấu trúc đề xuất mới có domain separation. Cần đồng bộ lại APDU Specification trước khi triển khai. Không sử dụng đồng thời kích thước 120 bytes của thiết kế cũ và cấu trúc mới này.

6.4. Signing Flow

> 1\. Backend tạo Payment Request.
>
> 2\. Backend sinh Challenge ngẫu nhiên bằng CSPRNG.
>
> 3\. Backend lưu payload gốc và trạng thái PENDING.
>
> 4\. Client nhận dữ liệu giao dịch.
>
> 5\. Client yêu cầu Card xác thực PIN.
>
> 6\. Client gửi payload đến Applet.
>
> 7\. Applet tự lấy Transaction Counter hiện tại và tăng counter.
>
> 8\. Applet tạo canonical payload.
>
> 9\. Applet ký bằng private key.
>
> 10\. Applet trả về counter và signature.
>
> 11\. Client chuyển kết quả đến Backend.
>
> 12\. Backend xác minh chữ ký.

6.5. Backend Signature Verification

Backend thực hiện lần lượt:

> 1\. Kiểm tra Payment Request tồn tại.
>
> 2\. Kiểm tra trạng thái PENDING.
>
> 3\. Kiểm tra Card đang ACTIVE.
>
> 4\. Lấy Public Key đã đăng ký của Card.
>
> 5\. Kiểm tra challenge khớp.
>
> 6\. Kiểm tra payment ID, card ID, amount, currency và merchant hash.
>
> 7\. Kiểm tra challenge chưa hết hạn.
>
> 8\. Kiểm tra challenge chưa được sử dụng.
>
> 9\. Kiểm tra counter hợp lệ.
>
> 10\. Xác minh ECDSA signature.
>
> 11\. Thực hiện cập nhật giao dịch và ledger trong transaction database.

Không sử dụng payload do Client tự xây dựng làm nguồn dữ liệu chính thức. Backend phải tái tạo hoặc đối chiếu payload từ Payment Request đã lưu.

7\. Anti-Replay Protection

7.1. Threat

Replay Attack xảy ra khi một request đã được ký hợp lệ bị gửi lại nhiều lần.

Ví dụ:

> 1\. Người dùng thanh toán 100.000 VNĐ.
>
> 2\. Applet ký giao dịch thành công.
>
> 3\. Kẻ tấn công lưu request chứa signature.
>
> 4\. Kẻ tấn công gửi lại request nhiều lần.

Nếu Backend chỉ xác minh chữ ký mà không kiểm tra trạng thái giao dịch, giao dịch có thể bị xử lý lặp.

7.2. Defense Layers

MVP sử dụng bốn lớp:

| **Mechanism**       | **Responsibility** |
|---------------------|--------------------|
| Challenge           | Backend            |
| Transaction Counter | Java Card          |
| Idempotency Key     | Backend            |
| Payment State       | Backend            |

7.3. Challenge

Challenge được tạo bằng Cryptographically Secure Random Number Generator.

Yêu cầu:

- 32 bytes.

- Không tái sử dụng.

- Gắn với đúng Payment ID.

- Có thời hạn.

- Chỉ được tiêu thụ một lần.

Backend lưu:

> PaymentChallenge  
> ├── id  
> ├── payment_id  
> ├── card_id  
> ├── challenge_hash  
> ├── expires_at  
> ├── consumed_at  
> ├── created_at  
> └── status

Challenge không được dùng chung cho nhiều payment.

7.4. Transaction Counter

Counter được lưu trong Java Card dưới dạng unsigned 32-bit integer.

Quy tắc:

- Tăng trước khi ký.

- Không giảm.

- Không reset khi reset Applet.

- Không wrap về 0.

- Nếu đạt giá trị tối đa, từ chối ký và yêu cầu thay thế hoặc tái cấp phát thẻ.

Việc tăng counter phải được bảo vệ bằng Java Card transaction mechanism nếu nền tảng hỗ trợ phù hợp.

Một counter đã tăng nhưng việc ký thất bại có thể tạo ra khoảng trống. Điều này được chấp nhận; không được rollback counter chỉ để khôi phục số thứ tự.

7.5. Backend Counter Validation

Backend lưu counter cuối cùng được chấp nhận:

> CardSecurityState  
> ├── card_id  
> ├── last_accepted_counter  
> ├── last_signature_at  
> └── updated_at

Quy tắc MVP:

> incoming_counter \> last_accepted_counter

Đồng thời phải bảo đảm mỗi thẻ chỉ có một signing operation đang được xử lý tại một thời điểm.

Nếu hai giao dịch cùng được ký và gửi về không đúng thứ tự, giao dịch có counter thấp hơn có thể bị từ chối sau khi counter cao hơn đã được chấp nhận.

Vì vậy MVP áp dụng **serialized signing per card**.

7.6. Idempotency

Mỗi Payment Request có một ID duy nhất.

Backend cần bảo đảm:

- Một Payment ID chỉ được hoàn tất một lần.

- Một challenge chỉ được consume một lần.

- Một signature không thể tạo nhiều ledger transaction.

- Retry cùng một request không tạo giao dịch mới.

Sử dụng database unique constraints cho các khóa định danh quan trọng.

7.7. Atomic Validation

Các bước kiểm tra cuối cùng và ghi nhận thanh toán phải được xử lý nguyên tử trong PostgreSQL.

Ví dụ:

> BEGIN TRANSACTION  
>   
> 1. Lock Payment Request  
> 2. Check Payment Status = PENDING  
> 3. Check Challenge = UNUSED  
> 4. Check Counter \> Last Accepted Counter  
> 5. Verify signature result is valid  
> 6. Consume Challenge  
> 7. Update Card Counter  
> 8. Create Ledger Transaction  
> 9. Update Payment Status = COMPLETED  
>   
> COMMIT

Lưu ý:

- Không gọi Simulator Service trong database transaction.

- Việc xác minh chữ ký có thể thực hiện trước transaction.

- Các điều kiện về challenge, payment state và counter phải được kiểm tra lại trong transaction để chống race condition.

- Sử dụng row-level lock hoặc conditional update cùng unique constraint.

8\. Card Lifecycle Security

8.1. Card State

| **State**     | **Description**               |
|---------------|-------------------------------|
| UNINITIALIZED | Chưa cá nhân hóa              |
| INITIALIZED   | Đã khởi tạo                   |
| ACTIVE        | Được phép sử dụng             |
| SUSPENDED     | Tạm khóa                      |
| BLOCKED       | Bị khóa do vi phạm chính sách |
| TERMINATED    | Hủy vĩnh viễn                 |

Cần phân biệt:

- Trạng thái nội bộ Applet.

- Trạng thái nghiệp vụ của Card trên Backend.

Backend là nguồn chính thức quyết định thẻ có được sử dụng trong nghiệp vụ hay không.

8.2. Provisioning Security

Quy trình:

> 1\. Admin tạo Card Record.
>
> 2\. Backend kiểm tra quyền.
>
> 3\. Card được khởi tạo.
>
> 4\. Applet tạo Key Pair.
>
> 5\. Backend đăng ký Public Key.
>
> 6\. Backend kiểm tra provisioning.
>
> 7\. Backend chuyển Card sang ACTIVE.

Nếu bất kỳ bước nào thất bại:

- Card không được kích hoạt.

- Ghi nhận provisioning event.

- Có thể thực hiện retry theo chính sách.

- Không được tái sử dụng credential không xác định nguồn gốc.

8.3. Suspend Card

Khi người dùng báo mất thẻ:

> 1\. Backend cập nhật trạng thái SUSPENDED.
>
> 2\. Từ chối mọi payment request mới.
>
> 3\. Thu hồi hoặc vô hiệu hóa credential theo chính sách.
>
> 4\. Ghi nhận audit log.

Không cần dựa vào Applet để từ chối giao dịch vì Backend đã là nguồn kiểm soát cuối cùng.

8.4. Terminate Card

TERMINATED là trạng thái cuối cùng.

Không cho phép:

- Kích hoạt lại thẻ cũ.

- Sử dụng credential cũ.

- Tạo giao dịch mới.

Nếu cần cấp thẻ mới, tạo Card Record mới.

9\. Simulator Security

9.1. Security Assumptions

jCardSim mô phỏng Java Card API nhưng không cung cấp đầy đủ các đảm bảo bảo mật phần cứng của thẻ vật lý.

Do đó:

- Không sử dụng simulator làm kho lưu trữ private key production.

- Không expose Simulator Service trực tiếp ra Internet.

- Không cho Client tự chọn session tùy ý.

- Không tin tưởng card state chỉ dựa trên session ID.

- Không dùng simulator làm cơ chế xác thực danh tính người dùng.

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

Quy tắc:

- Một session phải gắn với một Card ID.

- Không được truy cập session của card khác.

- Session ID phải khó đoán.

- Session phải có thời hạn.

- Backend kiểm tra quyền trước khi gửi APDU.

- Không trả private key hoặc internal memory ra REST API.

9.3. Session Persistence

Cần phân biệt session metadata với trạng thái thực của virtual card.

Việc lưu session_id trong PostgreSQL không có nghĩa là private key và trạng thái jCardSim đã được lưu bền vững.

Khi Simulator Service restart:

- Nếu card state không được persistence, session cũ phải được xem là mất.

- Không được tự động tạo key mới rồi tiếp tục dùng Public Key cũ.

- Phải đánh dấu session không hợp lệ và thực hiện quy trình khôi phục hoặc provisioning lại.

Đối với MVP, nên sử dụng persistent simulator process và xác định rõ hành vi khi process chết.

9.4. API Security

Simulator Service chỉ nên được Backend gọi.

Đề xuất:

- Private network.

- Service-to-service authentication.

- TLS khi giao tiếp qua network không tin cậy.

- Rate limiting.

- Request validation.

- Audit log.

- Không log APDU có chứa PIN.

10\. Backend Security

10.1. Authentication

Backend sử dụng access token và refresh token.

Yêu cầu:

- Access token có thời hạn ngắn.

- Refresh token được lưu an toàn.

- Refresh token có thể revoke.

- Không lưu plaintext refresh token.

- Phân quyền theo role và permission.

10.2. Authorization

Các nhóm quyền:

| **Role** | **Permission**                     |
|----------|------------------------------------|
| STUDENT  | Xem thông tin và thực hiện payment |
| ADMIN    | Quản lý sinh viên và thẻ           |
| OPERATOR | Thao tác nghiệp vụ được cấp quyền  |
| SYSTEM   | Giao tiếp nội bộ giữa các service  |

Các thao tác nhạy cảm như block card, terminate card, key rotation phải có audit log.

10.3. Database Security

- Không lưu PIN.

- Không lưu Card Private Key.

- Không lưu plaintext secret.

- Sử dụng database account có quyền tối thiểu.

- Mã hóa backup.

- Giới hạn truy cập PostgreSQL từ network bên ngoài.

- Sử dụng TLS khi cần truyền dữ liệu qua network.

- Không hard-delete ledger transaction.

10.4. Sensitive Logging

Không log:

- PIN.

- Private Key.

- Access Token.

- Refresh Token.

- Full APDU chứa dữ liệu nhạy cảm.

- Secret dùng để ký hoặc mã hóa.

- Dữ liệu cá nhân không cần thiết.

Có thể log:

- Card ID.

- Payment ID.

- Event Type.

- Result.

- Timestamp.

- Request Correlation ID.

- Error Code.

11\. Security Event & Audit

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

11.2. Audit Log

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

Metadata không được chứa PIN hoặc private key.

11.3. Alert Policy

Các sự kiện cần cảnh báo:

- Một Card ID có nhiều lần xác minh chữ ký thất bại.

- Counter có dấu hiệu rollback.

- Challenge bị sử dụng lại.

- Một session truy cập nhiều Card ID.

- Một Admin thực hiện số lượng lớn thao tác nhạy cảm.

- Simulator Service liên tục khởi tạo lại session.

12\. Security Test Plan

12.1. PIN Test

| **Test Case**                     | **Expected Result**   |
|-----------------------------------|-----------------------|
| Correct PIN                       | Success               |
| Incorrect PIN                     | Failure               |
| Three incorrect attempts          | PIN blocked           |
| SELECT after failed attempts      | Retry count unchanged |
| Reset card                        | Retry count unchanged |
| Change PIN with incorrect old PIN | Rejected              |
| Change PIN successfully           | New PIN works         |

12.2. Key Test

| **Test Case**                 | **Expected Result**  |
|-------------------------------|----------------------|
| Generate key pair             | Success              |
| Get public key                | Valid public key     |
| Attempt private key export    | Not supported        |
| Sign using card               | Valid signature      |
| Verify using Backend          | Success              |
| Revoke public key             | New payment rejected |
| Generate key for another card | Different key pair   |

12.3. Signature Test

| **Test Case**              | **Expected Result** |
|----------------------------|---------------------|
| Valid signature            | Accepted            |
| Modified amount            | Rejected            |
| Modified merchant hash     | Rejected            |
| Modified payment ID        | Rejected            |
| Modified challenge         | Rejected            |
| Wrong public key           | Rejected            |
| Invalid signature encoding | Rejected            |
| Wrong domain identifier    | Rejected            |

12.4. Anti-Replay Test

| **Test Case**                | **Expected Result**         |
|------------------------------|-----------------------------|
| Reuse challenge              | Rejected                    |
| Reuse Payment ID             | No duplicate payment        |
| Counter lower than accepted  | Rejected                    |
| Counter equal to accepted    | Rejected                    |
| Expired challenge            | Rejected                    |
| Duplicate concurrent request | Only one payment            |
| Submit same signature twice  | Only one ledger transaction |

12.5. Simulator Test

| **Test Case**                        | **Expected Result**               |
|--------------------------------------|-----------------------------------|
| Access session without authorization | Rejected                          |
| Access another card session          | Rejected                          |
| Invalid session ID                   | Rejected                          |
| Simulator restart                    | Session invalidated if state lost |
| Recreate session with different key  | Old credential rejected           |
| APDU containing PIN in logs          | Must not appear                   |

13\. Security Acceptance Criteria

MVP chỉ được xem là đạt yêu cầu bảo mật cơ bản khi:

> 1\. Private key được tạo và giữ trong Card.
>
> 2\. Backend chỉ lưu Public Key.
>
> 3\. PIN được xác minh bởi Applet.
>
> 4\. PIN retry counter không bị reset qua SELECT hoặc reset thông thường.
>
> 5\. Applet ký được payload theo canonical format.
>
> 6\. Backend xác minh được chữ ký bằng Public Key.
>
> 7\. Chữ ký không hợp lệ hoặc payload bị sửa đều bị từ chối.
>
> 8\. Challenge chỉ được sử dụng một lần.
>
> 9\. Counter không được giảm hoặc wrap.
>
> 10\. Payment không thể được ghi nhận hai lần.
>
> 11\. Simulator session được cô lập theo Card ID.
>
> 12\. Không có PIN hoặc private key trong log.
>
> 13\. Card bị suspend không thể tạo payment thành công.
>
> 14\. Database ghi nhận ledger một cách nguyên tử.

14\. Open Security Decisions

Các vấn đề cần xác minh trước khi chốt implementation:

| **ID** | **Question**                           | **Proposed Decision**                                |     |     |
|--------|----------------------------------------|------------------------------------------------------|-----|-----|
| SEC-01 | Java Card có hỗ trợ ECDSA P-256 không? | Prototype                                            |     |     |
| SEC-02 | Signature API trả DER hay raw format?  | Chuẩn hóa R                                          |     | S   |
| SEC-03 | Có hỗ trợ AES-GCM không?               | Chưa phụ thuộc vào tính năng này                     |     |     |
| SEC-04 | Có cần Secure Messaging không?         | Chưa bắt buộc cho simulator MVP                      |     |     |
| SEC-05 | PIN unblock bằng cách nào?             | Quy trình thay thẻ trong MVP                         |     |     |
| SEC-06 | Counter persistence có bảo đảm không?  | Kiểm thử Java Card transaction                       |     |     |
| SEC-07 | Simulator có persistence không?        | Xem session mất khi restart nếu chưa chứng minh được |     |     |
| SEC-08 | Ai quản lý Profile Encryption Key?     | Chưa chốt                                            |     |     |
| SEC-09 | Có cần HSM cho Backend không?          | Chưa cần cho MVP, đánh giá khi production            |     |     |

15\. Implementation Roadmap

Phase 1 – Card Security Prototype

- Tạo EC Key Pair.

- Kiểm tra private key không export.

- Ký payload bằng ECDSA.

- Verify chữ ký bằng Node.js.

- Kiểm tra counter persistence.

Phase 2 – PIN Security

- Tích hợp OwnerPIN.

- Giới hạn 3 lần thử.

- Kiểm tra blocked state.

- Kiểm tra PIN validation sau deselect/reset.

- Kiểm tra PIN change.

Phase 3 – Payment Signature

- Chuẩn hóa payload.

- Implement SIGN_TRANSACTION.

- Domain separation.

- Signature encoding.

- Backend verification.

Phase 4 – Anti-Replay

- Challenge generation.

- Challenge expiration.

- One-time challenge.

- Counter validation.

- Idempotency.

- Concurrent payment tests.

Phase 5 – System Security

- Authentication và authorization.

- Simulator session isolation.

- Audit log.

- Security event.

- Backup và recovery.

- Security regression tests.

16\. Kết luận

Security Design của Smart Student Card được xây dựng theo mô hình phân chia trách nhiệm:

- Java Card bảo vệ private key, xác thực PIN và ký giao dịch.

- Backend xác minh chữ ký, kiểm tra challenge, counter và trạng thái giao dịch.

- PostgreSQL quản lý dữ liệu nghiệp vụ và ledger.

- Simulator Service mô phỏng hành vi Applet nhưng không thay thế bảo mật phần cứng.

**Ưu tiên kỹ thuật của MVP:** ECDSA P-256 + OwnerPIN + Transaction Counter + Backend Challenge + Idempotency.

Không nên mở rộng sang Offline Wallet, Secure Messaging hoặc AES-GCM trước khi hoàn thiện và kiểm thử được luồng ký giao dịch cơ bản.
